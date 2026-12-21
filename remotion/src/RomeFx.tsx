import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Person } from "./Toon";

// Стиль «рим»: рамка из травертина, тёплый свет, пыль, римские надписи (Forum — римские капители с кириллицей)
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);
export const ROMAN = "'Forum', 'Cormorant Garamond', serif";
export const SCRIPT = "'Marck Script', cursive";
const CREAM = "#F6EBD3";
const GOLD_GRAD = "linear-gradient(180deg, #FFF4C8 0%, #F1CF7A 38%, #C99536 62%, #8C5B17 100%)";
// окно рамки (px, кадр 1080x1920)
export const WIN = { x0: 136, x1: 984, y0: 300, y1: 1750 };
const CARVE = "0 2px 0 rgba(70,40,12,0.75), 0 -1px 0 rgba(255,245,220,0.25), 0 8px 22px rgba(0,0,0,0.6)";

type RW = { text: string; t: number; e?: number; accent?: boolean };

const Gold: React.FC<{ children: React.ReactNode; size: number; style?: React.CSSProperties }> = ({ children, size, style }) => (
  <span style={{ position: "relative", display: "inline-block", fontFamily: ROMAN, fontSize: size, lineHeight: 1, ...style }}>
    <span style={{ position: "absolute", inset: 0, color: "transparent", textShadow: `0 ${size * 0.03}px 0 #4a2c0a, 0 ${size * 0.08}px ${size * 0.2}px rgba(0,0,0,0.6)` }}>{children}</span>
    <span style={{ position: "relative", background: GOLD_GRAD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{children}</span>
  </span>
);

/** Орнамент: золотые линии с ромбом посередине */
export const Ornament: React.FC<{ w: number; p: number; y?: number }> = ({ w, p, y = 0 }) => {
  const half = (w / 2 - 18) * p;
  return (
    <div style={{ position: "relative", width: w, height: 18, marginTop: y }}>
      <div style={{ position: "absolute", top: 8, right: w / 2 + 14, width: half, height: 2, background: "linear-gradient(90deg, rgba(233,196,106,0), #E9C46A)" }} />
      <div style={{ position: "absolute", top: 8, left: w / 2 + 14, width: half, height: 2, background: "linear-gradient(90deg, #E9C46A, rgba(233,196,106,0))" }} />
      <div style={{ position: "absolute", left: w / 2 - 7, top: 2, width: 14, height: 14, rotate: "45deg", scale: String(p), background: "#E9C46A", boxShadow: "0 0 10px rgba(255,210,120,0.8)" }} />
    </div>
  );
};

/** Слова речи римскими капителями: обычные — кремовые «высеченные», акценты — золотые и крупнее; появление — из разрядки и размытия */
export const RomeWords: React.FC<{ words: RW[]; y: number; w?: number; size?: number; maxChars?: number; endT?: number; band?: boolean }> = ({ words, y, w = 800, size = 66, maxChars = 18, endT, band = true }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  // страницы: по фразам (точка/пауза) и по длине
  const pages: RW[][] = []; let cur: RW[] = [];
  words.forEach((wd, i) => {
    const len = cur.reduce((a, x) => a + x.text.length + 1, 0) + wd.text.length;
    const gap = i > 0 && words[i - 1].e !== undefined ? wd.t - (words[i - 1].e as number) : 0;
    if (cur.length && (len > maxChars * 2 || gap > 0.45)) { pages.push(cur); cur = []; }
    cur.push(wd);
    if (/[.!?…]$/.test(wd.text)) { pages.push(cur); cur = []; }
  });
  if (cur.length) pages.push(cur);
  const pi = pages.findIndex((pg, i) => t >= pg[0].t - 0.12 && (i === pages.length - 1 || t < pages[i + 1][0].t - 0.12));
  if (pi < 0) return null;
  const pg = pages[pi];
  const pEnd = pi === pages.length - 1 ? (endT ?? 1e9) : pages[pi + 1][0].t - 0.12;
  const out = interpolate(t, [pEnd - 0.12, pEnd], [1, 0], clamp);
  // строки
  const lines: RW[][] = []; let ln: RW[] = [];
  for (const wd of pg) {
    const l = ln.reduce((a, x) => a + x.text.length + 1, 0) + wd.text.length;
    if (ln.length && (l > maxChars || wd.accent || ln.some((x) => x.accent))) { lines.push(ln); ln = []; }
    ln.push(wd);
  }
  if (ln.length) lines.push(ln);
  const op = interpolate(t, [pg[0].t - 0.12, pg[0].t + 0.1], [0, 1], clamp) * out;
  return (
    <div style={{ position: "absolute", left: (width - w) / 2, top: y, width: w, display: "flex", flexDirection: "column", alignItems: "center", opacity: op }}>
      {band ? <div style={{ position: "absolute", left: -80, right: -80, top: -70, bottom: -60, background: "radial-gradient(ellipse at center, rgba(20,10,2,0.62) 0%, rgba(20,10,2,0.35) 45%, rgba(20,10,2,0) 72%)" }} /> : null}
      <Ornament w={Math.min(w, 420)} p={interpolate(t, [pg[0].t - 0.1, pg[0].t + 0.4], [0, 1], { ...clamp, easing: ease })} />
      {lines.map((l, li) => {
        const acc = l.length === 1 && l[0].accent;
        const sz = acc ? size * 1.55 : size;
        return (
          <div key={li} style={{ display: "flex", gap: sz * 0.28, justifyContent: "center", whiteSpace: "nowrap", marginTop: li ? sz * 0.06 : sz * 0.12 }}>
            {l.map((wd, j) => {
              const k = interpolate(t, [wd.t - 0.06, wd.t + 0.32], [0, 1], { ...clamp, easing: ease });
              const txt = wd.text.replace(/[,.;:]+$/, "").toUpperCase();
              const st: React.CSSProperties = { opacity: k, letterSpacing: `${interpolate(k, [0, 1], [0.32, 0.04])}em`, filter: k < 0.99 ? `blur(${(1 - k) * 8}px)` : undefined,
                translate: `0 ${(1 - k) * 14}px` };
              return wd.accent ? <Gold key={j} size={sz} style={st}>{txt}</Gold>
                : <span key={j} style={{ fontFamily: ROMAN, fontSize: sz, lineHeight: 1, color: CREAM, textShadow: CARVE, ...st }}>{txt}</span>;
            })}
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ рамка + атмосфера (поверх всего, кроме субтитров)
const Dust: React.FC<{ n?: number; seed?: string; burst?: number }> = ({ n = 70, seed = "d", burst }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen" }}>
      {Array.from({ length: n }).map((_, i) => {
        const r = (k: string) => random(`${seed}${i}${k}`);
        const sp = 8 + r("s") * 26;
        const x = ((r("x") * width + t * sp * (0.6 + r("v")) + Math.sin(t * 0.7 + i) * 18) % (width + 40)) - 20;
        const y = ((r("y") * height - t * sp * 0.5 + Math.cos(t * 0.5 + i * 2) * 14) % height + height) % height;
        const s = 2 + r("z") * 5;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.8 + r("w")) + i));
        // освещены те, что попадают в луч (слева сверху вниз вправо)
        const inBeam = Math.max(0, 1 - Math.abs((y - height * 0.15) - (x - width * 0.1) * 1.25) / (height * 0.28));
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,236,200,1) 0%, rgba(255,200,130,0.6) 45%, rgba(255,190,120,0) 75%)",
          opacity: (0.18 + 0.7 * inBeam) * tw * (r("b") < 0.25 ? 1 : 0.6), filter: r("f") < 0.3 ? "blur(1.5px)" : undefined }} />;
      })}
    </AbsoluteFill>
  );
};

export const RomeFrame: React.FC<{ c: { frame: string; introF?: number } }> = ({ c }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const k = interpolate(frame, [0, c.introF ?? 22], [0, 1], { ...clamp, easing: ease });
  const raysA = 0.55 + 0.25 * Math.sin(t * 0.6);
  const seed = Math.floor(frame / 2);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* тёплая «античная» цветокоррекция окна */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 28% 18%, rgba(255,196,120,0.75) 0%, rgba(214,140,60,0.45) 45%, rgba(90,50,18,0.6) 100%)", mixBlendMode: "soft-light" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 52%, rgba(40,20,5,0.55) 100%)", mixBlendMode: "multiply" }} />
      {/* лучи солнца сверху слева */}
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: raysA }}>
        {[0, 1, 2, 3].map((i) => {
          const ang = 28 + i * 7 + Math.sin(t * 0.3 + i) * 2.2;
          return <div key={i} style={{ position: "absolute", left: -260, top: -220 + i * 40, width: 2600, height: 120 + i * 60, transformOrigin: "0 50%", rotate: `${ang}deg`,
            background: "linear-gradient(90deg, rgba(255,214,150,0.55) 0%, rgba(255,200,130,0.18) 40%, rgba(255,190,120,0) 75%)", filter: "blur(28px)", opacity: 0.6 - i * 0.1 }} />;
        })}
      </AbsoluteFill>
      <Dust />
      {/* плёночное зерно */}
      <AbsoluteFill style={{ mixBlendMode: "overlay", opacity: 0.22 }}>
        <svg width={width} height={height}>
          <filter id="romegrain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
          <rect width={width} height={height} filter="url(#romegrain)" />
        </svg>
      </AbsoluteFill>
      {/* рамка: на входе «встаёт» из лёгкого приближения */}
      <AbsoluteFill style={{ scale: String(interpolate(k, [0, 1], [1.16, 1])), opacity: interpolate(k, [0, 0.25], [0, 1], clamp) }}>
        <Img src={staticFile(c.frame)} style={{ width, height }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ вставки
export type RomeIns = {
  kind: "arch" | "year" | "origin" | "pores" | "duo" | "options" | "plaque" | "medals" | "seal" | "scroll";
  words?: RW[]; marks?: Record<string, number>; src?: string; textY?: number; label?: string;
  items?: any[]; title?: string; sub?: string; showWords?: boolean;
};

const useT = () => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); return { f, t: f / fps, fps }; };
const sp = (f: number, fps: number, at: number, cfg?: any) => spring({ frame: f - Math.round(at * fps), fps, config: { damping: 14, stiffness: 160, mass: 0.8, ...cfg } });

