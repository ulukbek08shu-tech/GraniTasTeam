import React from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { sceneFontFaces } from "./SceneCaptions";

// Фирменные видео-сторис GraniTas (не праздничные): рубрика-плашка, заголовок Unbounded 900, рукописная подпись Caveat, живой звук или музыка
type KClip = { src: string; dur: number; vol?: number; label?: string; gray?: boolean; wipe?: boolean };
export type StoryKitProps = {
  fps: number; durationInFrames: number; dir: string; clips: KClip[];
  kicker?: string; title?: string; sub?: string; cta?: string; ctaAt?: number; hint?: string;
  music?: string; musicFrom?: number; musicVol?: number; credit?: string; titleY?: number; noBrand?: boolean;
};
const Y = "#FFD54A";
const WIDE = "'Unbounded'", HAND = "'Caveat'";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const WIPE = 14;
const shadow = "0 6px 24px rgba(0,0,0,0.55), 0 2px 4px rgba(0,0,0,0.4)";

let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("kit-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(sceneFontFaces((f) => staticFile(f)).map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};
const sp = (f: number, fps: number, at: number, cfg?: any) => spring({ frame: f - Math.round(at * fps), fps, config: { damping: 14, stiffness: 170, mass: 0.8, ...cfg } });

export const kitDuration = (clips: KClip[], fps = 30) => clips.reduce((a, c, i) => a + Math.round(c.dur * fps) - (i > 0 && c.wipe ? WIPE : 0), 0);

const ClipView: React.FC<{ c: KClip; dir: string; d: number; first: boolean }> = ({ c, dir, d, first }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const z = interpolate(f, [0, d], [1.0, 1.07]);
  const flash = first || c.wipe ? 0 : interpolate(f, [0, 5], [0.75, 0], clamp);
  const w = c.wipe ? interpolate(f, [0, WIPE], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) : 1;
  const lk = c.label ? sp(f, fps, c.wipe ? WIPE / fps : 0.1, { damping: 12 }) : 0;
  return (
    <AbsoluteFill style={{ clipPath: w < 1 ? `inset(0 0 0 ${(1 - w) * 100}%)` : undefined }}>
      <AbsoluteFill style={{ scale: String(z) }}>
        <OffthreadVideo src={staticFile(`${dir}/${c.src}`)} muted={!c.vol} volume={c.vol ?? 0}
          style={{ width: "100%", height: "100%", objectFit: "cover", filter: c.gray ? "grayscale(0.85) brightness(0.88) contrast(1.05)" : "saturate(1.06) contrast(1.04)" }} />
      </AbsoluteFill>
      {w < 1 ? <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(1 - w) * 100}%`, width: 10, marginLeft: -5, background: Y, boxShadow: `0 0 24px ${Y}` }} /> : null}
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
      {c.label ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 560, display: "flex", justifyContent: "center", opacity: interpolate(lk, [0, 0.3], [0, 1], clamp), scale: String(interpolate(lk, [0, 1], [1.5, 1])) }}>
          <div style={{ background: c.gray ? "rgba(20,20,22,0.85)" : Y, color: c.gray ? "#fff" : "#141414", fontFamily: WIDE, fontWeight: 900, fontSize: 92, padding: "14px 46px 20px", borderRadius: 26, boxShadow: "0 12px 34px rgba(0,0,0,0.45)" }}>{c.label}</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const StoryKit: React.FC<StoryKitProps> = (p) => {
  const ok = useFonts();
  const f = useCurrentFrame(); const { fps, durationInFrames } = useVideoConfig(); const t = f / fps;
  let at = 0;
  const seqs = p.clips.map((c, i) => {
    const d = Math.round(c.dur * fps); const from = at - (i > 0 && c.wipe ? WIPE : 0); at = from + d;
    return <Sequence key={i} from={from} durationInFrames={d}><ClipView c={c} dir={p.dir} d={d} first={i === 0} /></Sequence>;
  });
  const kk = sp(f, fps, 0.15), tk = sp(f, fps, 0.45), sk = interpolate(t, [0.8, 1.5], [0, 1], { ...clamp, easing: ease });
  const ck = p.cta ? sp(f, fps, p.ctaAt ?? Math.max(1.6, durationInFrames / fps - 3.5)) : 0;
  const mv = p.musicVol ?? 0.5;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {seqs}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.78) 84%, rgba(0,0,0,0.85) 100%)" }} />
      {ok ? (
        <>
          {p.noBrand ? null : <div style={{ position: "absolute", left: 0, right: 0, top: 245, textAlign: "center", fontFamily: WIDE, fontWeight: 700, fontSize: 28, letterSpacing: "0.3em", color: "#fff", textShadow: shadow }}>GRANITAS TEAM</div>}
          {p.kicker ? (
            <div style={{ position: "absolute", left: 0, right: 0, top: 305, display: "flex", justifyContent: "center", opacity: interpolate(kk, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - kk) * -30}px` }}>
              <div style={{ background: Y, color: "#141414", fontFamily: WIDE, fontWeight: 700, fontSize: 32, padding: "10px 26px 12px", borderRadius: 40, letterSpacing: "0.06em" }}>{p.kicker}</div>
            </div>
          ) : null}
          {p.hint ? (
            <div style={{ position: "absolute", left: 0, right: 0, top: 395, display: "flex", justifyContent: "center", gap: 12, alignItems: "center", opacity: interpolate(t, [0.6, 1.0], [0, 0.95], clamp) * (0.75 + 0.25 * Math.sin(f / 6)) }}>
              <svg width={40} height={34} viewBox="0 0 40 34"><path d="M3 12 H11 L21 4 V30 L11 22 H3 Z" fill="#fff" /><path d="M27 10 Q32 17 27 24 M31 6 Q39 17 31 28" stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" /></svg>
              <span style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 28, color: "#fff", textShadow: shadow }}>{p.hint}</span>
            </div>
          ) : null}
          {p.title || p.sub ? (
            <div style={{ position: "absolute", left: 70, right: 60, bottom: 1920 - (p.cta ? 1570 : 1650), display: "flex", flexDirection: "column", gap: 14 }}>
              {p.title ? <div style={{ fontFamily: WIDE, fontWeight: 900, fontSize: 80, lineHeight: 1.06, color: "#fff", textShadow: shadow, whiteSpace: "pre-line",
                opacity: interpolate(tk, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - tk) * 60}px` }}>{p.title}</div> : null}
              {p.sub ? <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: 70, lineHeight: 1, color: Y, textShadow: shadow, paddingLeft: 6,
                clipPath: `inset(-30% ${(1 - sk) * 100}% -30% 0)` }}>{p.sub}</div> : null}
            </div>
          ) : null}
          {p.cta ? (
            <div style={{ position: "absolute", left: 0, right: 0, top: 1600, display: "flex", justifyContent: "center", opacity: interpolate(ck, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - ck) * 50}px` }}>
              <div style={{ background: "#fff", color: "#141414", fontFamily: WIDE, fontWeight: 700, fontSize: 36, padding: "16px 34px", borderRadius: 60, scale: String(1 + 0.03 * Math.sin(f / 5)), boxShadow: "0 10px 30px rgba(0,0,0,0.4)" }}>{p.cta}</div>
            </div>
          ) : null}
        </>
      ) : null}
      {p.credit ? <div style={{ position: "absolute", left: 0, right: 0, top: 1800, textAlign: "center", fontFamily: WIDE, fontSize: 18, color: "rgba(255,255,255,0.7)" }}>{p.credit}</div> : null}
      {p.music ? <Audio src={staticFile(`${p.dir}/${p.music}`)} startFrom={Math.round((p.musicFrom ?? 0) * fps)}
        volume={(fr) => mv * interpolate(fr, [0, 12, durationInFrames - 20, durationInFrames], [0, 1, 1, 0], clamp)} /> : null}
    </AbsoluteFill>
  );
};
