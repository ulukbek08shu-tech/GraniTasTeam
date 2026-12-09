import React from "react";
import { interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";

// Плоский стиль «Москва с нуля»: белые круглые головы, точки-глаза, румянец, плоские тела без контуров.
export type FExpr = "smile" | "happy" | "shock" | "sad" | "neutral" | "angry" | "think" | "cool";
export type FProps = { x: number; y: number; s?: number; body?: string; sleeve?: string; legs?: string; cap?: string | null; capText?: string;
  hair?: string | null; bun?: boolean; expr?: FExpr; armL?: number; armR?: number; hold?: "none" | "phone" | "hammer" | "tape" | "level" | "thumb"; bob?: number; jump?: number; shake?: number; flip?: boolean };

const INK = "#2a2a2e";
export const FlatPerson: React.FC<FProps> = (p) => {
  const f = useCurrentFrame();
  const s = p.s ?? 1;
  const blink = (f + Math.round(p.x)) % 80 < 4 ? 0.15 : 1;
  const bob = Math.sin(f / 7 + p.x) * (p.bob ?? 3);
  const jump = p.jump ? -Math.abs(Math.sin(f / 5)) * p.jump : 0;
  const shake = p.shake ? Math.sin(f * 2.4) * p.shake : 0;
  const body = p.body ?? "#5A86C8", sleeve = p.sleeve ?? body, legs = p.legs ?? "#2F3440";
  const e = p.expr ?? "neutral";
  const arm = (side: "L" | "R", ang: number) => {
    const sx = side === "L" ? 62 : 138;
    return (<g transform={`rotate(${ang} ${sx} 205)`}>
      <rect x={sx - 12} y={200} width={24} height={92} rx={12} fill={sleeve} />
      <circle cx={sx} cy={298} r={14} fill="#fff" stroke="#ddd" strokeWidth={2} />
      {side === "R" && p.hold === "phone" ? <g transform={`translate(${sx} 280)`}><rect x={-14} y={-26} width={28} height={50} rx={6} fill="#222" /><rect x={-10} y={-20} width={20} height={36} rx={3} fill="#79D2FF" /></g> : null}
      {side === "R" && p.hold === "hammer" ? <g transform={`translate(${sx} 298)`}><rect x={-5} y={-66} width={10} height={74} rx={3} fill="#A86B3C" /><rect x={-26} y={-86} width={52} height={24} rx={5} fill="#8D939C" /></g> : null}
      {side === "R" && p.hold === "tape" ? <g transform={`translate(${sx} 300)`}><rect x={-22} y={-20} width={44} height={40} rx={9} fill="#FFC531" /><circle r={7} fill="#333" /></g> : null}
      {side === "R" && p.hold === "level" ? <g transform={`translate(${sx} 300)`}><rect x={-10} y={-90} width={20} height={180} rx={4} fill="#F4C430" /><rect x={-6} y={-12} width={12} height={24} rx={6} fill="#7CE38B" /></g> : null}
      {side === "R" && p.hold === "thumb" ? <rect x={sx - 6} y={258} width={12} height={30} rx={6} fill="#fff" stroke="#ddd" strokeWidth={2} /> : null}
    </g>);
  };
  const face = () => {
    const ey = 118;
    const eyes = e === "happy" ? <g stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round"><path d={`M 70 ${ey} q 10 -10 20 0`} /><path d={`M 110 ${ey} q 10 -10 20 0`} /></g>
      : e === "cool" ? <g><rect x={62} y={ey - 10} width={32} height={18} rx={6} fill={INK} /><rect x={106} y={ey - 10} width={32} height={18} rx={6} fill={INK} /><rect x={92} y={ey - 6} width={16} height={4} fill={INK} /></g>
      : <g fill={INK}><ellipse cx={80} cy={ey} rx={e === "shock" ? 8 : 6} ry={(e === "shock" ? 9 : 7) * blink} /><ellipse cx={120} cy={ey} rx={e === "shock" ? 8 : 6} ry={(e === "shock" ? 9 : 7) * blink} /></g>;
    const by = e === "shock" ? 92 : 100;
    const brows = e === "angry" ? <g stroke={INK} strokeWidth={5} strokeLinecap="round"><line x1={68} y1={96} x2={90} y2={104} /><line x1={110} y1={104} x2={132} y2={96} /></g>
      : e === "sad" ? <g stroke={INK} strokeWidth={5} strokeLinecap="round"><line x1={68} y1={104} x2={90} y2={98} /><line x1={110} y1={98} x2={132} y2={104} /></g>
      : e === "think" ? <g stroke={INK} strokeWidth={5} strokeLinecap="round"><line x1={68} y1={by} x2={90} y2={by} /><line x1={110} y1={by - 6} x2={132} y2={by - 2} /></g>
      : <g stroke={INK} strokeWidth={4} strokeLinecap="round" opacity={e === "shock" ? 1 : 0.0}><line x1={70} y1={by} x2={90} y2={by - 4} /><line x1={110} y1={by - 4} x2={130} y2={by} /></g>;
    const mouth = e === "smile" || e === "happy" ? <path d="M 86 142 q 14 14 28 0" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      : e === "shock" ? <ellipse cx={100} cy={148} rx={9} ry={12} fill={INK} />
      : e === "sad" ? <path d="M 88 150 q 12 -10 24 0" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      : e === "angry" ? <line x1={88} y1={146} x2={112} y2={146} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      : <line x1={90} y1={146} x2={110} y2={146} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
    const cheeks = e === "smile" || e === "happy" ? <g fill="#F7A9B4" opacity={0.8}><circle cx={66} cy={136} r={9} /><circle cx={134} cy={136} r={9} /></g> : null;
    return <g>{cheeks}{eyes}{brows}{mouth}</g>;
  };
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, width: 200 * s, height: 420 * s, translate: `${-100 * s + shake}px ${-420 * s + bob + jump}px`, transform: p.flip ? "scaleX(-1)" : undefined }}>
      <svg viewBox="0 0 200 420" width={200 * s} height={420 * s} overflow="visible">
        <ellipse cx={100} cy={412} rx={70} ry={11} fill="rgba(0,0,0,0.28)" />
        <rect x={72} y={300} width={24} height={100} rx={6} fill={legs} /><rect x={104} y={300} width={24} height={100} rx={6} fill={legs} />
        <rect x={64} y={394} width={36} height={16} rx={8} fill="#3a3a3a" /><rect x={100} y={394} width={36} height={16} rx={8} fill="#3a3a3a" />
        {arm("L", p.armL ?? 8)}
        <rect x={56} y={190} width={88} height={125} rx={20} fill={body} />
        {arm("R", p.armR ?? -8)}
        <g transform={`rotate(${Math.sin(f / 10 + p.x) * 2.5} 100 180)`}>
          <circle cx={100} cy={118} r={62} fill="#fff" stroke="#e3e3e3" strokeWidth={3} />
          {p.cap ? <g><path d={`M 40 104 Q 46 52 100 50 Q 154 52 160 104 Z`} fill={p.cap} /><rect x={120} y={92} width={58} height={14} rx={7} fill={p.cap} />
            {p.capText ? <text x={100} y={92} textAnchor="middle" fontSize={28} fontWeight={900} fill="#fff" fontFamily="Unbounded">{p.capText}</text> : null}</g>
            : p.hair ? <path d="M 42 110 Q 44 52 100 52 Q 156 52 158 110 Q 140 82 100 84 Q 62 82 42 110 Z" fill={p.hair} /> : null}
          {p.bun ? <circle cx={100} cy={52} r={20} fill={p.hair ?? "#6b4a35"} /> : null}
          {face()}
        </g>
      </svg>
    </div>
  );
};

