import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// «Иконки над головой + клик курсора» (образец владельца): карточки-образцы всплывают дугой над головой спикера
// (следуют за лицом по трекингу scene.json), курсор наводится на них по ходу речи, подсказка «Что выбрать?»,
// на нужном слове — клик: волна от курсора, карточка получает ✗ (тускнеет, дрожит) или ✓.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const WIDE = "'Unbounded', MontageInter, sans-serif";

export type PickItem = { src: string; label: string; t: number };
export type PickWay = { t: number; item?: number; at?: "center" };
export type PickProps = {
  items: PickItem[]; way: PickWay[]; click?: { t: number; item: number; mark: "x" | "ok" }; tip?: { text: string; t0: number; t1: number };
  out?: number; track: number[][]; focus: number[];
};

const ANG = [-152, -112, -68, -28];

const Pointer: React.FC<{ press: number }> = ({ press }) => (
  <svg width={70} height={80} viewBox="-4 -4 46 62" style={{ overflow: "visible", filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.45))", scale: String(1 - 0.18 * press), transformOrigin: "0 0" }}>
    <path d="M0 0 L0 44 L11 33.5 L18.5 51 L26 47.8 L18.6 30.6 L33.5 30.6 Z" fill="#fff" stroke="#111" strokeWidth={3} strokeLinejoin="round" />
  </svg>
);

