import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, spring, staticFile, useVideoConfig } from "remotion";

// Визуалы для вставки-сцены: природа (рисованный пейзаж с параллаксом), пара плит с разным рисунком,
// 3D-блок мрамора: распил и раскрытие на две плиты. f — локальный кадр визуала.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ природа
const ridge = (seed: number, w: number, h: number, base: number, amp: number, n = 14) => {
  const pts: string[] = [`0,${h}`];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w;
    const y = base - amp * (0.55 * Math.abs(Math.sin(i * 0.9 + seed)) + 0.45 * rnd(i + seed * 10));
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push(`${w},${h}`);
  return pts.join(" ");
};
export const NatureVisual: React.FC<{ f: number; src?: string }> = ({ f, src }) => {
  const { width: W, height: H, fps } = useVideoConfig();
  const t = f / fps;
  if (src) {
    // настоящий кадр природы: медленный наезд, лёгкое затемнение сверху под текст
    return (
      <AbsoluteFill style={{ scale: String(1.04 + t * 0.025) }}>
        <OffthreadVideo src={staticFile(src)} startFrom={Math.round(2 * fps)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,10,12,0.62) 0%, rgba(8,10,12,0.15) 34%, rgba(8,10,12,0) 60%, rgba(8,10,12,0.35) 100%)" }} />
      </AbsoluteFill>
    );
  }
  const push = 1 + t * 0.03;
  const layers = [
    { seed: 1, base: H * 0.52, amp: H * 0.16, col: "#7d8db0", par: 6 },
    { seed: 2, base: H * 0.60, amp: H * 0.14, col: "#56668c", par: 14 },
    { seed: 3, base: H * 0.70, amp: H * 0.12, col: "#36425f", par: 26 },
    { seed: 4, base: H * 0.82, amp: H * 0.10, col: "#1d2436", par: 44 },
  ];
  return (
    <AbsoluteFill style={{ scale: String(push) }}>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #1c2a4a 0%, #4a5f8c 35%, #e8a46a 62%, #f6d39a 72%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 62% ${46 - t * 1.2}%, rgba(255,236,190,0.95) 0%, rgba(255,190,110,0.45) 7%, rgba(255,160,80,0) 26%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {layers.map((l, i) => (
          <g key={i} transform={`translate(${-t * l.par} 0)`}>
            <polygon points={ridge(l.seed, W * 1.3, H, l.base, l.amp)} fill={l.col} />
          </g>
        ))}
        {/* полосы тумана */}
        {[0.58, 0.68, 0.77].map((y, i) => (
          <rect key={i} x={-W * 0.2 + ((t * (20 + i * 12)) % (W * 0.4))} y={H * y} width={W * 1.4} height={H * 0.05} fill="#ffffff" opacity={0.10 + i * 0.03}
            style={{ filter: "blur(18px)" }} />
        ))}
        {/* птицы */}
        {[0, 1, 2].map((i) => {
          const x = W * (0.2 + i * 0.07) + t * 60, y = H * (0.34 + i * 0.02) + Math.sin(t * 3 + i) * 6;
          const wing = 8 + Math.sin(t * 12 + i) * 5;
          return <path key={i} d={`M ${x - 14} ${y} Q ${x - 7} ${y - wing} ${x} ${y} Q ${x + 7} ${y - wing} ${x + 14} ${y}`} stroke="#1d2436" strokeWidth={3} fill="none" />;
        })}
      </svg>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,10,14,0.55) 0%, rgba(10,10,14,0) 38%, rgba(10,10,14,0) 70%, rgba(10,10,14,0.5) 100%)" }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ две плиты рядом: рисунок разный