// ------------------------------------------------------------------ плашка «КУХНЯ · ДЕНЬ N»
export const DayBadge: React.FC<{ label: string; day: number }> = ({ label, day }) => {
  const f = useCurrentFrame(); const { fps, width } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 14 } });
  return (<div style={{ position: "absolute", top: 210, left: width / 2, translate: "-50% 0", scale: String(s), display: "flex", alignItems: "center", gap: 26,
    background: "#C9361F", border: "7px solid #fff", borderRadius: 999, padding: "16px 22px 16px 54px", boxShadow: "0 10px 26px rgba(0,0,0,.35)" }}>
    <span style={{ fontFamily: "FlatInter", fontWeight: 800, fontSize: 46, color: "#fff", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{label}</span>
    <span style={{ width: 88, height: 88, borderRadius: "50%", background: "#F7C948", color: "#C9361F", fontFamily: "FlatInter", fontWeight: 900, fontSize: 52,
      display: "flex", alignItems: "center", justifyContent: "center" }}>{day}</span>
  </div>);
};

// ------------------------------------------------------------------ облачко-реплика (субтитры в стиле примера)
export const SayBubble: React.FC<{ text: string; who?: string; y?: number; tail?: "left" | "right" | "none" }> = ({ text, who, y = 640, tail = "left" }) => {
  const f = useCurrentFrame(); const { fps, width } = useVideoConfig();
  const s = spring({ frame: f - 1, fps, config: { damping: 14, stiffness: 220 } });
  return (<div style={{ position: "absolute", top: y, left: width * 0.06, width: width * 0.88, scale: String(0.85 + 0.15 * s), opacity: s, background: "#fff", borderRadius: 40,
    padding: "34px 40px", boxShadow: "0 12px 30px rgba(0,0,0,.3)", fontFamily: "FlatInter", fontWeight: 800, fontSize: 52, lineHeight: 1.22, color: "#1e1e22", textAlign: "center" }}>
    {who ? <span>{who}: </span> : null}{who ? `«${text}»` : text}
    {tail !== "none" ? <div style={{ position: "absolute", bottom: -40, [tail]: 90, width: 0, height: 0, borderLeft: "26px solid transparent", borderRight: "26px solid transparent", borderTop: "44px solid #fff" } as any} /> : null}
  </div>);
};

// ------------------------------------------------------------------ процедурная трещина (растёт от точки, ветвится)
export const Crack: React.FC<{ x: number; y: number; ang: number; len: number; start: number; dur?: number; seed?: string; width?: number; branches?: number; wobble?: number }> = ({ x, y, ang, len, start, dur = 18, seed = "c", width = 9, branches = 3, wobble = 0.9 }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mk = (x0: number, y0: number, a0: number, L: number, sd: string, steps = 9) => {
    const pts = [[x0, y0]]; let cx = x0, cy = y0, a = a0;
    for (let i = 0; i < steps; i++) { a = a0 + (a - a0) * 0.5 + (random(`${sd}${i}`) - 0.5) * wobble; const st = L / steps; cx += Math.cos(a) * st; cy += Math.sin(a) * st; pts.push([cx, cy]); }
    return pts;
  };
  const main = mk(x, y, ang, len, seed);
  const toD = (pts: number[][]) => "M " + pts.map((q) => q.join(" ")).join(" L ");
  const len0 = len * 1.25;
  const br = new Array(branches).fill(0).map((_, i) => { const at = main[2 + i * 2] ?? main[main.length - 1]; return mk(at[0], at[1], ang + (i % 2 ? 0.9 : -0.9), len * 0.32, `${seed}b${i}`, 5); });
  return (<svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }} width={1} height={1}>
    <path d={toD(main)} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={width + 5} strokeDasharray={len0} strokeDashoffset={len0 * (1 - k)} transform="translate(2,2)" strokeLinejoin="miter" />
    <path d={toD(main)} fill="none" stroke="#141414" strokeWidth={width} strokeDasharray={len0} strokeDashoffset={len0 * (1 - k)} strokeLinejoin="miter" />
    {br.map((b, i) => { const kb = interpolate(f, [start + dur * (0.3 + i * 0.15), start + dur * (0.7 + i * 0.15)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const L = len * 0.4; return <path key={i} d={toD(b)} fill="none" stroke="#1a1a1a" strokeWidth={width * 0.55} strokeDasharray={L} strokeDashoffset={L * (1 - kb)} />; })}
  </svg>);
};

// ------------------------------------------------------------------ «напряжение»: светящееся пятно жёлтый→красный
export const Stress: React.FC<{ x: number; y: number; r: number; start: number; peak: number }> = ({ x, y, r, start, peak }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [start, peak], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pulse = 1 + 0.08 * Math.sin(f / 2.5) * k;
  const col = k < 0.5 ? "255,210,60" : "255,60,40";
  return <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", scale: String((0.4 + 0.6 * k) * pulse), opacity: k,
    background: `radial-gradient(circle, rgba(${col},0.95) 0%, rgba(${col},0.55) 35%, rgba(${col},0) 70%)`, mixBlendMode: "screen" }} />;
};