export const CursorPick: React.FC<{ c: PickProps; durF: number; dir: string; cam: number }> = ({ c, durF, dir, cam }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps, end = durF / fps, out = c.out ?? end - 0.4;
  // лицо: трек (доли кадра) → экран с учётом зума основного видео
  const tr = c.track[Math.max(0, Math.min(c.track.length - 1, f))] ?? [0.45, 0.28, 0.17];
  const O = [c.focus[0] * W, c.focus[1] * H];
  const map = (x: number, y: number) => [O[0] + (x * W - O[0]) * cam, O[1] + (y * H - O[1]) * cam];
  const [fx, fy] = map(tr[0], tr[1]);
  const r = W * 0.37 * Math.max(0.85, Math.min(1.15, (tr[2] * cam) / 0.17));
  const pos = (i: number) => {
    const a = (ANG[i % ANG.length] * Math.PI) / 180;
    const m = W * 0.035 + W * 0.1;                                            // карточка целиком в кадре
    return [Math.min(W - m, Math.max(m, fx + Math.cos(a) * r)), Math.max(H * 0.085, fy + Math.sin(a) * r)];
  };
  const aim = (i: number) => { const p = pos(i); return [p[0] + W * 0.02, p[1] - W * 0.01]; };   // курсор — в образец на карточке
  const center = () => [fx, Math.max(H * 0.06, fy - r * 1.05)];
  // путь курсора: точки по времени, между ними — плавный перелёт
  const wp = c.way.map((w) => ({ t: w.t, p: w.item !== undefined ? aim(w.item) : center() }));
  const start = { t: Math.max(0, (wp[0]?.t ?? 0.4) - 0.35), p: [W * 1.05, H * 0.62] };
  const exit = { t: out + 0.45, p: [W * 1.08, H * 0.45] };
  const pts = [start, ...wp, { t: out, p: wp.length ? wp[wp.length - 1].p : start.p }, exit];
  let cur = pts[0].p;
  for (let k = 0; k < pts.length - 1; k++) {
    const A = pts[k], B = pts[k + 1];
    if (t <= B.t || k === pts.length - 2) {
      const span = Math.max(0.01, Math.min(0.42, B.t - A.t));          // перелёт ~0.4 с, потом ждём на месте
      const u = interpolate(t, [B.t - span, B.t], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
      cur = [A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u - Math.sin(u * Math.PI) * 30];
      break;
    }
  }
  const wob = [Math.sin(t * 5.3) * 3, Math.cos(t * 4.1) * 3];
  const tip = [cur[0] + wob[0], cur[1] + wob[1]];                    // остриё курсора
  const press = c.click ? interpolate(t, [c.click.t - 0.06, c.click.t, c.click.t + 0.14], [0, 1, 0], clamp) : 0;
  const gone = interpolate(t, [out, out + 0.4], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const CW = W * 0.2;
  return (
    <AbsoluteFill style={{ perspective: 1400 }}>
      {c.items.map((it, i) => {
        const k = spring({ frame: f - Math.round(it.t * fps), fps, config: { damping: 12, stiffness: 150 } });
        if (k < 0.003) return null;
        const [px, py] = pos(i);
        const x = fx + (px - fx) * k, y = fy + (py - fy) * k;
        const hover = Math.hypot(tip[0] - px, tip[1] - py) < CW * 0.55 && t > it.t + 0.2 && gone < 0.05 ? 1 : 0;
        const hk = spring({ frame: hover ? 6 : 0, fps, config: { damping: 20 } }) * hover;
        const clicked = c.click && c.click.item === i && t >= c.click.t;
        const ck = clicked ? interpolate(t, [c.click!.t, c.click!.t + 0.25], [0, 1], clamp) : 0;
        const shake = clicked ? Math.sin((t - c.click!.t) * 48) * 6 * Math.exp(-(t - c.click!.t) * 5) : 0;
        const side = Math.cos((ANG[i] * Math.PI) / 180);
        const bob = Math.sin(t * 2 + i * 1.3) * 6;
        const g = interpolate(t, [out + i * 0.05, out + 0.35 + i * 0.05], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
        return (
          <div key={i} style={{ position: "absolute", left: x - CW / 2, top: y - CW * 0.62 + bob - g * H * 0.2, width: CW,
            transform: `rotateY(${-side * 22}deg) rotateX(8deg) scale(${(0.3 + 0.7 * k) * (1 + 0.1 * hk) * (1 - 0.6 * g)}) rotate(${shake}deg)`,
            opacity: Math.min(1, k * 1.5) * (1 - g), zIndex: hover ? 5 : 1 }}>
            <div style={{ background: "rgba(255,255,255,0.96)", borderRadius: 26, padding: "10px 10px 12px", textAlign: "center",
              boxShadow: hk > 0.01 ? `0 20px 40px rgba(0,0,0,0.35), 0 0 0 ${5 * hk}px #E9C46A` : "0 14px 30px rgba(0,0,0,0.3)",
              filter: ck ? `grayscale(${0.85 * ck}) brightness(${1 - 0.15 * ck})` : undefined }}>
              <Img src={staticFile(`${dir}/${it.src}`)} style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "contain", display: "block" }} />
              <div style={{ fontFamily: WIDE, fontWeight: 800, fontSize: it.label.length > 10 ? 16.5 : 23, letterSpacing: it.label.length > 10 ? "-0.02em" : undefined, color: "#151515", textTransform: "uppercase", marginTop: -6 }}>{it.label}</div>
            </div>
            {clicked ? (
              <div style={{ position: "absolute", left: CW / 2 - 50, top: CW * 0.3, width: 100, height: 100, borderRadius: "50%",
                background: c.click!.mark === "x" ? "#E5383B" : "#2BB673", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: WIDE, fontWeight: 900, fontSize: 62, boxShadow: "0 10px 26px rgba(0,0,0,0.4)", border: "5px solid #fff",
                scale: String(spring({ frame: f - Math.round(c.click!.t * fps), fps, config: { damping: 9, stiffness: 200 } })) }}>
                {c.click!.mark === "x" ? "✕" : "✓"}
              </div>
            ) : null}
          </div>
        );
      })}
      {/* подсказка у курсора */}
      {c.tip ? (() => {
        const k = interpolate(t, [c.tip.t0, c.tip.t0 + 0.2, c.tip.t1 - 0.15, c.tip.t1], [0, 1, 1, 0], clamp);
        if (k <= 0) return null;
        return (
          <div style={{ position: "absolute", left: Math.min(tip[0] + 34, W * 0.6), top: tip[1] + 54, opacity: k, zIndex: 20, scale: String(0.8 + 0.2 * k), transformOrigin: "0 0",
            background: "#111", color: "#fff", borderRadius: 16, padding: "12px 20px", fontFamily: WIDE, fontWeight: 800, fontSize: 30,
            boxShadow: "0 10px 24px rgba(0,0,0,0.35)", whiteSpace: "nowrap" }}>
            {c.tip.text}<span style={{ display: "inline-block", marginLeft: 6, color: "#E9C46A", translate: `0 ${Math.sin(t * 12) * -4}px` }}>?</span>
          </div>
        );
      })() : null}
      {/* волна клика */}
      {c.click && t >= c.click.t && t < c.click.t + 0.5 ? (() => {
        const u = (t - c.click.t) / 0.5;
        return <div style={{ position: "absolute", left: tip[0] - 70 * u, top: tip[1] - 70 * u, width: 140 * u, height: 140 * u, borderRadius: "50%",
          border: `${6 * (1 - u)}px solid rgba(255,255,255,${1 - u})`, zIndex: 15, boxShadow: `0 0 20px rgba(233,196,106,${0.8 * (1 - u)})` }} />;
      })() : null}
      {t >= pts[0].t ? <div style={{ position: "absolute", left: tip[0] - 4, top: tip[1] - 4, zIndex: 10 }}><Pointer press={press} /></div> : null}
    </AbsoluteFill>
  );
};