const WarmBg: React.FC<{ tex?: string }> = ({ tex }) => {
  const { t } = useT();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 35%, #4a3220 0%, #24170d 55%, #0d0805 100%)" }}>
      {tex ? <Img src={staticFile(tex)} style={{ position: "absolute", width: "120%", left: "-10%", top: "-5%", opacity: 0.22, filter: "blur(3px) sepia(0.4)", scale: String(1.05 + t * 0.01), mixBlendMode: "soft-light" }} /> : null}
    </AbsoluteFill>
  );
};

/** Табличка из травертина: текстура + фаска + тень; внутри — что угодно */
const Tablet: React.FC<{ w: number; h: number; tex: string; children?: React.ReactNode; style?: React.CSSProperties; dark?: number }> = ({ w, h, tex, children, style, dark = 0 }) => (
  <div style={{ position: "relative", width: w, height: h, borderRadius: 10, overflow: "hidden",
    boxShadow: "0 30px 60px rgba(0,0,0,0.55), 0 0 0 3px rgba(233,196,106,0.85), inset 0 3px 0 rgba(255,250,235,0.45), inset 0 -6px 12px rgba(60,35,10,0.45), inset 0 0 40px rgba(80,50,20,0.35)", ...style }}>
    <Img src={staticFile(tex)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: `brightness(${1.04 - dark}) saturate(0.82)` }} />
    <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>{children}</AbsoluteFill>
  </div>
);

const Engraved: React.FC<{ text: string; size: number; k?: number; color?: string }> = ({ text, size, k = 1, color = "#5b4126" }) => (
  <span style={{ fontFamily: ROMAN, fontSize: size, lineHeight: 1, color, letterSpacing: `${interpolate(k, [0, 1], [0.3, 0.06])}em`, opacity: k,
    textShadow: "0 2px 1px rgba(255,248,230,0.7), 0 -1px 1px rgba(40,22,6,0.55)" }}>{text}</span>
);

const Laurel: React.FC<{ size: number; k: number }> = ({ size, k }) => (
  <svg width={size} height={size * 0.62} viewBox="0 0 200 124" style={{ opacity: k, scale: String(0.6 + 0.4 * k) }}>
    {[-1, 1].map((sd) => (
      <g key={sd} transform={sd < 0 ? "" : "translate(200,0) scale(-1,1)"}>
        <path d="M100 118 C 55 112, 22 82, 18 30" fill="none" stroke="#E9C46A" strokeWidth={4} strokeLinecap="round" />
        {Array.from({ length: 7 }).map((_, i) => {
          const u = i / 6; const x = 100 - 82 * Math.sin(u * 1.35) - 4; const y = 116 - 92 * u;
          return <ellipse key={i} cx={x} cy={y} rx={13} ry={5.5} fill="#E9C46A" transform={`rotate(${-35 - u * 70} ${x} ${y}) translate(${-9} 0)`} opacity={interpolate(k, [u * 0.6, u * 0.6 + 0.4], [0, 1], clamp)} />;
        })}
      </g>
    ))}
  </svg>
);

const Mark: React.FC<{ ok: boolean; size: number; k: number }> = ({ ok, size, k }) => (
  <div style={{ width: size, height: size, borderRadius: "50%", background: ok ? "radial-gradient(circle at 35% 30%, #9be29b, #2f8f3a)" : "radial-gradient(circle at 35% 30%, #f08a7a, #a3241b)",
    display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: "MontageInter, sans-serif", fontWeight: 900, fontSize: size * 0.6,
    boxShadow: "0 8px 20px rgba(0,0,0,0.45), inset 0 2px 0 rgba(255,255,255,0.4)", scale: String(interpolate(k, [0, 1], [2.2, 1])), opacity: interpolate(k, [0, 0.3], [0, 1], clamp) }}>{ok ? "✓" : "✕"}</div>
);

// арка: путь «прямоугольник + полуокружность сверху»
const archPath = (cx: number, bottom: number, w: number, h: number) => {
  const r = w / 2, x0 = cx - r, x1 = cx + r, top = bottom - h;
  return `M ${x0} ${bottom} L ${x0} ${top + r} A ${r} ${r} 0 0 1 ${x1} ${top + r} L ${x1} ${bottom} Z`;
};

const ArchScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const { width, height } = useVideoConfig();
  const k = interpolate(f, [0, 16], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const aw = interpolate(k, [0, 1], [90, 2600]), ah = interpolate(k, [0, 1], [150, 3600]);
  const bottom = interpolate(k, [0, 1], [1080, 2600]);
  const big = c.marks?.big ?? 1.4;
  const bk = sp(f, fps, big - 0.05, { damping: 11, stiffness: 180 });
  const shake = f >= Math.round(big * fps) && f < Math.round(big * fps) + 8 ? Math.sin(f * 7) * 6 * (1 - (f - big * fps) / 8) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: k < 1 ? `path('${archPath(width / 2, bottom, aw, ah)}')` : undefined }}>
        <AbsoluteFill style={{ translate: `0 ${shake}px` }}>
          <OffthreadVideo src={staticFile(`${dir}/${c.src}`)} muted style={{ width, height }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,10,0,0.55) 0%, rgba(20,10,0,0.0) 40%, rgba(20,10,0,0) 70%, rgba(20,10,0,0.5) 100%)" }} />
      </AbsoluteFill>
      {k < 1 ? (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          <path d={archPath(width / 2, bottom, aw, ah)} fill="none" stroke="#E9C46A" strokeWidth={6} opacity={1 - k} style={{ filter: "drop-shadow(0 0 12px rgba(255,200,120,0.9))" }} />
        </svg>
      ) : null}
      {/* «ИЗ НЕГО СТРОИЛИ» → «РИМ» */}
      <div style={{ position: "absolute", left: 0, right: 0, top: c.textY ?? 400, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ position: "absolute", left: 60, right: 60, top: -60, height: 520, background: "radial-gradient(ellipse at center, rgba(20,10,2,0.55), rgba(20,10,2,0) 70%)" }} />
        <div style={{ display: "flex", gap: 22 }}>
          {(c.words ?? []).filter((w) => !w.accent).map((w, i) => {
            const kk = interpolate(t, [w.t - 0.06, w.t + 0.3], [0, 1], { ...clamp, easing: ease });
            return <span key={i} style={{ fontFamily: ROMAN, fontSize: 64, color: CREAM, textShadow: CARVE, opacity: kk, letterSpacing: `${interpolate(kk, [0, 1], [0.3, 0.08])}em`, filter: kk < 0.99 ? `blur(${(1 - kk) * 8}px)` : undefined }}>{w.text.replace(/[,.]+$/, "").toUpperCase()}</span>;
          })}
        </div>
        <div style={{ marginTop: 6, scale: String(interpolate(bk, [0, 1], [1.6, 1])), opacity: interpolate(bk, [0, 0.3], [0, 1], clamp), translate: `0 ${shake}px` }}>
          <Gold size={250} style={{ letterSpacing: "0.06em" }}>{c.title ?? "РИМ"}</Gold>
        </div>
        <div style={{ opacity: interpolate(t, [big + 0.25, big + 0.6], [0, 1], clamp), marginTop: 8 }}>
          <Ornament w={460} p={interpolate(t, [big + 0.2, big + 0.7], [0, 1], { ...clamp, easing: ease })} />
          <div style={{ fontFamily: ROMAN, fontSize: 34, color: CREAM, letterSpacing: "0.32em", textAlign: "center", textShadow: CARVE, marginTop: 8 }}>{c.label ?? "COLOSSEVM · LXXX"}</div>
        </div>
      </div>
      {/* пыль при ударе */}
      {f >= Math.round(big * fps) ? <DustBurst at={big} x={width / 2} y={(c.textY ?? 400) + 200} /> : null}
    </AbsoluteFill>
  );
};

const DustBurst: React.FC<{ at: number; x: number; y: number; n?: number }> = ({ at, x, y, n = 40 }) => {
  const { t } = useT();
  const u = t - at;
  if (u < 0 || u > 1.6) return null;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen" }}>
      {Array.from({ length: n }).map((_, i) => {
        const a = random(`db${i}`) * Math.PI * 2, v = 160 + random(`dv${i}`) * 420;
        const px = x + Math.cos(a) * v * (1 - Math.exp(-u * 3)) * 1.4, py = y + Math.sin(a) * v * 0.45 * (1 - Math.exp(-u * 3)) + u * u * 60;
        const s = 4 + random(`ds${i}`) * 10;
        return <div key={i} style={{ position: "absolute", left: px, top: py, width: s, height: s, borderRadius: "50%", background: "rgba(255,226,170,0.9)", filter: "blur(2px)", opacity: Math.max(0, 1 - u / 1.4) }} />;
      })}
    </AbsoluteFill>
  );
};

