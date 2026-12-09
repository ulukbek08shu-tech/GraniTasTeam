import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

// ------------------------------------------------------------------ мультяшный персонаж (SVG, плоский стиль, жирный контур)
export type Expr = "happy" | "joy" | "shock" | "sad" | "neutral" | "cool" | "think";
export type Item = "none" | "hammer" | "phone" | "tape" | "magnifier" | "thumb";
export type PersonProps = {
  x: number; y: number; scale?: number; flip?: boolean;
  skin?: string; shirt?: string; pants?: string; hair?: string; cap?: string | null; capText?: string;
  expr?: Expr; armL?: number; armR?: number; item?: Item; bob?: number; jump?: number; shake?: number; glasses?: boolean; headphones?: boolean;
};
const OL = "#1b1b1f"; const SW = 6;

export const Person: React.FC<PersonProps> = (p) => {
  const f = useCurrentFrame();
  const s = (p.scale ?? 1);
  const blink = (f % 74) < 4 ? 0.12 : 1;
  const bob = Math.sin(f / 6) * (p.bob ?? 4);
  const jump = p.jump ? -Math.abs(Math.sin(f / 5)) * p.jump : 0;
  const shake = p.shake ? Math.sin(f * 2.3) * p.shake : 0;
  const skin = p.skin ?? "#F1C09A", shirt = p.shirt ?? "#3B7DD8", pants = p.pants ?? "#2C3550", hair = p.hair ?? "#3A2A1E";
  const e = p.expr ?? "neutral";
  const arm = (side: "L" | "R", ang: number) => {
    const sx = side === "L" ? 52 : 148;
    return (
      <g transform={`rotate(${ang} ${sx} 190)`}>
        <rect x={sx - 13} y={185} width={26} height={105} rx={13} fill={shirt} stroke={OL} strokeWidth={SW} />
        <circle cx={sx} cy={295} r={16} fill={skin} stroke={OL} strokeWidth={SW} />
        {side === "R" && p.item === "hammer" ? (
          <g transform={`translate(${sx} 295)`}><rect x={-6} y={-70} width={12} height={80} rx={4} fill="#A66B3A" stroke={OL} strokeWidth={5} />
            <rect x={-30} y={-92} width={60} height={28} rx={6} fill="#8C929C" stroke={OL} strokeWidth={5} /></g>
        ) : null}
        {side === "R" && p.item === "phone" ? (
          <g transform={`translate(${sx - 2} 270)`}><rect x={-16} y={-30} width={32} height={58} rx={7} fill="#222" stroke={OL} strokeWidth={4} />
            <rect x={-11} y={-23} width={22} height={40} rx={3} fill="#6FD3FF" /></g>
        ) : null}
        {side === "R" && p.item === "tape" ? (
          <g transform={`translate(${sx} 300)`}><rect x={-24} y={-22} width={48} height={44} rx={10} fill="#FFC531" stroke={OL} strokeWidth={5} />
            <circle cx={0} cy={0} r={8} fill="#333" /></g>
        ) : null}
        {side === "R" && p.item === "magnifier" ? (
          <g transform={`translate(${sx} 300)`}><rect x={-5} y={0} width={10} height={50} rx={4} fill="#5A3B22" stroke={OL} strokeWidth={4} />
            <circle cx={0} cy={-28} r={30} fill="#BFE9FF88" stroke={OL} strokeWidth={7} /></g>
        ) : null}
        {side === "R" && p.item === "thumb" ? (
          <g transform={`translate(${sx} 295)`}><rect x={-7} y={-42} width={14} height={34} rx={7} fill={skin} stroke={OL} strokeWidth={5} /></g>
        ) : null}
      </g>
    );
  };
  const eyes = () => {
    if (e === "happy" || e === "joy") return (<g fill="none" stroke={OL} strokeWidth={7} strokeLinecap="round">
      <path d="M 66 108 Q 78 92 90 108" /><path d="M 110 108 Q 122 92 134 108" /></g>);
    if (e === "cool") return (<g><rect x={58} y={92} width={38} height={22} rx={8} fill="#111" /><rect x={104} y={92} width={38} height={22} rx={8} fill="#111" />
      <rect x={94} y={98} width={12} height={5} fill="#111" /></g>);
    const big = e === "shock" ? 1.45 : 1;
    return (<g>
      <ellipse cx={78} cy={104} rx={11 * big} ry={13 * big * blink} fill="#fff" stroke={OL} strokeWidth={4} />
      <ellipse cx={122} cy={104} rx={11 * big} ry={13 * big * blink} fill="#fff" stroke={OL} strokeWidth={4} />
      <circle cx={e === "think" ? 82 : 79} cy={e === "think" ? 99 : 106} r={e === "shock" ? 3.5 : 5.5} fill={OL} opacity={blink > 0.5 ? 1 : 0} />
      <circle cx={e === "think" ? 126 : 123} cy={e === "think" ? 99 : 106} r={e === "shock" ? 3.5 : 5.5} fill={OL} opacity={blink > 0.5 ? 1 : 0} />
    </g>);
  };
  const brows = () => {
    const y = e === "shock" ? 74 : e === "sad" ? 86 : 84;
    const tilt = e === "sad" ? 8 : e === "think" ? -6 : 0;
    return (<g stroke={OL} strokeWidth={6} strokeLinecap="round">
      <line x1={64} y1={y + tilt} x2={90} y2={y} /><line x1={110} y1={y} x2={136} y2={y + tilt} /></g>);
  };
  const mouth = () => {
    if (e === "happy") return <path d="M 78 135 Q 100 156 122 135" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />;
    if (e === "joy" || e === "cool") return <path d="M 74 130 Q 100 172 126 130 Z" fill="#7A1E1E" stroke={OL} strokeWidth={5} />;
    if (e === "shock") return <ellipse cx={100} cy={145} rx={13} ry={18} fill="#7A1E1E" stroke={OL} strokeWidth={5} />;
    if (e === "sad") return <path d="M 80 148 Q 100 132 120 148" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />;
    if (e === "think") return <line x1={86} y1={142} x2={112} y2={138} stroke={OL} strokeWidth={6} strokeLinecap="round" />;
    return <line x1={84} y1={140} x2={116} y2={140} stroke={OL} strokeWidth={6} strokeLinecap="round" />;
  };
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, width: 200 * s, height: 420 * s, translate: `${-100 * s + shake}px ${-420 * s + bob * 0.4 + jump}px`,
      transform: p.flip ? "scaleX(-1)" : undefined }}>
      <svg viewBox="0 0 200 420" width={200 * s} height={420 * s} overflow="visible">
        <ellipse cx={100} cy={410} rx={78} ry={14} fill="rgba(0,0,0,0.35)" />
        {/* ноги */}
        <rect x={68} y={300} width={28} height={95} rx={10} fill={pants} stroke={OL} strokeWidth={SW} />
        <rect x={104} y={300} width={28} height={95} rx={10} fill={pants} stroke={OL} strokeWidth={SW} />
        <ellipse cx={80} cy={402} rx={24} ry={12} fill="#222" stroke={OL} strokeWidth={4} />
        <ellipse cx={120} cy={402} rx={24} ry={12} fill="#222" stroke={OL} strokeWidth={4} />
        {arm("L", p.armL ?? 10)}
        {/* тело */}
        <rect x={48} y={168} width={104} height={145} rx={30} fill={shirt} stroke={OL} strokeWidth={SW} />
        {arm("R", p.armR ?? -10)}
        {/* голова */}
        <g transform={`rotate(${Math.sin(f / 9) * 3} 100 150)`}>
          <rect x={86} y={150} width={28} height={26} fill={skin} stroke={OL} strokeWidth={5} />
          <circle cx={100} cy={110} r={62} fill={skin} stroke={OL} strokeWidth={SW} />
          {p.cap ? (<g><path d="M 40 92 Q 100 20 160 92 Z" fill={p.cap} stroke={OL} strokeWidth={SW} />
            <path d="M 140 90 L 186 98 L 140 104 Z" fill={p.cap} stroke={OL} strokeWidth={5} />
            {p.capText ? <text x={100} y={80} textAnchor="middle" fontSize={30} fontWeight={900} fill="#fff" fontFamily="Unbounded">{p.capText}</text> : null}</g>)
            : <path d="M 42 100 Q 48 40 100 42 Q 158 40 160 100 Q 140 70 100 72 Q 64 70 42 100 Z" fill={hair} stroke={OL} strokeWidth={SW} />}
          {eyes()}{brows()}{mouth()}
          {e === "shock" ? <path d="M 160 70 q 10 18 0 26 q -10 -8 0 -26 Z" fill="#7CCBFF" stroke={OL} strokeWidth={3} /> : null}
          {p.headphones ? (<g><path d="M 38 110 Q 40 30 100 30 Q 160 30 162 110" fill="none" stroke="#222" strokeWidth={12} />
            <rect x={26} y={96} width={26} height={40} rx={10} fill="#E8483F" stroke={OL} strokeWidth={4} />
            <rect x={148} y={96} width={26} height={40} rx={10} fill="#E8483F" stroke={OL} strokeWidth={4} /></g>) : null}
        </g>
      </svg>
    </div>
  );
};

