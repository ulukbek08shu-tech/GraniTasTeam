import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender } from "remotion";
import { fitText } from "@remotion/layout-utils";

// Комбинирование шрифтов «чтобы выглядело дорого» (образец владельца — урок «#3 / #2 / #1»):
//  intro  — мелкая строка + огромное узкое слово + тонкая узкая строка + рукописное слово поверх
//  over   — узкое слово (тёмно-красное) + рукописное слово другого цвета ПОВЕРХ его нижней части + подпись-выноска
//  swap   — рукописная заглавная вместо первой буквы и рукописная буква внутри второго слова, мелкая рукописная подпись
//  fade   — узкое слово с градиентной заливкой, растворяется книзу в небо + рукописная подпись
export type Combo =
  | { variant: "intro"; small: string; big: string; thin: string; script: string; color?: string }
  | { variant: "over"; big: string; script: string; label?: string; color?: string; scriptColor?: string }
  | { variant: "swap"; line1: [string, string]; line2: [string, string, string]; caption?: string; color?: string }
  | { variant: "fade"; big: string; script: string; color?: string; scriptColor?: string };
export type ComboScene = { src: string; durF: number; combo: Combo; num?: string; fg?: string; top?: number };
export type ComboDemoProps = { dir: string; fps: number; durationInFrames: number; scenes: ComboScene[] };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const COND = "'CbCond'", THIN = "'CbThin'", SCRIPT = "'CbScript'", HAND = "'CbHand'", WIDE = "'CbWide'";
const FONTS: [string, string, string][] = [
  ["CbCond", "fira-sans-extra-condensed", "900"], ["CbThin", "oswald", "300"], ["CbScript", "great-vibes", "400"],
  ["CbHand", "marck-script", "400"], ["CbWide", "unbounded", "700"],
];
let loaded: Promise<void> | null = null;
export const useComboFonts = () => {
  const [h] = React.useState(() => delayRender("combo-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(FONTS.flatMap(([fam, file, w]) => ["cyrillic", "latin"].map((sub) =>
      new FontFace(fam, `url(${staticFile(`fonts/${file}-${sub}-${w}-normal.woff2`)})`, { weight: w }).load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined)))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