const ROMAN_DIGITS = "MMXXVI";
const YearScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const { width, height } = useVideoConfig();
  const inn = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
  const year = c.marks?.year ?? 0.2;
  const tk = sp(f, fps, 0.05, { damping: 15 });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: inn }}>
        <OffthreadVideo src={staticFile(`${dir}/${c.src}`)} muted style={{ width, height, filter: "brightness(0.78) sepia(0.15)" }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 430, display: "flex", justifyContent: "center", translate: `0 ${(1 - tk) * -180}px`, opacity: interpolate(tk, [0, 0.3], [0, 1], clamp) }}>
        <Tablet w={700} h={250} tex={`${dir}/fx/rome/flat.png`}>
          {(() => {
            const fk = interpolate(t, [year - 0.05, year + 0.3], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
            const nk = sp(f, fps, year + 0.12, { damping: 12, stiffness: 200 });
            return (
              <div style={{ position: "relative", width: 700, height: 250, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ position: "absolute", opacity: 1 - fk, filter: fk > 0.01 ? `blur(${fk * 10}px)` : undefined, scale: String(1 + fk * 0.25) }}>
                  <Engraved text={ROMAN_DIGITS} size={150} />
                </div>
                <div style={{ position: "absolute", opacity: interpolate(nk, [0, 0.3], [0, 1], clamp), scale: String(interpolate(nk, [0, 1], [0.6, 1])) }}>
                  <Gold size={170} style={{ letterSpacing: "0.08em" }}>2026</Gold>
                </div>
              </div>
            );
          })()}
        </Tablet>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 700, display: "flex", justifyContent: "center", opacity: interpolate(t, [year + 0.35, year + 0.6], [0, 1], clamp) }}>
        <div style={{ fontFamily: SCRIPT, fontSize: 64, color: "#F1CF7A", textShadow: "0 4px 16px rgba(0,0,0,0.7)", rotate: "-4deg" }}>снова в моде</div>
      </div>
      {c.showWords !== false ? <RomeWords words={(c.words ?? []).filter((w) => w.t > year + 0.3)} y={c.textY ?? 1380} endT={durF / fps} /> : null}
    </AbsoluteFill>
  );
};

/** Как рождается травертин: вода горячего источника откладывает слои, пузырьки газа застревают — поры */
const OriginScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const { width } = useVideoConfig();
  const m = c.marks ?? {};
  const inn = interpolate(f, [0, 12], [0, 1], { ...clamp, easing: ease });
  const BX = 160, BY = 520, BW = 760, BH = 640;
  const nL = 9;
  const layerT = (i: number) => 0.25 + i * Math.max(0.25, ((m.pores ?? 3) - 0.4) / nL);
  const built = Array.from({ length: nL }).filter((_, i) => t > layerT(i)).length;
  const lh = BH / nL;
  const waterTop = BY + BH - built * lh - 70;
  const cols = ["#d9c39b", "#cdb185", "#e2cfa9", "#c8a878", "#dcc49c", "#d2b68a", "#e6d4b0", "#c9ab7e", "#d8bf94"];
  return (
    <AbsoluteFill style={{ opacity: inn }}>
      <WarmBg tex={`${dir}/fx/rome/pores.png`} />
      {/* разрез */}
      <div style={{ position: "absolute", left: BX, top: BY, width: BW, height: BH, borderRadius: 16, overflow: "hidden", background: "rgba(10,6,3,0.5)", boxShadow: "0 0 0 3px rgba(233,196,106,0.85), 0 30px 70px rgba(0,0,0,0.6)" }}>
        {/* вода и пар */}
        <div style={{ position: "absolute", left: 0, right: 0, top: waterTop - BY, height: 70 + 12, background: "linear-gradient(180deg, rgba(120,210,220,0.55), rgba(70,170,190,0.75))", transition: "none" }}>
          <svg width={BW} height={24} style={{ position: "absolute", top: -12 }}>
            <path d={`M 0 12 ${Array.from({ length: 21 }).map((_, i) => `L ${i * BW / 20} ${12 + Math.sin(i * 0.9 + t * 5) * 5}`).join(" ")} L ${BW} 24 L 0 24 Z`} fill="rgba(140,220,230,0.65)" />
          </svg>
        </div>
        {Array.from({ length: 7 }).map((_, i) => {
          const u = ((t * 0.5 + i / 7) % 1);
          return <div key={`st${i}`} style={{ position: "absolute", left: 60 + i * 100 + Math.sin(t * 2 + i) * 20, top: waterTop - BY - u * 200, width: 70, height: 110, borderRadius: "50%",
            background: "radial-gradient(ellipse, rgba(255,255,255,0.45), rgba(255,255,255,0) 70%)", filter: "blur(6px)", opacity: (1 - u) * 0.9 }} />;
        })}
        {/* слои известняка */}
        {Array.from({ length: nL }).map((_, i) => {
          const k = interpolate(t, [layerT(i), layerT(i) + 0.35], [0, 1], { ...clamp, easing: ease });
          if (k <= 0) return null;
          const y = BH - (i + 1) * lh;
          return (
            <div key={i} style={{ position: "absolute", left: 0, width: BW, top: y + (1 - k) * -40, height: lh + 1, opacity: k,
              background: `linear-gradient(180deg, ${cols[i]}, ${cols[(i + 3) % nL]})`, boxShadow: "inset 0 2px 0 rgba(255,250,230,0.35), inset 0 -2px 0 rgba(90,60,25,0.35)" }}>
              {/* застрявшие пузырьки = поры */}
              {Array.from({ length: 5 }).map((_, j) => {
                const px = random(`px${i}${j}`) * (BW - 60) + 20, pw = 14 + random(`pw${i}${j}`) * 34;
                return <div key={j} style={{ position: "absolute", left: px, top: lh * (0.25 + random(`py${i}${j}`) * 0.4), width: pw, height: pw * 0.42, borderRadius: "50%",
                  background: "radial-gradient(ellipse at 50% 35%, #3d2a16, #6d5032 70%)", boxShadow: "inset 0 2px 3px rgba(0,0,0,0.6), 0 1px 0 rgba(255,245,220,0.5)" }} />;
              })}
            </div>
          );
        })}
        {/* пузырьки газа поднимаются */}
        {Array.from({ length: 26 }).map((_, i) => {
          const u = ((t * (0.35 + random(`bs${i}`) * 0.3) + random(`bo${i}`)) % 1);
          const x = 30 + random(`bx${i}`) * (BW - 60) + Math.sin(t * 3 + i) * 6;
          const y = BH - u * (BH - (waterTop - BY) + 20);
          const s = 8 + random(`bz${i}`) * 16;
          return <div key={`b${i}`} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: "50%", border: "2px solid rgba(220,250,255,0.85)",
            background: "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.8), rgba(180,235,245,0.15) 60%)", opacity: interpolate(u, [0, 0.1, 0.85, 1], [0, 0.9, 0.9, 0]) }} />;
        })}
      </div>
      {/* подписи */}
      {[["ГОРЯЧИЙ ИСТОЧНИК", m.spring, waterTop - 70, "#9fe3ee"], ["ИЗВЕСТНЯК", m.lime, BY + BH - 70, CREAM], ["ПОРЫ — СЛЕДЫ ГАЗА", m.pores, BY + BH * 0.55, "#F1CF7A"]].map(([txt, at, y, col], i) => {
        if (at === undefined) return null;
        const k = sp(f, fps, at as number, { damping: 16 });
        return <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y as number, display: "flex", justifyContent: "center", opacity: interpolate(k, [0, 0.3], [0, 1], clamp), scale: String(interpolate(k, [0, 1], [0.8, 1])) }}>
          <div style={{ fontFamily: ROMAN, fontSize: 46, color: col as string, letterSpacing: "0.14em", padding: "6px 22px", background: "rgba(15,8,2,0.72)", borderRadius: 8, boxShadow: "0 0 0 2px rgba(233,196,106,0.7)" }}>{txt as string}</div>
        </div>;
      })}
      <RomeWords words={c.words ?? []} y={c.textY ?? 1290} endT={durF / fps} />
    </AbsoluteFill>
  );
};

/** Макро пор: наезд в текстуру, тёплая полоса света проходит по камню */
const PoresScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const { width, height } = useVideoConfig();
  const u = f / durF;
  const inn = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ opacity: inn }}>
      <AbsoluteFill style={{ scale: String(1.08 + u * 0.32), transformOrigin: "52% 45%" }}>
        <Img src={staticFile(`${dir}/fx/rome/pores.png`)} style={{ width, height, objectFit: "cover" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: 0.55 }}>
        <div style={{ position: "absolute", left: -600 + u * 1900, top: -200, width: 420, height: 2400, rotate: "24deg", background: "linear-gradient(90deg, rgba(255,200,120,0), rgba(255,210,140,0.75), rgba(255,200,120,0))", filter: "blur(30px)" }} />
      </AbsoluteFill>
      <RomeWords words={c.words ?? []} y={c.textY ?? 1300} endT={durF / fps} />
    </AbsoluteFill>
  );
};

