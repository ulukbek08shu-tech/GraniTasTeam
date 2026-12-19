import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useVideoConfig } from "remotion";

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
// ------------------------------------------------------------------ 3D-блок: готовый рендер Blender (pipeline/block3d.py)
export type BlockSeq = {
  frames: number; res: [number, number]; land: number; cut: [number, number]; open: [number, number];
  sparks: ([number, number] | null)[][]; slabs: [number, number, number][][];
};
const BlockRenderVisual: React.FC<{ f: number; dir: string; seq: BlockSeq }> = ({ f, dir, seq }) => {
  const { width: W, height: H, fps } = useVideoConfig();
  const iw = W, ih = (W * seq.res[1]) / seq.res[0], top = H * 0.27;
  const fi = Math.max(0, Math.min(seq.frames - 1, Math.floor(f)));
  const X = (x: number) => x * iw, Y = (y: number) => top + y * ih;
  const sl = seq.slabs[fi];
  const cx = X(sl.reduce((a, p) => a + p[0], 0) / sl.length), floorY = Y(sl.reduce((a, p) => a + p[2], 0) / sl.length);
  // удар о пол: короткая тряска
  const sh = f >= seq.land && f < seq.land + 5 ? (5 - (f - seq.land)) * 2.2 : 0;
  const shx = sh * (rnd(f * 3.1) - 0.5) * 2, shy = sh * (rnd(f * 7.3) - 0.5) * 2;
  // искры: штрихи с гравитацией из точки выхода диска (по кадрам рендера)
  const streaks: React.ReactNode[] = [];
  const glows: React.ReactNode[] = [];
  const g = 2600;
  for (let e = Math.max(0, fi - 14); e <= fi; e++) {
    (seq.sparks[e] || []).forEach((p, k) => {
      if (!p) return;
      const x0 = X(p[0]), y0 = Y(p[1]);
      for (let j = 0; j < 8; j++) {
        const sd = e * 17 + j * 3 + k * 101;
        const life = 0.2 + rnd(sd + 1) * 0.32;
        const age = (f - e) / fps + rnd(sd + 2) / fps;
        if (age <= 0 || age > life) continue;
        const up = rnd(sd + 3) < 0.28;
        const a = up ? -Math.PI * (0.12 + rnd(sd + 4) * 0.76) : Math.PI * (0.08 + rnd(sd + 4) * 0.84);
        const v = (up ? 450 : 600) + rnd(sd + 5) * 1100;
        const pos = (t: number) => [x0 + Math.cos(a) * v * t, y0 + Math.sin(a) * v * t + 0.5 * g * t * t];
        const [hx, hy] = pos(age), [tx, ty] = pos(Math.max(0, age - 0.035));
        const k1 = 1 - age / life;
        streaks.push(<line key={`${e}-${k}-${j}`} x1={tx} y1={ty} x2={hx} y2={hy} stroke={k1 > 0.55 ? "#fff6d8" : "#ffc35a"}
          strokeWidth={1.2 + 2.4 * k1} strokeLinecap="round" opacity={0.35 + 0.65 * k1} />);
      }
    });
  }
  (seq.sparks[fi] || []).forEach((p, k) => {
    if (!p) return;
    const r = 70 + 26 * rnd(f * 1.7 + k);
    glows.push(<div key={k} style={{ position: "absolute", left: X(p[0]) - r, top: Y(p[1]) - r, width: r * 2, height: r * 2, borderRadius: "50%",
      background: "radial-gradient(circle, rgba(255,240,200,0.95) 0%, rgba(255,170,60,0.55) 22%, rgba(255,120,30,0.18) 50%, transparent 72%)", mixBlendMode: "screen" }} />);
  });
  // пыль при приземлении
  const dust = f >= seq.land && f < seq.land + 14 ? new Array(10).fill(0).map((_, i) => {
    const k = (f - seq.land) / 14, side = i % 2 ? 1 : -1;
    const x = cx + side * (W * 0.15 + rnd(i + 4) * W * 0.04 + k * W * (0.05 + rnd(i) * 0.1));
    const r = 18 + k * (50 + rnd(i + 2) * 40);
    return <div key={i} style={{ position: "absolute", left: x - r, top: floorY - r * 0.7 - k * 60 * rnd(i + 9), width: r * 2, height: r * 1.3, borderRadius: "50%",
      background: "radial-gradient(ellipse, rgba(200,195,185,0.22), transparent 70%)", opacity: (1 - k) * (1 - k) * 0.6, filter: "blur(6px)" }} />;
  }) : null;
  const lab0 = seq.open[1] - 8;
  const labY = Y(Math.max(...seq.slabs[seq.frames - 1].map((p) => p[2]))) + 26;   // подписи на одной линии
  const fade = { WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 13%, #000 100%)", maskImage: "linear-gradient(to bottom, transparent 0%, #000 13%, #000 100%)" };
  return (
    <AbsoluteFill>
      {/* пятно света на «полу» под камнем */}
      <div style={{ position: "absolute", left: cx - W * 0.6, top: floorY - H * 0.09, width: W * 1.2, height: H * 0.18, borderRadius: "50%",
        background: "radial-gradient(ellipse, rgba(233,196,106,0.16) 0%, rgba(233,196,106,0.05) 40%, transparent 70%)" }} />
      <div style={{ position: "absolute", left: shx, top: top + shy, width: iw, height: ih, ...fade }}>
        <Img src={staticFile(`${dir}/block3d/${String(fi).padStart(4, "0")}.png`)} style={{ width: iw, height: ih }} />
      </div>
      {dust}
      {glows}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 5px rgba(255,160,50,0.9))" }}>{streaks}</svg>
      {f >= lab0 ? sl.map((p, i) => {
        const k = interpolate(f, [lab0 + i * 3, lab0 + i * 3 + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        return <div key={i} style={{ position: "absolute", left: X(p[0]) - 120, top: labY + (1 - k) * 20, width: 240, textAlign: "center", opacity: k,
          fontFamily: "'Unbounded', MontageInter, sans-serif", fontWeight: 700, fontSize: 30, letterSpacing: "0.12em", color: "rgba(255,255,255,0.88)" }}>ПЛИТА {i + 1}</div>;
      }) : null}
      {f >= lab0 + 6 ? sl.slice(0, -1).map((p, i) => {
        const q = sl[i + 1], k = spring({ frame: f - lab0 - 6 - i * 4, fps, config: { damping: 11, stiffness: 160 } });
        return <div key={`ne${i}`} style={{ position: "absolute", left: (X(p[0]) + X(q[0])) / 2 - 40, top: labY - 18, width: 80, textAlign: "center",
          fontFamily: "'Unbounded', MontageInter, sans-serif", fontWeight: 800, fontSize: 56, color: "#E9C46A", textShadow: "0 0 18px rgba(233,196,106,0.7)",
          transform: `scale(${k})` }}>≠</div>;
      }) : null}
    </AbsoluteFill>
  );
};

export const BlockCutVisual: React.FC<{ f: number; dir: string; seq?: BlockSeq }> = ({ f, dir, seq }) =>
  seq ? <BlockRenderVisual f={f} dir={dir} seq={seq} /> : <BlockCutCss f={f} dir={dir} />;

const BlockCutCss: React.FC<{ f: number; dir: string }> = ({ f, dir }) => {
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
