import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// «Обложка журнала»: кадр со вспышкой превращается в живую обложку — спикер вырезан (fg.webm) на бумажном фоне,
// огромное название журнала за головой, строки обложки появляются на своих словах, на «ретуши» — бьюти-эффект
// и наклейка; в конце страница перелистывается и открывает настоящий кадр.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WIDE = "'Unbounded', MontageInter, sans-serif";

export type CoverLine = { text: string; t: number; big?: boolean };
export type CoverProps = {
  masthead?: string; issue?: string; city?: string; headline?: string; script?: string;
  lines?: CoverLine[]; sticker?: { text: string; t: number }; retouch?: number; out?: number;
  paper?: string; ink?: string; accent?: string;
};
type Pl = { left: number; top: number; w: number; h: number };

const Barcode: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => {
  const bars: React.ReactNode[] = [];
  let cx = 0, i = 0;
  while (cx < w - 4) {
    const bw = 1.5 + Math.floor(rnd(i * 3.7) * 4) * 1.5;
    if (i % 2 === 0) bars.push(<rect key={i} x={cx} y={0} width={bw} height={h - 18} fill="#111" />);
    cx += bw; i++;
  }
  return (
    <div style={{ position: "absolute", left: x, top: y, background: "#fff", padding: "10px 12px 6px", boxShadow: "0 6px 18px rgba(0,0,0,0.25)" }}>
      <svg width={w} height={h}>{bars}<text x={w / 2} y={h - 3} textAnchor="middle" fontFamily="monospace" fontSize={14} fill="#111">4 870210 260120</text></svg>
    </div>
  );
};