/** Глянец ✕ против тёплого мата ✓ */
const DuoScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const m = c.marks ?? {};
  const inn = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
  const mk = sp(f, fps, m.matte ?? 0.1), gk = sp(f, fps, m.gloss ?? 2.5);
  const xk = sp(f, fps, m.x ?? 3, { damping: 10 }), okk = sp(f, fps, m.ok ?? 2, { damping: 10 });
  const glossU = ((t - (m.gloss ?? 2.5)) * 0.6) % 1;
  const lab = (at: number | undefined, text: string) => at === undefined ? null : (() => {
    const k = sp(f, fps, at, { damping: 16 });
    return <div style={{ fontFamily: ROMAN, fontSize: 40, color: "#3e2a14", letterSpacing: "0.12em", opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - k) * 18}px`,
      padding: "4px 18px", background: "rgba(255,246,226,0.85)", borderRadius: 6, marginTop: 10 }}>{text}</div>;
  })();
  return (
    <AbsoluteFill style={{ opacity: inn }}>
      <WarmBg tex={`${dir}/fx/rome/pores.png`} />
      {/* холодный глянец — слева */}
      <div style={{ position: "absolute", left: 150, top: 620, width: 380, opacity: interpolate(gk, [0, 0.3], [0, 1], clamp), translate: `${(1 - gk) * -120}px 0`, display: "flex", flexDirection: "column", alignItems: "center",
        filter: `grayscale(${interpolate(xk, [0, 1], [0, 0.7])}) brightness(${interpolate(xk, [0, 1], [1, 0.75])})` }}>
        <div style={{ position: "relative", width: 380, height: 380 }}>
          <Img src={staticFile(`${dir}/fx/rome/filled.png`)} style={{ width: 380, height: 380, filter: "hue-rotate(180deg) saturate(0.5) brightness(1.08) contrast(1.12) drop-shadow(0 24px 30px rgba(0,0,0,0.6))" }} />
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", WebkitMaskImage: `url(${staticFile(`${dir}/fx/rome/filled.png`)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${staticFile(`${dir}/fx/rome/filled.png`)})`, maskSize: "100% 100%" }}>
            <div style={{ position: "absolute", left: -200 + glossU * 760, top: -100, width: 80, height: 600, rotate: "25deg", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.9), rgba(255,255,255,0))" }} />
          </div>
          <div style={{ position: "absolute", left: 135, top: 120 }}><Mark ok={false} size={110} k={xk} /></div>
        </div>
        <div style={{ fontFamily: ROMAN, fontSize: 40, color: "#cfe2f5", letterSpacing: "0.1em", textAlign: "center", lineHeight: 1.05, marginTop: 4, textShadow: "0 3px 10px rgba(0,0,0,0.7)" }}>ХОЛОДНЫЙ<br />ГЛЯНЕЦ</div>
      </div>
      {/* тёплый мат — справа */}
      <div style={{ position: "absolute", left: interpolate(gk, [0, 1], [350, 550]), top: 560, width: 380, opacity: interpolate(mk, [0, 0.3], [0, 1], clamp), scale: String(interpolate(mk, [0, 1], [0.8, 1]) * interpolate(gk, [0, 1], [1.25, 1.04])), display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ position: "absolute", top: -120 }}><Laurel size={300} k={interpolate(t, [(m.ok ?? 2), (m.ok ?? 2) + 0.6], [0, 1], clamp)} /></div>
        <div style={{ position: "relative", width: 380, height: 380, marginTop: 60 }}>
          <Img src={staticFile(`${dir}/fx/rome/open.png`)} style={{ width: 380, height: 380, filter: "sepia(0.2) saturate(1.1) drop-shadow(0 24px 30px rgba(0,0,0,0.6))" }} />
          <div style={{ position: "absolute", left: 135, top: 120 }}><Mark ok size={110} k={okk} /></div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0 }}>{lab(m.matte, "МАТОВЫЙ")}{lab(m.soft, "МЯГКИЙ")}</div>
      </div>
      <RomeWords words={c.words ?? []} y={c.textY ?? 1440} size={58} endT={durF / fps} />
    </AbsoluteFill>
  );
};

/** I — открытые поры (стены, фасад) · II — смола и полировка (пол, ступени, ванная) */
const OptionsScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const m = c.marks ?? {};
  const inn = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
  const row = (n: string, title: string, sub: string, tex: string, at: number, subAt: number | undefined, y: number, shine: number | undefined) => {
    const k = sp(f, fps, at, { damping: 15 });
    const sk = subAt === undefined ? 0 : sp(f, fps, subAt, { damping: 16 });
    const su = shine === undefined ? -1 : interpolate(t, [shine, shine + 0.9], [0, 1], clamp);
    return (
      <div style={{ position: "absolute", left: 150, right: 120, top: y, height: 420, display: "flex", alignItems: "center", gap: 10, opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `${(1 - k) * 140}px 0` }}>
        <div style={{ position: "relative", width: 380, height: 380, flex: "none", marginLeft: -40 }}>
          <Img src={staticFile(tex)} style={{ width: 380, height: 380, filter: "sepia(0.15) drop-shadow(0 24px 30px rgba(0,0,0,0.6))" }} />
          {su >= 0 && su < 1 ? <div style={{ position: "absolute", inset: 0, overflow: "hidden", WebkitMaskImage: `url(${staticFile(tex)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${staticFile(tex)})`, maskSize: "100% 100%" }}>
            <div style={{ position: "absolute", left: -160 + su * 620, top: -60, width: 90, height: 520, rotate: "25deg", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95), rgba(255,255,255,0))" }} />
          </div> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ width: 92, height: 92, borderRadius: "50%", border: "3px solid #E9C46A", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(20,10,2,0.5)", boxShadow: "0 0 18px rgba(233,196,106,0.35)" }}>
            <span style={{ fontFamily: ROMAN, fontSize: 60, lineHeight: 1, color: "#F1CF7A", letterSpacing: "0.04em", textShadow: "0 2px 0 #4a2c0a" }}>{n}</span>
          </div>
          <div style={{ fontFamily: ROMAN, fontSize: 54, color: CREAM, letterSpacing: "0.06em", lineHeight: 1.05, textShadow: CARVE, whiteSpace: "pre" }}>{title}</div>
          <div style={{ fontFamily: SCRIPT, fontSize: 52, color: "#F1CF7A", opacity: interpolate(sk, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - sk) * 14}px` }}>{sub}</div>
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ opacity: inn }}>
      <WarmBg tex={`${dir}/fx/rome/pores.png`} />
      {row("I", "ОТКРЫТЫЕ\nПОРЫ", "стены и фасад", `${dir}/fx/rome/open.png`, m.one ?? 0.1, m.walls, 340, undefined)}
      <div style={{ position: "absolute", left: 0, right: 0, top: 790, display: "flex", justifyContent: "center", opacity: interpolate(t, [(m.two ?? 3) - 0.2, m.two ?? 3], [0, 1], clamp) }}><Ornament w={560} p={1} /></div>
      {row("II", "СМОЛА +\nПОЛИРОВКА", "гладкая поверхность", `${dir}/fx/rome/filled.png`, m.two ?? 3, m.polish, 840, m.polish)}
      <RomeWords words={c.words ?? []} y={c.textY ?? 1380} size={56} endT={durF / fps} band />
    </AbsoluteFill>
  );
};

/** Табличка-определение над спикером (не на весь экран) */
const PlaqueIns: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const k = sp(f, fps, 0.05, { damping: 14 });
  const out = interpolate(f, [durF - 8, durF], [1, 0], clamp);
  const sk = sp(f, fps, c.marks?.sub ?? 0.6, { damping: 16 });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: c.textY ?? 360, display: "flex", justifyContent: "center", opacity: interpolate(k, [0, 0.3], [0, 1], clamp) * out, translate: `0 ${(1 - k) * -120}px` }}>
      <Tablet w={760} h={230} tex={`${dir}/fx/rome/flat.png`}>
        <Engraved text={c.title ?? ""} size={92} k={interpolate(t, [0.1, 0.6], [0, 1], { ...clamp, easing: ease })} />
        <div style={{ fontFamily: ROMAN, fontSize: 34, color: "#6b4c2c", letterSpacing: "0.1em", marginTop: 10, opacity: interpolate(sk, [0, 0.3], [0, 1], clamp), textShadow: "0 1px 1px rgba(255,248,230,0.7)" }}>{c.sub ?? ""}</div>
      </Tablet>
    </div>
  );
};

// линейные иконки золотом
const ICON: Record<string, React.ReactNode> = {
  floor: <g fill="none" stroke="#E9C46A" strokeWidth={5} strokeLinejoin="round"><path d="M20 70 L50 40 L110 40 L80 70 Z M35 55 L95 55 M65 40 L50 70 M90 40 L70 55" /></g>,
  stairs: <g fill="none" stroke="#E9C46A" strokeWidth={5} strokeLinejoin="round"><path d="M18 82 L18 66 L42 66 L42 50 L66 50 L66 34 L90 34 L90 18 L106 18 L106 82 Z" /></g>,
  bath: <g fill="none" stroke="#E9C46A" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"><path d="M16 52 L108 52 L100 76 Q 96 84 86 84 L38 84 Q 28 84 24 76 Z M32 52 L32 22 Q 32 14 40 14 Q 48 14 48 22 M30 84 L26 94 M94 84 L98 94" /></g>,
  wall: <g fill="none" stroke="#E9C46A" strokeWidth={5}><path d="M14 20 H110 V84 H14 Z M14 41 H110 M14 62 H110 M46 20 V41 M78 41 V62 M46 62 V84" /></g>,
};

