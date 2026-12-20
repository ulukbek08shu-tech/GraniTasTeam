import React from "react";
import {
  AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig,
  continueRender, delayRender,
} from "remotion";
import { Video } from "@remotion/media";
import { OffthreadVideo } from "remotion";
import { SceneCaptions, SceneData, sceneFontFaces, POSTER_HEAD, POSTER_SMALL, POSTER_SERIF } from "./SceneCaptions";
import { fitText } from "@remotion/layout-utils";
import { BrollLayer, BrollItem } from "./Broll";
import { MagazineCover } from "./CoverFx";
import { CardRing } from "./RingFx";
import { CursorPick } from "./PickFx";
import { ZoomCard } from "./RaysFx";
import { Shatter } from "./ShatterFx";
import { MacroHud, MaterialScanner, InteriorTransform, DimensionControl } from "./TechFx";
import { ChecksCard, CtaCard, CheckItem, CompareSlider, IconCards, IconItem, TextScene, SceneWord, MoodGrade } from "./ExpertFx";
import { RomeFrame, RomeInsert } from "./RomeFx";

// ------------------------------------------------------------------ types
type Word = { text: string; start: number; end: number; hl: boolean };
type Page = { start: number; end: number; words: Word[] };
type Insert = {
  type: "image" | "text" | "number" | "list" | "emoji" | "checks" | "cta" | "compare" | "icons" | "scene" | "mood" | "cover" | "ring" | "pick" | "zoomcard" | "shatter" | "macro" | "scanner" | "transform" | "dims" | "rome";
  start: number; duration: number;
  src?: string; layout?: "full" | "top" | "pip"; caption?: string;
  text?: string; sub?: string; value?: string; prefix?: string; suffix?: string; label?: string;
  title?: string; items?: any[]; emoji?: string; color?: string;
  counter?: string; side?: "left" | "right"; y?: number; button?: string; a?: string; b?: string; aIn?: number; bIn?: number; labelA?: string; labelB?: string; words?: SceneWord[]; kind?: "warm" | "cold"; accent?: string;
};
export type MontageProps = {
  video: string; fps: number; width: number; height: number; durationInFrames: number; srcW: number; srcH: number;
  title: { text?: string; duration?: number; sub?: string; pre?: string; preRight?: string; swap?: number; serif?: string };
  captions: { pages: Page[]; position: number; uppercase: boolean; color: string; activeColor: string; highlightBg: string; enabled: boolean; theme?: string; posterColor?: string };
  grade?: string;
  cuts: number[]; zooms: { start: number; end: number; scale: number }[]; drift: boolean; focusY: number; focusX: number;
  inserts: Insert[]; progressBar: boolean; jobDir: string;
  scene?: SceneData | null; segCuts?: number[]; broll?: BrollItem[]; fgSrc?: string | null;
  rome?: { frame: string; introF?: number } | null;
};

const FONT = "MontageInter, Inter, 'Noto Color Emoji', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);

// ------------------------------------------------------------------ fonts
let fontsLoaded: Promise<void> | null = null;
let fontsReady = false;
// шрифты грузим сразу при загрузке модуля в каждой вкладке рендера и держим рендер до их готовности:
// иначе первый кадр каждой вкладки (при --concurrency>1) рисовался без текста — «мигание»
const startFonts = () => {
  if (fontsLoaded || typeof document === "undefined") return;
  const faces = [["Inter-Black.otf", "900"], ["Inter-ExtraBold.otf", "800"], ["Inter-SemiBold.otf", "600"]].map(
    ([f, w]) => new FontFace("MontageInter", `url(${staticFile("fonts/" + f)})`, { weight: w }),
  );
  faces.push(...sceneFontFaces((f) => staticFile(f)));
  const h = delayRender("fonts-module");
  fontsLoaded = Promise.all(faces.map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined)))
    .then(() => (document as any).fonts.ready).then(() => { fontsReady = true; continueRender(h); });
};
startFonts();
const useFonts = () => {
  const [handle] = React.useState(() => (fontsReady ? null : delayRender("fonts")));
  const [ready, setReady] = React.useState(fontsReady);
  React.useEffect(() => {
    startFonts();
    fontsLoaded!.then(() => setReady(true));
  }, []);
  // отпускаем рендер только после перерисовки с загруженными шрифтами (иначе размеры текста считаются неверно)
  React.useEffect(() => { if (ready && handle !== null) continueRender(handle); }, [ready, handle]);
  return ready;
};