// ------------------------------------------------------------------ мультяшные объекты
export const Bubble: React.FC<{ x: number; y: number; text: string; delay?: number; w?: number }> = ({ x, y, text, delay = 0, w = 420 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: f - delay, fps, config: { damping: 10, stiffness: 200 } });
  return (<div style={{ position: "absolute", left: x, top: y, width: w, translate: "-50% -100%", scale: String(s), padding: "22px 28px", background: "#fff",
    border: `${SW}px solid ${OL}`, borderRadius: 40, fontFamily: "Unbounded", fontWeight: 700, fontSize: 40, color: OL, textAlign: "center", lineHeight: 1.15 }}>
    {text}<div style={{ position: "absolute", left: "30%", bottom: -34, width: 0, height: 0, borderLeft: "18px solid transparent", borderRight: "18px solid transparent", borderTop: `34px solid ${OL}` }} />
  </div>);
};

export const PriceTag: React.FC<{ x: number; y: number; text: string }> = ({ x, y, text }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: f - 6, fps, config: { damping: 6, stiffness: 160 } });
  return (<div style={{ position: "absolute", left: x, top: y, transformOrigin: "50% 0", rotate: `${Math.sin(f / 7) * 9}deg`, scale: String(s) }}>
    <div style={{ width: 4, height: 90, background: OL, margin: "0 auto" }} />
    <div style={{ padding: "26px 40px", background: "#FFD23F", border: `${SW}px solid ${OL}`, borderRadius: 22, fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900,
      fontSize: 120, color: "#D9131C", lineHeight: 1 }}>{text}</div>
  </div>);
};