const MedalsIns: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, fps } = useT();
  const out = interpolate(f, [durF - 8, durF], [1, 0], clamp);
  const items = (c.items ?? []) as { icon: string; label: string; t: number }[];
  const n = items.length, gap = 40, D = 210, tw = n * D + (n - 1) * gap;
  return (
    <div style={{ position: "absolute", left: (1080 - tw) / 2, top: c.textY ?? 360, display: "flex", gap, opacity: out }}>
      {items.map((it, i) => {
        const k = sp(f, fps, it.t, { damping: 11, stiffness: 190 });
        return (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", opacity: interpolate(k, [0, 0.25], [0, 1], clamp), scale: String(interpolate(k, [0, 1], [0.4, 1])), rotate: `${(1 - k) * -30}deg` }}>
            <div style={{ position: "relative", width: D, height: D, borderRadius: "50%", overflow: "hidden", boxShadow: "0 0 0 6px #C99536, 0 0 0 10px rgba(255,236,190,0.6), 0 20px 40px rgba(0,0,0,0.55)" }}>
              <Img src={staticFile(`${dir}/fx/rome/filled.png`)} style={{ position: "absolute", width: "200%", left: "-50%", top: "-40%", filter: "brightness(0.55) sepia(0.5)" }} />
              <svg viewBox="0 0 124 104" width={D * 0.62} height={D * 0.52} style={{ position: "absolute", left: D * 0.19, top: D * 0.22, filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.6))" }}>{ICON[it.icon]}</svg>
            </div>
            <div style={{ fontFamily: ROMAN, fontSize: 40, color: CREAM, letterSpacing: "0.1em", marginTop: 18, textShadow: CARVE }}>{it.label}</div>
          </div>
        );
      })}
    </div>
  );
};

/** «ВАЖНО» — восковая печать падает, затем каменная табличка-список ✕/✓ */
const SealIns: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const out = interpolate(f, [durF - 8, durF], [1, 0], clamp);
  const sk = sp(f, fps, 0.02, { damping: 9, stiffness: 220, mass: 0.7 });
  const listAt = c.marks?.list ?? 0.9;
  const lk = interpolate(t, [listAt - 0.1, listAt + 0.35], [0, 1], { ...clamp, easing: ease });
  // печать: сначала крупно в центре, потом уезжает в угол таблички
  const top = c.textY ?? 980;
  const sx = interpolate(lk, [0, 1], [540, 905]), sy = interpolate(lk, [0, 1], [760, top - 10]), ss = interpolate(lk, [0, 1], [1, 0.4]);
  const items = (c.items ?? []) as { text: string; sub?: string; ok: boolean; t: number }[];
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 150, top, width: 780, opacity: lk, translate: `0 ${(1 - lk) * -60}px` }}>
        <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", boxShadow: "0 30px 60px rgba(0,0,0,0.55), 0 0 0 3px rgba(233,196,106,0.85), inset 0 3px 0 rgba(255,250,235,0.45)" }}>
          <Img src={staticFile(`${dir}/fx/rome/flat.png`)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "brightness(1.02) saturate(0.82)" }} />
          <div style={{ position: "relative", padding: "34px 40px 30px", display: "flex", flexDirection: "column", gap: 20 }}>
            <Engraved text={c.title ?? "УХОД ЗА ТРАВЕРТИНОМ"} size={46} />
            {items.map((it, i) => {
              const k = sp(f, fps, it.t, { damping: 14 });
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `${(1 - k) * 60}px 0` }}>
                  <Mark ok={it.ok} size={70} k={k} />
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <Engraved text={it.text} size={50} color={it.ok ? "#2f4a22" : "#6e1f15"} />
                    {it.sub ? <span style={{ fontFamily: SCRIPT, fontSize: 38, color: "#6b4c2c" }}>{it.sub}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {/* восковая печать */}
      <div style={{ position: "absolute", left: sx - 150, top: sy - 150, width: 300, height: 300, scale: String(ss * interpolate(sk, [0, 1], [2.6, 1])), opacity: interpolate(sk, [0, 0.2], [0, 1], clamp), rotate: "-8deg" }}>
        <svg width={300} height={300} viewBox="0 0 300 300">
          <defs><radialGradient id="wax" cx="40%" cy="35%" r="70%"><stop offset="0%" stopColor="#d2463a" /><stop offset="60%" stopColor="#9b1d16" /><stop offset="100%" stopColor="#5e0d09" /></radialGradient></defs>
          <path d={Array.from({ length: 24 }).map((_, i) => { const a = i / 24 * Math.PI * 2, r = 138 + (i % 2 ? 8 : -6) + Math.sin(i * 3.1) * 5; return `${i ? "L" : "M"} ${150 + Math.cos(a) * r} ${150 + Math.sin(a) * r}`; }).join(" ") + " Z"} fill="url(#wax)" style={{ filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.6))" }} />
          <circle cx={150} cy={150} r={104} fill="none" stroke="rgba(60,5,3,0.55)" strokeWidth={6} />
          <circle cx={150} cy={150} r={96} fill="none" stroke="rgba(255,180,160,0.25)" strokeWidth={2} />
          <text x={150} y={176} textAnchor="middle" fontFamily="Forum" fontSize={74} fill="#5a0a06" style={{ letterSpacing: 4 }}>ВАЖНО</text>
          <text x={150} y={174} textAnchor="middle" fontFamily="Forum" fontSize={74} fill="rgba(255,190,170,0.35)" style={{ letterSpacing: 4 }}>ВАЖНО</text>
        </svg>
      </div>
      {f >= 3 ? <DustBurst at={0.12} x={540} y={760} n={26} /> : null}
    </AbsoluteFill>
  );
};

export const RomeInsert: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  switch (c.kind) {
    case "arch": return <ArchScene c={c} durF={durF} dir={dir} />;
    case "year": return <YearScene c={c} durF={durF} dir={dir} />;
    case "origin": return <OriginScene c={c} durF={durF} dir={dir} />;
    case "pores": return <PoresScene c={c} durF={durF} dir={dir} />;
    case "duo": return <DuoScene c={c} durF={durF} dir={dir} />;
    case "options": return <OptionsScene c={c} durF={durF} dir={dir} />;
    case "plaque": return <PlaqueIns c={c} durF={durF} dir={dir} />;
    case "medals": return <MedalsIns c={c} durF={durF} dir={dir} />;
    case "seal": return <SealIns c={c} durF={durF} dir={dir} />;
    case "scroll": return <ScrollScene c={c} durF={durF} dir={dir} />;
    default: return null;
  }
};

// ------------------------------------------------------------------ субтитры «рим» (страницы styler со style="rome")
export const RomeCaptionPage: React.FC<{ pg: any; pl: { left: number; top: number; w: number; h: number } }> = ({ pg, pl }) => {
  const { fps } = useVideoConfig();
  const words: RW[] = pg.words.map((w: any) => ({ text: w.text, t: w.start, e: w.end, accent: w.hl }));
  return <RomeWords words={words} y={pl.top + pg.box[1] * pl.h} w={pg.box[2] * pl.w} endT={pg.end} size={64} maxChars={16} />;
};

// ------------------------------------------------------------------ пергамент (образец владельца — рисованная карточка с узорной каймой)
const HAND = "'Amatic SC', 'Marck Script', cursive";
const INK = "#2b1d12";
const RED = "#C2332A";
const TRAV = "#E6D2A8";

/** кайма из треугольников: терракота и сланец по кремовой полосе */
const TriBand: React.FC<{ x: number; y: number; len: number; th: number; vertical?: boolean }> = ({ x, y, len, th, vertical }) => {
  const n = Math.max(4, Math.round(len / th));
  const step = len / n;
  const tris: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const up = vertical
      ? `M ${x} ${y + a} L ${x + th * 0.78} ${y + a + step / 2} L ${x} ${y + a + step} Z`
      : `M ${x + a} ${y + th} L ${x + a + step / 2} ${y + th * 0.22} L ${x + a + step} ${y + th} Z`;
    const dn = vertical
      ? `M ${x + th} ${y + a + step / 2} L ${x + th * 0.22} ${y + a + step} L ${x + th} ${y + a + step * 1.5} Z`
      : `M ${x + a + step / 2} ${y} L ${x + a + step} ${y + th * 0.78} L ${x + a + step * 1.5} ${y} Z`;
    tris.push(<path key={`u${i}`} d={up} fill="#B4553B" />);
    if (i < n - 1) tris.push(<path key={`d${i}`} d={dn} fill="#3B4850" />);
  }
  return (<g>
    <rect x={x} y={y} width={vertical ? th : len} height={vertical ? len : th} fill="#E8DCC0" />
    {tris}
  </g>);
};

const Parchment: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => {
  const B = 46; // ширина каймы
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="pg" cx="45%" cy="40%" r="75%"><stop offset="0%" stopColor="#EFE5C9" /><stop offset="70%" stopColor="#DCCCA3" /><stop offset="100%" stopColor="#C4AE80" /></radialGradient>
        <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves={4} seed={7} /><feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.55 -0.12" /></filter>
        <filter id="grain2"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={3} /><feColorMatrix type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0 0.1  0 0 0 0.18 0" /></filter>
      </defs>
      {/* подложка каймы с тенью */}
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={18} fill="#2a1d12" opacity={0.55} />
      <rect x={x} y={y} width={w} height={h} rx={14} fill="#E8DCC0" />
      <TriBand x={x} y={y} len={w} th={B} />
      <TriBand x={x} y={y + h - B} len={w} th={B} />
      <TriBand x={x} y={y + B} len={h - 2 * B} th={B} vertical />
      <TriBand x={x + w - B} y={y + B} len={h - 2 * B} th={B} vertical />
      {/* угловые медальоны */}
      {[[x + B / 2, y + B / 2], [x + w - B / 2, y + B / 2], [x + B / 2, y + h - B / 2], [x + w - B / 2, y + h - B / 2]].map(([cx, cy], i) => (
        <g key={i}><circle cx={cx} cy={cy} r={B * 0.72} fill="#3B4850" stroke="#E8DCC0" strokeWidth={4} />
          <circle cx={cx} cy={cy} r={B * 0.42} fill="none" stroke="#C99536" strokeWidth={3} /><circle cx={cx} cy={cy} r={5} fill={RED} /></g>
      ))}
      {/* пергамент */}
      <rect x={x + B + 6} y={y + B + 6} width={w - 2 * B - 12} height={h - 2 * B - 12} rx={22} fill="url(#pg)" />
      <rect x={x + B + 6} y={y + B + 6} width={w - 2 * B - 12} height={h - 2 * B - 12} rx={22} filter="url(#paper)" />
      <rect x={x + B + 6} y={y + B + 6} width={w - 2 * B - 12} height={h - 2 * B - 12} rx={22} filter="url(#grain2)" />
      {/* зелёная линия, как в образце */}
      <rect x={x + B + 6} y={y + B + 6} width={w - 2 * B - 12} height={h - 2 * B - 12} rx={22} fill="none" stroke="#7C9A3A" strokeWidth={7} />
      {/* трещины пергамента */}
      <path d={`M ${x + w - 260} ${y + B + 8} q 30 60 10 110 t 40 120 q 30 40 70 60`} fill="none" stroke="rgba(70,50,30,0.35)" strokeWidth={2.5} />
      <path d={`M ${x + B + 8} ${y + h - 420} q 60 -20 90 30 t 70 90 q 10 60 -30 120`} fill="none" stroke="rgba(70,50,30,0.3)" strokeWidth={2.5} />
    </svg>
  );
};

