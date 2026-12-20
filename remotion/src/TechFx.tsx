import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Технические вставки для экспертных роликов: Macro Zoom (интерфейс макросъёмки поверх наезда в текстуру),
// Material Scanner (3D-блок: лазер делит обычный рендер и «рентген»), Interior Transformation (было → стало цифровой волной),
// Dimension Control (чертёжные размерные линии на кромке).
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WIDE = "'Unbounded', MontageInter, sans-serif";
const MONO = "'PT Mono', ui-monospace, monospace";
const CYAN = "#5CE1FF";

// ------------------------------------------------------------------ Macro Zoom
export const MacroHud: React.FC<{ durF: number; label?: string; zoom?: number; video?: string; vin?: number }> = ({ durF, label = "ТЕКСТУРА · МРАМОР", zoom = 3.2, video, vin = 0 }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, D = durF / fps;
  const k = interpolate(t, [0, D * 0.85], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const appear = interpolate(t, [0, 0.25], [0, 1], clamp), leave = interpolate(t, [D - 0.2, D], [1, 0], clamp);
  const op = appear * leave;
  // «охота» фокуса: размыто → резко, вторая подстройка в конце наезда
  const blur = interpolate(t, [0, 0.12, 0.5, D * 0.72, D * 0.8, D * 0.9], [0, 7, 0, 0, 3, 0], clamp);
  const box = W * (0.78 - 0.4 * k), cx = W / 2, cy = H * 0.46;
  const br = 46, th = 6;
  const corner = (sx: number, sy: number) => (
    <div style={{ position: "absolute", left: cx + sx * box / 2 - (sx > 0 ? br : 0), top: cy + sy * box / 2 - (sy > 0 ? br : 0), width: br, height: br,
      borderLeft: sx < 0 ? `${th}px solid #fff` : undefined, borderRight: sx > 0 ? `${th}px solid #fff` : undefined,
      borderTop: sy < 0 ? `${th}px solid #fff` : undefined, borderBottom: sy > 0 ? `${th}px solid #fff` : undefined, filter: "drop-shadow(0 0 6px rgba(0,0,0,0.6))" }} />
  );
  const z = 1 + (zoom - 1) * k;
  const R = W * 0.13;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      {video ? <OffthreadVideo src={staticFile(video)} startFrom={Math.round(vin * fps)} muted
        style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", filter: blur > 0.05 ? `blur(${blur}px)` : undefined, transform: "scale(1.02)" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, transparent 45%, rgba(0,0,0,0.55) 100%)" }} />
      {corner(-1, -1)}{corner(1, -1)}{corner(-1, 1)}{corner(1, 1)}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 4px rgba(0,0,0,0.7))" }}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={3} />
        {new Array(60).fill(0).map((_, i) => {
          const a = (i / 60) * Math.PI * 2 + t * 0.9, l = i % 5 ? 10 : 22;
          return <line key={i} x1={cx + Math.cos(a) * (R + 8)} y1={cy + Math.sin(a) * (R + 8)} x2={cx + Math.cos(a) * (R + 8 + l)} y2={cy + Math.sin(a) * (R + 8 + l)}
            stroke="#fff" strokeWidth={i % 5 ? 2 : 3} opacity={0.75} />;
        })}
        <line x1={cx - 26} y1={cy} x2={cx + 26} y2={cy} stroke="#F2D27A" strokeWidth={3} />
        <line x1={cx} y1={cy - 26} x2={cx} y2={cy + 26} stroke="#F2D27A" strokeWidth={3} />
      </svg>
      <div style={{ position: "absolute", left: W * 0.06, top: H * 0.12, display: "flex", alignItems: "center", gap: 14, fontFamily: WIDE, fontWeight: 800, fontSize: 34, color: "#fff",
        textShadow: "0 2px 10px rgba(0,0,0,0.7)" }}>
        <span style={{ width: 18, height: 18, borderRadius: 99, background: "#E5383B", opacity: 0.5 + 0.5 * Math.abs(Math.sin(t * 5)) }} />МАКРО
      </div>
      <div style={{ position: "absolute", right: W * 0.06, top: H * 0.12, fontFamily: MONO, fontWeight: 700, fontSize: 40, color: "#F2D27A", textShadow: "0 2px 10px rgba(0,0,0,0.7)" }}>
        ×{z.toFixed(1)}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: cy + box / 2 + 30, textAlign: "center", fontFamily: WIDE, fontWeight: 800, fontSize: 30, color: "#fff",
        letterSpacing: "0.12em", textShadow: "0 2px 12px rgba(0,0,0,0.8)", opacity: interpolate(t, [0.4, 0.7], [0, 1], clamp) }}>{label}</div>
      {/* шкала фокуса снизу */}
      <div style={{ position: "absolute", left: W * 0.2, width: W * 0.6, top: H * 0.665, height: 4, background: "rgba(255,255,255,0.35)", borderRadius: 2 }}>
        <div style={{ position: "absolute", left: `${k * 100}%`, top: -10, width: 4, height: 24, background: "#F2D27A", boxShadow: "0 0 10px #F2D27A" }} />
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Material Scanner
export type ScanMeta = { frames: number; res: number; pts: Record<string, [number, number][]> };
const SLOTS: [number, number][] = [[1, -170], [-1, -190], [-1, 150]];   // сторона и сдвиг подписи по вертикали для 1-й, 2-й, 3-й выноски
export const MaterialScanner: React.FC<{ durF: number; dir: string; meta: ScanMeta; title?: string; callouts?: { key: string; text: string; t: number }[] }> = ({ durF, dir, meta, title = "ТРАВЕРТИН", callouts = [] }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, D = durF / fps;
  const fi = Math.max(0, Math.min(meta.frames - 1, Math.floor((f / durF) * meta.frames)));
  const pad = String(fi).padStart(4, "0");
  const S = W * 1.02, top = H * 0.24, left = (W - S) / 2;
  // лазер: сверху вниз, обратно, снова вниз; выше линии — «рентген», ниже — камень (и наоборот на обратном ходе)
  const cyc = (t * 0.85) % 2, down = cyc < 1, u = down ? cyc : 2 - cyc;
  const scanY = top + S * (0.16 + 0.68 * Easing.inOut(Easing.sin)(u));
  const xr = (y0: number, y1: number) => ({ clipPath: `inset(${Math.max(0, y0 - top)}px 0 ${Math.max(0, top + S - y1)}px 0)` });
  const above = down ? [top, scanY] : [scanY, top + S];
  const appear = interpolate(t, [0, 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const leave = interpolate(t, [D - 0.25, D], [1, 0], clamp);
  const pct = Math.min(100, Math.round((t / (D * 0.92)) * 100));
  return (
    <AbsoluteFill style={{ opacity: leave }}>
      {/* лаборатория: тёмный градиент, сетка в перспективе */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #10222a 0%, #070d10 65%, #030506 100%)" }} />
      <AbsoluteFill style={{ perspective: 900, perspectiveOrigin: "50% 40%" }}>
        <div style={{ position: "absolute", left: -W, width: W * 3, top: H * 0.6, height: H, transform: "rotateX(72deg)", transformOrigin: "50% 0%",
          backgroundImage: `linear-gradient(${CYAN}33 2px, transparent 2px), linear-gradient(90deg, ${CYAN}33 2px, transparent 2px)`, backgroundSize: "90px 90px",
          backgroundPosition: `0 ${t * 40}px`, WebkitMaskImage: "linear-gradient(#000, transparent 70%)", maskImage: "linear-gradient(#000, transparent 70%)" }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left, top, width: S, height: S, transform: `scale(${0.8 + 0.2 * appear})`, opacity: appear }}>
        <div style={{ position: "absolute", inset: 0, ...(down ? xr(scanY, top + S) : xr(top, scanY)) }}>
          <Img src={staticFile(`${dir}/beauty/${pad}.png`)} style={{ position: "absolute", inset: 0, width: S, height: S }} />
        </div>
        <div style={{ position: "absolute", inset: 0, ...xr(above[0], above[1]) }}>
          <Img src={staticFile(`${dir}/xray/${pad}.png`)} style={{ position: "absolute", inset: 0, width: S, height: S }} />
        </div>
      </div>
      {/* лазерная линия */}
      <div style={{ position: "absolute", left: W * 0.04, right: W * 0.04, top: scanY - 2, height: 4, background: CYAN, boxShadow: `0 0 18px ${CYAN}, 0 0 50px ${CYAN}`, opacity: appear }} />
      <div style={{ position: "absolute", left: W * 0.04, right: W * 0.04, top: down ? scanY - 120 : scanY, height: 120, opacity: 0.35 * appear,
        background: `linear-gradient(${down ? "transparent" : CYAN + "88"}, ${down ? CYAN + "88" : "transparent"})` }} />
      {/* выноски к точкам на камне */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {callouts.map((c, i) => {
          const p = meta.pts[c.key]?.[fi]; if (!p) return null;
          const k = interpolate(t, [c.t, c.t + 0.3], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          if (k <= 0) return null;
          const x = left + p[0] * S, y = top + p[1] * S;
          const [side, dy] = SLOTS[i % SLOTS.length], lx = side > 0 ? W * 0.93 : W * 0.07, ly = y + dy;
          const mx = x + (lx - x) * 0.45;
          return (
            <g key={i} opacity={k}>
              <circle cx={x} cy={y} r={14 + 6 * Math.sin(t * 6)} fill="none" stroke={CYAN} strokeWidth={3} />
              <circle cx={x} cy={y} r={5} fill={CYAN} />
              <polyline points={`${x},${y} ${mx},${ly} ${x + (lx - x) * k},${ly}`} fill="none" stroke={CYAN} strokeWidth={3} />
            </g>
          );
        })}
      </svg>
      {callouts.map((c, i) => {
        const p = meta.pts[c.key]?.[fi]; if (!p) return null;
        const k = interpolate(t, [c.t + 0.15, c.t + 0.4], [0, 1], clamp);
        if (k <= 0) return null;
        const y = top + p[1] * S, [side, dy] = SLOTS[i % SLOTS.length], ly = y + dy;
        return <div key={i} style={{ position: "absolute", top: ly - 58, [side > 0 ? "right" : "left"]: W * 0.07, opacity: k, textAlign: side > 0 ? "right" : "left",
          fontFamily: WIDE, fontWeight: 900, fontSize: 38, color: "#fff", textShadow: `0 0 16px ${CYAN}88` }}>{c.text}</div>;
      })}
      {/* шапка сканера */}
      <div style={{ position: "absolute", left: W * 0.07, right: W * 0.07, top: H * 0.1, display: "flex", justifyContent: "space-between", alignItems: "flex-end", opacity: appear }}>
        <div>
          <div style={{ fontFamily: MONO, fontSize: 26, color: CYAN, letterSpacing: "0.2em" }}>MATERIAL SCAN</div>
          <div style={{ fontFamily: WIDE, fontWeight: 900, fontSize: 64, color: "#fff", lineHeight: 1.05 }}>{title}</div>
        </div>
        <div style={{ fontFamily: MONO, fontSize: 44, color: CYAN }}>{pct}%</div>
      </div>
      <div style={{ position: "absolute", left: W * 0.07, right: W * 0.07, top: H * 0.205, height: 6, background: "rgba(92,225,255,0.2)", borderRadius: 3, opacity: appear }}>
        <div style={{ width: `${pct}%`, height: "100%", background: CYAN, borderRadius: 3, boxShadow: `0 0 12px ${CYAN}` }} />
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Interior Transformation
export type TransformPair = { before: string; after: string; bIn?: number; aIn?: number; t: number; d: number; label: string };
export const InteriorTransform: React.FC<{ durF: number; dir: string; pairs: TransformPair[] }> = ({ durF, dir, pairs }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const cur = pairs.reduce((acc, p, i) => (t >= p.t ? i : acc), 0);
  const p = pairs[cur];
  const lt = t - p.t;
  // волна превращения: фронт идёт из нижнего левого угла в верхний правый; за фронтом — «стало»
  const w = interpolate(lt, [p.d * 0.3, p.d * 0.78], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const nl = Math.hypot(1, 1.5), n = [1 / nl, -1.5 / nl], dv = [-n[1], n[0]];
  const span = W * n[0] + H * -n[1];                      // проекция диагонали кадра на направление движения
  const off = -60 + w * (span + 160);
  const C = [n[0] * off, H + n[1] * off], L = 4000;
  const poly = `polygon(${[[C[0] + dv[0] * L, C[1] + dv[1] * L], [C[0] - dv[0] * L, C[1] - dv[1] * L], [C[0] - dv[0] * L - n[0] * L, C[1] - dv[1] * L - n[1] * L],
    [C[0] + dv[0] * L - n[0] * L, C[1] + dv[1] * L - n[1] * L]].map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
  const pk = spring({ frame: f - Math.round(p.t * fps), fps, config: { damping: 14, stiffness: 160 } });
  const done = interpolate(lt, [p.d * 0.78, p.d * 0.9], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <OffthreadVideo key={`b${cur}`} src={staticFile(`${dir}/${p.before}`)} startFrom={Math.round((p.bIn ?? 0) * fps)} muted
        style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", filter: `saturate(0.55) brightness(0.85) contrast(1.05)` }} />
      <div style={{ position: "absolute", inset: 0, clipPath: poly }}>
        <OffthreadVideo key={`a${cur}`} src={staticFile(`${dir}/${p.after}`)} startFrom={Math.round((p.aIn ?? 0) * fps)} muted
          style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", transform: `scale(${1.06 - 0.06 * w})` }} />
      </div>
      {/* светящийся фронт + цифровые «пиксели» перед ним */}
      {w > 0 && w < 1 ? (
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <defs><filter id="gl"><feGaussianBlur stdDeviation="8" /></filter></defs>
          <line x1={C[0] - dv[0] * L} y1={C[1] - dv[1] * L} x2={C[0] + dv[0] * L} y2={C[1] + dv[1] * L} stroke="#F2D27A" strokeWidth={24} filter="url(#gl)" opacity={0.9} />
          <line x1={C[0] - dv[0] * L} y1={C[1] - dv[1] * L} x2={C[0] + dv[0] * L} y2={C[1] + dv[1] * L} stroke="#fff" strokeWidth={5} />
          {new Array(50).fill(0).map((_, i) => {
            const along = (rnd(i) - 0.5) * 2600, dist = rnd(i + 3) * 170 * (0.4 + rnd(Math.floor(f / 2) * 0.13 + i));
            const x = C[0] + dv[0] * along + n[0] * dist, y = C[1] + dv[1] * along + n[1] * dist;
            const sz = 6 + rnd(i + 5) * 16;
            return <rect key={i} x={x} y={y} width={sz} height={sz} fill={i % 2 ? "#F2D27A" : "#fff"} opacity={0.25 + 0.6 * rnd(i + f)} />;
          })}
        </svg>
      ) : null}
      {/* подпись: БЫЛО → СТАЛО и название места */}
      <div style={{ position: "absolute", left: W * 0.06, top: H * 0.115, transform: `scale(${pk})`, transformOrigin: "0 0" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 14, background: "rgba(10,10,12,0.72)", backdropFilter: "blur(8px)", borderRadius: 18,
          padding: "14px 24px", border: "1px solid rgba(255,255,255,0.2)" }}>
          <span style={{ fontFamily: WIDE, fontWeight: 800, fontSize: 30, color: done > 0.5 ? "rgba(255,255,255,0.45)" : "#fff" }}>БЫЛО</span>
          <span style={{ fontFamily: WIDE, fontWeight: 800, fontSize: 30, color: "#F2D27A" }}>→</span>
          <span style={{ fontFamily: WIDE, fontWeight: 800, fontSize: 30, color: done > 0.5 ? "#F2D27A" : "rgba(255,255,255,0.45)" }}>СТАЛО</span>
        </div>
        <div style={{ fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: W * 0.16, lineHeight: 1, color: "#fff", marginTop: 12, textTransform: "uppercase",
          transform: "scaleY(1.15)", transformOrigin: "0 0", textShadow: "0 8px 30px rgba(0,0,0,0.6)" }}>{p.label}</div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Dimension Control
export type DimLine = { x1: number; y1: number; x2: number; y2: number; text: string; t: number; off?: number };
export const DimensionControl: React.FC<{ durF: number; src: string; dims: DimLine[]; edge?: number[][]; edgeT?: number; title?: string; sub?: string }> = ({ durF, src, dims, edge = [], edgeT = 0.2, title = "КРОМКА", sub }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, D = durF / fps;
  const push = interpolate(t, [0, D], [1.0, 1.08]);
  const appear = interpolate(t, [0, 0.25], [0, 1], clamp), leave = interpolate(t, [D - 0.22, D], [1, 0], clamp);
  const BLUE = "#7FD3FF";
  const P = (x: number, y: number) => [W / 2 + (x * W - W / 2) * push, H * 0.5 + (y * H - H * 0.5) * push];
  const ek = interpolate(t, [edgeT, edgeT + 0.6], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const edgePts = edge.map(([x, y]) => P(x, y));
  let elen = 0; for (let i = 1; i < edgePts.length; i++) elen += Math.hypot(edgePts[i][0] - edgePts[i - 1][0], edgePts[i][1] - edgePts[i - 1][1]);
  return (
    <AbsoluteFill style={{ opacity: leave }}>
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <Img src={staticFile(src)} style={{ width: W, height: H, objectFit: "cover", filter: `saturate(${1 - 0.35 * appear}) brightness(${1 - 0.18 * appear})` }} />
      </AbsoluteFill>
      {/* чертёжная сетка */}
      <AbsoluteFill style={{ opacity: 0.22 * appear, backgroundImage: `linear-gradient(${BLUE}55 1px, transparent 1px), linear-gradient(90deg, ${BLUE}55 1px, transparent 1px)`,
        backgroundSize: "54px 54px" }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fff" /></marker>
          <filter id="gl2"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        {edgePts.length > 1 ? (
          <>
            <polyline points={edgePts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#F2D27A" strokeWidth={16} filter="url(#gl2)" opacity={0.8}
              strokeDasharray={elen} strokeDashoffset={elen * (1 - ek)} />
            <polyline points={edgePts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#F2D27A" strokeWidth={6} strokeLinecap="round"
              strokeDasharray={elen} strokeDashoffset={elen * (1 - ek)} />
          </>
        ) : null}
        {dims.map((d, i) => {
          const k = interpolate(t, [d.t, d.t + 0.45], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          if (k <= 0) return null;
          const [ax, ay] = P(d.x1, d.y1), [bx, by] = P(d.x2, d.y2);
          const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
          const o = d.off ?? 70;
          const a2 = [ax + nx * o, ay + ny * o], b2 = [bx + nx * o, by + ny * o];
          const mx = (a2[0] + b2[0]) / 2, my = (a2[1] + b2[1]) / 2;
          const ex = a2[0] + (b2[0] - a2[0]) * k, ey = a2[1] + (b2[1] - a2[1]) * k;
          return (
            <g key={i}>
              <line x1={ax} y1={ay} x2={a2[0] + nx * 18} y2={a2[1] + ny * 18} stroke={BLUE} strokeWidth={3} opacity={k} />
              <line x1={bx} y1={by} x2={b2[0] + nx * 18} y2={b2[1] + ny * 18} stroke={BLUE} strokeWidth={3} opacity={k} />
              <line x1={a2[0]} y1={a2[1]} x2={ex} y2={ey} stroke="#fff" strokeWidth={4} markerStart="url(#ar)" markerEnd={k > 0.95 ? "url(#ar)" : undefined} />
              <circle cx={ax} cy={ay} r={8} fill={BLUE} opacity={k} /><circle cx={bx} cy={by} r={8} fill={BLUE} opacity={k} />
              <g opacity={interpolate(k, [0.6, 1], [0, 1], clamp)} transform={`translate(${mx + nx * 46}, ${my + ny * 46})`}>
                <rect x={-(d.text.length * 13 + 26)} y={-30} width={d.text.length * 26 + 52} height={58} rx={14} fill="rgba(8,14,20,0.82)" stroke={BLUE} strokeWidth={2} />
                <text x={0} y={10} textAnchor="middle" fontFamily="'Unbounded', sans-serif" fontWeight={800} fontSize={28} fill="#fff">{d.text}</text>
              </g>
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: W * 0.06, top: H * 0.11, opacity: appear }}>
        <div style={{ fontFamily: MONO, fontSize: 26, color: BLUE, letterSpacing: "0.2em" }}>DIMENSION CONTROL</div>
        <div style={{ fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: W * 0.15, lineHeight: 1, color: "#fff", transform: "scaleY(1.15)", transformOrigin: "0 0",
          textShadow: "0 8px 30px rgba(0,0,0,0.6)" }}>{title}</div>
        {sub ? <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 30, color: "#F2D27A", marginTop: 26 }}>{sub}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
