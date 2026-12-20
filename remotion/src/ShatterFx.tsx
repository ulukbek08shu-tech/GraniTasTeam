import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// «Disintegration / Rebuild» — переход к следующей теме: кадр рассыпается на осколки слева направо (энергетический фронт),
// затем следующий кадр собирается из осколков. a / b — стоп-кадры начала и конца перехода (montage.py вырезает их из cut.mp4);
// b = null → только рассыпание (под ним — то, что идёт следующим слоем), a = null → только сборка.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const COLS = 14, ROWS = 25;

export const Shatter: React.FC<{ a?: string | null; b?: string | null; durF: number; cam: number; origin: string; glow?: string }> = ({ a, b, durF, cam, origin, glow = "#F2D27A" }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, D = durF / fps;
  const tw = W / COLS, th = H / ROWS;
  const half = b && a ? D * 0.46 : D;                 // время на рассыпание
  const sweep = half * 0.45, fly = half * 0.55;
  const tiles: React.ReactNode[] = [];
  const front = interpolate(t, [0, sweep + 0.05], [-0.1, 1.1], clamp);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const id = r * COLS + c, x = c * tw, y = r * th;
    const bg = (src: string) => ({ backgroundImage: `url(${staticFile(src)})`, backgroundSize: `${W}px ${H}px`, backgroundPosition: `${-x}px ${-y}px` });
    if (a) {
      const d0 = (c / COLS) * sweep + rnd(id) * 0.06;
      const p = interpolate(t, [d0, d0 + fly], [0, 1], clamp);
      if (p < 1) {
        const e = p * p;
        const dx = (260 + rnd(id + 1) * 520) * e, dy = (-260 + rnd(id + 2) * 330) * e - 120 * Math.sin(p * Math.PI) * rnd(id + 7);
        tiles.push(<div key={`a${id}`} style={{ position: "absolute", left: x, top: y, width: tw + 0.6, height: th + 0.6, ...bg(a),
          transform: `translate(${dx}px, ${dy}px) rotate(${(rnd(id + 3) - 0.5) * 220 * e}deg) scale(${1 - 0.65 * e})`, opacity: 1 - p * p,
          boxShadow: p > 0.02 ? `0 0 ${10 * (1 - p)}px ${glow}` : undefined }} />);
      }
    }
    if (b) {
      const s1 = (a ? half * 0.58 : 0) + (c / COLS) * (D - (a ? half * 0.58 : 0)) * 0.42 + rnd(id + 11) * 0.05;
      const s2 = Math.min(D - 0.02, s1 + (D - (a ? half * 0.58 : 0)) * 0.42);
      const q = interpolate(t, [s1, s2], [0, 1], clamp);
      if (q > 0) {
        const e = (1 - q) * (1 - q);
        const dx = -(240 + rnd(id + 4) * 480) * e, dy = (-200 + rnd(id + 5) * 300) * e;
        tiles.push(<div key={`b${id}`} style={{ position: "absolute", left: x, top: y, width: tw + 0.6, height: th + 0.6, ...bg(b),
          transform: `translate(${dx}px, ${dy}px) rotate(${(rnd(id + 6) - 0.5) * 200 * e}deg) scale(${1 - 0.6 * e})`, opacity: Math.min(1, q * 1.6),
          boxShadow: q < 0.98 ? `0 0 ${8 * e}px ${glow}` : undefined }} />);
      }
    }
  }
  // пылинки на фронте рассыпания
  const dust = a ? new Array(70).fill(0).map((_, i) => {
    const born = rnd(i) * sweep, age = t - born;
    if (age < 0 || age > 0.6) return null;
    const x0 = (born / sweep) * W, y0 = rnd(i + 1) * H;
    const x = x0 + age * (300 + rnd(i + 2) * 600), y = y0 - age * (80 + rnd(i + 3) * 200);
    return <circle key={i} cx={x} cy={y} r={1.5 + rnd(i + 4) * 3} fill={i % 3 ? glow : "#fff"} opacity={1 - age / 0.6} />;
  }) : null;
  return (
    <AbsoluteFill>
      {b ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #1b1a17 0%, #0b0b0c 75%)" }} /> : null}
      <AbsoluteFill style={{ scale: String(cam), transformOrigin: origin }}>{tiles}</AbsoluteFill>
      {a && front > -0.05 && front < 1.05 ? (
        <div style={{ position: "absolute", top: 0, bottom: 0, left: front * W - 60, width: 120,
          background: `linear-gradient(90deg, transparent, ${glow}55, #ffffffaa, ${glow}55, transparent)`, filter: "blur(10px)", mixBlendMode: "screen" }} />
      ) : null}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>{dust}</svg>
    </AbsoluteFill>
  );
};
