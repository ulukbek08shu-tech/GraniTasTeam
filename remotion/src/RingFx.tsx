import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// «Кольцо постеров вокруг спикера» (образец владельца): фон за спикером растворяется в тёмную студию,
// вокруг — цилиндр из двух ярусов постеров (CSS-3D), кольцо крутится с размытием движения и встаёт на нужном
// постере на своём слове; главные карточки вылетают из кольца вперёд, над спикером. Спикер — из маски fg.webm.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const WIDE = "'Unbounded', MontageInter, sans-serif";
const SERIF = "'Playfair Display', serif";

export type RingPoster = { src: string; title: string; kicker?: string; bg?: string; ink?: string };
export type RingHero = { poster: number; t: number; title: string; sub?: string; side: "l" | "r" };
export type RingProps = { top: RingPoster[]; bottom: RingPoster[]; heroes: RingHero[]; stops: { t: number; poster: number }[]; out?: number; face?: number[] };
type Pl = { left: number; top: number; w: number; h: number };

const N = 8, STEP = 360 / N, R = 1250, PERSP = 900, PW = 2 * R * Math.sin(Math.PI / N) - 14, PH = PW * 1.15;

const Poster: React.FC<{ p: RingPoster; dir: string }> = ({ p, dir }) => {
  const bg = p.bg ?? "#F3EFE7", ink = p.ink ?? "#141414";
  return (
    <div style={{ width: PW, height: PH, background: bg, padding: 54, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 26,
      boxShadow: "inset 0 0 0 2px rgba(0,0,0,0.06)" }}>
      <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 30, letterSpacing: "0.3em", color: ink, opacity: 0.55 }}>{p.kicker ?? "GRANITAS · ТАРАЗ"}</div>
      <div style={{ flex: "0 0 58%", overflow: "hidden", borderRadius: 6 }}>
        <Img src={staticFile(`${dir}/${p.src}`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 84, lineHeight: 1, color: ink, textTransform: "uppercase" }}>{p.title}</div>
      {[0.92, 0.84, 0.6].map((w, i) => <div key={i} style={{ height: 14, width: `${w * 100}%`, background: ink, opacity: 0.14, borderRadius: 7 }} />)}
    </div>
  );
};

/** угол кольца по ключевым точкам: остановки на постерах, быстрые прокрутки между ними */
const ringAngle = (t: number, stops: { t: number; poster: number }[], out: number, end: number) => {
  const target = (i: number) => -i * STEP;
  const keys: [number, number][] = [[0, target(stops[0].poster) + 420], [Math.max(0.35, stops[0].t), target(stops[0].poster)]];
  let acc = target(stops[0].poster);
  for (let k = 1; k < stops.length; k++) {
    let a = target(stops[k].poster);
    while (a > acc - 120) a -= 360;   // всегда крутим в одну сторону, минимум на треть оборота — эффектно
    keys.push([stops[k].t - 0.05, acc], [stops[k].t + 0.33, a]);
    acc = a;
  }
  keys.push([out, acc], [end, acc - 330]);
  for (let k = 0; k < keys.length - 1; k++) {
    const [t0, a0] = keys[k], [t1, a1] = keys[k + 1];
    if (t <= t1 || k === keys.length - 2) {
      const e = k === 0 ? Easing.out(Easing.cubic) : k === keys.length - 2 ? Easing.in(Easing.cubic) : Easing.inOut(Easing.cubic);
      return interpolate(t, [t0, t1], [a0, a1], { ...clamp, easing: e });
    }
  }
  return acc;
};