// ------------------------------------------------------------------ zoom / camera
const useCamera = (p: MontageProps) => {
  const frame = useCurrentFrame();
  const t = frame / p.fps;
  const total = p.durationInFrames / p.fps;
  let seg = 0;
  while (seg < p.cuts.length && p.cuts[seg] <= t + 1e-4) seg++;
  const segStart = seg === 0 ? 0 : p.cuts[seg - 1];
  const segEnd = seg < p.cuts.length ? p.cuts[seg] : total;
  // смена крупности на каждом стыке прячет джамп-каты
  let scale = p.cuts.length ? (seg % 2 === 1 ? 1.13 : 1.0) : 1.0;
  if (p.drift) scale *= interpolate(t, [segStart, Math.max(segStart + 0.1, segEnd)], [1, 1.035], clamp);
  for (const z of p.zooms) {
    if (t < z.start || t > z.end + 0.5) continue;
    // удар: быстрый влёт с небольшим перелётом, удержание, мягкий отпуск
    const e = t < z.start + 0.22
      ? interpolate(t, [z.start, z.start + 0.09, z.start + 0.22], [0, 1.1, 1], { ...clamp, easing: Easing.out(Easing.quad) })
      : interpolate(t, [z.end - 0.35, z.end], [1, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    scale *= 1 + (z.scale - 1) * e;
  }
  return scale;
};

// ------------------------------------------------------------------ captions
// плашка-субтитр (образец «паспорт стиля»): спокойные строчные слова, звучащее слово — на белой плашке чёрным
const PillCaptions: React.FC<{ page: Page; position: number }> = ({ page, position }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  const fs = width * 0.058;
  const inF = Math.round(page.start * fps);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{
        position: "absolute", top: `${position * 100}%`, left: "8%", width: "84%",
        display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: fs * 0.1, rowGap: fs * 0.12,
        opacity: interpolate(frame, [inF - 2, inF + 3], [0, 1], clamp),
        translate: `0 calc(-50% + ${interpolate(frame, [inF - 2, inF + 5], [fs * 0.35, 0], { ...clamp, easing: ease })}px)`,
      }}>
        {page.words.map((w, i) => {
          const active = t >= w.start - 0.03 && t < w.end + 0.08;
          const k = spring({ frame: frame - Math.round(w.start * fps) + 1, fps, config: { damping: 16, stiffness: 320, mass: 0.5 } });
          return (
            <span key={i} style={{
              display: "inline-block", whiteSpace: "nowrap", fontFamily: FONT, fontWeight: 800, fontSize: fs, lineHeight: 1.15,
              color: active ? "#111" : "#fff", padding: `${fs * 0.04}px ${fs * 0.2}px`, borderRadius: fs * 0.22,
              background: active ? "#fff" : "rgba(255,255,255,0)",
              scale: active ? String(interpolate(k, [0, 1], [0.92, 1])) : "1",
              textShadow: active ? "none" : "0 2px 10px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.5)",
              boxShadow: active ? "0 8px 24px rgba(0,0,0,0.25)" : "none",
            }}>{w.text.toLowerCase()}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Captions: React.FC<{ p: MontageProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const c = p.captions;
  if (!c.enabled) return null;
  const page = c.pages.find((pg) => t >= pg.start - 0.02 && t < pg.end + 0.02);
  if (!page) return null;
  if (c.theme === "pill") return <PillCaptions page={page} position={c.position} />;
  const vertical = height > width;
  const fs = vertical ? width * 0.082 : height * 0.075;
  const inFrame = Math.round(page.start * fps);
  const pop = spring({ frame: frame - inFrame, fps, config: { damping: 14, stiffness: 220, mass: 0.6 } });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", top: `${c.position * 100}%`, translate: "0 -50%", width: "88%",
          display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: fs * 0.32, rowGap: fs * 0.1,
          scale: String(interpolate(pop, [0, 1], [0.7, 1])), opacity: interpolate(pop, [0, 0.4], [0, 1], clamp),
        }}
      >
        {page.words.map((w, i) => {
          const active = t >= w.start && t < w.end + 0.05;
          const said = t >= w.start;
          const txt = c.uppercase ? w.text.toUpperCase() : w.text;
          const wf = Math.round(w.start * fps);
          const wPop = spring({ frame: frame - wf, fps, config: { damping: 10, stiffness: 260, mass: 0.5 } });
          if (w.hl) {
            return (
              <span key={i} style={{
                display: "inline-block", whiteSpace: "nowrap", margin: `0 ${fs * 0.08}px`,
                fontFamily: FONT, fontWeight: 900, fontSize: fs * 1.12, lineHeight: 1.1, color: "#fff",
                background: said ? c.highlightBg : "rgba(0,0,0,0.0)", padding: `${fs * 0.02}px ${fs * 0.18}px`, borderRadius: fs * 0.16,
                rotate: said ? `${interpolate(wPop, [0, 1], [-8, -2.5])}deg` : "0deg",
                scale: said ? String(interpolate(wPop, [0, 1], [1.35, 1.06])) : "1",
                WebkitTextStroke: said ? "0px" : `${fs * 0.1}px #000`, paintOrder: "stroke fill",
                textShadow: "0 6px 18px rgba(0,0,0,0.45)", boxShadow: said ? "0 10px 30px rgba(0,0,0,0.35)" : "none",
              }}>{txt}</span>
            );
          }
          return (
            <span key={i} style={{
              fontFamily: FONT, fontWeight: 900, fontSize: fs, lineHeight: 1.1,
              color: active ? c.activeColor : c.color, WebkitTextStroke: `${fs * 0.11}px #000`, paintOrder: "stroke fill",
              textShadow: "0 6px 16px rgba(0,0,0,0.5)", scale: active ? String(interpolate(wPop, [0, 1], [1.1, 1.03])) : "1", display: "inline-block", whiteSpace: "nowrap", margin: `0 ${fs * 0.05}px`,
            }}>{txt}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ title (постер: мелкое + огромное узкое + буква-каллиграфия + тонкие засечки)
const PosterTitle: React.FC<{ p: MontageProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tt = p.title;
  const durF = Math.round((tt.duration ?? 3) * fps);
  if (!tt.text || frame > durF + 6) return null;
  const W = width * 0.92;
  const word = tt.text.toUpperCase();
  let hs = 200;
  try { hs = fitText({ text: word, withinWidth: W, fontFamily: POSTER_HEAD, fontWeight: 900 }).fontSize; } catch (e) { /* */ }
  hs = Math.min(hs, height * 0.17 / 1.32);
  let ser = hs * 0.62;
  if (tt.serif) { try { ser = Math.min(ser, fitText({ text: tt.serif.toUpperCase(), withinWidth: W * 0.98, fontFamily: POSTER_SERIF, fontWeight: 300 }).fontSize); } catch (e) { /* */ } }
  const color = p.captions.posterColor ?? "#8E1B1B";
  const inn = spring({ frame, fps, config: { damping: 18, stiffness: 160 } });
  const out = interpolate(frame, [durF - 6, durF + 4], [1, 0], clamp);
  const sw = tt.swap ?? -1;
  const small = { fontFamily: POSTER_SMALL, fontWeight: 700, fontSize: width * 0.045, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,.35)", lineHeight: 1 } as const;
  const sp = (d: number) => spring({ frame: frame - d, fps, config: { damping: 16, stiffness: 200 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", opacity: out }}>
      <div style={{ position: "absolute", top: height * 0.13, width: W, display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        <div style={{ display: "flex", justifyContent: "space-between", padding: `0 ${W * 0.06}px`, marginBottom: -hs * 0.05 }}>
          <span style={{ ...small, opacity: sp(6) }}>{tt.pre ?? ""}</span>
          <span style={{ ...small, opacity: sp(10) }}>{tt.preRight ?? ""}</span>
        </div>
        <div style={{ fontFamily: POSTER_HEAD, fontWeight: 900, fontSize: hs, lineHeight: 0.86, color, textAlign: "center", whiteSpace: "nowrap",
          transform: "scaleY(1.32)", transformOrigin: "center bottom", opacity: interpolate(inn, [0, 0.4], [0, 1], clamp), scale: String(interpolate(inn, [0, 1], [1.1, 1])) }}>
          {[...word].map((ch, i) => i === sw ? (
            <span key={i} style={{ fontFamily: "'Playfair Display'", fontStyle: "italic", fontWeight: 700, fontSize: hs * 1.25, textTransform: "lowercase",
              display: "inline-block", transform: "scaleY(0.82) translateY(-6%)", margin: `0 ${hs * 0.02}px` }}>{ch.toLowerCase()}</span>
          ) : <span key={i}>{ch}</span>)}
        </div>
        {tt.serif ? (
          <div style={{ fontFamily: POSTER_SERIF, fontWeight: 300, fontSize: ser, whiteSpace: "nowrap", color: "#fff", textAlign: "center", marginTop: hs * 0.12,
            letterSpacing: "0.01em", lineHeight: 1, textTransform: "uppercase", opacity: sp(14), textShadow: "0 2px 14px rgba(0,0,0,.25)" }}>{tt.serif}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ p: MontageProps }> = ({ p }) => {
  if (p.captions.theme === "poster") return <PosterTitle p={p} />;
  return <ClassicTitle p={p} />;
};

const ClassicTitle: React.FC<{ p: MontageProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tt = p.title;
  if (!tt?.text) return null;
  const durF = Math.round((tt.duration ?? 3) * fps);
  if (frame > durF + 10) return null;
  const vertical = height > width;
  const fs = vertical ? width * 0.072 : height * 0.07;
  const inn = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const out = interpolate(frame, [durF - 8, durF + 4], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
  const lines = tt.text.split("\n");
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{
        position: "absolute", top: vertical ? "13%" : "8%", display: "flex", flexDirection: "column", alignItems: "center",
        gap: fs * 0.12, opacity: out, scale: String(interpolate(inn, [0, 1], [0.6, 1]) * interpolate(out, [0, 1], [0.85, 1])),
        rotate: `${interpolate(inn, [0, 1], [-6, -2])}deg`, maxWidth: "90%",
      }}>
        {lines.map((l, i) => {
          const li = spring({ frame: frame - 3 - i * 4, fps, config: { damping: 14, stiffness: 180 } });
          return (
            <div key={i} style={{
              fontFamily: FONT, fontWeight: 900, fontSize: fs, lineHeight: 1.05, textTransform: "uppercase",
              background: i % 2 ? p.captions.highlightBg : "#fff", color: i % 2 ? "#fff" : "#111",
              padding: `${fs * 0.1}px ${fs * 0.3}px`, borderRadius: fs * 0.18, textAlign: "center",
              boxShadow: "0 14px 40px rgba(0,0,0,0.4)", translate: `${interpolate(li, [0, 1], [i % 2 ? 120 : -120, 0])}px 0`,
              opacity: interpolate(li, [0, 0.5], [0, 1], clamp),
            }}>{l}</div>
          );
        })}
        {tt.sub ? (
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs * 0.5, color: "#fff", textShadow: "0 3px 12px rgba(0,0,0,.8)",
            opacity: interpolate(frame, [10, 18], [0, 1], clamp) }}>{tt.sub}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ inserts
const useInOut = (durF: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inn = spring({ frame, fps, config: { damping: 15, stiffness: 170 } });
  const out = interpolate(frame, [durF - 7, durF], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
  return { frame, fps, inn, out };
};

const ImageInsert: React.FC<{ ins: Insert; p: MontageProps; durF: number }> = ({ ins, p, durF }) => {
  const { frame, inn, out } = useInOut(durF);
  const { width, height } = useVideoConfig();
  const src = staticFile(`${p.jobDir}/${ins.src}`);
  const kb = interpolate(frame, [0, durF], [1.04, 1.16]);
  const layout = ins.layout ?? "top";
  if (layout === "full") {
    return (
      <AbsoluteFill style={{ opacity: Math.min(out, interpolate(inn, [0, 0.6], [0, 1], clamp)), backgroundColor: "#000" }}>
        <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(kb * interpolate(inn, [0, 1], [1.25, 1])) }} />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
        {ins.caption ? <Label text={ins.caption} top={height > width ? "16%" : "10%"} inn={inn} /> : null}
      </AbsoluteFill>
    );
  }
  const vertical = height > width;
  const pip = layout === "pip";
  const boxW = pip ? width * (vertical ? 0.46 : 0.3) : width * (vertical ? 0.86 : 0.5);
  const boxH = pip ? boxW * 0.75 : vertical ? height * 0.34 : height * 0.55;
  return (
    <AbsoluteFill>
      <div style={{
        position: "absolute", left: pip ? width * 0.06 : (width - boxW) / 2, top: vertical ? height * (pip ? 0.12 : 0.1) : height * 0.1,
        width: boxW, height: boxH, borderRadius: 34, overflow: "hidden", border: "6px solid #fff",
        boxShadow: "0 30px 80px rgba(0,0,0,0.55)", opacity: out,
        scale: String(interpolate(inn, [0, 1], [0.4, 1]) * interpolate(out, [0, 1], [0.7, 1])),
        rotate: `${interpolate(inn, [0, 1], [-12, pip ? -3 : -1.5])}deg`, translate: `0 ${interpolate(inn, [0, 1], [-200, 0])}px`,
      }}>
        <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(kb) }} />
      </div>
      {ins.caption ? <Label text={ins.caption} top={`${((vertical ? height * 0.1 : height * 0.1) + boxH + 20) / height * 100}%`} inn={inn} /> : null}
    </AbsoluteFill>
  );
};

const Label: React.FC<{ text: string; top: string; inn: number }> = ({ text, top, inn }) => {
  const { width, height } = useVideoConfig();
  const fs = (height > width ? width : height) * 0.05;
  return (
    <div style={{ position: "absolute", top, width: "100%", display: "flex", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs, color: "#111", background: "#FFE14D", padding: `${fs * 0.15}px ${fs * 0.4}px`,
        borderRadius: fs * 0.3, textTransform: "uppercase", opacity: interpolate(inn, [0.3, 1], [0, 1], clamp),
        translate: `0 ${interpolate(inn, [0, 1], [40, 0])}px` }}>{text}</div>
    </div>
  );
};

const Card: React.FC<{ children: React.ReactNode; inn: number; out: number; color?: string }> = ({ children, inn, out, color }) => {
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", backgroundColor: `rgba(0,0,0,${0.45 * Math.min(inn, out)})` }}>
      <div style={{
        position: "absolute", top: vertical ? "30%" : "50%", translate: vertical ? "0 -50%" : "0 -50%",
        width: vertical ? "84%" : "60%", padding: (vertical ? width : height) * 0.05, borderRadius: 48,
        background: color ?? "linear-gradient(135deg, #1b1b2f 0%, #2a1f4e 100%)", boxShadow: "0 40px 100px rgba(0,0,0,0.6)",
        border: "3px solid rgba(255,255,255,0.15)", display: "flex", flexDirection: "column", alignItems: "center", gap: 24,
        scale: String(interpolate(inn, [0, 1], [0.5, 1]) * interpolate(out, [0, 1], [0.8, 1])), opacity: out,
        rotate: `${interpolate(inn, [0, 1], [8, 0])}deg`,
      }}>{children}</div>
    </AbsoluteFill>
  );
};

const TextInsert: React.FC<{ ins: Insert; durF: number }> = ({ ins, durF }) => {
  const { inn, out } = useInOut(durF);
  const { width, height } = useVideoConfig();
  const fs = (height > width ? width : height) * 0.085;
  return (
    <Card inn={inn} out={out} color={ins.color}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fs, color: "#fff", textAlign: "center", lineHeight: 1.08, textTransform: "uppercase" }}>{ins.text}</div>
      {ins.sub ? <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: fs * 0.42, color: "#FFE14D", textAlign: "center" }}>{ins.sub}</div> : null}
    </Card>
  );
};

const NumberInsert: React.FC<{ ins: Insert; durF: number }> = ({ ins, durF }) => {
  const { frame, fps, inn, out } = useInOut(durF);
  const { width, height } = useVideoConfig();
  const fs = (height > width ? width : height) * 0.16;
  const raw = String(ins.value ?? "0");
  const target = parseFloat(raw.replace(/\s/g, "").replace(",", "."));
  const decimals = (raw.split(/[.,]/)[1] || "").length;
  const v = interpolate(frame, [4, fps * 1.0], [0, target], { ...clamp, easing: Easing.out(Easing.cubic) });
  const shown = isNaN(target) ? raw : v.toLocaleString("ru-RU", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <Card inn={inn} out={out} color={ins.color}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fs, color: "#FFE14D", lineHeight: 1, whiteSpace: "nowrap" }}>
        {ins.prefix ?? ""}{shown}{ins.suffix ?? ""}
      </div>
      {ins.label ? <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs * 0.3, color: "#fff", textAlign: "center", textTransform: "uppercase" }}>{ins.label}</div> : null}
    </Card>
  );
};

const ListInsert: React.FC<{ ins: Insert; durF: number }> = ({ ins, durF }) => {
  const { frame, fps, inn, out } = useInOut(durF);
  const { width, height } = useVideoConfig();
  const fs = (height > width ? width : height) * 0.058;
  return (
    <Card inn={inn} out={out} color={ins.color}>
      {ins.title ? <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fs * 1.2, color: "#FFE14D", textTransform: "uppercase", textAlign: "center" }}>{ins.title}</div> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: fs * 0.45, alignSelf: "stretch" }}>
        {(ins.items ?? []).map((it, i) => {
          const s = spring({ frame: frame - Math.round(i * 0.45 * fps), fps, config: { damping: 14, stiffness: 200 } });
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: fs * 0.4, opacity: s, translate: `${interpolate(s, [0, 1], [-80, 0])}px 0` }}>
              <div style={{ minWidth: fs * 1.3, height: fs * 1.3, borderRadius: fs, background: "#FF2E63", color: "#fff", fontFamily: FONT,
                fontWeight: 900, fontSize: fs * 0.75, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs, color: "#fff", lineHeight: 1.15 }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

const EmojiInsert: React.FC<{ ins: Insert; durF: number }> = ({ ins, durF }) => {
  const { frame, fps, out } = useInOut(durF);
  const { width, height } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 6, stiffness: 180, mass: 0.6 } });
  const fs = (height > width ? width : height) * 0.22;
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: height > width ? "14%" : "8%", fontSize: fs, fontFamily: "'Noto Color Emoji'",
        scale: String(s * interpolate(out, [0, 1], [0.3, 1])), opacity: out,
        rotate: `${Math.sin(frame / 5) * 8}deg`, filter: "drop-shadow(0 20px 30px rgba(0,0,0,.4))" }}>{ins.emoji}</div>
    </AbsoluteFill>
  );
};

