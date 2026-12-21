import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fitText } from "@remotion/layout-utils";
import { RomeCaptionPage } from "./RomeFx";

// ------------------------------------------------------------------ types
type Font = { family: string; weight: number; style: string };
type SWord = { text: string; start: number; end: number; hl: boolean; role: "strict" | "hand" | "accent" | "headline" | "small" };
export type ScenePage = {
  start: number; end: number; mode: "sky" | "behind" | "lower" | "side" | "overlay"; style?: string; box: number[]; frame0: number;
  colors: { main: string; accent: string; extrude: string; extrudeAccent: string; hand: string; headline?: string; small?: string };
  anim: "flip" | "depth" | "swing"; tilt: number;
  fonts: { strict: Font; hand: Font; accent: Font };
  words: SWord[]; lines: number[][];
};
export type SceneData = { pages: ScenePage[]; track: number[][]; fg: string | null };
export type Placement = { left: number; top: number; w: number; h: number };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ------------------------------------------------------------------ fonts
const CYR = "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116";
const LAT = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
export const SCENE_FONTS: [string, string, string, string][] = [
  ["Unbounded", "unbounded", "900", "normal"], ["Russo One", "russo-one", "400", "normal"],
  ["Montserrat", "montserrat", "900", "normal"], ["Montserrat", "montserrat", "900", "italic"],
  ["Caveat", "caveat", "700", "normal"], ["Marck Script", "marck-script", "400", "normal"],
  ["Great Vibes", "great-vibes", "400", "normal"], ["Lobster", "lobster", "400", "normal"],
  ["Playfair Display", "playfair-display", "900", "italic"], ["Playfair Display", "playfair-display", "700", "italic"],
  ["Fira Sans Extra Condensed", "fira-sans-extra-condensed", "900", "normal"], ["Unbounded", "unbounded", "700", "normal"],
  ["Cormorant Garamond", "cormorant-garamond", "300", "normal"], ["Playfair Display", "playfair-display", "900", "normal"],
  ["Forum", "forum", "400", "normal"], ["Amatic SC", "amatic-sc", "700", "normal"],
];
export const sceneFontFaces = (url: (f: string) => string) =>
  SCENE_FONTS.flatMap(([fam, file, w, st]) => [
    new FontFace(fam, `url(${url(`fonts/${file}-cyrillic-${w}-${st}.woff2`)})`, { weight: w, style: st, unicodeRange: CYR }),
    new FontFace(fam, `url(${url(`fonts/${file}-latin-${w}-${st}.woff2`)})`, { weight: w, style: st, unicodeRange: LAT }),
  ]);

// ------------------------------------------------------------------ tracking
const inv = (T: number[]) => {
  const [a, b, c, d, e, f] = T; const det = a * e - b * d;
  return [e / det, -b / det, (b * f - c * e) / det, -d / det, a / det, (c * d - a * f) / det];
};
const mul = (A: number[], B: number[]) => [
  A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2],
  A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5],
];
const segOf = (t: number, cuts: number[]) => { let s = 0; while (s < cuts.length && cuts[s] <= t + 1e-4) s++; return s; };

const useTracked = (pg: ScenePage, track: number[][], cuts: number[]) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seg0 = segOf(pg.start, cuts);
  let fi = Math.min(frame, track.length - 1);
  // после склейки — замираем на последнем кадре своего куска
  if (segOf(frame / fps, cuts) !== seg0) {
    const segEnd = seg0 < cuts.length ? Math.round(cuts[seg0] * fps) - 1 : track.length - 1;
    fi = Math.min(Math.max(pg.frame0, segEnd), track.length - 1);
  }
  const f0 = Math.min(pg.frame0, track.length - 1);
  const cx = pg.box[0] + pg.box[2] / 2, cy = pg.box[1] + pg.box[3] / 2;
  if (pg.mode === "overlay") return { x: cx, y: cy, s: 1, rot: 0 };
  const M = mul(track[fi], inv(track[f0]));
  return { x: M[0] * cx + M[1] * cy + M[2], y: M[3] * cx + M[4] * cy + M[5], s: Math.sqrt(Math.abs(M[0] * M[4] - M[1] * M[3])), rot: Math.atan2(M[3], M[0]) };
};

// ------------------------------------------------------------------ one page
const extrude = (color: string, depth: number, size: number) => {
  const parts: string[] = [];
  const n = Math.max(3, Math.round(depth));
  for (let i = 1; i <= n; i++) parts.push(`${(i * 0.55).toFixed(1)}px ${(i * 0.9).toFixed(1)}px 0 ${color}`);
  parts.push(`0 ${(size * 0.14).toFixed(0)}px ${(size * 0.3).toFixed(0)}px rgba(0,0,0,0.38)`);
  return parts.join(",");
};

