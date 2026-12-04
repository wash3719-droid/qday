"use client";

import { useEffect, useRef } from "react";

/**
 * QuantDash's signature visual: a procedural probability-field instrument.
 * Particles are sampled from cos²(mθ) angular densities on concentric shells and morph between
 * four configurations. It is a conceptual illustration and does not show measured data.
 */
const CONFIGS = [
  { label: "n=2  l=1", lobes: 1, shells: [0.36, 0.72], tilt: 0.62 },
  { label: "n=3  l=2", lobes: 2, shells: [0.26, 0.54, 0.84], tilt: 0.42 },
  { label: "n=4  l=3", lobes: 3, shells: [0.3, 0.58, 0.88], tilt: 0.7 },
  { label: "n=3  l=0", lobes: 0, shells: [0.22, 0.5, 0.8], tilt: 0.3 },
] as const;

const HOLD = 6.5; // seconds a configuration is held
const MORPH = 3.5; // seconds to move to the next
const TAU = Math.PI * 2;

/** Deterministic pseudo-random generator, so the field is identical on every visit. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Invert the CDF of a cos²(mθ) density on [0, 2π) with a few Newton steps. */
function sampleAngle(u: number, m: number): number {
  if (m === 0) return u * TAU;
  let th = u * TAU;
  for (let i = 0; i < 6; i++) {
    const f = th + Math.sin(2 * m * th) / (2 * m) - u * TAU;
    const d = 1 + Math.cos(2 * m * th);
    th -= f / Math.max(d, 0.08);
  }
  return th;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function QuantumField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 640px)").matches;
    const COUNT = small ? 1400 : 3000;
    const rand = mulberry(20260412);

    // Per-particle constants, then a target (x, y) in the field plane for every configuration.
    const u1 = new Float32Array(COUNT), u2 = new Float32Array(COUNT), g = new Float32Array(COUNT), tone = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      u1[i] = rand();
      u2[i] = rand();
      g[i] = Math.sqrt(-2 * Math.log(1 - rand() * 0.999)) * Math.cos(TAU * rand());
      tone[i] = rand();
    }
    const targets = CONFIGS.map((c) => {
      const xy = new Float32Array(COUNT * 2);
      const shell = new Uint8Array(COUNT);
      for (let i = 0; i < COUNT; i++) {
        const k = Math.min(c.shells.length - 1, Math.floor(u1[i] * c.shells.length));
        const r = c.shells[k] + g[i] * (0.03 + 0.016 * k);
        const th = sampleAngle(u2[i], c.lobes) + k * 0.6;
        xy[i * 2] = r * Math.cos(th);
        xy[i * 2 + 1] = r * Math.sin(th);
        shell[i] = k;
      }
      return { xy, shell };
    });

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(HOLD * 0.5); });
    ro.observe(canvas);

    // Cursor parallax, eased towards the pointer.
    let px = 0, py = 0, tx = 0, ty = 0;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - rect.left - rect.width / 2) / (rect.width / 2)));
      ty = Math.max(-1, Math.min(1, (e.clientY - rect.top - rect.height / 2) / (rect.height / 2)));
    };
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });

    const MONO = '"Geist Mono Variable", ui-monospace, monospace';
    const FG = "244,244,245";
    const AC = "145,185,232";

    function draw(time: number) {
      const cycle = HOLD + MORPH;
      const idx = Math.floor(time / cycle) % CONFIGS.length;
      const next = (idx + 1) % CONFIGS.length;
      const local = time % cycle;
      const m = local < HOLD ? 0 : ease((local - HOLD) / MORPH);
      const A = targets[idx], B = targets[next];
      const cfgA = CONFIGS[idx], cfgB = CONFIGS[next];
      const tilt = cfgA.tilt + (cfgB.tilt - cfgA.tilt) * m + py * 0.14;
      const yaw = px * 0.22;
      const spin = time * 0.045;

      const cx = W / 2, cy = H / 2;
      const R = Math.min(W, H) * 0.47;
      const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      // Field-plane point -> screen. Returns depth in z for shading.
      const project = (x: number, y: number, out: { x: number; y: number; z: number }) => {
        const y1 = y * cosT, z1 = y * sinT;
        const x2 = x * cosY + z1 * sinY, z2 = -x * sinY + z1 * cosY;
        out.x = cx + x2 * R;
        out.y = cy + y1 * R;
        out.z = z2;
      };
      const pt = { x: 0, y: 0, z: 0 };

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      ctx!.lineWidth = 1;

      // Reference frame: crosshair, outer dial with ticks, corner marks.
      ctx!.strokeStyle = `rgba(${FG},0.09)`;
      ctx!.beginPath();
      ctx!.moveTo(cx - R * 1.04, cy); ctx!.lineTo(cx + R * 1.04, cy);
      ctx!.moveTo(cx, cy - R * 1.04); ctx!.lineTo(cx, cy + R * 1.04);
      ctx!.stroke();
      ctx!.strokeStyle = `rgba(${FG},0.14)`;
      ctx!.beginPath();
      ctx!.arc(cx, cy, R, 0, TAU);
      ctx!.stroke();
      ctx!.beginPath();
      for (let d = 0; d < 360; d += 5) {
        const a = (d * Math.PI) / 180 + spin * 0.15;
        const len = d % 30 === 0 ? 9 : d % 15 === 0 ? 5 : 2.5;
        ctx!.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx!.lineTo(cx + Math.cos(a) * (R - len), cy + Math.sin(a) * (R - len));
      }
      ctx!.strokeStyle = `rgba(${FG},0.22)`;
      ctx!.stroke();

      // Shell guides: circles in the tilted field plane.
      const shells = cfgA.shells.length >= cfgB.shells.length ? cfgA.shells : cfgB.shells;
      for (let k = 0; k < shells.length; k++) {
        const ra = cfgA.shells[Math.min(k, cfgA.shells.length - 1)];
        const rb = cfgB.shells[Math.min(k, cfgB.shells.length - 1)];
        const r = ra + (rb - ra) * m;
        ctx!.beginPath();
        for (let s = 0; s <= 96; s++) {
          const a = (s / 96) * TAU;
          project(r * Math.cos(a), r * Math.sin(a), pt);
          if (s === 0) ctx!.moveTo(pt.x, pt.y); else ctx!.lineTo(pt.x, pt.y);
        }
        ctx!.strokeStyle = `rgba(${FG},${0.07 + 0.03 * k})`;
        ctx!.stroke();
      }

      // Two inclined orbital paths with travelling markers.
      const orbits = [
        { r: 0.93, inc: 1.1, phase: 0.4, speed: 0.22, label: true },
        { r: 0.7, inc: -0.75, phase: 2.1, speed: -0.31, label: false },
      ];
      for (const o of orbits) {
        const ci = Math.cos(o.inc + py * 0.1), si = Math.sin(o.inc + py * 0.1);
        const rot = spin * 0.6 + o.phase + px * 0.2;
        const cr = Math.cos(rot), sr = Math.sin(rot);
        const at = (a: number) => {
          const ex = o.r * Math.cos(a), ey = o.r * Math.sin(a) * ci * 0.42;
          return [cx + (ex * cr - ey * sr) * R, cy + (ex * sr + ey * cr) * R * (0.9 + 0.1 * si)] as const;
        };
        ctx!.beginPath();
        for (let s = 0; s <= 120; s++) {
          const [x, y] = at((s / 120) * TAU);
          if (s === 0) ctx!.moveTo(x, y); else ctx!.lineTo(x, y);
        }
        ctx!.strokeStyle = `rgba(${FG},0.13)`;
        ctx!.stroke();
        const a = time * o.speed + o.phase;
        // Highlighted arc trailing the marker.
        ctx!.beginPath();
        for (let s = 0; s <= 24; s++) {
          const [x, y] = at(a - (s / 24) * 0.7 * Math.sign(o.speed));
          if (s === 0) ctx!.moveTo(x, y); else ctx!.lineTo(x, y);
        }
        ctx!.strokeStyle = `rgba(${AC},0.55)`;
        ctx!.stroke();
        const [mx, my] = at(a);
        ctx!.fillStyle = `rgba(${AC},1)`;
        ctx!.beginPath();
        ctx!.arc(mx, my, 2.4, 0, TAU);
        ctx!.fill();
        ctx!.strokeStyle = `rgba(${AC},0.5)`;
        ctx!.strokeRect(mx - 6.5, my - 6.5, 13, 13);
        if (o.label && W > 360) {
          const deg = ((((a * 180) / Math.PI) % 360) + 360) % 360;
          const text = `θ ${deg.toFixed(1).padStart(5, "0")}°  r ${o.r.toFixed(2)}`;
          ctx!.font = `10.5px ${MONO}`;
          const tw = ctx!.measureText(text).width;
          const right = mx < cx;
          const bx = right ? mx + 16 : mx - 16 - tw - 14;
          const by = my - 26;
          ctx!.strokeStyle = `rgba(${FG},0.28)`;
          ctx!.beginPath();
          ctx!.moveTo(right ? mx + 6.5 : mx - 6.5, my - 6.5);
          ctx!.lineTo(right ? bx : bx + tw + 14, by + 19);
          ctx!.stroke();
          ctx!.fillStyle = "rgba(8,9,11,0.88)";
          ctx!.fillRect(bx, by, tw + 14, 19);
          ctx!.strokeRect(bx + 0.5, by + 0.5, tw + 13, 18);
          ctx!.fillStyle = `rgba(${FG},0.78)`;
          ctx!.textBaseline = "middle";
          ctx!.fillText(text, bx + 7, by + 10);
        }
      }

      // Particles.
      for (let i = 0; i < COUNT; i++) {
        const ax = A.xy[i * 2], ay = A.xy[i * 2 + 1];
        const x0 = ax + (B.xy[i * 2] - ax) * m;
        const y0 = ay + (B.xy[i * 2 + 1] - ay) * m;
        const w = spin * (1.5 - 0.35 * A.shell[i]) * (A.shell[i] % 2 ? -1 : 1);
        const cw = Math.cos(w), sw = Math.sin(w);
        project(x0 * cw - y0 * sw, x0 * sw + y0 * cw, pt);
        const depth = 0.5 + pt.z * 0.55;
        const alpha = Math.max(0.16, Math.min(1, 0.36 + depth * 0.64)) * (0.6 + tone[i] * 0.4);
        const accent = tone[i] > 0.93;
        ctx!.fillStyle = accent ? `rgba(${AC},${Math.min(1, alpha + 0.25)})` : `rgba(${FG},${alpha})`;
        const s = accent ? 2 : tone[i] > 0.55 ? 1.5 : 1.1;
        ctx!.fillRect(pt.x - s / 2, pt.y - s / 2, s, s);
      }

      // Centre mark.
      ctx!.strokeStyle = `rgba(${FG},0.5)`;
      ctx!.beginPath();
      ctx!.moveTo(cx - 5, cy); ctx!.lineTo(cx + 5, cy);
      ctx!.moveTo(cx, cy - 5); ctx!.lineTo(cx, cy + 5);
      ctx!.stroke();

      // Instrument readouts.
      ctx!.font = `10.5px ${MONO}`;
      ctx!.textBaseline = "alphabetic";
      ctx!.fillStyle = `rgba(${FG},0.42)`;
      ctx!.textAlign = "left";
      ctx!.fillText("PROBABILITY FIELD", 2, 12);
      ctx!.fillText(`STATE  ${m > 0.5 ? cfgB.label : cfgA.label}`, 2, H - 4);
      ctx!.textAlign = "right";
      ctx!.fillText(`TILT ${((tilt * 180) / Math.PI).toFixed(1)}°`, W - 2, 12);
      ctx!.fillText(`${COUNT.toLocaleString("en-US")} SAMPLES`, W - 2, H - 4);
      ctx!.textAlign = "left";
    }

    let raf = 0, visible = true, last = performance.now(), clock = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      clock += Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      px += (tx - px) * 0.05;
      py += (ty - py) * 0.05;
      draw(clock);
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    // The mono face may arrive after first paint; redraw labels once it has.
    document.fonts?.ready.then(() => { if (reduce) draw(HOLD * 0.5); });
    if (reduce) draw(HOLD * 0.5);
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <figure className="relative mx-auto w-full max-w-[620px]">
      <canvas ref={ref} className="aspect-square w-full" role="img" aria-label="Animated conceptual illustration of a probability field: particles arranged on concentric shells, with orbital paths and coordinate markers." />
      <figcaption className="mt-3 flex items-center justify-between gap-4 font-mono text-[10.5px] uppercase tracking-[0.09em] text-dim">
        <span>Fig. 1. Conceptual visualization</span>
        <span>Illustrative, not measured data</span>
      </figcaption>
    </figure>
  );
}