export const CardRing: React.FC<{ c: RingProps; durF: number; fg: string; startF: number; pl: Pl; dir: string }> = ({ c, durF, fg, startF, pl, dir }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, end = durF / fps, out = c.out ?? end - 0.4;
  const A = ringAngle(t, c.stops, out, end);
  const speed = Math.abs(ringAngle(t + 0.5 / fps, c.stops, out, end) - ringAngle(t - 0.5 / fps, c.stops, out, end)) * fps; // град/с
  const mblur = Math.min(46, speed * 0.028);
  const face = c.face ?? [0.43, 0.37, 0.42];
  const horizonY = H * 0.33;
  // появление/уход студии: круг от центра спикера
  const rin = interpolate(f, [0, 12], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const rout = interpolate(t, [out + 0.05, end], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
  const rad = Math.hypot(W, H) * Math.min(rin, rout);
  const cx = face[0] * W, cy = face[1] * H;
  const tiers: [RingPoster[], number][] = [[c.top, -PH - 24], [c.bottom, 24]];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${rad}px at ${cx}px ${cy}px)` }}>
        {/* студия: тёмный потолок, пол, мягкий верхний свет */}
        <AbsoluteFill style={{ background: "linear-gradient(180deg, #1b1c20 0%, #26272c 33%, #303136 34%, #1a1b1e 70%, #0e0e10 100%)" }} />
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="ringBlur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={`${mblur.toFixed(1)} ${(mblur * 0.06 + 1.2).toFixed(1)}`} /></filter>
        </svg>
        <AbsoluteFill style={{ filter: "url(#ringBlur)" }}>
          <div style={{ position: "absolute", inset: 0, perspective: PERSP, perspectiveOrigin: `50% ${horizonY}px` }}>
            <div style={{ position: "absolute", left: W / 2, top: horizonY, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateY(${A}deg)` }}>
              {tiers.map(([list, y0], ti) => list.slice(0, N).map((p, i) => {
                const th = ((i * STEP + A) % 360 + 360) % 360;              // угол постера относительно «прямо за спиной»
                const depth = PERSP + R * Math.cos((th * Math.PI) / 180);
                if (depth < 160) return null;                               // позади камеры — не рисуем
                const lit = 0.62 + 0.38 * Math.max(0, Math.cos((th * Math.PI) / 180));
                const op = interpolate(depth, [160, 420], [0, 1], clamp);
                return (
                  <div key={`${ti}-${i}`} style={{ position: "absolute", left: -PW / 2, top: y0, width: PW, height: PH, backfaceVisibility: "hidden",
                    transform: `rotateY(${-i * STEP}deg) translateZ(${-R}px)`, filter: `brightness(${lit.toFixed(3)})`, opacity: op }}>
                    <Poster p={p} dir={dir} />
                  </div>
                );
              }))}
            </div>
          </div>
        </AbsoluteFill>
        {/* глубина: лёгкая дымка и виньетка, чтобы спикер отделялся от стен */}
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.45) 100%)" }} />
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${cx}px ${cy + H * 0.05}px, rgba(255,240,215,0.22) 0%, transparent 45%)`, mixBlendMode: "screen" }} />
        {/* спикер поверх студии */}
        <OffthreadVideo src={staticFile(fg)} startFrom={startF} muted transparent style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
      </AbsoluteFill>
      {/* главные карточки: вылетают из кольца вперёд, над спикером */}
      <div style={{ position: "absolute", inset: 0, perspective: 1300 }}>
        {c.heroes.map((h, i) => {
          const nxt = c.heroes.find((x, j) => j > i);
          const k = spring({ frame: f - Math.round(h.t * fps), fps, config: { damping: 15, stiffness: 110 } });
          if (k < 0.002) return null;
          const back = nxt ? spring({ frame: f - Math.round(nxt.t * fps), fps, config: { damping: 18, stiffness: 120 } }) : 0;
          const gone = interpolate(t, [out, out + 0.3], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
          const side = h.side === "r" ? 1 : -1;
          const cw = W * 0.44;
          const x = W / 2 + side * W * 0.255 - cw / 2, y = H * 0.045;
          const bob = Math.sin(t * 2.2 + i) * 8;
          const sc = interpolate(k, [0, 1], [0.35, 1]) * (1 - 0.18 * back);
          const ry = -side * (14 + 10 * back) + (1 - k) * side * 40;
          const tz = interpolate(k, [0, 1], [-900, 0]) - 160 * back;
          const sheen = interpolate(t - h.t, [0.25, 0.75], [-40, 140], clamp);
          return (
            <div key={i} style={{ position: "absolute", left: x, top: y + bob - gone * H * 0.35, width: cw, transformStyle: "preserve-3d",
              transform: `translateZ(${tz}px) rotateY(${ry}deg) rotateX(${6 - gone * 30}deg) scale(${sc})`, transformOrigin: "50% 50%",
              opacity: Math.min(1, k * 2) * (1 - gone) * (1 - 0.15 * back) }}>
              <div style={{ background: "#F6F2EA", borderRadius: 22, padding: 16, boxShadow: "0 30px 70px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.35)", overflow: "hidden", position: "relative" }}>
                <Img src={staticFile(`${dir}/${(h.poster < N ? c.top[h.poster] : c.bottom[h.poster - N]).src}`)}
                  style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 12, display: "block" }} />
                <div style={{ fontFamily: WIDE, fontWeight: 900, fontSize: 34, color: "#121212", marginTop: 14, textTransform: "uppercase", letterSpacing: "0.02em" }}>{h.title}</div>
                {h.sub ? <div style={{ fontFamily: WIDE, fontWeight: 700, fontSize: 19, color: "#6b6b6b", marginTop: 6 }}>{h.sub}</div> : null}
                <div style={{ position: "absolute", top: 0, bottom: 0, width: "35%", left: `${sheen}%`, background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent)" }} />
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