export const Calendar: React.FC<{ x: number; y: number; from: number; to: number; durF: number }> = ({ x, y, from, to, durF }) => {
  const f = useCurrentFrame();
  const d = Math.round(interpolate(f, [4, durF - 6], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (<div style={{ position: "absolute", left: x, top: y, translate: "-50% -50%", width: 360, background: "#fff", border: `${SW + 2}px solid ${OL}`, borderRadius: 30, overflow: "hidden",
    rotate: `${Math.sin(f / 3) * 2}deg`, boxShadow: "0 20px 40px rgba(0,0,0,.4)" }}>
    <div style={{ background: "#D9131C", color: "#fff", fontFamily: "Unbounded", fontWeight: 700, fontSize: 44, textAlign: "center", padding: 14, borderBottom: `${SW}px solid ${OL}` }}>ДЕНЬ</div>
    <div style={{ fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: 220, textAlign: "center", color: OL, lineHeight: 1.05 }}>{d}</div>
  </div>);
};

export const Lightning: React.FC<{ x: number; y: number; len?: number; delay?: number; rot?: number; color?: string }> = ({ x, y, len = 260, delay = 0, rot = 0, color = "#111" }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [delay, delay + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pts = [[0, 0], [len * 0.2, -22], [len * 0.35, 14], [len * 0.55, -18], [len * 0.72, 10], [len, -12]];
  const d = "M " + pts.map((q) => q.join(" ")).join(" L ");
  return (<svg style={{ position: "absolute", left: x, top: y - 40, overflow: "visible" }} width={len} height={80}>
    <g transform={`rotate(${rot})`}><path d={d} fill="none" stroke={color} strokeWidth={10} strokeDasharray={len * 1.4} strokeDashoffset={len * 1.4 * (1 - k)} strokeLinejoin="miter" /></g>
  </svg>);
};
