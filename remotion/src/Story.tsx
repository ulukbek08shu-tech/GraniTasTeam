import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender } from "remotion";
import { fitText } from "@remotion/layout-utils";
import { sceneFontFaces } from "./SceneCaptions";

// Reels-история из клипов: постерный текст (утверждённый стиль), склейки в бит, дроп на финале.
export type StoryShot = { src: string; beats: number; head?: string; small?: string[]; punch?: boolean; flash?: boolean };
export type StoryProps = {
  dir: string; fps: number; durationInFrames: number; beat: number; color: string;
  title: { pre: string; preRight: string; text: string; swap?: number; serif: string };
  shots: StoryShot[];
  end: { bg: string; line1: string; big: string; line2: string; cta: string; handle: string; beats: number };
  grade: string; loop?: boolean;
};
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const HEAD = "'Fira Sans Extra Condensed'", SMALL = "'Unbounded'", SERIF = "'Cormorant Garamond'", SCRIPT = "'Playfair Display'";

let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("story-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(sceneFontFaces((f) => staticFile(f)).map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const Clip: React.FC<{ src: string; durF: number; grade: string; punch?: boolean }> = ({ src, durF, grade, punch }) => {
  const f = useCurrentFrame();
  const z = (punch ? interpolate(f, [0, 5], [1.14, 1], { ...clamp, easing: Easing.out(Easing.cubic) }) : interpolate(f, [0, 4], [1.05, 1], clamp))
    * interpolate(f, [0, durF], [1, 1.05]);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ scale: String(z), filter: grade }}>
        <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 34%, rgba(0,0,0,0) 75%, rgba(0,0,0,0.25) 100%)" }} />
    </AbsoluteFill>
  );
};

