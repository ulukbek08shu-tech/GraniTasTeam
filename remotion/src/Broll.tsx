import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type BrollItem = {
  src: string; start: number; duration: number; in: number; tin: string; tout: string;
  align: number[]; maskIn: string | null; maskOut: string | null;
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

export const BrollLayer: React.FC<{ items: BrollItem[]; jobDir: string; fg: string | null; pl: Pl; camScale: number; origin: string; grade?: string }> = ({ items, jobDir, fg, pl, camScale, origin, grade }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {items.map((b, i) => (
        <Sequence key={i} from={Math.round(b.start * fps)} durationInFrames={Math.max(1, Math.round(b.duration * fps))} layout="none">
          <AbsoluteFill style={{ filter: grade || undefined }}><One b={b} jobDir={jobDir} fg={fg} pl={pl} camScale={camScale} origin={origin} /></AbsoluteFill>
        </Sequence>
      ))}
    </>
  );
};