const InsertView: React.FC<{ ins: Insert; p: MontageProps; durF: number; cam?: number }> = ({ ins, p, durF, cam = 1 }) => {
  switch (ins.type) {
    case "image": return <ImageInsert ins={ins} p={p} durF={durF} />;
    case "text": return <TextInsert ins={ins} durF={durF} />;
    case "number": return <NumberInsert ins={ins} durF={durF} />;
    case "list": return <ListInsert ins={ins} durF={durF} />;
    case "emoji": return <EmojiInsert ins={ins} durF={durF} />;
    case "checks": return <ChecksCard title={ins.title ?? ""} counter={ins.counter} items={(ins.items ?? []) as CheckItem[]} durF={durF} side={ins.side} y={ins.y} accent={ins.color} />;
    case "compare": return <CompareSlider a={`${p.jobDir}/${ins.a}`} b={`${p.jobDir}/${ins.b}`} aIn={ins.aIn} bIn={ins.bIn} labelA={ins.labelA ?? ""} labelB={ins.labelB ?? ""} durF={durF} />;
    case "scene": return <TextScene words={ins.words ?? []} durF={durF} label={ins.label} accent={ins.accent} visuals={(ins as any).visuals ?? []} dir={`${p.jobDir}/fx`} />;
    case "mood": return <MoodGrade kind={ins.kind ?? "warm"} durF={durF} />;
    case "cover": {
      if (!p.fgSrc) return null;
      const k = Math.max(p.width / p.srcW, p.height / p.srcH), w = p.srcW * k, h = p.srcH * k;
      const pl = { left: (p.width - w) * p.focusX, top: (p.height - h) * Math.min(1, Math.max(0, p.focusY)), w, h };
      return <MagazineCover c={ins as any} durF={durF} fg={p.fgSrc} startF={Math.round(ins.start * p.fps)} pl={pl} />;
    }
    case "shatter": return <Shatter a={(ins as any).a ?? null} b={(ins as any).b ?? null} durF={durF} cam={cam} origin={`${p.focusX * 100}% ${p.focusY * 100}%`} />;
    case "macro": return <MacroHud durF={durF} label={(ins as any).label} zoom={(ins as any).zoom} video={(ins as any).src ? `${p.jobDir}/${(ins as any).src}` : undefined} vin={(ins as any).vin ?? 0} />;
    case "scanner": return (ins as any).meta ? <MaterialScanner durF={durF} dir={`${p.jobDir}/fx/scan`} meta={(ins as any).meta} title={(ins as any).title} callouts={(ins as any).callouts ?? []} /> : null;
    case "transform": return <InteriorTransform durF={durF} dir={`${p.jobDir}/fx/transform`} pairs={(ins as any).pairs ?? []} />;
    case "dims": return <DimensionControl durF={durF} src={`${p.jobDir}/fx/dims/${(ins as any).src ?? "edge.jpg"}`} dims={(ins as any).dims ?? []} edge={(ins as any).edge}
      edgeT={(ins as any).edgeT} title={(ins as any).title} sub={(ins as any).sub} />;
    case "zoomcard": {
      if (!p.video) return null;
      const k = Math.max(p.width / p.srcW, p.height / p.srcH), w = p.srcW * k, h = p.srcH * k;
      const pl = { left: (p.width - w) * p.focusX, top: (p.height - h) * Math.min(1, Math.max(0, p.focusY)), w, h };
      return <ZoomCard c={ins as any} durF={durF} video={p.video} startF={Math.round(ins.start * p.fps)} pl={pl} cam={cam} origin={`${p.focusX * 100}% ${p.focusY * 100}%`} />;
    }
    case "pick": return <CursorPick c={ins as any} durF={durF} dir={`${p.jobDir}/fx/pick`} cam={cam} />;
    case "ring": {
      if (!p.fgSrc) return null;
      const k = Math.max(p.width / p.srcW, p.height / p.srcH), w = p.srcW * k, h = p.srcH * k;
      const pl = { left: (p.width - w) * p.focusX, top: (p.height - h) * Math.min(1, Math.max(0, p.focusY)), w, h };
      return <CardRing c={ins as any} durF={durF} fg={p.fgSrc} startF={Math.round(ins.start * p.fps)} pl={pl} dir={`${p.jobDir}/fx/cards`} />;
    }
    case "rome": return <RomeInsert c={ins as any} durF={durF} dir={p.jobDir} />;
    case "icons": return <IconCards items={(ins.items ?? []) as IconItem[]} durF={durF} side={ins.side} y={ins.y} />;
    case "cta": return <CtaCard title={ins.title ?? ""} sub={ins.sub} button={ins.text ?? "Написать в WhatsApp"} durF={durF} y={ins.y} address={(ins as any).address} />;
    default: return null;
  }
};

