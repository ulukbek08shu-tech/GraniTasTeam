import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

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

export const CtaCard: React.FC<{ title: string; sub?: string; button: string; durF: number; y?: number }> = ({ title, sub, button, durF, y = 0.71 }) => {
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
