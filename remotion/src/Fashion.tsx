import React from "react";
import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender, random } from "remotion";
import { fitText } from "@remotion/layout-utils";

// Фэшн-ролик: начало — модная съёмка образа (ч/б + золото, плёнка, кашетирование, фото-стоп-кадры, текст за героем),
// затем — цветная часть про мероприятие в бит.
export type FashionShot = {
  src: string; startF: number; durF: number; part: "intro" | "event";
  rate?: number;                 // скорость воспроизведения
  ramp?: "fs" | "sf";            // рамп скорости: быстро→медленно / медленно→быстро
  bumps?: number;                // удар-зум и тряска на каждую долю (длина доли в кадрах)
  whipIn?: number; whipOut?: number; // переход-«хлыст» с размытием (направление ±1)
  srcs?: string[];               // разделённый экран: три полосы
  shakeIn?: boolean;
  flash?: boolean;               // вспышка на входе
  punch?: boolean;               // удар-зум на входе
  freezeAt?: number;             // кадр внутри шота: стоп-кадр «фотография»
  freezeLabel?: string;
  behind?: { text: string; fg: string; sub?: string; y: number }; // огромный текст за героем (fg — альфа-видео героя)
  top?: string;                  // машинописная строка сверху
  center?: string;               // крупное слово по центру (засечки)
  centerSub?: string;
  poster?: { small?: string; big?: string; line?: string }; // подписи части «мероприятие»
  stamp?: { big: string; small: string; at: number };       // печать «ДЕЛО ЗАКРЫТО»
};
export type FashionProps = { dir: string; fps: number; durationInFrames: number; introEnd: number; shots: FashionShot[]; handle?: string };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SERIF = "'PlayfairF'", MONO = "'PTMonoF'", COND = "'FiraCondF'", WIDE = "'UnboundedF'";
const FONTS: [string, string, string][] = [
  ["PlayfairF", "playfair-display", "400"], ["PlayfairF", "playfair-display", "900"], ["PTMonoF", "pt-mono", "400"],
  ["FiraCondF", "fira-sans-extra-condensed", "900"], ["UnboundedF", "unbounded", "700"],
];
let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("fashion-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(FONTS.flatMap(([fam, file, w]) => ["cyrillic", "latin"].map((sub) =>
      new FontFace(fam, `url(${staticFile(`fonts/${file}-${sub}-${w}-normal.woff2`)})`, { weight: w }).load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined)))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const Grain: React.FC<{ amount: number }> = ({ amount }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: amount, mixBlendMode: "overlay", pointerEvents: "none" }}>
      <svg width="100%" height="100%"><filter id={`g${f}`}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={f % 50} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter={`url(#g${f})`} /></svg>
    </AbsoluteFill>
  );
};

const Video: React.FC<{ src: string; rate?: number; style?: React.CSSProperties; alpha?: boolean }> = ({ src, rate, style, alpha }) => (
  <OffthreadVideo src={staticFile(src)} muted transparent={alpha} playbackRate={rate ?? 1} style={{ width: "100%", height: "100%", objectFit: "cover", ...style }} />
);

/** Машинописная строка: буквы появляются по одной */
const Typed: React.FC<{ text: string; start?: number; size?: number; color?: string; spacing?: number }> = ({ text, start = 0, size = 40, color = "#F3EDE2", spacing = 0.28 }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor((f - start) / 1.6)));
  const caret = f - start >= 0 && Math.floor(f / 8) % 2 === 0;
  return <div style={{ fontFamily: MONO, fontSize: size, color, letterSpacing: `${spacing}em`, textTransform: "uppercase", whiteSpace: "pre" }}>
    {text.slice(0, n)}<span style={{ opacity: caret ? 1 : 0 }}>▍</span></div>;
};

export const rampSpeed = (u: number, ramp?: string) => {
  if (!ramp) return 1;
  const sg = (x: number) => 1 / (1 + Math.exp(-x));
  return ramp === "fs" ? 0.3 + 2.1 * (1 - sg((u - 0.45) / 0.05)) : 0.3 + 2.1 * sg((u - 0.6) / 0.05);
};
const rampFrame = (f: number, durF: number, ramp?: string) => { let acc = 0; for (let i = 0; i < f; i++) acc += rampSpeed(i / durF, ramp); return Math.round(acc); };

