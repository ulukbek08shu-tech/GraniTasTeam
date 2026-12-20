import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// «Уход в карточку с лучами» (образец владельца): живой кадр отъезжает и становится карточкой с белой рамкой,
// за ней — фирменный фон с вращающимися лучами и искрами, над карточкой на своих словах — главная мысль;
// в конце карточка снова раскрывается на весь кадр.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export type ZoomCardProps = {
  head?: { text: string; t: number }; script?: { text: string; t: number };
  bg?: string; ray?: string; accent?: string; out?: number;
};
type Pl = { left: number; top: number; w: number; h: number };

export const ZoomCard: React.FC<{ c: ZoomCardProps; durF: number; video: string; startF: number; pl: Pl; cam: number; origin: string }> = ({ c, durF, video, startF, pl, cam, origin }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, end = durF / fps;
  const out = c.out ?? end - 0.45;
  const bg = c.bg ?? "#0E3B2E", ray = c.ray ?? "#E9C46A", accent = c.accent ?? "#E9C46A";
  const kin = spring({ frame: f, fps, config: { damping: 15, stiffness: 95 } });
  const kout = interpolate(t, [out, end], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const k = kin * (1 - kout);                       // 0 — полный кадр, 1 — карточка
  const S = 1 - 0.3 * k;
  const cy = H / 2 + H * 0.085 * k;                 // карточка чуть ниже центра: сверху место для текста
  const radius = 54 * k, border = 12 * k;
  const tiltY = Math.sin(t * 1.4) * 6 * k, tiltX = (4 + Math.cos(t * 1.1) * 3) * k;
  const rot = t * 14;
  return (
    <AbsoluteFill>
      {/* фон: градиент, вращающиеся лучи от центра карточки, свечение, искры */}
      <AbsoluteFill style={{ opacity: Math.min(1, k * 1.6) }}>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% ${(cy / H) * 100}%, ${bg} 0%, #071C16 70%, #030806 100%)` }} />
        <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${rot}deg at 50% ${(cy / H) * 100}%, ${ray}66 0deg 6deg, transparent 6deg 15deg)`,
          WebkitMaskImage: `radial-gradient(circle at 50% ${(cy / H) * 100}%, #000 18%, transparent 85%)`, maskImage: `radial-gradient(circle at 50% ${(cy / H) * 100}%, #000 18%, transparent 85%)` }} />
        <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${-rot * 0.6}deg at 50% ${(cy / H) * 100}%, rgba(255,255,255,0.07) 0deg 3deg, transparent 3deg 26deg)` }} />
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 45% at 50% ${(cy / H) * 100}%, ${ray}88 0%, ${ray}22 45%, transparent 75%)` }} />
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {new Array(40).fill(0).map((_, i) => {
            const a = rnd(i) * Math.PI * 2, sp = 60 + rnd(i + 3) * 160;
            const life = 1.6 + rnd(i + 5) * 1.4, ph = ((t + rnd(i + 7) * life) % life) / life;
            const d = W * 0.25 + ph * sp * 3;
            const x = W / 2 + Math.cos(a) * d, y = cy + Math.sin(a) * d;
            const s = 2 + rnd(i + 9) * 4;
            return <circle key={i} cx={x} cy={y} r={s * (1 - ph)} fill={i % 3 ? ray : "#fff"} opacity={(1 - ph) * 0.9} />;
          })}
        </svg>
      </AbsoluteFill>
      {/* живой кадр → карточка */}
      <AbsoluteFill style={{ perspective: 1600 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "50% 50%",
          transform: `translateY(${cy - H / 2}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${S})`,
          borderRadius: radius / S, overflow: "hidden", boxShadow: k > 0.01 ? `0 ${50 * k}px ${110 * k}px rgba(0,0,0,${0.6 * k}), 0 0 ${80 * k}px ${ray}44` : undefined }}>
          <AbsoluteFill style={{ scale: String(cam), transformOrigin: origin }}>
            <OffthreadVideo src={staticFile(video)} startFrom={startF} muted style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
          </AbsoluteFill>
          {border > 0.2 ? <div style={{ position: "absolute", inset: 0, borderRadius: radius / S, border: `${border / S}px solid #fff`, boxSizing: "border-box" }} /> : null}
          {/* блик по стеклу карточки */}
          <div style={{ position: "absolute", top: 0, bottom: 0, width: "30%", left: `${interpolate(t, [0.35, 1.1], [-40, 140], clamp)}%`,
            background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.22), transparent)", opacity: k }} />
        </div>
      </AbsoluteFill>
      {/* главная мысль над карточкой */}
      {c.head ? (() => {
        const kh = spring({ frame: f - Math.round(c.head.t * fps), fps, config: { damping: 12, stiffness: 140 } });
        return (
          <div style={{ position: "absolute", top: H * 0.035, width: W, textAlign: "center", opacity: Math.min(1, kh * 1.5) * (1 - kout),
            transform: `translateY(${(1 - kh) * -60}px) scaleY(1.22)`, transformOrigin: "50% 0%",
            fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: W * 0.15, lineHeight: 1, color: "#fff", textTransform: "uppercase",
            textShadow: `0 8px 30px rgba(0,0,0,0.6), 0 0 40px ${ray}55` }}>{c.head.text}</div>
        );
      })() : null}
      {c.script ? (() => {
        const ks = interpolate(t, [c.script.t, c.script.t + 0.45], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        return (
          <div style={{ position: "absolute", top: H * 0.135, width: W, textAlign: "center", opacity: (1 - kout),
            fontFamily: "'Marck Script'", fontSize: W * 0.12, color: accent, rotate: "-4deg", textShadow: "0 6px 24px rgba(0,0,0,0.6)",
            clipPath: `inset(0 ${(1 - ks) * 100}% 0 0)` }}>{c.script.text}</div>
        );
      })() : null}
    </AbsoluteFill>
  );
};