/** заголовок кадра: огромное слово в цвете ролика + мелкие белые строки с «•» */
const ShotText: React.FC<{ head?: string; small?: string[]; color: string }> = ({ head, small, color }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const W = width * 0.88;
  let hs = 0;
  if (head) {
    try { hs = fitText({ text: head, withinWidth: W, fontFamily: HEAD, fontWeight: 900 }).fontSize; } catch (e) { hs = 200; }
    hs = Math.min(hs, height * 0.17 / 1.32);
  }
  const hp = spring({ frame: f - 1, fps, config: { damping: 17, stiffness: 210, mass: 0.7 } });
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: height * 0.13, display: "flex", flexDirection: "column", alignItems: head ? "flex-start" : "center", maxWidth: W }}>
        {head ? <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: hs, lineHeight: 0.86, color, whiteSpace: "nowrap", transform: "scaleY(1.32)",
          transformOrigin: "center bottom", opacity: interpolate(hp, [0, 0.35], [0, 1], clamp), scale: String(interpolate(hp, [0, 1], [1.12, 1])),
          textShadow: "0 8px 30px rgba(0,0,0,0.25)" }}>{head}</div> : null}
        <div style={{ marginTop: head ? hs * 0.1 : 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {(small ?? []).map((s, i) => {
            const sp = spring({ frame: f - 5 - i * 4, fps, config: { damping: 16, stiffness: 220 } });
            return <div key={i} style={{ fontFamily: SMALL, fontWeight: 700, fontSize: width * 0.05, color: "#fff", whiteSpace: "nowrap", lineHeight: 1.05,
              textShadow: "0 2px 12px rgba(0,0,0,0.55)", opacity: interpolate(sp, [0, 0.5], [0, 1], clamp), translate: `0 ${interpolate(sp, [0, 1], [24, 0])}px` }}>• {s}</div>;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ p: StoryProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const W = width * 0.92, word = p.title.text.toUpperCase();
  let hs = 200, ser = 80;
  try { hs = fitText({ text: word, withinWidth: W, fontFamily: HEAD, fontWeight: 900 }).fontSize; } catch (e) { /* */ }
  hs = Math.min(hs, height * 0.17 / 1.32);
  try { ser = Math.min(hs * 0.6, fitText({ text: p.title.serif.toUpperCase(), withinWidth: W * 0.98, fontFamily: SERIF, fontWeight: 300 }).fontSize); } catch (e) { /* */ }
  const inn = spring({ frame: f, fps, config: { damping: 16, stiffness: 170 } });
  const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 16, stiffness: 200 } });
  const small = { fontFamily: SMALL, fontWeight: 700, fontSize: width * 0.048, color: "#fff", textShadow: "0 2px 12px rgba(0,0,0,.45)", lineHeight: 1 } as const;
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: height * 0.12, width: W, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", padding: `0 ${W * 0.05}px`, marginBottom: hs * 0.34 }}>
          <span style={{ ...small, opacity: sp(3) }}>{p.title.pre}</span><span style={{ ...small, opacity: sp(7) }}>{p.title.preRight}</span>
        </div>
        <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: hs, lineHeight: 0.86, color: p.color, textAlign: "center", whiteSpace: "nowrap",
          transform: "scaleY(1.32)", transformOrigin: "center bottom", opacity: interpolate(inn, [0, 0.35], [0, 1], clamp), scale: String(interpolate(inn, [0, 1], [1.1, 1])),
          textShadow: "0 10px 34px rgba(0,0,0,0.28)" }}>
          {[...word].map((ch, i) => i === p.title.swap ? <span key={i} style={{ fontFamily: SCRIPT, fontStyle: "italic", fontWeight: 700, fontSize: hs * 1.22,
            display: "inline-block", transform: "scaleY(0.82) translateY(-6%)", margin: `0 ${hs * 0.02}px` }}>{ch.toLowerCase()}</span> : <span key={i}>{ch}</span>)}
        </div>
        <div style={{ fontFamily: SERIF, fontWeight: 300, fontSize: ser, color: "#fff", textAlign: "center", whiteSpace: "nowrap", marginTop: hs * 0.12,
          textTransform: "uppercase", opacity: sp(10), textShadow: "0 2px 16px rgba(0,0,0,.4)" }}>{p.title.serif}</div>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC<{ p: StoryProps; durF: number }> = ({ p, durF }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 15, stiffness: 180 } });
  const up = (k: number) => ({ opacity: interpolate(k, [0, 0.4], [0, 1], clamp), translate: `0 ${interpolate(k, [0, 1], [40, 0])}px` });
  let hs = 200;
  try { hs = Math.min(height * 0.13, fitText({ text: p.end.big, withinWidth: width * 0.86, fontFamily: HEAD, fontWeight: 900 }).fontSize); } catch (e) { /* */ }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: `${p.grade} blur(14px) brightness(0.55)`, scale: "1.1" }}>
        <OffthreadVideo src={staticFile(`${p.dir}/${p.end.bg}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center" }}>
        <div style={{ position: "absolute", top: height * 0.24, fontFamily: SMALL, fontWeight: 700, fontSize: width * 0.05, color: "#fff", ...up(sp(0)) }}>{p.end.line1}</div>
        <div style={{ position: "absolute", top: height * 0.29, fontFamily: HEAD, fontWeight: 900, fontSize: hs, lineHeight: 0.86, color: p.color, transform: "scaleY(1.3)",
          whiteSpace: "nowrap", ...up(sp(4)) }}>{p.end.big}</div>
        <div style={{ position: "absolute", top: height * 0.29 + hs * 1.25, fontFamily: SERIF, fontWeight: 300, fontSize: width * 0.075, color: "#fff",
          textTransform: "uppercase", whiteSpace: "nowrap", ...up(sp(9)) }}>{p.end.line2}</div>
        <div style={{ position: "absolute", top: height * 0.58, padding: "26px 54px", borderRadius: 999, background: "#fff", color: "#111",
          fontFamily: SMALL, fontWeight: 700, fontSize: width * 0.046, whiteSpace: "nowrap", boxShadow: "0 16px 40px rgba(0,0,0,.4)",
          ...up(sp(14)), scale: String(1 + 0.03 * Math.sin(f / 4.5)) }}>{p.end.cta}</div>
        <div style={{ position: "absolute", top: height * 0.67, fontFamily: SMALL, fontWeight: 700, fontSize: width * 0.04, color: "#ffffffcc", ...up(sp(20)) }}>{p.end.handle}</div>
      </AbsoluteFill>
      {p.loop ? null : <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [durF - 8, durF], [0, 1], clamp) }} />}
    </AbsoluteFill>
  );
};

export const Story: React.FC<StoryProps> = (p) => {
  const ok = useFonts();
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  if (!ok) return <AbsoluteFill style={{ background: "#000" }} />;
  const B = p.beat * fps;
  let acc = 0;
  const seq = p.shots.map((s) => { const from = Math.round(acc * B); acc += s.beats; return { s, from, to: Math.round(acc * B) }; });
  const endFrom = Math.round(acc * B);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {seq.map(({ s, from, to }, i) => (
        <Sequence key={i} from={from} durationInFrames={to - from}>
          <Clip src={`${p.dir}/${s.src}`} durF={to - from} grade={p.grade} punch={s.punch} />
          {i === 0 ? <Title p={p} /> : <ShotText head={s.head} small={s.small} color={p.color} />}
        </Sequence>
      ))}
      <Sequence from={endFrom} durationInFrames={durationInFrames - endFrom}><End p={p} durF={durationInFrames - endFrom} /></Sequence>
      {seq.filter(({ s }) => s.flash).map(({ from }, i) => (
        <AbsoluteFill key={i} style={{ background: "#fff", opacity: interpolate(frame, [from - 1, from, from + 6], [0, 0.9, 0], clamp), pointerEvents: "none" }} />
      ))}
    </AbsoluteFill>
  );
};