export const MagazineCover: React.FC<{ c: CoverProps; durF: number; fg: string; startF: number; pl: Pl }> = ({ c, durF, fg, startF, pl }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const paper = c.paper ?? "#EFE7DA", ink = c.ink ?? "#0F4C3A", accent = c.accent ?? "#C9A24A";
  const masthead = (c.masthead ?? "GRANITAS").toUpperCase();
  // выход: перелистывание страницы
  const outF = Math.round((c.out ?? durF / fps - 0.42) * fps);
  const turn = interpolate(f, [outF, durF], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const flash = interpolate(f, [0, 1, 8], [0, 1, 0], clamp);
  const ret = c.retouch !== undefined ? interpolate(t, [c.retouch, c.retouch + 0.35], [0, 1], clamp) : 0;
  const fs = W * 0.186;
  const lines = c.lines ?? [];
  return (
    <AbsoluteFill style={{ perspective: 1900, perspectiveOrigin: "0% 50%" }}>
      {/* тень, которую страница отбрасывает на кадр под ней */}
      {turn > 0 ? <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(0,0,0,${0.55 * (1 - turn)}) 0%, rgba(0,0,0,${0.25 * (1 - turn)}) 35%, transparent 70%)` }} /> : null}
      <AbsoluteFill style={{ transformOrigin: "0% 50%", transform: `rotateY(${-118 * turn}deg)`, backfaceVisibility: "hidden" }}>
        {/* бумага: тёплый тон, мягкий «софтбокс» за головой, зерно */}
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 24%, #ffffff 0%, ${paper} 42%, #d9cdb9 100%)` }} />
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 0.18, mixBlendMode: "multiply" }}>
          <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(f / 2)} /><feColorMatrix type="saturate" values="0" /></filter>
          <rect width={W} height={H} filter="url(#grain)" />
        </svg>
        {/* шапка номера */}
        <div style={{ position: "absolute", top: H * 0.022, left: W * 0.05, right: W * 0.05, display: "flex", justifyContent: "space-between",
          fontFamily: WIDE, fontWeight: 700, fontSize: 24, letterSpacing: "0.22em", color: ink, opacity: interpolate(f, [4, 10], [0, 1], clamp) }}>
          <span>{c.issue ?? "№ 01 · ДЕКАБРЬ 2026"}</span><span>{c.city ?? "ТАРАЗ"}</span>
        </div>
        {/* название журнала: буквы падают по очереди, голова спикера перекрывает низ букв */}
        <div style={{ position: "absolute", top: H * 0.034, width: W, display: "flex", justifyContent: "center", transform: "scaleY(1.42)", transformOrigin: "50% 0%" }}>
          {masthead.split("").map((ch, i) => {
            const k = spring({ frame: f - 2 - i * 1.4, fps, config: { damping: 13, stiffness: 170 } });
            return <span key={i} style={{ display: "inline-block", fontFamily: "'Playfair Display'", fontWeight: 900, fontSize: fs, lineHeight: 1, color: ink,
              letterSpacing: -fs * 0.035, translate: `0 ${(1 - k) * -H * 0.12}px`, opacity: Math.min(1, k * 1.6) }}>{ch}</span>;
          })}
        </div>
        {/* спикер (вырезан) + ретушь: ярче, мягче, сияние */}
        <AbsoluteFill style={{ filter: ret ? `brightness(${1 + 0.07 * ret}) contrast(${1 + 0.05 * ret}) saturate(${1 + 0.15 * ret})` : undefined }}>
          <OffthreadVideo src={staticFile(fg)} startFrom={startF} muted transparent style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
        </AbsoluteFill>
        {ret > 0 ? (
          <AbsoluteFill style={{ opacity: 0.38 * ret, mixBlendMode: "screen", filter: "blur(14px)" }}>
            <OffthreadVideo src={staticFile(fg)} startFrom={startF} muted transparent style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
          </AbsoluteFill>
        ) : null}
        {/* блики ретуши */}
        {c.retouch !== undefined && t > c.retouch ? new Array(7).fill(0).map((_, i) => {
          const tt = t - c.retouch! - i * 0.07, k = interpolate(tt, [0, 0.18, 0.5], [0, 1, 0], clamp);
          const x = W * (0.3 + rnd(i) * 0.42), y = H * (0.16 + rnd(i + 5) * 0.26), s = 26 + rnd(i + 2) * 30;
          return <svg key={i} width={s * 2} height={s * 2} style={{ position: "absolute", left: x - s, top: y - s, opacity: k, scale: String(0.4 + k * 0.8), rotate: `${tt * 90}deg` }}>
            <path d={`M${s} 0 Q${s * 1.08} ${s * 0.92} ${s * 2} ${s} Q${s * 1.08} ${s * 1.08} ${s} ${s * 2} Q${s * 0.92} ${s * 1.08} 0 ${s} Q${s * 0.92} ${s * 0.92} ${s} 0Z`} fill="#fff" />
          </svg>;
        }) : null}
        {/* главный заголовок поверх (низ кадра): узкий жирный + рукописная строка золотом */}
        {c.headline ? (() => {
          const k = spring({ frame: f - 8, fps, config: { damping: 14, stiffness: 120 } });
          return (
            <div style={{ position: "absolute", left: W * 0.055, top: H * 0.585, width: W * 0.9, translate: `${(1 - k) * -W * 0.4}px 0`, opacity: k }}>
              <div style={{ fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: W * 0.165, lineHeight: 0.9, color: "#fff", textTransform: "uppercase",
                transform: "scaleY(1.2)", transformOrigin: "0 0", textShadow: "0 6px 26px rgba(0,0,0,0.55)", whiteSpace: "pre-line" }}>{c.headline}</div>
              {c.script ? <div style={{ fontFamily: "'Marck Script'", fontSize: W * 0.088, color: accent, marginTop: W * 0.05, marginLeft: W * 0.02, rotate: "-4deg",
                textShadow: "0 4px 18px rgba(0,0,0,0.6)", opacity: interpolate(f, [14, 22], [0, 1], clamp) }}>{c.script}</div> : null}
            </div>
          );
        })() : null}
        {/* строки обложки: всплывают на своих словах */}
        <div style={{ position: "absolute", right: W * 0.045, top: H * 0.205, width: W * 0.33, display: "flex", flexDirection: "column", alignItems: "flex-end", textAlign: "right", gap: 22 }}>
          {lines.map((ln, i) => {
            const k = spring({ frame: f - Math.round(ln.t * fps), fps, config: { damping: 15, stiffness: 150 } });
            if (k < 0.005) return null;
            return (
              <div key={i} style={{ translate: `${(1 - k) * 60}px 0`, opacity: k, display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <div style={{ width: 54, height: 6, background: accent, marginBottom: 10 }} />
                <div style={{ fontFamily: WIDE, fontWeight: 900, fontSize: ln.big ? 46 : 34, lineHeight: 1.05, color: ink, textTransform: "uppercase",
                  textShadow: "0 0 18px rgba(239,231,218,0.9)", whiteSpace: "pre-line" }}>{ln.text}</div>
              </div>
            );
          })}
        </div>
        {/* наклейка */}
        {c.sticker && t >= c.sticker.t ? (() => {
          const k = spring({ frame: f - Math.round(c.sticker!.t * fps), fps, config: { damping: 9, stiffness: 170 } });
          const R = W * 0.13;
          return (
            <div style={{ position: "absolute", left: W * 0.17 - R, top: H * 0.33 - R, width: R * 2, height: R * 2, borderRadius: "50%", background: accent,
              display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", rotate: "-13deg", scale: String(k),
              boxShadow: "0 10px 30px rgba(0,0,0,0.35)", border: `4px dashed rgba(15,76,58,0.55)`, outline: `6px solid ${accent}` }}>
              <div style={{ fontFamily: WIDE, fontWeight: 900, fontSize: 40, lineHeight: 1, color: "#111", whiteSpace: "pre-line" }}>{c.sticker.text}</div>
            </div>
          );
        })() : null}
        <Barcode x={W * 0.71} y={H * 0.505} w={190} h={78} />
        {/* затенение страницы при перелистывании */}
        {turn > 0 ? <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(0,0,0,${0.1 + 0.4 * turn}), rgba(0,0,0,${0.5 * turn}))` }} /> : null}
      </AbsoluteFill>
      {/* вспышка студийного света в начале */}
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};