export const SlabsVisual: React.FC<{ f: number; dir: string }> = ({ f, dir }) => {
  const { width: W, height: H, fps } = useVideoConfig();
  const sw = W * 0.36, sh = sw * 1.55;
  const slab = (img: string, side: -1 | 1, delay: number) => {
    const k = spring({ frame: f - delay, fps, config: { damping: 15, stiffness: 120 } });
    return (
      <div style={{ width: sw, height: sh, backgroundImage: `url(${staticFile(`${dir}/${img}`)})`, backgroundSize: "cover", borderRadius: 10,
        boxShadow: "0 30px 60px rgba(0,0,0,0.55), inset 0 0 0 2px rgba(255,255,255,0.25)",
        transform: `rotateY(${side * (14 - 4 * Math.sin(f / fps))}deg)`, translate: `${side * (1 - k) * W * 0.6}px ${(1 - k) * 40}px`, opacity: k,
        position: "relative", overflow: "hidden" }}>
        {/* блик полировки */}
        <div style={{ position: "absolute", top: 0, bottom: 0, width: "40%", left: `${interpolate(f, [delay + 10, delay + 40], [-50, 130], clamp)}%`,
          background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.45), rgba(255,255,255,0))", rotate: "12deg" }} />
      </div>
    );
  };
  const ne = spring({ frame: f - 14, fps, config: { damping: 9, stiffness: 200 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", top: H * 0.12, perspective: 1600 }}>
      <div style={{ display: "flex", gap: W * 0.1, alignItems: "center", transformStyle: "preserve-3d" }}>
        {slab("slabA.jpg", -1, 0)}
        {slab("slabB.jpg", 1, 4)}
      </div>
      <div style={{ position: "absolute", fontFamily: "MontageInter, sans-serif", fontWeight: 900, fontSize: W * 0.16, color: "#E9C46A",
        textShadow: "0 0 40px rgba(233,196,106,0.6)", scale: String(ne), opacity: ne }}>≠</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 3D-блок: распил и раскрытие на две плиты
const Box: React.FC<{ w: number; h: number; d: number; faces: Record<string, React.CSSProperties>; style?: React.CSSProperties }> = ({ w, h, d, faces, style }) => {
  const face = (name: string, fw: number, fh: number, tr: string) => (
    <div key={name} style={{ position: "absolute", left: -fw / 2, top: -fh / 2, width: fw, height: fh, transform: tr, backfaceVisibility: "hidden",
      backgroundSize: "cover", ...faces[name] }} />
  );
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", ...style }}>
      {face("front", w, h, `translateZ(${d / 2}px)`)}
      {face("back", w, h, `rotateY(180deg) translateZ(${d / 2}px)`)}
      {face("right", d, h, `rotateY(90deg) translateZ(${w / 2}px)`)}
      {face("left", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`)}
      {face("top", w, d, `rotateX(90deg) translateZ(${h / 2}px)`)}
      {face("bottom", w, d, `rotateX(-90deg) translateZ(${h / 2}px)`)}
    </div>
  );
};
export const BlockCutVisual: React.FC<{ f: number; dir: string }> = ({ f, dir }) => {
  const { width: W, height: H, fps } = useVideoConfig();
  const img = (n: string, pos = "center", shade = 0) => ({
    backgroundImage: `linear-gradient(rgba(0,0,0,${shade}), rgba(0,0,0,${shade})), url(${staticFile(`${dir}/${n}`)})`, backgroundPosition: pos, backgroundSize: "cover",
  });
  const BW = W * 0.56, BH = W * 0.38, BD = W * 0.32;
  const appear = spring({ frame: f, fps, config: { damping: 16, stiffness: 120 } });
  const cutK = interpolate(f, [10, 30], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });           // пила проходит сверху вниз
  const open = interpolate(f, [32, 56], [0, 1], { ...clamp, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });     // половины раскрываются книгой
  const spin = interpolate(f, [0, 60], [-32, -18], clamp);
  const half = (side: -1 | 1) => {
    const inner = side < 0 ? "right" : "left";
    const faces: Record<string, React.CSSProperties> = {
      front: img("face_front.jpg", side < 0 ? "left" : "right"), back: img("face_front.jpg", "center", 0.35),
      top: img("face_top.jpg", side < 0 ? "left" : "right", 0.05), bottom: { background: "#555" },
      right: img("face_side.jpg", "center", 0.18), left: img("face_side.jpg", "center", 0.18),
    };
    faces[inner] = img(side < 0 ? "cutL.jpg" : "cutR.jpg", "center", 0);
    // раскрытие: половины расходятся и поворачиваются распилом к зрителю
    const tx = side * (BW / 4 + open * W * 0.1);
    const ry = side * open * 72;   // распил (внутренняя грань) поворачивается к зрителю
    return <Box w={BW / 2} h={BH} d={BD} faces={faces} style={{ transform: `translateX(${tx}px) rotateY(${ry}deg)` }} />;
  };
  const sawY = interpolate(cutK, [0, 1], [-BH * 0.75, BH * 0.55]);
  return (
    <AbsoluteFill style={{ perspective: 1800, alignItems: "center", justifyContent: "center", top: H * 0.14 }}>
      <div style={{ position: "relative", width: 0, height: 0, transformStyle: "preserve-3d",
        transform: `rotateX(${-16 + open * 8}deg) rotateY(${spin * (1 - open)}deg) scale(${interpolate(appear, [0, 1], [0.6, 1])})` }}>
        {half(-1)}{half(1)}
      </div>
      {open > 0.6 ? ["плита 1", "плита 2"].map((l, i) => (
        <div key={l} style={{ position: "absolute", top: H / 2 + H * 0.07 + BH * 0.62, left: W / 2 + (i ? 1 : -1) * W * 0.21 - 90, width: 180, textAlign: "center",
          fontFamily: "'Unbounded', MontageInter, sans-serif", fontWeight: 700, fontSize: 30, color: "#fff", opacity: interpolate(open, [0.6, 1], [0, 1], clamp) }}>{l}</div>
      )) : null}
      {/* пила: светящаяся линия и искры, пока режет */}
      {cutK > 0 && cutK < 1 ? (
        <>
          <div style={{ position: "absolute", left: W / 2 - 3, top: H / 2 + H * 0.07 - BH * 0.75, width: 6, height: (sawY + BH * 0.75), background: "linear-gradient(#fff, #ffd27a)",
            boxShadow: "0 0 24px #ffb84a, 0 0 60px #ff9a2a" }} />
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            {new Array(26).fill(0).map((_, i) => {
              const a = -Math.PI / 2 + (rnd(i + f * 0.37) - 0.5) * 2.6, r = 20 + rnd(i * 3 + f) * 120;
              const x = W / 2 + Math.cos(a) * r, y = H / 2 + H * 0.07 + sawY + Math.sin(a) * r * -0.6;
              return <circle key={i} cx={x} cy={y} r={2 + rnd(i + 2) * 3} fill={i % 3 ? "#ffd27a" : "#fff"} opacity={0.9 - r / 160} />;
            })}
          </svg>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