/** появление: подъём + масштаб; рукописное — «прописывается» слева направо */
const pop = (f: number, d: number) => {
  const k = interpolate(f - d, [0, 8], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
  return { opacity: interpolate(f - d, [0, 4], [0, 1], clamp), scale: String(0.85 + 0.15 * k), translate: `0 ${(1 - k) * 40}px` } as React.CSSProperties;
};
const write = (f: number, d: number, dur = 14) => {
  const k = interpolate(f - d, [0, dur], [0, 100], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return { clipPath: `inset(-30% ${100 - k}% -30% -10%)` } as React.CSSProperties;
};
const shadow = "0 6px 30px rgba(0,0,0,0.25)";

export const ComboBlock: React.FC<{ c: Combo; width: number }> = ({ c, width }) => {
  const f = useCurrentFrame();
  const W = width * 0.86;
  if (c.variant === "intro") {
    const bs = fitText({ text: c.big, withinWidth: W, fontFamily: COND, fontWeight: "900" }).fontSize;
    const ts = fitText({ text: c.thin, withinWidth: W, fontFamily: THIN, fontWeight: "300" }).fontSize;
    return (
      <div style={{ width: W, position: "relative", textAlign: "center" }}>
        <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 40, color: "#fff", ...pop(f, 0), textShadow: shadow }}>{c.small}</div>
        <div style={{ fontFamily: COND, fontWeight: 900, fontSize: bs, lineHeight: 0.9, color: c.color ?? "#8E1B1B", scale: "1 1.3", transformOrigin: "top", ...pop(f, 4), textShadow: shadow }}>{c.big}</div>
        <div style={{ fontFamily: THIN, fontWeight: 300, fontSize: ts, lineHeight: 1, color: "#fff", marginTop: bs * 0.14, ...pop(f, 9), textShadow: shadow }}>{c.thin}</div>
        <div style={{ position: "absolute", right: -W * 0.02, bottom: -ts * 0.55, fontFamily: SCRIPT, fontSize: ts * 0.95, color: "#fff", rotate: "-6deg", ...write(f, 14) }}>{c.script}</div>
      </div>
    );
  }
  if (c.variant === "over") {
    const bs = Math.min(420, fitText({ text: c.big, withinWidth: W * 0.92, fontFamily: COND, fontWeight: "900" }).fontSize);
    return (
      <div style={{ width: W, position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {c.label ? (
          <div style={{ alignSelf: "flex-start", marginLeft: W * 0.12, marginBottom: 14, fontFamily: THIN, fontWeight: 300, fontSize: 36, color: "#fff", textShadow: shadow,
            opacity: interpolate(f, [12, 18], [0, 1], clamp), display: "flex", alignItems: "flex-end", gap: 10 }}>
            <svg width={40} height={40} style={{ overflow: "visible" }}><path d="M2 38 L26 6 L40 6" stroke="#fff" strokeWidth={2.5} fill="none" /></svg>{c.label}</div>
        ) : null}
        <div style={{ fontFamily: COND, fontWeight: 900, fontSize: bs, lineHeight: 0.85, color: c.color ?? "#9E1B22", scale: "1 1.55", transformOrigin: "top", ...pop(f, 0) }}>{c.big}</div>
        <div style={{ marginTop: -bs * 0.3, fontFamily: SCRIPT, fontSize: bs * 0.62, color: c.scriptColor ?? "#F2C230", rotate: "-4deg",
          textShadow: "0 3px 0 rgba(0,0,0,0.25)", ...write(f, 9) }}>{c.script}</div>
      </div>
    );
  }
  if (c.variant === "swap") {
    const size = 230;
    return (
      <div style={{ width: W, textAlign: "center", color: c.color ?? "#fff", textShadow: shadow }}>
        <div style={{ lineHeight: 0.95, ...pop(f, 0) }}>
          <span style={{ fontFamily: SCRIPT, fontSize: size * 1.25 }}>{c.line1[0]}</span>
          <span style={{ fontFamily: COND, fontWeight: 900, fontSize: size, textTransform: "lowercase" }}>{c.line1[1]}</span>
        </div>
        <div style={{ lineHeight: 0.9, marginTop: -size * 0.1, ...pop(f, 5) }}>
          <span style={{ fontFamily: COND, fontWeight: 900, fontSize: size * 1.05 }}>{c.line2[0]}</span>
          <span style={{ fontFamily: SCRIPT, fontSize: size * 1.1 }}>{c.line2[1]}</span>
          <span style={{ fontFamily: COND, fontWeight: 900, fontSize: size * 1.05 }}>{c.line2[2]}</span>
        </div>
        {c.caption ? <div style={{ fontFamily: SCRIPT, fontSize: 80, marginTop: 10, color: "#fff", textShadow: "0 3px 16px rgba(0,0,0,0.45)", ...write(f, 12) }}>{c.caption}</div> : null}
      </div>
    );
  }
  // fade
  const bs = Math.min(380, fitText({ text: c.big, withinWidth: W * 0.8, fontFamily: COND, fontWeight: "900" }).fontSize);
  const col = c.color ?? "#F6C760";
  return (
    <div style={{ width: W, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
      <div style={{ fontFamily: COND, fontWeight: 900, fontSize: bs, lineHeight: 0.9, scale: "1 1.45", transformOrigin: "top",
        background: `linear-gradient(180deg, ${col} 0%, ${col} 35%, rgba(255,255,255,0) 100%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        opacity: interpolate(f, [0, 10], [0, 1], clamp), translate: `0 ${interpolate(f, [0, 12], [30, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px` }}>{c.big}</div>
      <div style={{ position: "absolute", top: bs * 1.05, right: W * 0.16, fontFamily: HAND, fontSize: bs * 0.3, color: c.scriptColor ?? "#1E4FA0", rotate: "-5deg", ...write(f, 10) }}>{c.script}</div>
    </div>
  );
};

const Scene: React.FC<{ s: ComboScene; dir: string }> = ({ s, dir }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const z = interpolate(f, [0, s.durF], [1.04, 1.1]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ scale: String(z) }}><OffthreadVideo src={staticFile(`${dir}/${s.src}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.12) 35%, rgba(0,0,0,0) 55%)" }} />
      {s.num ? <AbsoluteFill style={{ alignItems: "center", top: height * 0.07 }}>
        <div style={{ fontFamily: WIDE, fontWeight: 700, fontStyle: "italic", fontSize: 74, color: "#fff", textShadow: shadow, ...pop(f, 0) }}>{s.num}</div></AbsoluteFill> : null}
      <AbsoluteFill style={{ alignItems: "center", top: height * (s.top ?? 0.15) }}><ComboBlock c={s.combo} width={width} /></AbsoluteFill>
      {s.fg ? <AbsoluteFill style={{ scale: String(z) }}><OffthreadVideo src={staticFile(`${dir}/${s.fg}`)} muted transparent style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill> : null}
      <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [0, 3], [0.5, 0], clamp) }} />
    </AbsoluteFill>
  );
};

export const ComboDemo: React.FC<ComboDemoProps> = (p) => {
  const ok = useComboFonts();
  if (!ok) return null;
  let t = 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {p.scenes.map((s, i) => { const from = t; t += s.durF; return <Sequence key={i} from={from} durationInFrames={s.durF}><Scene s={s} dir={p.dir} /></Sequence>; })}
    </AbsoluteFill>
  );
};
