import React from "react";
import { AddressPin } from "./brand";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { NatureVisual, SlabsVisual, BlockCutVisual, type BlockSeq } from "./StoneFx";

// Эффекты для экспертных роликов:
//  checks — «стеклянная» карточка свойств: заголовок + счётчик (1/4) + пункты ✓/✗, каждый всплывает на своём слове
//  cta    — финальная плашка-кнопка (WhatsApp) с пульсом и бегущим бликом
export type CheckItem = { text: string; ok: boolean; t: number };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const WIDE = "'Unbounded', 'MontageInter', sans-serif";
const BODY = "MontageInter, Inter, sans-serif";

export const ChecksCard: React.FC<{ title: string; counter?: string; items: CheckItem[]; durF: number; side?: "left" | "right"; y?: number; accent?: string }> =
  ({ title, counter, items, durF, side = "left", y = 0.085, accent = "#FFD54A" }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const inK = spring({ frame: f, fps, config: { damping: 16, stiffness: 160 } });
  const outK = interpolate(f, [durF - 9, durF], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const W = width * 0.42;
  const dx = (side === "left" ? -1 : 1) * (1 - inK + outK) * (W + 60);
  return (
    <div style={{
      position: "absolute", top: height * y, [side]: width * 0.04, width: W, translate: `${dx}px 0`, opacity: 1 - outK,
      background: "linear-gradient(160deg, rgba(20,22,30,0.72), rgba(10,11,16,0.62))", backdropFilter: "blur(14px)",
      borderRadius: 30, padding: "26px 26px 18px", boxShadow: "0 18px 50px rgba(0,0,0,0.35), inset 0 0 0 1.5px rgba(255,255,255,0.12)",
    } as React.CSSProperties}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
        {counter ? <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 24, color: "#111", background: accent, borderRadius: 999, padding: "5px 14px" }}>{counter}</div> : null}
        <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 30, color: accent, letterSpacing: "0.01em", lineHeight: 1 }}>{title}</div>
      </div>
      {items.map((it, i) => {
        const s = spring({ frame: f - Math.round(it.t * fps), fps, config: { damping: 12, stiffness: 190, mass: 0.6 } });
        const col = it.ok ? "#39D98A" : "#FF5A5A";
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, margin: "10px 0", opacity: interpolate(s, [0, 0.3], [0, 1], clamp),
            translate: `${interpolate(s, [0, 1], [-30, 0])}px 0` }}>
            <div style={{ width: 46, height: 46, borderRadius: 999, background: col, flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center",
              scale: String(interpolate(s, [0, 1], [0.2, 1])), boxShadow: `0 0 18px ${col}88` }}>
              <svg width={26} height={26} viewBox="0 0 26 26">
                {it.ok ? <path d="M5 13.5 L11 19 L21 7" stroke="#fff" strokeWidth={4.2} fill="none" strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray={30} strokeDashoffset={30 * (1 - s)} />
                  : <path d="M7 7 L19 19 M19 7 L7 19" stroke="#fff" strokeWidth={4.2} fill="none" strokeLinecap="round" strokeDasharray={40} strokeDashoffset={40 * (1 - s)} />}
              </svg>
            </div>
            <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 30, color: "#fff", lineHeight: 1.08 }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};