/** надпись от руки: проявляется слева направо, как пишется кистью */
const HandTitle: React.FC<{ text: string; size: number; k: number; color?: string; shadow?: string; style?: React.CSSProperties }> = ({ text, size, k, color = RED, shadow = "#7d1a14", style }) => (
  <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: size, lineHeight: 0.95, color, letterSpacing: "0.1em", whiteSpace: "nowrap",
    textShadow: `0 ${size * 0.025}px 0 ${shadow}, 0 ${size * 0.06}px ${size * 0.08}px rgba(60,30,10,0.35)`,
    clipPath: `inset(-20% ${(1 - k) * 100}% -20% -5%)`, ...style }}>{text}</div>
);

const HandWords: React.FC<{ words: RW[]; y: number; endT: number }> = ({ words, y, endT }) => {
  const { t } = useT();
  const pages: RW[][] = []; let cur: RW[] = [];
  words.forEach((wd, i) => {
    const len = cur.reduce((a, x) => a + x.text.length + 1, 0) + wd.text.length;
    const gap = i > 0 && words[i - 1].e !== undefined ? wd.t - (words[i - 1].e as number) : 0;
    if (cur.length && (len > 30 || gap > 0.45)) { pages.push(cur); cur = []; }
    cur.push(wd);
    if (/[.!?…]$/.test(wd.text)) { pages.push(cur); cur = []; }
  });
  if (cur.length) pages.push(cur);
  const pi = pages.findIndex((pg, i) => t >= pg[0].t - 0.12 && (i === pages.length - 1 || t < pages[i + 1][0].t - 0.12));
  if (pi < 0) return null;
  const pg = pages[pi];
  const pEnd = pi === pages.length - 1 ? endT : pages[pi + 1][0].t - 0.12;
  const out = interpolate(t, [pEnd - 0.1, pEnd], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: 230, right: 230, top: y, display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 22, rowGap: 0, opacity: out }}>
      {pg.map((wd, j) => {
        const k = interpolate(t, [wd.t - 0.05, wd.t + 0.22], [0, 1], clamp);
        return <span key={j} style={{ fontFamily: HAND, fontWeight: 700, fontSize: wd.accent ? 96 : 78, lineHeight: 1.0, color: wd.accent ? RED : INK,
          clipPath: `inset(-20% ${(1 - k) * 100}% -20% -5%)`, textShadow: wd.accent ? "0 2px 0 #7d1a14" : "0 1px 0 rgba(255,250,235,0.6)" }}>{wd.text.replace(/[,.;:]+$/, "").toUpperCase()}</span>;
      })}
    </div>
  );
};

// --- рисунки (плоский стиль, тёмный контур)
const SW2 = 5;
const pores = (x: number, y: number, w: number, h: number, n: number, seed: string) => Array.from({ length: n }).map((_, i) => (
  <ellipse key={i} cx={x + random(`${seed}x${i}`) * w} cy={y + random(`${seed}y${i}`) * h} rx={3 + random(`${seed}r${i}`) * 6} ry={1.6 + random(`${seed}q${i}`) * 2} fill="#8a6a44" opacity={0.75} />
));

const Room: React.FC<{ hi: (k: string) => number; shine: number }> = ({ hi, shine }) => {
  // локальные координаты 700x560
  const glow = (k: string) => hi(k) > 0 ? `drop-shadow(0 0 ${8 + 10 * Math.sin(hi(k) * Math.PI)}px rgba(255,200,80,${0.9 * Math.min(1, hi(k) * 3)}))` : undefined;
  const bump = (k: string) => 1 + 0.06 * Math.sin(Math.min(1, hi(k) * 2) * Math.PI);
  return (
    <svg viewBox="0 0 700 560" width={700} height={560} overflow="visible">
      {/* стена и арочное окно */}
      <rect x={0} y={0} width={700} height={400} fill="#EADBB8" stroke={INK} strokeWidth={SW2} />
      <path d="M 250 330 L 250 150 A 100 100 0 0 1 450 150 L 450 330 Z" fill="#9FD0E6" stroke={INK} strokeWidth={SW2} />
      <path d="M 252 290 Q 320 240 380 275 T 448 262 L 448 328 L 252 328 Z" fill="#8FB36B" />
      <path d="M 300 300 l 10 -60 l 10 60 z M 395 300 l 9 -48 l 9 48 z" fill="#4F7A3A" stroke={INK} strokeWidth={3} />
      <line x1={350} y1={50} x2={350} y2={330} stroke={INK} strokeWidth={4} /><line x1={250} y1={190} x2={450} y2={190} stroke={INK} strokeWidth={4} />
      {/* пол — плитка травертина с бликом */}
      <g style={{ filter: glow("floor") }} transform={`translate(350 480) scale(${bump("floor")}) translate(-350 -480)`}>
        <path d="M 0 400 L 700 400 L 700 560 L 0 560 Z" fill={TRAV} stroke={INK} strokeWidth={SW2} />
        {[0.25, 0.55, 1].map((v, i) => <line key={i} x1={0} y1={400 + 160 * v * v} x2={700} y2={400 + 160 * v * v} stroke="#a88a5f" strokeWidth={3} />)}
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => <line key={`v${i}`} x1={350 + i * 90} y1={400} x2={350 + i * 190} y2={560} stroke="#a88a5f" strokeWidth={3} />)}
        {pores(10, 410, 680, 140, 40, "fl")}
        <clipPath id="flc"><path d="M 0 400 L 700 400 L 700 560 L 0 560 Z" /></clipPath>
        <g clipPath="url(#flc)"><path d={`M ${-200 + shine * 1100} 400 l 80 0 l -60 160 l -80 0 z`} fill="rgba(255,255,255,0.65)" /></g>
      </g>
      {/* ступени слева */}
      <g style={{ filter: glow("stairs") }} transform={`translate(120 400) scale(${bump("stairs")}) translate(-120 -400)`}>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}><rect x={0} y={400 - (i + 1) * 46} width={230 - i * 52} height={46} fill={i % 2 ? "#DDC79B" : TRAV} stroke={INK} strokeWidth={SW2} />
            <line x1={4} y1={400 - (i + 1) * 46 + 6} x2={226 - i * 52} y2={400 - (i + 1) * 46 + 6} stroke="rgba(255,255,255,0.7)" strokeWidth={3} /></g>
        ))}
      </g>
      {/* тумба с травертиновой столешницей и раковиной справа */}
      <g style={{ filter: glow("bath") }} transform={`translate(590 330) scale(${bump("bath")}) translate(-590 -330)`}>
        <rect x={505} y={110} width={150} height={120} rx={60} fill="#CFE6EE" stroke={INK} strokeWidth={SW2} />
        <path d="M 520 150 q 20 -25 45 -10" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
        <rect x={500} y={300} width={170} height={100} fill="#8A5A35" stroke={INK} strokeWidth={SW2} />
        <line x1={585} y1={300} x2={585} y2={400} stroke={INK} strokeWidth={4} /><circle cx={570} cy={350} r={5} fill={INK} /><circle cx={600} cy={350} r={5} fill={INK} />
        <rect x={488} y={276} width={194} height={26} rx={4} fill={TRAV} stroke={INK} strokeWidth={SW2} />
        {pores(492, 280, 186, 18, 8, "ct")}
        <ellipse cx={585} cy={276} rx={52} ry={11} fill="#fff" stroke={INK} strokeWidth={4} />
        <path d="M 585 266 L 585 236 Q 585 222 600 222 L 612 222" fill="none" stroke="#C99536" strokeWidth={8} strokeLinecap="round" />
      </g>
    </svg>
  );
};

const Tag: React.FC<{ text: string; k: number; x: number; y: number; rot?: number }> = ({ text, k, x, y, rot = -4 }) => (
  <div style={{ position: "absolute", left: x, top: y, translate: "-50% -50%", scale: String(interpolate(k, [0, 1], [0.3, 1])), opacity: interpolate(k, [0, 0.3], [0, 1], clamp), rotate: `${rot}deg` }}>
    <div style={{ background: "#F3E9CF", border: `4px solid ${INK}`, borderRadius: 10, padding: "2px 22px 6px", boxShadow: "0 6px 0 rgba(43,29,18,0.35)" }}>
      <span style={{ fontFamily: HAND, fontWeight: 700, fontSize: 64, color: RED, letterSpacing: "0.08em" }}>{text}</span>
    </div>
  </div>
);

