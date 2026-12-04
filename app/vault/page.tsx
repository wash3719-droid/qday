import type { Metadata } from "next";
import Link from "next/link";
import { Vault } from "@/components/vault/Vault";

export const metadata: Metadata = {
  title: "QVault",
  description: "Encrypt and decrypt messages and files in your browser with ML-KEM-768 and AES-256-GCM.",
};

const LAYOUT = [
  ["0", "4", "Magic bytes \"QDAY\""],
  ["4", "1", "Format version (1)"],
  ["5", "1", "Cipher suite (1)"],
  ["6", "2", "Reserved"],
  ["8", "1,088", "ML-KEM-768 ciphertext"],
  ["1,096", "32", "HKDF salt"],
  ["1,128", "12", "AES-GCM nonce"],
  ["1,140", "n + 16", "Ciphertext and authentication tag"],
];

export default function Page() {
  return (
    <div className="wrap py-10 md:py-14">
      <p className="caption">Post-quantum encryption</p>
      <h1 className="mt-3 text-[30px] font-medium leading-tight tracking-tight">QVault</h1>
      <p className="mt-3 max-w-[66ch] text-[15px] text-muted">
        Encrypt messages and files to a post-quantum public key. Keys are generated and used in this browser tab, and nothing you type, load or produce here is sent to a server.
      </p>
      <div className="mt-8">
        <Vault />
      </div>

      <section className="mt-14 grid gap-x-12 gap-y-10 border-t border-line pt-10 lg:grid-cols-2" aria-label="How QVault works">
        <div>
          <h2 className="text-[16px] font-medium">What stays on your device</h2>
          <ul className="mt-3 space-y-2.5 text-[14px] leading-relaxed text-muted">
            <li>Private keys, plaintext, files, shared secrets and derived keys are processed in page memory only. No part of this workspace makes a network request with them.</li>
            <li>Private keys are never written to localStorage, cookies or any other browser storage. Closing or reloading the tab discards them.</li>
            <li>This page loads no third-party scripts, fonts or analytics, and the site&apos;s content security policy blocks connections to other origins.</li>
            <li>The only request this page makes on its own is the status check in the header, which carries no user data.</li>
          </ul>
          <h2 className="mt-9 text-[16px] font-medium">Limits you should know</h2>
          <ul className="mt-3 space-y-2.5 text-[14px] leading-relaxed text-muted">
            <li><strong className="font-medium text-fg">Not audited.</strong> This tool has not been independently reviewed. Do not rely on it for information whose exposure would cause serious harm.</li>
            <li><strong className="font-medium text-fg">Browser cryptography has limits.</strong> The code is delivered by the server each time you load the page, so you are trusting that delivery. Browser extensions and malware on the device can read page memory, and JavaScript cannot guarantee that key material is wiped.</li>
            <li><strong className="font-medium text-fg">No sender authentication.</strong> A package proves it was not altered, not who created it. Anyone with your public key can encrypt to you.</li>
            <li><strong className="font-medium text-fg">No forward secrecy.</strong> If a private key leaks, every package ever encrypted to it can be read.</li>
            <li><strong className="font-medium text-fg">Standards can change.</strong> ML-KEM-768 is a NIST standard believed to resist known quantum attacks. That is a current assessment, not a guarantee.</li>
          </ul>
        </div>
        <div>
          <h2 className="text-[16px] font-medium">Construction</h2>
          <ol className="mt-3 space-y-2.5 text-[14px] leading-relaxed text-muted">
            <li><span className="font-mono text-fg">1.</span> ML-KEM-768 (FIPS 203) encapsulates a fresh 32-byte shared secret to the recipient&apos;s public key.</li>
            <li><span className="font-mono text-fg">2.</span> HKDF-SHA-256 with a random 32-byte salt derives a 256-bit key from that secret.</li>
            <li><span className="font-mono text-fg">3.</span> AES-256-GCM encrypts the content under a random 12-byte nonce, authenticating the whole header as additional data.</li>
          </ol>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">Each package gets its own encapsulation, so each AES key is used with exactly one nonce. ML-KEM comes from the maintained open-source <span className="font-mono text-[13px]">@noble/post-quantum</span> library; HKDF and AES-GCM come from the browser&apos;s Web Crypto API.</p>

          <h2 className="mt-9 text-[16px] font-medium">Package format v1</h2>
          <table className="mt-3 w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line-strong">
                <th scope="col" className="caption py-2 pr-4 font-normal">Offset</th>
                <th scope="col" className="caption py-2 pr-4 font-normal">Bytes</th>
                <th scope="col" className="caption py-2 font-normal">Field</th>
              </tr>
            </thead>
            <tbody>
              {LAYOUT.map(([o, b, f]) => (
                <tr key={o} className="border-b border-line">
                  <td className="py-2 pr-4 font-mono text-[12px] text-muted">{o}</td>
                  <td className="py-2 pr-4 font-mono text-[12px]">{b}</td>
                  <td className="py-2 text-muted">{f}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            The encrypted payload holds a 4-byte length, JSON metadata (type, file name, media type, creation time) and then the content, so file names are not visible in a package. Text messages are the same bytes in base64 between BEGIN and END lines. Full details are in the{" "}
            <Link href="/docs#qvault" className="text-accent-hi underline-offset-4 hover:underline">documentation</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
