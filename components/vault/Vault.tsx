"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Download, FileUp, KeyRound, Lock, ShieldCheck, Unlock, Upload } from "lucide-react";
import { downloadBlob, safeName } from "@/lib/download";
import {
  armor, dearmor, decrypt, encrypt, exportKey, fingerprint, generateKeyPair, importKey, publicFromSecret, toBase64,
  MAX_CONTENT_BYTES, VaultError, type VaultMeta,
} from "@/lib/cryptography/vault";

interface KeyInfo { bytes: Uint8Array; fingerprint: string }
interface Step { text: string; ms: number | null; tone: "ok" | "bad" | "info" }
type Output =
  | { kind: "armored"; text: string; bytes: number }
  | { kind: "package"; blob: Blob; name: string }
  | { kind: "text"; text: string }
  | { kind: "file"; blob: Blob; name: string; mime: string };

const BTN = "btn-ghost inline-flex h-9 items-center gap-2 rounded-sm px-3 text-[13px] disabled:cursor-not-allowed disabled:opacity-45";
const PRIMARY = "inline-flex h-10 items-center gap-2 rounded-sm btn-primary px-4 text-[14px] disabled:cursor-not-allowed disabled:opacity-50";
const AREA = "w-full rounded-sm border border-line-strong bg-panel p-3 font-mono text-[12.5px] leading-relaxed text-fg placeholder:font-sans placeholder:text-[13px] placeholder:text-dim focus:border-accent focus:outline-none";
const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`);
const message = (err: unknown) => (err instanceof VaultError ? err.message : `Unexpected error: ${(err as Error)?.message ?? err}`);

function DropZone({ file, onFile, label, accept }: { file: File | null; onFile: (f: File | null) => void; label: string; accept?: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0] ?? null); }}
      className={`rounded-sm border border-dashed p-5 text-center ${over ? "border-accent bg-accent/10" : "border-line-strong"}`}
    >
      <FileUp size={18} className="mx-auto text-muted" aria-hidden="true" />
      {file ? (
        <p className="mt-2 break-all text-[13px]">{file.name} <span className="font-mono text-muted">{size(file.size)}</span></p>
      ) : (
        <p className="mt-2 text-[13px] text-muted">{label}</p>
      )}
      <div className="mt-3 flex justify-center gap-2">
        <button type="button" className={BTN} onClick={() => input.current?.click()}>{file ? "Choose another file" : "Choose a file"}</button>
        {file && <button type="button" className={BTN} onClick={() => onFile(null)}>Remove</button>}
      </div>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
    </div>
  );
}

export function Vault() {
  const [own, setOwn] = useState<{ pub: KeyInfo; secret: Uint8Array; created: string } | null>(null);
  const [recipient, setRecipient] = useState<(KeyInfo & { source: string }) | null>(null);
  const [keyNote, setKeyNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [ack, setAck] = useState(false);
  const [tab, setTab] = useState<"encrypt" | "decrypt">("encrypt");
  const [mode, setMode] = useState<"text" | "file">("text");
  const [plain, setPlain] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [cipherText, setCipherText] = useState("");
  const [cipherFile, setCipherFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [output, setOutput] = useState<Output | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const recipientInput = useRef<HTMLInputElement>(null);

  const target = recipient ?? (own ? { ...own.pub, source: "your own key" } : null);

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
    } catch {
      setCopied(`${id}:fail`);
    }
    setTimeout(() => setCopied(null), 2200);
  }

  async function generate() {
    const t = performance.now();
    const kp = generateKeyPair();
    const ms = performance.now() - t;
    setOwn({ pub: { bytes: kp.publicKey, fingerprint: await fingerprint(kp.publicKey) }, secret: kp.secretKey, created: new Date().toISOString() });
    setAck(false);
    setKeyNote({ tone: "ok", text: `Generated an ML-KEM-768 key pair in ${ms.toFixed(1)} ms. It exists only in this tab's memory. Export the private key if you need it after you close the tab.` });
  }

  async function loadKey(f: File | null, as: "own" | "recipient") {
    if (!f) return;
    try {
      if (f.size > 20_000) throw new VaultError("bad_key", "That file is too large to be a QVault key.");
      const k = importKey(await f.text());
      if (as === "own") {
        if (k.type !== "private") throw new VaultError("bad_key", "That is a public key. To decrypt you need to import your private key. To encrypt to it, use \"Import recipient key\".");
        const pub = publicFromSecret(k.key);
        setOwn({ pub: { bytes: pub, fingerprint: await fingerprint(pub) }, secret: k.key, created: new Date().toISOString() });
        setAck(false);
        setKeyNote({ tone: "ok", text: `Imported a private key from ${f.name}. It is held in this tab's memory only.` });
      } else {
        const pub = k.type === "private" ? publicFromSecret(k.key) : k.key;
        setRecipient({ bytes: pub, fingerprint: await fingerprint(pub), source: f.name });
        setKeyNote({ tone: "ok", text: `Recipient public key loaded from ${f.name}.${k.type === "private" ? " That file was a private key; only its public half is being used." : ""}` });
      }
    } catch (err) {
      setKeyNote({ tone: "bad", text: message(err) });
    }
  }

  async function doEncrypt() {
    if (!target) return;
    setBusy(true);
    setOutput(null);
    const log: Step[] = [];
    const push = (text: string, ms: number | null, tone: Step["tone"] = "ok") => { log.push({ text, ms, tone }); setSteps([...log]); };
    setSteps([]);
    try {
      let content: Uint8Array;
      let meta: VaultMeta;
      if (mode === "text") {
        content = new TextEncoder().encode(plain);
        meta = { type: "text", created: new Date().toISOString() };
      } else {
        if (!file) throw new VaultError("bad_package", "Choose a file to encrypt.");
        if (file.size > MAX_CONTENT_BYTES) throw new VaultError("too_large", `This file is ${size(file.size)}. The limit is 64 MB because the browser encrypts it in memory.`);
        const t = performance.now();
        content = new Uint8Array(await file.arrayBuffer());
        push(`Read ${size(content.length)} from disk into memory`, performance.now() - t, "info");
        meta = { type: "file", name: file.name, mime: file.type || "application/octet-stream", created: new Date().toISOString() };
      }
      const pkg = await encrypt(content, meta, target.bytes, (s, ms) => push(s, ms));
      push(`Package ready: ${size(pkg.length)}, format v1, recipient ${target.fingerprint}`, null, "info");
      if (mode === "text") setOutput({ kind: "armored", text: armor(pkg), bytes: pkg.length });
      else setOutput({ kind: "package", blob: new Blob([pkg.buffer as ArrayBuffer], { type: "application/octet-stream" }), name: `${safeName(file!.name)}.qdv` });
    } catch (err) {
      push(message(err), null, "bad");
    }
    setBusy(false);
  }

  async function doDecrypt() {
    if (!own) return;
    setBusy(true);
    setOutput(null);
    const log: Step[] = [];
    const push = (text: string, ms: number | null, tone: Step["tone"] = "ok") => { log.push({ text, ms, tone }); setSteps([...log]); };
    setSteps([]);
    try {
      let pkg: Uint8Array;
      if (cipherFile) {
        if (cipherFile.size > MAX_CONTENT_BYTES + 4096) throw new VaultError("too_large", "This file is larger than any package this tool can produce.");
        const raw = new Uint8Array(await cipherFile.arrayBuffer());
        // Accept an armored message saved to a file as well as a binary package.
        const head = new TextDecoder().decode(raw.subarray(0, 40));
        pkg = head.includes("-----BEGIN QDAY") ? dearmor(new TextDecoder().decode(raw)) : raw;
        push(`Read ${size(raw.length)} package from disk`, null, "info");
      } else {
        pkg = dearmor(cipherText);
        push(`Decoded ${size(pkg.length)} package from base64`, null, "info");
      }
      const { meta, content } = await decrypt(pkg, own.secret, (s, ms) => push(s, ms));
      if (meta.type === "text") {
        setOutput({ kind: "text", text: new TextDecoder().decode(content) });
      } else {
        setOutput({ kind: "file", blob: new Blob([content.buffer as ArrayBuffer], { type: "application/octet-stream" }), name: safeName(meta.name ?? "decrypted-file"), mime: meta.mime ?? "" });
      }
      push(`Recovered ${size(content.length)}${meta.created ? `, encrypted ${meta.created.slice(0, 16).replace("T", " ")} UTC according to the sender` : ""}`, null, "info");
    } catch (err) {
      push(message(err), null, "bad");
    }
    setBusy(false);
  }

  const canEncrypt = !!target && !busy && (mode === "text" ? plain.length > 0 : !!file);
  const canDecrypt = !!own && !busy && (!!cipherFile || cipherText.trim().length > 0);

  return (
    <div>
      <p className="mb-6 flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
        <ShieldCheck size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
        <span><span className="text-fg">Local only.</span> Keys, messages and files are processed in this tab and are not sent to a server.</span>
      </p>
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[380px_minmax(0,1fr)]">
      {/* Keys */}
      <section aria-label="Keys" className="self-start rounded-lg border border-line">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-medium"><KeyRound size={15} aria-hidden="true" />Your key pair</h2>
        </div>
        <div className="space-y-4 p-5">
          {own ? (
            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-muted">Algorithm</dt><dd>ML-KEM-768 (FIPS 203)</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Fingerprint</dt><dd className="font-mono">{own.pub.fingerprint}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Public key</dt><dd className="font-mono">{own.pub.bytes.length} bytes</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Private key</dt><dd className="font-mono">{own.secret.length} bytes, in memory</dd></div>
            </dl>
          ) : (
            <p className="text-[13px] text-muted">No key loaded. Generate a pair, or import a private key you exported earlier.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={own ? BTN : PRIMARY} onClick={generate}>{own ? "Generate a new pair" : "Generate key pair"}</button>
            <button type="button" className={BTN} onClick={() => keyInput.current?.click()}><Upload size={14} aria-hidden="true" />Import private key</button>
            <input ref={keyInput} type="file" accept=".json,application/json,text/plain" className="sr-only" tabIndex={-1} aria-label="Import private key file" onChange={(e) => { loadKey(e.target.files?.[0] ?? null, "own"); e.target.value = ""; }} />
          </div>

          {own && (
            <>
              <div className="border-t border-line pt-4">
                <p className="text-[13px] font-medium">Public key</p>
                <p className="mt-1 text-[12px] text-muted">Safe to share. Anyone with it can encrypt to you.</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className={BTN} onClick={() => downloadBlob(new Blob([exportKey("public", own.pub.bytes, own.created)], { type: "application/json" }), `qvault-public-${own.pub.fingerprint.replace(/ /g, "").slice(0, 8)}.json`)}>
                    <Download size={14} aria-hidden="true" />Export
                  </button>
                  <button type="button" className={BTN} onClick={() => copy("pub", toBase64(own.pub.bytes))}>
                    {copied === "pub" ? <Check size={14} className="text-ok" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copied === "pub" ? "Copied" : copied === "pub:fail" ? "Copy blocked" : "Copy as base64"}
                  </button>
                </div>
              </div>
              <div className="border-t border-line pt-4">
                <p className="text-[13px] font-medium">Private key</p>
                <div className="mt-2 flex gap-2.5 rounded-sm border border-warn/40 bg-warn/5 p-3 text-[12px] leading-relaxed text-fg">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                  <span>The exported file is not password-protected. Anyone who obtains it can decrypt everything sent to this key. Store it offline or in a password manager, and never send it to anyone.</span>
                </div>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[12px] text-muted">
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 accent-[#91b9e8]" />
                  I understand the private key file is unencrypted and I am responsible for keeping it safe.
                </label>
                <button type="button" disabled={!ack} className={`${BTN} mt-3`} onClick={() => downloadBlob(new Blob([exportKey("private", own.secret, own.created)], { type: "application/json" }), `qvault-PRIVATE-${own.pub.fingerprint.replace(/ /g, "").slice(0, 8)}.json`)}>
                  <Download size={14} aria-hidden="true" />Export private key
                </button>
              </div>
            </>
          )}
          {keyNote && <p role="status" className={`border-t border-line pt-4 text-[12px] leading-relaxed ${keyNote.tone === "bad" ? "text-bad" : "text-muted"}`}>{keyNote.text}</p>}
        </div>
      </section>

      {/* Workspace */}
      <section aria-label="Encrypt and decrypt" className="rounded-lg border border-line">
        <div role="tablist" aria-label="Operation" className="flex border-b border-line">
          {(["encrypt", "decrypt"] as const).map((t) => (
            <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} type="button"
              onClick={() => { setTab(t); setSteps([]); setOutput(null); }}
              className={`relative flex h-12 items-center gap-2 px-5 text-[14px] ${tab === t ? "text-fg" : "text-muted hover:text-fg"}`}>
              {t === "encrypt" ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
              {t === "encrypt" ? "Encrypt" : "Decrypt"}
              {tab === t && <span className="absolute inset-x-0 -bottom-px h-px bg-accent" />}
            </button>
          ))}
        </div>

        {tab === "encrypt" ? (
          <div role="tabpanel" id="panel-encrypt" aria-labelledby="tab-encrypt" className="space-y-5 p-5">
            <div>
              <p className="caption">Recipient</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-panel px-3.5 py-2.5">
                <p className="text-[13px]">
                  {target ? <>Encrypting to <span className="font-mono">{target.fingerprint}</span> <span className="text-muted">({target.source})</span></> : <span className="text-muted">No recipient yet. Generate your own key, or import a recipient&apos;s public key.</span>}
                </p>
                <div className="flex gap-2">
                  <button type="button" className={BTN} onClick={() => recipientInput.current?.click()}><Upload size={14} aria-hidden="true" />Import recipient key</button>
                  {recipient && <button type="button" className={BTN} onClick={() => setRecipient(null)}>Use my key</button>}
                </div>
                <input ref={recipientInput} type="file" accept=".json,application/json,text/plain" className="sr-only" tabIndex={-1} aria-label="Import recipient public key file" onChange={(e) => { loadKey(e.target.files?.[0] ?? null, "recipient"); e.target.value = ""; }} />
              </div>
            </div>

            <fieldset>
              <legend className="caption">Content</legend>
              <div className="mt-2 flex gap-1">
                {(["text", "file"] as const).map((m) => (
                  <label key={m} className={`cursor-pointer rounded-sm border px-3 py-1.5 text-[13px] ${mode === m ? "border-line-strong bg-raised" : "border-transparent text-muted hover:text-fg"}`}>
                    <input type="radio" name="mode" className="sr-only" checked={mode === m} onChange={() => { setMode(m); setOutput(null); setSteps([]); }} />
                    {m === "text" ? "Text message" : "File"}
                  </label>
                ))}
              </div>
            </fieldset>
            {mode === "text" ? (
              <div>
                <label htmlFor="plain" className="sr-only">Message to encrypt</label>
                <textarea id="plain" rows={6} value={plain} onChange={(e) => setPlain(e.target.value)} placeholder="Type or paste the message to encrypt" className={`${AREA} font-sans text-[14px]`} />
              </div>
            ) : (
              <DropZone file={file} onFile={(f) => { setFile(f); setOutput(null); }} label="Drop a file here to encrypt it (up to 64 MB)" />
            )}
            <button type="button" className={PRIMARY} disabled={!canEncrypt} onClick={doEncrypt}><Lock size={14} aria-hidden="true" />{busy ? "Encrypting" : mode === "text" ? "Encrypt message" : "Encrypt file"}</button>
          </div>
        ) : (
          <div role="tabpanel" id="panel-decrypt" aria-labelledby="tab-decrypt" className="space-y-5 p-5">
            {!own && <p className="rounded-sm border border-line bg-panel px-3.5 py-2.5 text-[13px] text-muted">Decryption needs a private key. Import the one that matches the public key the sender used.</p>}
            <div>
              <label htmlFor="cipher" className="caption">Encrypted message</label>
              <textarea id="cipher" rows={6} value={cipherText} disabled={!!cipherFile} onChange={(e) => setCipherText(e.target.value)} placeholder="Paste the block that starts with -----BEGIN QDAY VAULT MESSAGE-----" className={`${AREA} mt-2 disabled:opacity-40`} />
            </div>
            <p className="text-center text-[12px] text-dim">or</p>
            <DropZone file={cipherFile} onFile={(f) => { setCipherFile(f); setOutput(null); }} label="Drop an encrypted .qdv file here" accept=".qdv,.txt,application/octet-stream" />
            <button type="button" className={PRIMARY} disabled={!canDecrypt} onClick={doDecrypt}><Unlock size={14} aria-hidden="true" />{busy ? "Decrypting" : "Decrypt"}</button>
          </div>
        )}

        {/* Status and output */}
        <div className="border-t border-line p-5" aria-live="polite">
          <p className="caption">Status</p>
          {steps.length === 0 ? (
            <p className="mt-2 text-[13px] text-dim">Idle. Each cryptographic step is listed here with its measured time as it completes.</p>
          ) : (
            <ol className="mt-2 space-y-1.5">
              {steps.map((s, i) => (
                <li key={i} className="grid grid-cols-[14px_1fr_auto] items-baseline gap-2 text-[13px]">
                  <span className={`h-1.5 w-1.5 translate-y-[-2px] rounded-full ${s.tone === "bad" ? "bg-bad" : s.tone === "ok" ? "bg-ok" : "bg-dim"}`} />
                  <span className={s.tone === "bad" ? "text-bad" : s.tone === "info" ? "text-muted" : "text-fg"} role={s.tone === "bad" ? "alert" : undefined}>{s.text}</span>
                  <span className="font-mono text-[12px] text-dim">{s.ms !== null ? `${s.ms.toFixed(1)} ms` : ""}</span>
                </li>
              ))}
            </ol>
          )}

          {output?.kind === "armored" && (
            <div className="mt-5">
              <label htmlFor="out-armored" className="caption">Encrypted message</label>
              <textarea id="out-armored" readOnly rows={7} value={output.text} className={`${AREA} mt-2`} onFocus={(e) => e.currentTarget.select()} />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" className={BTN} onClick={() => copy("out", output.text)}>
                  {copied === "out" ? <Check size={14} className="text-ok" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied === "out" ? "Copied" : copied === "out:fail" ? "Copy blocked" : "Copy"}
                </button>
                <button type="button" className={BTN} onClick={() => downloadBlob(new Blob([output.text], { type: "text/plain" }), "qvault-message.txt")}><Download size={14} aria-hidden="true" />Download .txt</button>
              </div>
            </div>
          )}
          {output?.kind === "package" && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-panel px-3.5 py-3">
              <p className="break-all text-[13px]">{output.name} <span className="font-mono text-muted">{size(output.blob.size)}</span></p>
              <button type="button" className={PRIMARY} onClick={() => downloadBlob(output.blob, output.name)}><Download size={14} aria-hidden="true" />Download encrypted file</button>
            </div>
          )}
          {output?.kind === "text" && (
            <div className="mt-5">
              <label htmlFor="out-plain" className="caption">Decrypted message</label>
              <textarea id="out-plain" readOnly rows={6} value={output.text} className={`${AREA} mt-2 font-sans text-[14px]`} />
              <button type="button" className={`${BTN} mt-2.5`} onClick={() => copy("plain", output.text)}>
                {copied === "plain" ? <Check size={14} className="text-ok" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied === "plain" ? "Copied" : copied === "plain:fail" ? "Copy blocked" : "Copy"}
              </button>
            </div>
          )}
          {output?.kind === "file" && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-panel px-3.5 py-3">
              <p className="break-all text-[13px]">{output.name} <span className="font-mono text-muted">{size(output.blob.size)}</span>{output.mime && <span className="ml-2 text-[12px] text-dim">{output.mime}</span>}</p>
              <button type="button" className={PRIMARY} onClick={() => downloadBlob(output.blob, output.name)}><Download size={14} aria-hidden="true" />Download decrypted file</button>
            </div>
          )}
        </div>
      </section>
    </div>
    </div>
  );
}
