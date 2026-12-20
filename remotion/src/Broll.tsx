import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type BrollItem = {
  src: string; start: number; duration: number; in: number; tin: string; tout: string;
  align: number[]; maskIn: string | null; maskOut: string | null;
  pos?: string; label?: string | null; face?: number[];
};
type Pl = { left: number; top: number; w: number; h: number };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Человек из основного видео поверх B-roll (переход «через героя»). */
const PersonOverlay: React.FC<{ fg: string; fromFrame: number; pl: Pl; scale: number; opacity: number; origin: string }> = ({ fg, fromFrame, pl, scale, opacity, origin }) => (
  <AbsoluteFill style={{ scale: String(scale), transformOrigin: origin, opacity }}>
    <OffthreadVideo src={staticFile(fg)} startFrom={fromFrame} muted transparent
      style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
  </AbsoluteFill>
);

const One: React.FC<{ b: BrollItem; jobDir: string; fg: string | null; pl: Pl; camScale: number; origin: string }> = ({ b, jobDir, fg, pl, camScale, origin }) => {
  const frame = useCurrentFrame(); // внутри Sequence: 0 = начало вставки
  const { fps, width, height } = useVideoConfig();
  const durF = Math.round(b.duration * fps);
  const startF = Math.round(b.start * fps);
  const t = frame / fps;
  // --- вход
  let tx = 0, ty = 0, sc = 1.0, blur = 0, op = 1;
  if (b.tin === "match") {
    // матч-кат: первый кадр B совпадает по форме с последним кадром A, потом мягко «отпускаем»
    const k = interpolate(t, [0, 0.55], [1, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    const ax = Math.max(-0.13, Math.min(0.13, b.align[0])), ay = Math.max(-0.13, Math.min(0.13, b.align[1]));
    // увеличение, чтобы при сдвиге не открывались края (масштаб от центра, затем сдвиг); к концу — обычный кадр
    sc = 1 / (1 - 2 * Math.max(Math.abs(ax), Math.abs(ay)) * k) + 0.01;
    tx += -ax * width * k; ty += -ay * height * k;
  }
  if (b.maskIn === "whip") {
    const k = interpolate(t, [0, 0.22], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
    tx += width * k; blur = Math.max(blur, 40 * k);
  }
  if (b.maskIn === "occlusion") op = Math.min(op, interpolate(frame, [0, 3], [0.4, 1], clamp));
  if (b.tin === "pip") {
    // фон под кружком: медленный наезд; на стыке клипов внутри кружка — короткий удар-зум
    sc = 1.04 + 0.07 * (frame / Math.max(1, durF));
    if ((b as any).pipJoin) sc *= interpolate(frame, [0, 7], [1.12, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  }
  // --- выход
  const tl = (durF - frame) / fps;
  if (b.maskOut === "whip") {
    const k = interpolate(tl, [0, 0.22], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
    tx += -width * k; blur = Math.max(blur, 40 * k);
  }
  // --- человек поверх (маска через героя)
  let person = 0;
  if (b.maskIn === "person") person = interpolate(t, [0, 0.12, 0.55], [1, 1, 0], { ...clamp, easing: Easing.in(Easing.quad) });
  if (b.maskOut === "person") person = Math.max(person, interpolate(tl, [0, 0.12, 0.55], [1, 1, 0], { ...clamp, easing: Easing.out(Easing.quad) }));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ translate: `${tx}px ${ty}px`, scale: String(sc), filter: blur ? `blur(${blur}px)` : undefined, opacity: op }}>
        <OffthreadVideo src={staticFile(`${jobDir}/${b.src}`)} startFrom={Math.round(b.in * fps)} muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      {fg && person > 0.001 ? <PersonOverlay fg={fg} fromFrame={startF} pl={pl} scale={camScale} opacity={person} origin={origin} /> : null}
    </AbsoluteFill>
  );
};


/** Кружок со спикером: основное видео сжимается из полного кадра в круг (лицо — в центре круга), в конце раскрывается обратно. */
const PipSpeaker: React.FC<{ video: string; fromF: number; durF: number; pl: Pl; camScale: number; origin: string; face: number[]; pos: string; label?: string | null }> = ({ video, fromF, durF, pl, camScale, origin, face, pos, label }) => {
  const f = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const ease = Easing.bezier(0.7, 0, 0.25, 1);
  const kin = interpolate(f, [0, 15], [0, 1], { ...clamp, easing: ease });
  const kout = interpolate(f, [durF - 13, durF], [0, 1], { ...clamp, easing: ease });
  const k = kin * (1 - kout);
  const r1 = W * 0.22;
  const top = pos[0] === "t", left = pos[1] !== "r";
  const C = [left ? W * 0.055 + r1 : W - W * 0.055 - r1, top ? H * 0.15 + r1 : H * 0.6 - r1];
  // точка лица на экране (чуть ниже центра лица — чтобы в круг вошли подбородок и плечи)
  const fw = face[2] ?? 0.35;
  const F = [face[0] * W, (face[1] + fw * 0.12) * H];
  const s1 = r1 / (W * Math.max(0.24, fw * 0.85));
  const s = 1 + (s1 - 1) * k;
  const cx = F[0] + (C[0] - F[0]) * k, cy = F[1] + (C[1] - F[1]) * k;
  const Rbig = Math.hypot(W, H);
  const rl = Rbig + (r1 / s1 - Rbig) * k;
  const R = rl * s;
  const ring = interpolate(k, [0.55, 1], [0, 1], clamp);
  const breathe = 1 + 0.012 * Math.sin((f / fps) * 2.4);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: "50%",
        boxShadow: `0 ${24 * ring}px ${60 * ring}px rgba(0,0,0,${0.55 * ring})` }} />
      <AbsoluteFill style={{ transformOrigin: "0 0", transform: `translate(${cx - F[0] * s}px, ${cy - F[1] * s}px) scale(${s})`,
        clipPath: `circle(${rl}px at ${F[0]}px ${F[1]}px)` }}>
        <AbsoluteFill style={{ scale: String(camScale), transformOrigin: origin }}>
          <OffthreadVideo src={staticFile(video)} startFrom={fromF} muted
            style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.w, height: pl.h }} />
        </AbsoluteFill>
      </AbsoluteFill>
      {ring > 0.01 ? (
        <>
          <div style={{ position: "absolute", left: cx - R - 7, top: cy - R - 7, width: R * 2 + 14, height: R * 2 + 14, borderRadius: "50%",
            border: "7px solid #fff", opacity: ring, boxSizing: "border-box", scale: String(breathe) }} />
          <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: ring }}>
            <circle cx={cx} cy={cy} r={R + 22} fill="none" stroke="#E9C46A" strokeWidth={4} strokeLinecap="round"
              strokeDasharray={`${(R + 22) * 1.1} ${(R + 22) * 0.6} 4 26 4 26`} transform={`rotate(${f * 2.2 - 90} ${cx} ${cy})`} />
          </svg>
          {label ? (
            <div style={{ position: "absolute", left: cx - 220, top: cy + R + 34, width: 440, display: "flex", justifyContent: "center", opacity: ring,
              translate: `0 ${(1 - ring) * 16}px` }}>
              <div style={{ background: "#fff", color: "#111", borderRadius: 999, padding: "10px 26px", fontFamily: "'Unbounded', MontageInter, sans-serif",
                fontWeight: 700, fontSize: 28, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
                <span style={{ width: 14, height: 14, borderRadius: 99, background: "#E53935", opacity: 0.5 + 0.5 * Math.abs(Math.sin(f / 9)) }} />{label}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </AbsoluteFill>
  );
};

export const BrollLayer: React.FC<{ items: BrollItem[]; jobDir: string; fg: string | null; pl: Pl; camScale: number; origin: string; grade?: string; video?: string; face?: number[] }> = ({ items, jobDir, fg, pl, camScale, origin, grade, video, face }) => {
  const { fps } = useVideoConfig();
  // подряд идущие pip-вставки — один кружок на всю серию, фоновые клипы меняются под ним
  const join = (a: BrollItem, b: BrollItem) => a.tin === "pip" && b.tin === "pip" && Math.abs(a.start + a.duration - b.start) < 0.08;
  const runs: { s: number; e: number; b: BrollItem }[] = [];
  items.forEach((b, i) => {
    if (b.tin !== "pip") return;
    if (i > 0 && join(items[i - 1], b)) runs[runs.length - 1].e = b.start + b.duration;
    else runs.push({ s: b.start, e: b.start + b.duration, b });
  });
  return (
    <>
      {items.map((b, i) => (
        <Sequence key={i} from={Math.round(b.start * fps)} durationInFrames={Math.max(1, Math.round(b.duration * fps))} layout="none">
          <AbsoluteFill style={{ filter: grade || undefined }}><One b={{ ...b, pipJoin: i > 0 && join(items[i - 1], b) } as BrollItem} jobDir={jobDir} fg={fg} pl={pl} camScale={camScale} origin={origin} /></AbsoluteFill>
        </Sequence>
      ))}
      {video ? runs.map((r, i) => {
        const fromF = Math.round(r.s * fps), durF = Math.max(1, Math.round((r.e - r.s) * fps));
        return (
          <Sequence key={`pip${i}`} from={fromF} durationInFrames={durF} layout="none">
            <AbsoluteFill style={{ filter: grade || undefined }}>
              <PipSpeaker video={video} fromF={fromF} durF={durF} pl={pl} camScale={camScale} origin={origin}
                face={r.b.face ?? face ?? [0.5, 0.38, 0.35]} pos={r.b.pos ?? "tl"} label={r.b.label} />
            </AbsoluteFill>
          </Sequence>
        );
      }) : null}
    </>
  );
};