export const CtaCard: React.FC<{ title: string; sub?: string; button: string; durF: number; y?: number; address?: string }> = ({ title, sub, button, durF, y = 0.71, address }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const inK = spring({ frame: f, fps, config: { damping: 14, stiffness: 150 } });
  const pulse = 1 + 0.035 * Math.sin((f / fps) * Math.PI * 2.2) * interpolate(f, [10, 16], [0, 1], clamp);
  const shine = ((f % 45) / 45) * 1.6 - 0.3;
  const btnK = spring({ frame: f - 8, fps, config: { damping: 11, stiffness: 170 } });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: height * y, display: "flex", flexDirection: "column", alignItems: "center",
      opacity: interpolate(inK, [0, 0.4], [0, 1], clamp), translate: `0 ${interpolate(inK, [0, 1], [80, 0])}px` }}>
      <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 50, color: "#fff", textAlign: "center", lineHeight: 1.08, maxWidth: width * 0.88,
        textShadow: "0 4px 22px rgba(0,0,0,0.6)" }}>{title}</div>
      {sub ? <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 34, color: "#FFD54A", marginTop: 8, textShadow: "0 3px 14px rgba(0,0,0,0.6)" }}>{sub}</div> : null}
      <div style={{ marginTop: 24, scale: String(interpolate(btnK, [0, 1], [0.4, 1]) * pulse), position: "relative", overflow: "hidden",
        display: "flex", alignItems: "center", gap: 18, background: "#25D366", borderRadius: 999, padding: "20px 40px 20px 22px",
        boxShadow: "0 14px 40px rgba(37,211,102,0.45)" }}>
        <div style={{ width: 58, height: 58, borderRadius: 999, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width={36} height={36} viewBox="0 0 32 32"><path fill="#25D366" d="M16 3C9 3 3.4 8.6 3.4 15.5c0 2.4.7 4.7 1.9 6.6L3.4 29l7.1-1.9c1.8 1 3.9 1.5 5.9 1.5 7 0 12.6-5.6 12.6-12.6S23 3 16 3zm0 23.1c-1.9 0-3.7-.5-5.3-1.5l-.4-.2-4.2 1.1 1.1-4.1-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.6 0-5.7 4.7-10.4 10.4-10.4s10.4 4.7 10.4 10.4S21.7 26.1 16 26.1zm5.7-7.8c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1c-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.5-1.8-1.7-2.1s0-.5.1-.6l.5-.5.3-.5c.1-.2 0-.4 0-.5l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5 2.5 1 3 .8 3.6.8.5-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4z" /></svg>
        </div>
        <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 34, color: "#fff" }}>{button}</div>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${shine * 100}%`, width: "22%", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.45), rgba(255,255,255,0))", rotate: "18deg" }} />
      </div>
      {address ? <AddressPin text={address} size={28} style={{ marginTop: 22, opacity: interpolate(f, [14, 22], [0, 1], clamp) }} /> : null}
    </div>
  );
};

// ------------------------------------------------------------------ шторка-сравнение: два видео, ползунок делит кадр
export const CompareSlider: React.FC<{ a: string; b: string; aIn?: number; bIn?: number; labelA: string; labelB: string; durF: number }> =
  ({ a, b, aIn = 0, bIn = 0, labelA, labelB, durF }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  // ползунок: въезжает справа до середины, затем мягко «дышит», в конце уходит влево
  const pos = interpolate(f, [0, 0.55 * fps], [1, 0.5], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) })
    + 0.1 * Math.sin(((f - 0.55 * fps) / fps) * Math.PI * 0.9) * interpolate(f, [0.55 * fps, 0.9 * fps], [0, 1], clamp)
    - interpolate(f, [durF - 0.35 * fps, durF], [0, 0.6], { ...clamp, easing: Easing.in(Easing.cubic) });
  const x = Math.max(0, Math.min(1, pos)) * width;
  const fade = interpolate(f, [0, 4, durF - 4, durF], [0, 1, 1, 0], clamp);
  const lab = (t: string, side: "l" | "r") => (
    <div style={{ position: "absolute", top: height * 0.33, [side === "l" ? "right" : "left"]: side === "l" ? width - x + 22 : x + 22,
      fontFamily: WIDE, fontWeight: 700, fontSize: 40, color: "#fff", background: "rgba(0,0,0,0.45)", borderRadius: 999, padding: "10px 24px",
      opacity: interpolate(f, [0.35 * fps, 0.6 * fps], [0, 1], clamp), whiteSpace: "nowrap" } as React.CSSProperties}>{t}</div>
  );
  const vid = (src: string, inS: number) => (
    <OffthreadVideo src={staticFile(src)} startFrom={Math.round(inS * fps)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  );
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <AbsoluteFill>{vid(a, aIn)}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${x}px)` }}>{vid(b, bIn)}</AbsoluteFill>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: x - 3, width: 6, background: "#fff", boxShadow: "0 0 18px rgba(0,0,0,0.5)" }} />
      <div style={{ position: "absolute", top: height / 2 - 40, left: x - 40, width: 80, height: 80, borderRadius: 999, background: "#fff",
        display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 26px rgba(0,0,0,0.4)" }}>
        <svg width={44} height={24} viewBox="0 0 44 24"><path d="M14 3 L4 12 L14 21 M30 3 L40 12 L30 21" stroke="#111" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
      {lab(labelA, "l")}{lab(labelB, "r")}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ карточки-иконки на слова: 🍷 🍶 🍋 всплывают по одной, потом на них ставится ✓/✗
export type IconItem = { emoji: string; label: string; t: number; ok?: boolean | null; tm?: number };
export const IconCards: React.FC<{ items: IconItem[]; durF: number; side?: "left" | "right"; y?: number }> = ({ items, durF, side = "right", y = 0.085 }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const S = width * 0.13;
  const outK = interpolate(f, [durF - 8, durF], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <div style={{ position: "absolute", top: height * y, [side]: width * 0.04, display: "flex", gap: 14, flexWrap: "wrap",
      justifyContent: side === "right" ? "flex-end" : "flex-start", width: width * 0.45, opacity: 1 - outK } as React.CSSProperties}>
      {items.map((it, i) => {
        const k = spring({ frame: f - Math.round(it.t * fps), fps, config: { damping: 11, stiffness: 210, mass: 0.6 } });
        const m = it.tm !== undefined ? spring({ frame: f - Math.round(it.tm * fps), fps, config: { damping: 10, stiffness: 260, mass: 0.5 } }) : 0;
        const col = it.ok ? "#39D98A" : "#FF4D4D";
        const shake = it.ok === false && m > 0 && m < 0.95 ? Math.sin(f * 2.4) * 6 * (1 - m) : 0;
        return (
          <div key={i} style={{ width: S, height: S * 1.12, borderRadius: S * 0.24, background: "rgba(255,255,255,0.94)", position: "relative",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 12px 30px rgba(0,0,0,0.3)",
            opacity: interpolate(k, [0, 0.3], [0, 1], clamp), scale: String(interpolate(k, [0, 1], [0.3, 1])), rotate: `${interpolate(k, [0, 1], [-14, 0]) + shake}deg`,
            filter: it.ok === false && m > 0.5 ? "saturate(0.55)" : undefined }}>
            <div style={{ fontSize: S * 0.52, lineHeight: 1, fontFamily: "'Noto Color Emoji', sans-serif" }}>{it.emoji}</div>
            <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: S * 0.16, color: "#1a1a1a", marginTop: S * 0.06, textAlign: "center", lineHeight: 1.05, padding: "0 6px" }}>{it.label}</div>
            {it.ok !== undefined && it.ok !== null ? (
              <div style={{ position: "absolute", top: -S * 0.14, right: -S * 0.14, width: S * 0.42, height: S * 0.42, borderRadius: 999, background: col,
                display: "flex", alignItems: "center", justifyContent: "center", scale: String(m), boxShadow: `0 0 16px ${col}aa`, border: "4px solid #fff" }}>
                <svg width={S * 0.24} height={S * 0.24} viewBox="0 0 26 26">{it.ok
                  ? <path d="M5 13.5 L11 19 L21 7" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  : <path d="M7 7 L19 19 M19 7 L7 19" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" />}</svg>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ уход на моушн-фон: видео закрывается, голос идёт, слова набираются крупно
export type SceneWord = { text: string; t: number; e: number; accent?: boolean };
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export type SceneVisual = { t: number; kind: "nature" | "slabs" | "block"; seq?: BlockSeq };
export const TextScene: React.FC<{ words: SceneWord[]; durF: number; label?: string; accent?: string; visuals?: SceneVisual[]; dir?: string }> = ({ words, durF, label, accent = "#E9C46A", visuals = [], dir = "" }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = f / fps;
  // вход: круг раскрывается из центра; выход: круг схлопывается
  const rIn = interpolate(f, [0, 9], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.2, 1) });
  const rOut = interpolate(f, [durF - 8, durF], [1, 0], { ...clamp, easing: Easing.bezier(0.6, 0, 0.2, 1) });
  const R = Math.hypot(width, height) * 0.55 * Math.min(rIn, rOut);
  // фразы по знакам препинания
  const phrases: SceneWord[][] = []; let cur: SceneWord[] = [];
  words.forEach((w) => { cur.push(w); if (/[.,!?…:;—]$/.test(w.text)) { phrases.push(cur); cur = []; } });
  if (cur.length) phrases.push(cur);
  const pi = Math.max(0, phrases.findIndex((p, i) => t >= p[0].t - 0.05 && (i === phrases.length - 1 || t < phrases[i + 1][0].t - 0.05)));
  const hasVis = visuals.length > 0;
  const fs = width * (hasVis ? 0.074 : 0.092);
  const textTop = hasVis ? 0.1 : 0.38;
  const glowX = 0.5 + 0.28 * Math.sin(t * 0.7), glowY = 0.42 + 0.12 * Math.cos(t * 0.5);
  return (
    <AbsoluteFill style={{ clipPath: `circle(${R}px at 50% 50%)` }}>
      {/* фон: графит, сетка, вращающийся пунктирный круг, плавающее свечение, зерно */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #23252c 0%, #121317 60%, #0a0a0c 100%)" }} />
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",
        backgroundSize: "72px 72px", translate: `0 ${(t * 12) % 72}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${glowX * 100}% ${glowY * 100}%, ${accent}44 0%, ${accent}18 24%, transparent 50%)` }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <circle cx={width / 2} cy={height * 0.47} r={width * 0.62} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2.5} strokeDasharray="6 14"
          transform={`rotate(${t * 8} ${width / 2} ${height * 0.47})`} />
        <circle cx={width / 2} cy={height * 0.47} r={width * 0.42} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={2} strokeDasharray="2 10"
          transform={`rotate(${-t * 12} ${width / 2} ${height * 0.47})`} />
        {new Array(28).fill(0).map((_, i) => {
          const x = rnd(i) * width, y = ((rnd(i + 50) * height - t * (20 + rnd(i + 9) * 40)) % height + height) % height;
          return <circle key={i} cx={x} cy={y} r={1.5 + rnd(i + 3) * 2.5} fill="#fff" opacity={0.08 + rnd(i + 7) * 0.18} />;
        })}
      </svg>
      {visuals.map((v, i) => {
        const v0 = Math.round(v.t * fps), v1 = i + 1 < visuals.length ? Math.round(visuals[i + 1].t * fps) : durF;
        if (f < v0 - 1 || f > v1 + 6) return null;
        const op = interpolate(f, [v0, v0 + 6, v1, v1 + 6], [0, 1, 1, 0], clamp);
        const lf = f - v0;
        return (
          <AbsoluteFill key={i} style={{ opacity: op }}>
            {v.kind === "nature" ? <NatureVisual f={lf} src={`${dir}/nature.mp4`} /> : v.kind === "slabs" ? <SlabsVisual f={lf} dir={dir} /> : <BlockCutVisual f={lf} dir={dir} seq={v.seq} />}
          </AbsoluteFill>
        );
      })}
      {label && !hasVis ? (
        <div style={{ position: "absolute", top: height * 0.3, width: "100%", display: "flex", justifyContent: "center", gap: 12, alignItems: "center",
          opacity: interpolate(f, [6, 14], [0, 1], clamp) }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: accent, boxShadow: `0 0 14px ${accent}` }} />
          <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.7)", letterSpacing: "0.18em", textTransform: "uppercase" }}>{label}</div>
        </div>
      ) : null}
      {phrases.map((ph, i) => {
        const p0 = ph[0].t;
        const vis = i === pi ? 1 : 0;
        if (Math.abs(i - pi) > 1) return null;
        const leaving = i < pi;
        const lk = leaving ? interpolate(t, [phrases[pi][0].t - 0.05, phrases[pi][0].t + 0.2], [0, 1], clamp) : 0;
        if (!vis && !leaving) return null;
        return (
          <div key={i} style={{ position: "absolute", top: height * textTop, left: width * 0.07, width: width * 0.86, display: "flex", flexWrap: "wrap",
            justifyContent: "center", columnGap: fs * 0.28, rowGap: fs * 0.08, opacity: leaving ? 1 - lk : 1, translate: `0 ${-lk * fs * 1.2}px`,
            filter: leaving ? `blur(${lk * 10}px)` : undefined }}>
            {ph.map((w, j) => {
              const k = spring({ frame: f - Math.round(w.t * fps) + 2, fps, config: { damping: 15, stiffness: 170, mass: 0.6 } });
              const said = t >= w.t - 0.06;
              return (
                <span key={j} style={{ display: "inline-block", fontFamily: BODY, fontWeight: 900, fontSize: w.accent ? fs * 1.12 : fs, lineHeight: 1.05,
                  color: w.accent ? accent : "#fff", textTransform: "uppercase", letterSpacing: "-0.01em",
                  opacity: said ? interpolate(k, [0, 0.4], [0, 1], clamp) : 0.0, filter: `blur(${interpolate(k, [0, 1], [12, 0])}px)`,
                  translate: `0 ${interpolate(k, [0, 1], [fs * 0.45, 0])}px`, textShadow: w.accent ? `0 0 30px ${accent}66` : "0 6px 24px rgba(0,0,0,0.5)" }}>
                  {w.text.replace(/[.,!?…:;]+$/, "")}
                </span>
              );
            })}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ тёплый / холодный кадр: цветокоррекция всего видео + атмосфера
export const MoodGrade: React.FC<{ kind: "warm" | "cold"; durF: number }> = ({ kind, durF }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const k = interpolate(f, [0, 6, durF - 6, durF], [0, 1, 1, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const t = f / fps;
  const warm = kind === "warm";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* цветокоррекция того, что под слоем (видео) */}
      <AbsoluteFill style={{ backdropFilter: warm
        ? `sepia(${0.35 * k}) saturate(${1 + 0.45 * k}) contrast(${1 + 0.08 * k}) brightness(${1 + 0.06 * k})`
        : `saturate(${1 - 0.45 * k}) contrast(${1 + 0.18 * k}) brightness(${1 - 0.04 * k})` } as React.CSSProperties} />
      <AbsoluteFill style={{ background: warm ? "#ff8a2a" : "#3d8bff", mixBlendMode: "soft-light", opacity: 0.75 * k }} />
      <AbsoluteFill style={{ background: warm ? "#ffb15e" : "#7fb6ff", mixBlendMode: "color", opacity: 0.18 * k }} />
      {warm ? (
        <>
          {/* солнечный блик сверху справа и тёплая виньетка */}
          <AbsoluteFill style={{ background: `radial-gradient(circle at ${82 - t * 3}% 8%, rgba(255,214,140,${0.75 * k}) 0%, rgba(255,150,60,${0.3 * k}) 18%, transparent 45%)`, mixBlendMode: "screen" }} />
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(120,40,0,${0.45 * k}) 100%)` }} />
          <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: k }}>
            {new Array(22).fill(0).map((_, i) => {
              const x = (rnd(i) * width + Math.sin(t + i) * 20), y = ((rnd(i + 30) * height - t * (25 + rnd(i) * 30)) % height + height) % height;
              return <circle key={i} cx={x} cy={y} r={2 + rnd(i + 5) * 3} fill="#ffd27a" opacity={0.35 + rnd(i + 8) * 0.4} />;
            })}
          </svg>
        </>
      ) : (
        <>
          {/* иней по краям, холодная виньетка, снег */}
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(190,225,255,${0.55 * k}) 92%, rgba(235,248,255,${0.8 * k}) 100%)` }} />
          <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: k }}>
            <filter id="frost"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={4} /><feColorMatrix values="0 0 0 0 0.85  0 0 0 0 0.94  0 0 0 0 1  0 0 0 1.6 -0.75" /></filter>
            <mask id="edges"><rect width={width} height={height} fill="url(#eg)" /><radialGradient id="eg" cx="50%" cy="50%" r="70%"><stop offset="55%" stopColor="#000" /><stop offset="100%" stopColor="#fff" /></radialGradient></mask>
            <rect width={width} height={height} filter="url(#frost)" mask="url(#edges)" opacity={0.9} />
            {new Array(60).fill(0).map((_, i) => {
              const x = (rnd(i) * width + Math.sin(t * 1.3 + i) * 30), y = ((rnd(i + 40) * height + t * (120 + rnd(i + 2) * 160)) % height);
              return <circle key={i} cx={x} cy={y} r={2 + rnd(i + 6) * 4} fill="#fff" opacity={0.55 + rnd(i + 9) * 0.4} />;
            })}
          </svg>
        </>
      )}
    </AbsoluteFill>
  );
};