const PageView: React.FC<{ pg: ScenePage; pl: Placement; track: number[][]; cuts: number[] }> = ({ pg, pl, track, cuts }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pos = useTracked(pg, track, cuts);
  const boxW = pg.box[2] * pl.w, boxH = pg.box[3] * pl.h;
  // ---- раскладка строк: каждая строка подгоняется по ширине рамки
  const layout = (() => {
    const ls = pg.lines.map((idx) => {
      const ws = idx.map((i) => pg.words[i]);
      const isAccent = ws.length === 1 && ws[0].role === "accent";
      const f = isAccent ? pg.fonts.accent : pg.fonts.strict;
      const text = ws.map((w) => w.text).join(" ");
      let size = 60;
      try { size = fitText({ text, withinWidth: boxW * (isAccent ? 0.8 : 0.76), fontFamily: f.family, fontWeight: f.weight, additionalStyles: { fontStyle: f.style } as any }).fontSize; } catch (e) { /* шрифт ещё грузится */ }
      const onlyHand = ws.every((w) => w.role === "hand");
      const cap = (pg.mode === "behind" ? (isAccent ? 0.95 : 0.6) : isAccent ? 0.62 : onlyHand ? 0.22 : 0.36) * boxH;
      return { ws, size: Math.min(size * (onlyHand ? 0.75 : 1), cap), isAccent };
    });
    const total = ls.reduce((a, l) => a + l.size * (l.isAccent ? 0.95 : 1.02), 0);
    const k = total > boxH ? boxH / total : 1;
    return ls.map((l) => ({ ...l, size: l.size * k }));
  })();

  const px = pl.left + pos.x * pl.w, py = pl.top + pos.y * pl.h;
  const endF = Math.round(pg.end * fps);
  const exit = interpolate(frame, [endF - 4, endF + 2], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });
  const wob = Math.sin(t * 1.3 + pg.start) * 3;
  const big = pg.mode === "behind" ? 1 : 0;
  let wi = 0;
  return (
    <div style={{
      position: "absolute", left: px, top: py, width: boxW, translate: "-50% -50%", perspective: 1400,
      scale: String(pos.s * interpolate(exit, [0, 1], [1.12, 1])), rotate: `${pos.rot}rad`, opacity: exit,
    }}>
      <div style={{
        transformStyle: "preserve-3d", display: "flex", flexDirection: "column", alignItems: "center",
        transform: `rotateZ(${pg.tilt * -2.5 * (1 - big)}deg) rotateY(${pg.tilt * (9 + wob) * (1 - big * 0.5)}deg) rotateX(${8 - wob * 0.5}deg)`,
      }}>
        {layout.map((ln, li) => (
          <div key={li} style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: ln.size * 0.22, lineHeight: ln.isAccent ? 0.95 : 1.02, whiteSpace: "nowrap", transformStyle: "preserve-3d" }}>
            {ln.ws.map((w, j) => {
              const order = wi++;
              const sF = Math.round(w.start * fps) - 2;
              const sp = spring({ frame: frame - sF, fps, config: { damping: 13, stiffness: 140, mass: 0.7 } });
              const f = w.role === "accent" ? pg.fonts.accent : w.role === "hand" ? pg.fonts.hand : pg.fonts.strict;
              const isHand = w.role === "hand" && !ln.ws.every((x) => x.role === "hand");
              const size = isHand ? ln.size * 0.82 : ln.size;
              const color = w.role === "accent" ? pg.colors.accent : w.role === "hand" ? pg.colors.hand : pg.colors.main;
              const ext = w.role === "accent" ? pg.colors.extrudeAccent : pg.colors.extrude;
              const thin = f.family === "Great Vibes" || f.family === "Marck Script" || f.family === "Caveat";
              const anim =
                pg.anim === "flip" ? `rotateX(${interpolate(sp, [0, 1], [95, 0])}deg)` :
                pg.anim === "depth" ? `translateZ(${interpolate(sp, [0, 1], [-1200, 0])}px)` :
                `rotateY(${interpolate(sp, [0, 1], [-85, 0])}deg)`;
              return (
                <span key={j} style={{
                  display: "inline-block", fontFamily: `'${f.family}'`, fontWeight: f.weight, fontStyle: f.style as any,
                  fontSize: size, color, letterSpacing: w.role === "strict" ? "-0.01em" : "0",
                  textShadow: extrude(ext, size / (thin ? 26 : 16), size),
                  WebkitTextStroke: thin ? `${Math.max(1, size / 60)}px ${ext}` : undefined,
                  transform: anim, transformOrigin: pg.anim === "swing" ? "left center" : "center bottom",
                  opacity: interpolate(sp, [0, 0.35], [0, 1], clamp), translate: isHand ? `0 ${-ln.size * 0.08}px` : undefined,
                  rotate: w.role === "accent" && thin ? "-4deg" : undefined,
                  filter: w.role === "accent" ? `drop-shadow(0 0 ${size * 0.12}px ${pg.colors.accent}55)` : undefined,
                  zIndex: order,
                }}>{w.text}</span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ poster (стиль alex.amadeo)
export const POSTER_HEAD = "'Fira Sans Extra Condensed'";
export const POSTER_SMALL = "'Unbounded'";
export const POSTER_SERIF = "'Cormorant Garamond'";
const HEAD_STRETCH = 1.32; // узкий шрифт вытягиваем по высоте, как в образце

const PosterPage: React.FC<{ pg: ScenePage; pl: Placement; track: number[][]; cuts: number[] }> = ({ pg, pl, track, cuts }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const pos = useTracked(pg, track, cuts);
  const boxW = pg.box[2] * pl.w;
  const head = pg.words.filter((w) => w.role === "headline");
  const small = pg.words.filter((w) => w.role === "small");
  const headText = head.map((w) => w.text).join(" ");
  let hs = 0;
  if (head.length) {
    try { hs = fitText({ text: headText, withinWidth: boxW, fontFamily: POSTER_HEAD, fontWeight: 900 }).fontSize; } catch (e) { hs = 200; }
    hs = Math.min(hs, (height > width ? height : width) * 0.185 / HEAD_STRETCH);
  }
  const ss = (height > width ? width : height) * (head.length ? 0.052 : 0.05);
  const endF = Math.round(pg.end * fps);
  const exit = interpolate(frame, [endF - 3, endF + 2], [1, 0], clamp);
  const px = pl.left + pos.x * pl.w, py = pl.top + pos.y * pl.h;
  const hStart = head.length ? Math.round(head[0].start * fps) - 3 : 0;
  const hp = spring({ frame: frame - hStart, fps, config: { damping: 18, stiffness: 200, mass: 0.7 } });
  // мелкие слова — строками до ~22 символов
  const lines: SWord[][] = []; let cur: SWord[] = [];
  for (const w of small) {
    const ln = cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length;
    if (cur.length && ln > (head.length ? 24 : 20)) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  return (
    <div style={{ position: "absolute", left: px, top: py, width: boxW, translate: "-50% -50%", opacity: exit,
      scale: String(pos.s), display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", flexDirection: "column", alignItems: head.length ? "flex-start" : "center", maxWidth: boxW }}>
      {head.length ? (
        <div style={{ fontFamily: POSTER_HEAD, fontWeight: 900, fontSize: hs, lineHeight: 0.86, color: pg.colors.headline,
          whiteSpace: "nowrap", transform: `scaleY(${HEAD_STRETCH})`, transformOrigin: "center bottom",
          letterSpacing: "-0.005em", opacity: interpolate(hp, [0, 0.4], [0, 1], clamp), scale: String(interpolate(hp, [0, 1], [1.08, 1])),
          textShadow: "0 6px 30px rgba(0,0,0,0.18)" }}>{headText}</div>
      ) : null}
      <div style={{ marginTop: head.length ? hs * 0.08 : 0, paddingLeft: head.length ? hs * 0.02 : 0, display: "flex", flexDirection: "column", gap: ss * 0.02,
        alignItems: head.length ? "flex-start" : "center" }}>
        {lines.map((ln, i) => {
          const sF = Math.round(ln[0].start * fps) - 2;
          const sp = spring({ frame: frame - sF, fps, config: { damping: 16, stiffness: 220 } });
          return (
            <div key={i} style={{ fontFamily: POSTER_SMALL, fontWeight: 700, fontSize: ss, lineHeight: 1.0, color: pg.colors.small,
              whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,0.45), 0 0 2px rgba(0,0,0,0.3)",
              opacity: interpolate(sp, [0, 0.5], [0, 1], clamp), translate: `0 ${interpolate(sp, [0, 1], [ss * 0.6, 0])}px` }}>
              {head.length ? "• " : ""}{ln.map((w) => w.text).join(" ")}
            </div>
          );
        })}
      </div>
    </div>
    </div>
  );
};

// ------------------------------------------------------------------ layer
export const SceneCaptions: React.FC<{ data: SceneData; pl: Placement; cuts: number[]; layer: "back" | "front" | "overlay" | "rome" }> = ({ data, pl, cuts, layer }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // римские субтитры — отдельный слой поверх рамки
  const layerOf = (pg: ScenePage) => (pg.style === "rome" ? "rome" : pg.mode === "overlay" ? "overlay" : pg.mode === "behind" ? "back" : "front");
  const pages = data.pages.filter((pg) => layerOf(pg) === layer && t >= pg.start - 0.15 && t <= pg.end + 0.1);
  if (layer === "rome") return <>{pages.map((pg, i) => <RomeCaptionPage key={`${pg.start}-${i}`} pg={pg} pl={pl} />)}</>;
  return <>{pages.map((pg, i) => pg.style === "poster"
    ? <PosterPage key={`${pg.start}-${i}`} pg={pg} pl={pl} track={data.track} cuts={cuts} />
    : <PageView key={`${pg.start}-${i}`} pg={pg} pl={pl} track={data.track} cuts={cuts} />)}</>;
};