/** разделённый экран: три вертикальные полосы появляются по очереди */
const Split: React.FC<{ srcs: string[]; dir: string; durF: number; width: number; height: number }> = ({ srcs, dir, durF, width, height }) => {
  const f = useCurrentFrame();
  const w = width / srcs.length;
  return (
    <AbsoluteFill style={{ background: "#0b0b0b" }}>
      {srcs.map((sr, k) => {
        const st = Math.round((k * durF) / srcs.length * 0.75);
        const e = interpolate(f - st, [0, 6], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const dy = (k % 2 ? 1 : -1) * height * (1 - e);
        return (
          <div key={k} style={{ position: "absolute", left: k * w + 4, top: 0, width: w - 8, height, overflow: "hidden", translate: `0 ${dy}px`, opacity: e > 0 ? 1 : 0 }}>
            <div style={{ position: "absolute", left: -(width - w) / 2, top: 0, width, height, scale: String(interpolate(f, [st, durF], [1.12, 1.2], clamp)) }}>
              {f >= st ? <Sequence from={st} layout="none"><Video src={`${dir}/${sr}`} /></Sequence> : null}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Shot: React.FC<{ s: FashionShot; dir: string; width: number; height: number }> = ({ s, dir, width, height }) => {
  const f = useCurrentFrame();
  const intro = s.part === "intro";
  const src = `${dir}/${s.src}`;
  const frozen = s.freezeAt !== undefined && f >= s.freezeAt;
  // движение камеры: медленный наезд; удар-зум на входе
  const push = interpolate(f, [0, s.durF], [1.0, intro ? 1.07 : 1.05]);
  const punch = s.punch ? interpolate(f, [0, 6], [1.16, 1], { ...clamp, easing: Easing.out(Easing.cubic) }) : interpolate(f, [0, 5], [1.04, 1], clamp);
  const grade = intro ? "contrast(1.06)" : "saturate(1.18) contrast(1.06) brightness(1.03)";
  const vid = (
    <AbsoluteFill style={{ scale: String(push * punch), filter: grade }}>
      {frozen ? <Freeze frame={s.ramp ? rampFrame(s.freezeAt!, s.durF, s.ramp) : Math.round(s.freezeAt! * (s.rate ?? 1))}><Video src={src} /></Freeze>
        : s.ramp ? <Freeze frame={rampFrame(f, s.durF, s.ramp)}><Video src={src} /></Freeze> : <Video src={src} rate={s.rate} />}
    </AbsoluteFill>
  );
  // стоп-кадр «фотография»: вспышка, рамка, подпись
  const fk = frozen ? f - s.freezeAt! : -1;
  const photoScale = frozen ? interpolate(fk, [0, 8], [1, 0.86], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const photoRot = frozen ? interpolate(fk, [0, 8], [0, -2.2], { ...clamp, easing: Easing.out(Easing.cubic) }) : 0;
  const flashIn = s.flash ? interpolate(f, [0, 4], [0.85, 0], clamp) : 0;
  const flashFreeze = frozen ? interpolate(fk, [0, 1, 6], [1, 0.95, 0], clamp) : 0;
  const tEnd = s.durF;
  let mx = 0, my = 0, msc = 1, mblur = 0, mrot = 0;
  if (s.whipIn && f < 4) { const e = Easing.out(Easing.cubic)(f / 4); mx += s.whipIn * width * 0.5 * (1 - e); mblur += 22 * (1 - e); }
  if (s.whipOut && f > s.durF - 5) { const e = Easing.in(Easing.cubic)((f - (s.durF - 5)) / 5); mx -= s.whipOut * width * 0.5 * e; mblur += 22 * e; }
  if (s.bumps) { const ph = f % s.bumps; const k = Math.exp(-ph / 3); msc *= 1 + 0.045 * k; mx += Math.sin(f * 9.1) * 7 * k; my += Math.cos(f * 7.3) * 5 * k; mrot += Math.sin(f * 5.7) * 0.5 * k; }
  if (s.shakeIn && f < 7) { const k = 1 - f / 7; mx += Math.sin(f * 11) * 16 * k; my += Math.cos(f * 13) * 10 * k; mrot += Math.sin(f * 8) * 1.2 * k; }
  const motion: React.CSSProperties = { translate: `${mx}px ${my}px`, scale: String(msc), rotate: `${mrot}deg`, filter: mblur > 0.5 ? `blur(${mblur}px)` : undefined };

  // текст за героем
  let behind: React.ReactNode = null;
  if (s.behind) {
    const fs = fitText({ text: s.behind.text, withinWidth: width * 0.94, fontFamily: SERIF, fontWeight: "900", letterSpacing: "0.02em" }).fontSize;
    const k = interpolate(f, [2, 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    const grow = interpolate(f, [0, tEnd], [1.0, 1.08]);
    behind = (
      <AbsoluteFill style={{ alignItems: "center", top: height * s.behind.y - fs * 0.62 }}>
        <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: fs, lineHeight: 1, color: "#F6F1E7", letterSpacing: `${interpolate(k, [0, 1], [0.35, 0.02])}em`,
          opacity: k, scale: String(grow), textShadow: "0 10px 40px rgba(0,0,0,0.35)", whiteSpace: "nowrap" }}>{s.behind.text}</div>
      </AbsoluteFill>
    );
  }
  if (s.srcs) return <AbsoluteFill style={motion}><Split srcs={s.srcs.map((x) => x)} dir={dir} durF={s.durF} width={width} height={height} /></AbsoluteFill>;
  return (
    <AbsoluteFill style={{ background: "#0b0b0b", ...motion }}>
      <AbsoluteFill style={{ scale: String(photoScale), rotate: `${photoRot}deg`, border: frozen ? `${interpolate(fk, [0, 8], [0, 22], clamp)}px solid #F4F1EA` : undefined,
        boxShadow: frozen ? "0 40px 90px rgba(0,0,0,0.6)" : undefined, overflow: "hidden" }}>
        {vid}
        {behind}
        {s.behind ? <AbsoluteFill style={{ scale: String(push * punch), filter: grade }}><Video src={`${dir}/${s.behind.fg}`} rate={s.rate} alpha /></AbsoluteFill> : null}
        {/* виньетка */}
        <AbsoluteFill style={{ background: intro ? "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%)" : "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.28) 100%)" }} />
      </AbsoluteFill>
      {frozen && s.freezeLabel ? (
        <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: height * 0.17 }}>
          <div style={{ opacity: interpolate(fk, [4, 10], [0, 1], clamp), translate: `0 ${interpolate(fk, [4, 12], [20, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px` }}>
            <Typed text={s.freezeLabel} start={s.freezeAt! + 4} size={38} color="#F4F1EA" />
          </div>
        </AbsoluteFill>
      ) : null}
      {s.behind?.sub ? (
        <AbsoluteFill style={{ alignItems: "center", top: height * 0.8 }}>
          <div style={{ opacity: interpolate(f, [14, 24], [0, 1], clamp) }}><Typed text={s.behind.sub} start={14} size={34} /></div>
        </AbsoluteFill>
      ) : null}
      {s.top ? <AbsoluteFill style={{ alignItems: "center", top: height * 0.13 }}><Typed text={s.top} start={4} size={40} /></AbsoluteFill> : null}
      {s.center ? (() => {
        const k = interpolate(f, [3, 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const fs = fitText({ text: s.center, withinWidth: width * 0.84, fontFamily: SERIF, fontWeight: "400", letterSpacing: "0.12em" }).fontSize;
        return (
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", background: `rgba(0,0,0,${0.35 * k})` }}>
            <div style={{ fontFamily: SERIF, fontWeight: 400, fontSize: fs, color: "#F6F1E7", letterSpacing: `${interpolate(k, [0, 1], [0.4, 0.12])}em`, opacity: k, whiteSpace: "nowrap" }}>{s.center}</div>
            {s.centerSub ? <div style={{ marginTop: 24, opacity: interpolate(f, [12, 20], [0, 1], clamp) }}><Typed text={s.centerSub} start={12} size={32} /></div> : null}
          </AbsoluteFill>
        );
      })() : null}
      {s.poster ? <Poster p={s.poster} width={width} height={height} /> : null}
      {s.stamp ? <Stamp st={s.stamp} width={width} height={height} /> : null}
      <AbsoluteFill style={{ background: "#fff", opacity: Math.max(flashIn, flashFreeze), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/** подписи части «мероприятие» — утверждённый постерный стиль */
const Poster: React.FC<{ p: NonNullable<FashionShot["poster"]>; width: number; height: number }> = ({ p, width, height }) => {
  const f = useCurrentFrame();
  const fs = p.big ? Math.min(330, fitText({ text: p.big, withinWidth: width * 0.9, fontFamily: COND, fontWeight: "900" }).fontSize) : 0;
  const k = interpolate(f, [0, 7], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
  return (
    <AbsoluteFill style={{ padding: `${height * 0.1}px ${width * 0.05}px`, background: "linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 38%)" }}>
      {p.small ? <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 36, color: "#fff", opacity: interpolate(f, [0, 6], [0, 1], clamp), textShadow: "0 2px 14px rgba(0,0,0,0.5)" }}>{p.small}</div> : null}
      {p.big ? <div style={{ fontFamily: COND, fontWeight: 900, fontSize: fs, lineHeight: 0.92, color: "#F4C63D", textTransform: "uppercase", scale: `1 ${1.25 * k}`,
        transformOrigin: "top left", marginTop: 10, textShadow: "0 6px 30px rgba(0,0,0,0.35)", whiteSpace: "nowrap" }}>{p.big}</div> : null}
      {p.line ? <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 34, color: "#fff", marginTop: p.big ? fs * 0.35 : 10,
        opacity: interpolate(f, [5, 11], [0, 1], clamp), translate: `${interpolate(f, [5, 12], [-30, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px 0`, textShadow: "0 2px 14px rgba(0,0,0,0.55)" }}>• {p.line}</div> : null}
    </AbsoluteFill>
  );
};

const Stamp: React.FC<{ st: NonNullable<FashionShot["stamp"]>; width: number; height: number }> = ({ st, width, height }) => {
  const f = useCurrentFrame() - st.at;
  if (f < 0) return null;
  const sc = interpolate(f, [0, 5], [2.4, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const shake = f >= 5 && f < 10 ? Math.sin(f * 5) * 5 : 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", translate: `${shake}px ${height * 0.2}px` }}>
      <div style={{ scale: String(sc), rotate: "-9deg", opacity: interpolate(f, [0, 3], [0, 0.92], clamp), border: "10px solid #C8202A", borderRadius: 18, padding: "18px 40px",
        color: "#C8202A", textAlign: "center", background: "rgba(244,241,234,0.12)", mixBlendMode: "normal" }}>
        <div style={{ fontFamily: COND, fontWeight: 900, fontSize: 150, lineHeight: 0.95, letterSpacing: "0.03em" }}>{st.big}</div>
        <div style={{ fontFamily: MONO, fontSize: 40, letterSpacing: "0.4em", marginTop: 8 }}>{st.small}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Fashion: React.FC<FashionProps> = (p) => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  if (!ok) return null;
  // кашетирование (полосы «кино») в начале, уезжают на переходе к мероприятию
  const bar = interpolate(f, [p.introEnd - 4, p.introEnd + 8], [height * 0.085, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const grainAmt = f < p.introEnd ? 0.22 : 0.08;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {p.shots.map((s, i) => (
        <Sequence key={i} from={s.startF} durationInFrames={s.durF}><Shot s={s} dir={p.dir} width={width} height={height} /></Sequence>
      ))}
      <Grain amount={grainAmt} />
      {/* лёгкий «свет плёнки» в начале */}
      {f < p.introEnd ? <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + 40 * random(`l${Math.floor(f / 6)}`)}% 0%, rgba(255,200,120,0.10), rgba(0,0,0,0) 55%)`, mixBlendMode: "screen" }} /> : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bar, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bar, background: "#000" }} />
      {/* вспышка-переход между частями */}
      <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [p.introEnd - 2, p.introEnd, p.introEnd + 6], [0, 1, 0], clamp), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