// ------------------------------------------------------------------ main
export const Montage: React.FC<MontageProps> = (p) => {
  const fontsOk = useFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const scale = useCamera(p);
  const t = frame / fps;
  // размытие фона под карточками
  let blur = 0;
  for (const ins of p.inserts) {
    if (!["text", "number", "list"].includes(ins.type)) continue;
    blur = Math.max(blur, interpolate(t, [ins.start, ins.start + 0.2, ins.start + ins.duration - 0.2, ins.start + ins.duration], [0, 14, 14, 0], clamp));
  }
  const kc = Math.max(p.width / p.srcW, p.height / p.srcH);
  const plMain = { left: (p.width - p.srcW * kc) * p.focusX, top: (p.height - p.srcH * kc) * Math.min(1, Math.max(0, p.focusY)), w: p.srcW * kc, h: p.srcH * kc };
  const origin = `${p.focusX * 100}% ${p.focusY * 100}%`;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ scale: String(scale), transformOrigin: `${p.focusX * 100}% ${p.focusY * 100}%`, filter: blur ? `blur(${blur}px)` : undefined }}>
        {p.video ? (() => {
          // заполнение кадра (cover) с кадрированием по точке фокуса
          const k = Math.max(p.width / p.srcW, p.height / p.srcH);
          const w = p.srcW * k, h = p.srcH * k;
          const left = (p.width - w) * p.focusX, top = (p.height - h) * Math.min(1, Math.max(0, p.focusY));
          const pl = { left, top, w, h };
          const vs = { position: "absolute" as const, left, top, width: w, height: h, filter: p.grade || undefined };
          return (
            <>
              <Video src={staticFile(p.video)} muted style={vs} />
              {p.scene && fontsOk ? <SceneCaptions data={p.scene} pl={pl} cuts={p.segCuts ?? p.cuts} layer="back" /> : null}
              {p.scene?.fg ? <OffthreadVideo src={staticFile(p.scene.fg)} muted transparent style={vs} /> : null}
              {p.scene && fontsOk ? <SceneCaptions data={p.scene} pl={pl} cuts={p.segCuts ?? p.cuts} layer="front" /> : null}
            </>
          );
        })() : null}
      </AbsoluteFill>
      {p.broll?.length ? <BrollLayer items={p.broll} jobDir={p.jobDir} fg={p.fgSrc ?? null} pl={plMain} camScale={scale} origin={origin} grade={p.grade} video={p.video} face={[p.focusX, p.focusY, 0.35]} /> : null}
      {p.scene && fontsOk ? <SceneCaptions data={p.scene} pl={{ left: 0, top: 0, w: p.width, h: p.height }} cuts={p.segCuts ?? p.cuts} layer="overlay" /> : null}
      {p.inserts.map((ins, i) => (
        <Sequence key={i} from={Math.round(ins.start * fps)} durationInFrames={Math.max(1, Math.round(ins.duration * fps))} layout="none">
          <InsertView ins={ins} p={p} durF={Math.round(ins.duration * fps)} cam={scale} />
        </Sequence>
      ))}
      {p.rome ? <RomeFrame c={p.rome} /> : null}
      {p.rome && p.scene && fontsOk ? <SceneCaptions data={p.scene} pl={{ left: 0, top: 0, w: p.width, h: p.height }} cuts={p.segCuts ?? p.cuts} layer="rome" /> : null}
      {fontsOk ? <Title p={p} /> : null}
      <Captions p={p} />
      {p.progressBar ? (
        <div style={{ position: "absolute", left: 0, bottom: 0, height: 8, width: `${(frame / durationInFrames) * 100}%`, background: p.captions.highlightBg }} />
      ) : null}
    </AbsoluteFill>
  );
};