/** изометрическая плита травертина: верх с порами + торец */
const Slab: React.FC<{ spots: number; gloss: number; clean: number; seed?: string }> = ({ spots, gloss, clean, seed = "sl" }) => {
  const top = "M 60 120 L 420 40 L 640 140 L 280 230 Z";
  return (
    <svg viewBox="0 0 700 330" width={700} height={330} overflow="visible">
      <ellipse cx={350} cy={300} rx={300} ry={26} fill="rgba(43,29,18,0.25)" />
      <path d="M 60 120 L 280 230 L 280 290 L 60 180 Z" fill="#C9AE80" stroke={INK} strokeWidth={SW2} />
      <path d="M 280 230 L 640 140 L 640 200 L 280 290 Z" fill="#D8C094" stroke={INK} strokeWidth={SW2} />
      <path d={top} fill={TRAV} stroke={INK} strokeWidth={SW2} />
      <clipPath id={`${seed}c`}><path d={top} /></clipPath>
      <g clipPath={`url(#${seed}c)`}>
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M 40 ${120 + i * 26} L 660 ${-10 + i * 26 + 40}`} stroke="rgba(170,135,90,0.45)" strokeWidth={8} />)}
        {Array.from({ length: 34 }).map((_, i) => { const u = random(`${seed}u${i}`), v = random(`${seed}v${i}`);
          const px = 60 + u * 360 + v * 220, py = 120 - u * 80 + v * 110;
          return <ellipse key={i} cx={px} cy={py} rx={4 + random(`${seed}r${i}`) * 6} ry={2} fill="#8a6a44" opacity={0.7} />; })}
        {/* матовые пятна от кислоты */}
        {[[250, 120, 46], [380, 110, 38], [470, 150, 52], [320, 170, 30]].map(([cx, cy, r], i) => (
          <ellipse key={`s${i}`} cx={cx} cy={cy} rx={r * Math.min(1, spots * 1.5 - i * 0.15)} ry={r * 0.5 * Math.min(1, spots * 1.5 - i * 0.15)} fill="rgba(120,95,60,0.55)" opacity={Math.max(0, 1 - clean)} />
        ))}
        {/* пропитка: голубоватый блеск растекается по поверхности */}
        <rect x={0} y={0} width={700 * gloss} height={330} fill="rgba(170,215,235,0.35)" />
        {gloss > 0 ? <path d={`M ${gloss * 700 - 120} 20 l 60 0 l -90 260 l -60 0 z`} fill="rgba(255,255,255,0.55)" /> : null}
      </g>
    </svg>
  );
};

const Lemon: React.FC = () => (<svg viewBox="0 0 120 120" width={120} height={120}><circle cx={60} cy={60} r={50} fill="#F7D33B" stroke={INK} strokeWidth={SW2} />
  <circle cx={60} cy={60} r={38} fill="#FCE98A" stroke="#E0B22A" strokeWidth={3} />{[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={60} y1={60} x2={60 + 36 * Math.cos(i * Math.PI / 3)} y2={60 + 36 * Math.sin(i * Math.PI / 3)} stroke="#E0B22A" strokeWidth={3} />)}</svg>);
const Vinegar: React.FC = () => (<svg viewBox="0 0 90 190" width={90} height={190}><rect x={33} y={4} width={24} height={30} rx={4} fill="#7B4A2A" stroke={INK} strokeWidth={SW2} />
  <path d="M 30 34 L 60 34 L 60 60 Q 84 74 84 100 L 84 178 Q 84 186 76 186 L 14 186 Q 6 186 6 178 L 6 100 Q 6 74 30 60 Z" fill="#DDEFD9" stroke={INK} strokeWidth={SW2} />
  <rect x={14} y={112} width={62} height={44} rx={6} fill="#fff" stroke={INK} strokeWidth={3} /><text x={45} y={143} textAnchor="middle" fontFamily="Amatic SC" fontWeight={700} fontSize={26} fill={RED}>УКСУС</text></svg>);
const Wine: React.FC = () => (<svg viewBox="0 0 100 190" width={100} height={190}><path d="M 14 10 L 86 10 Q 90 80 50 96 Q 10 80 14 10 Z" fill="#F4F0EA" stroke={INK} strokeWidth={SW2} />
  <path d="M 18 42 L 82 42 Q 82 82 50 92 Q 18 82 18 42 Z" fill="#8E1B2A" /><line x1={50} y1={96} x2={50} y2={170} stroke={INK} strokeWidth={SW2} /><ellipse cx={50} cy={176} rx={32} ry={9} fill="#F4F0EA" stroke={INK} strokeWidth={SW2} /></svg>);
const Brush: React.FC = () => (<svg viewBox="0 0 140 260" width={140} height={260}><rect x={56} y={0} width={28} height={140} rx={12} fill="#A66B3A" stroke={INK} strokeWidth={SW2} />
  <rect x={36} y={130} width={68} height={40} rx={6} fill="#B9BEC6" stroke={INK} strokeWidth={SW2} /><path d="M 36 170 L 104 170 L 112 250 L 28 250 Z" fill="#E7C98B" stroke={INK} strokeWidth={SW2} />
  {[44, 58, 72, 86, 100].map((x) => <line key={x} x1={x} y1={176} x2={x + (x - 70) * 0.15} y2={246} stroke="#B58F4E" strokeWidth={3} />)}</svg>);
const Spray: React.FC = () => (<svg viewBox="0 0 150 260" width={150} height={260}><path d="M 40 20 L 110 20 L 128 44 L 100 50 L 100 80 L 50 80 Z" fill="#3B4850" stroke={INK} strokeWidth={SW2} />
  <path d="M 30 80 L 120 80 L 130 250 L 20 250 Z" fill="#9ED8C6" stroke={INK} strokeWidth={SW2} /><rect x={34} y={130} width={82} height={70} rx={8} fill="#fff" stroke={INK} strokeWidth={3} />
  <text x={75} y={178} textAnchor="middle" fontFamily="Amatic SC" fontWeight={700} fontSize={44} fill="#2F7D4A">pH 7</text></svg>);

const Check: React.FC<{ ok: boolean; k: number; x: number; y: number }> = ({ ok, k, x, y }) => (
  <div style={{ position: "absolute", left: x, top: y, translate: "-50% -50%", scale: String(interpolate(k, [0, 1], [2.4, 1])), opacity: interpolate(k, [0, 0.25], [0, 1], clamp), rotate: "-8deg" }}>
    <svg viewBox="0 0 140 140" width={140} height={140}>
      <circle cx={70} cy={70} r={60} fill="none" stroke={ok ? "#2F7D4A" : RED} strokeWidth={10} />
      {ok ? <path d="M 38 72 L 62 96 L 104 46" fill="none" stroke="#2F7D4A" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
        : <path d="M 44 44 L 96 96 M 96 44 L 44 96" stroke={RED} strokeWidth={14} strokeLinecap="round" />}
    </svg>
  </div>
);

const ScrollScene: React.FC<{ c: RomeIns; durF: number; dir: string }> = ({ c, durF, dir }) => {
  const { f, t, fps } = useT();
  const m = c.marks ?? {};
  const dur = durF / fps;
  const X = 150, Y = 318, W = 820, H = 1414;
  // разворачивание свитка и сворачивание в конце
  const un = interpolate(f, [0, 16], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) * interpolate(f, [durF - 9, durF], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
  const half = H / 2 * un, cy = Y + H / 2;
  const imp = m.important ?? 5.1, acid = m.acid ?? 7.8, prot = m.protect ?? 10.3, neut = m.neutral ?? 12.4;
  const protStart = m.protectStart ?? prot - 1.7, neutStart = m.neutralStart ?? neut - 0.5;
  // фазы
  const roomOut = interpolate(t, [imp - 0.25, imp + 0.1], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const hiK = (key: string) => m[key] === undefined ? 0 : interpolate(t, [m[key], m[key] + 0.6], [0, 1], clamp);
  const impK = sp(f, fps, imp, { damping: 9, stiffness: 220, mass: 0.7 });
  const impShake = t > imp && t < imp + 0.3 ? Math.sin(f * 8) * 10 * (1 - (t - imp) / 0.3) : 0;
  const impShrink = interpolate(t, [imp + 0.7, imp + 1.0], [0, 1], { ...clamp, easing: ease });
  const slabIn = sp(f, fps, imp + 0.75, { damping: 15 });
  const hz = (i: number) => sp(f, fps, acid - 0.35 + i * 0.12, { damping: 13 });
  const drop = (i: number) => interpolate(t, [acid + 0.05 + i * 0.12, acid + 0.45 + i * 0.12], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const spots = interpolate(t, [acid + 0.4, acid + 1.0], [0, 1], clamp);
  const hzOut = interpolate(t, [protStart - 0.2, protStart + 0.2], [0, 1], clamp);
  const clean = interpolate(t, [protStart, protStart + 0.4], [0, 1], clamp);
  const brushU = interpolate(t, [protStart + 0.2, prot + 0.2], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const gloss = brushU;
  const brushOut = interpolate(t, [neutStart - 0.2, neutStart + 0.1], [0, 1], clamp);
  const sprayK = sp(f, fps, neutStart, { damping: 14 });
  const wipe = t > neut ? Math.sin((t - neut) * 9) : 0;
  const title = (() => {
    if (t < imp - 0.2) return { small: "поверхность", big: "ГЛАДКАЯ", at: m.smooth ?? 1.0 };
    if (t < acid - 0.1) return null;
    if (t < protStart) return { small: "травертин не любит", big: "КИСЛОТУ", at: acid };
    if (t < neutStart) return { small: "защитный состав", big: "ПРОПИТКА", at: prot };
    return { small: "моем средством pH 7", big: "НЕЙТРАЛЬНО", at: neut };
  })();
  const tk = title ? interpolate(t, [title.at - 0.05, title.at + 0.45], [0, 1], clamp) : 0;
  const expr = t < imp ? "happy" : t < acid + 0.2 ? "think" : t < protStart ? "shock" : t < neutStart ? "cool" : "joy";
  const SX = 190, SY = 520; // сцена
  return (
    <AbsoluteFill>
      <WarmBg tex={`${dir}/fx/rome/pores.png`} />
      <AbsoluteFill style={{ clipPath: `inset(${cy - half}px 0 ${1920 - cy - half}px 0)` }}>
        <Parchment x={X} y={Y} w={W} h={H} />
        {/* заголовок от руки */}
        {title ? (
          <div style={{ position: "absolute", left: 0, right: 0, top: 392, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <HandTitle text={title.small.toUpperCase()} size={54} k={tk} color={INK} shadow="rgba(255,250,235,0.5)" />
            <HandTitle text={title.big} size={title.big.length > 10 ? 104 : title.big.length > 8 ? 124 : 138} k={interpolate(tk, [0.2, 1], [0, 1], clamp)} />
          </div>
        ) : null}
        {/* фаза 1: комната — пол, ступени, ванная */}
        {roomOut < 1 ? (
          <div style={{ position: "absolute", left: SX, top: SY + 70, translate: `${-roomOut * 900}px 0`, rotate: `${-roomOut * 8}deg` }}>
            <Room hi={hiK} shine={interpolate(t, [m.floor ?? 2.5, (m.floor ?? 2.5) + 1.2], [0, 1], clamp)} />
            {m.floor !== undefined ? <Tag text="ПОЛ" k={sp(f, fps, m.floor)} x={350} y={520} rot={-3} /> : null}
            {m.stairs !== undefined ? <Tag text="СТУПЕНИ" k={sp(f, fps, m.stairs)} x={140} y={180} rot={-6} /> : null}
            {m.bath !== undefined ? <Tag text="ВАННАЯ" k={sp(f, fps, m.bath)} x={585} y={60} rot={5} /> : null}
          </div>
        ) : null}
        {/* ВАЖНО! */}
        {t > imp - 0.05 && t < acid ? (
          <div style={{ position: "absolute", left: 0, right: 0, top: interpolate(impShrink, [0, 1], [700, 430]), display: "flex", justifyContent: "center",
            translate: `${impShake}px 0`, scale: String(interpolate(impK, [0, 1], [1.6, 1]) * interpolate(impShrink, [0, 1], [1, 0.62])), opacity: interpolate(impK, [0, 0.2], [0, 1], clamp) }}>
            <HandTitle text="ВАЖНО!" size={230} k={1} />
          </div>
        ) : null}
        {/* фазы 2–4: плита травертина */}
        {t > imp + 0.6 ? (
          <div style={{ position: "absolute", left: SX, top: SY + 330, opacity: interpolate(slabIn, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - slabIn) * 120}px` }}>
            <Slab spots={spots} gloss={gloss} clean={clean} />
            {/* шипение на пятнах */}
            {spots > 0 && clean < 1 ? Array.from({ length: 14 }).map((_, i) => {
              const u = ((t - acid) * 1.2 + random(`fz${i}`)) % 1;
              return <div key={i} style={{ position: "absolute", left: 220 + random(`fx${i}`) * 280, top: 150 - u * 120, width: 12, height: 12, borderRadius: "50%", border: `3px solid ${INK}`, background: "#fff", opacity: (1 - u) * (1 - clean) * Math.min(1, spots * 2) }} />;
            }) : null}
            {/* капли воды держатся шариками — защита работает */}
            {gloss > 0.6 ? [[230, 110], [330, 150], [430, 100], [520, 140]].map(([x, y], i) => {
              const k = sp(f, fps, prot + 0.1 + i * 0.12, { damping: 10 });
              return <div key={i} style={{ position: "absolute", left: x, top: y, width: 34, height: 28, borderRadius: "50% 50% 46% 46%", background: "radial-gradient(circle at 35% 30%, #fff, #8fd0ec 55%, #4a9cc4)",
                border: `3px solid ${INK}`, scale: String(k), opacity: 1 - brushOut * 0.5 }} />;
            }) : null}
          </div>
        ) : null}
        {/* кислоты: лимон, уксус, вино — капают на камень */}
        {t > acid - 0.4 && hzOut < 1 ? [0, 1, 2].map((i) => {
          const k = hz(i); const dx = [270, 470, 680][i];
          const tilt = interpolate(t, [acid - 0.05 + i * 0.12, acid + 0.2 + i * 0.12], [0, i === 0 ? -25 : 35], clamp);
          const d = drop(i);
          const col = ["#F2C81E", "#BFE3C1", "#8E1B2A"][i];
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", left: dx, top: 620, translate: `-50% ${(1 - k) * -200 - hzOut * 400}px`, opacity: interpolate(k, [0, 0.3], [0, 1], clamp) * (1 - hzOut), rotate: `${tilt}deg` }}>
                {i === 0 ? <Lemon /> : i === 1 ? <Vinegar /> : <Wine />}
              </div>
              {d > 0 && d < 1 ? <div style={{ position: "absolute", left: dx - 10, top: 760 + d * 180, width: 20, height: 28, borderRadius: "50% 50% 50% 50% / 60% 60% 40% 40%", background: col, border: `3px solid ${INK}` }} /> : null}
            </React.Fragment>
          );
        }) : null}
        {t > acid + 0.5 && t < protStart ? <Check ok={false} k={sp(f, fps, acid + 0.5, { damping: 10 })} x={830} y={900} /> : null}
        {/* кисть наносит пропитку */}
        {t > protStart && brushOut < 1 ? (
          <div style={{ position: "absolute", left: SX + 60 + brushU * 520, top: SY + 230 + Math.sin(brushU * Math.PI * 3) * 20, rotate: "28deg", opacity: (1 - brushOut) * interpolate(t, [protStart, protStart + 0.2], [0, 1], clamp) }}><Brush /></div>
        ) : null}
        {t > prot && t < neutStart ? <Check ok k={sp(f, fps, prot + 0.15, { damping: 10 })} x={830} y={900} /> : null}
        {/* нейтральное средство: спрей + салфетка */}
        {t > neutStart ? (
          <>
            <div style={{ position: "absolute", left: 640, top: 600, opacity: interpolate(sprayK, [0, 0.3], [0, 1], clamp), translate: `${(1 - sprayK) * 200}px 0`, rotate: "-12deg" }}><Spray /></div>
            {Array.from({ length: 16 }).map((_, i) => {
              const u = ((t - neutStart) * 2 + random(`sp${i}`)) % 1;
              return <div key={i} style={{ position: "absolute", left: 630 - u * 220, top: 640 + (random(`sy${i}`) - 0.5) * u * 160, width: 9, height: 9, borderRadius: "50%", background: "#9ED8C6", opacity: (1 - u) * sprayK }} />;
            })}
            {t > neut ? <div style={{ position: "absolute", left: SX + 250 + wipe * 110, top: SY + 400, width: 150, height: 70, borderRadius: 14, background: "#F2A7A0", border: `4px solid ${INK}`, rotate: "-14deg" }} /> : null}
            {t > neut ? <Check ok k={sp(f, fps, neut + 0.2, { damping: 10 })} x={300} y={760} /> : null}
          </>
        ) : null}
        {/* мастер GraniTas в кадре */}
        <div style={{ position: "absolute", inset: 0, opacity: interpolate(t, [0.3, 0.6], [0, 1], clamp), translate: `${interpolate(sp(f, fps, 0.3, { damping: 14 }), [0, 1], [260, 0])}px 0` }}>
          <Person x={840} y={1440} scale={0.95} shirt="#D9131C" pants="#22262E" cap="#22262E" capText="G" expr={expr as any}
            armR={t < imp ? -140 : t > imp && t < imp + 0.8 ? -165 : t > protStart && t < neutStart ? -100 : -20} armL={t < imp ? 20 : t > acid && t < protStart ? -160 : 10}
            item={t > protStart && t < neutStart ? "thumb" : "none"} shake={t > acid + 0.4 && t < acid + 1.2 ? 4 : 0} jump={t > neut + 0.2 ? 10 : 0} />
        </div>
        <HandWords words={c.words ?? []} y={c.textY ?? 1470} endT={dur} />
      </AbsoluteFill>
      {/* валики свитка во время разворачивания */}
      {un > 0.02 && un < 0.995 ? [cy - half, cy + half].map((yy, i) => (
        <div key={i} style={{ position: "absolute", left: X - 30, width: W + 60, top: yy - 22, height: 44, borderRadius: 22,
          background: "linear-gradient(180deg, #E9D9B0 0%, #C9AE7A 45%, #8C6A3C 100%)", border: `3px solid ${INK}`, boxShadow: "0 8px 16px rgba(0,0,0,0.45)" }}>
          <div style={{ position: "absolute", left: -18, top: -6, width: 50, height: 50, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #F6DE8A, #B07D22)", border: `3px solid ${INK}` }} />
          <div style={{ position: "absolute", right: -18, top: -6, width: 50, height: 50, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #F6DE8A, #B07D22)", border: `3px solid ${INK}` }} />
        </div>
      )) : null}
    </AbsoluteFill>
  );
};
