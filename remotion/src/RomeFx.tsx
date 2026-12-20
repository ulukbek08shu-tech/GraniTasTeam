import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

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
  kind: "arch" | "year" | "origin" | "pores" | "duo" | "options" | "plaque" | "medals" | "seal";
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
    default: return null;
  }
};

// ------------------------------------------------------------------ субтитры «рим» (страницы styler со style="rome")
export const RomeCaptionPage: React.FC<{ pg: any; pl: { left: number; top: number; w: number; h: number } }> = ({ pg, pl }) => {
  const { fps } = useVideoConfig();
  const words: RW[] = pg.words.map((w: any) => ({ text: w.text, t: w.start, e: w.end, accent: w.hl }));
  return <RomeWords words={words} y={pl.top + pg.box[1] * pl.h} w={pg.box[2] * pl.w} endT={pg.end} size={64} maxChars={16} />;
};
