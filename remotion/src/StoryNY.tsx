import React from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { sceneFontFaces } from "./SceneCaptions";
import { Bokeh, Snow, Sparkles } from "./Promo";

// Видео-сторис новогодней акции −15% (тот же стиль, что у промо и статичных сторис)
type Clip = { src: string; dur: number };
export type StoryNYProps = {
  fps: number; durationInFrames: number; dir: string;
  kind: "anons" | "product" | "steps";
  clips: Clip[];
  title?: string; sub?: string; cta?: string; badge?: string;
  steps?: { n: string; a: string; b: string }[];
  phones?: string; address?: string;
  music?: string; musicFrom?: number; musicVol?: number; credit?: string;
};
const RED = "#D9131C", RED_D = "#7A0710", GOLD = "#FFC65A";
const HEAD = "'Fira Sans Extra Condensed'", SMALL = "'Unbounded'", SCRIPT = "'Great Vibes'";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);

let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("ny-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(sceneFontFaces((f) => staticFile(f)).map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const sp = (f: number, fps: number, at: number, cfg?: any) => spring({ frame: f - Math.round(at * fps), fps, config: { damping: 13, stiffness: 170, mass: 0.8, ...cfg } });
const shadow = "0 6px 24px rgba(0,0,0,0.55), 0 2px 4px rgba(0,0,0,0.4)";

const Clips: React.FC<{ clips: Clip[]; dir: string; blur?: number }> = ({ clips, dir, blur }) => {
  const { fps } = useVideoConfig();
  let at = 0;
  return (
    <>
      {clips.map((c, i) => {
        const from = Math.round(at * fps), d = Math.round(c.dur * fps); at += c.dur;
        return (
          <Sequence key={i} from={from} durationInFrames={d}>
            <ClipView src={`${dir}/${c.src}`} d={d} blur={blur} first={i === 0} />
          </Sequence>
        );
      })}
    </>
  );
};
const ClipView: React.FC<{ src: string; d: number; blur?: number; first: boolean }> = ({ src, d, blur, first }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, d], [1.0, 1.09]);
  const flash = first ? 0 : interpolate(f, [0, 5], [0.85, 0], clamp);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ scale: String(z) }}>
        <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%", objectFit: "cover", filter: `${blur ? `blur(${blur}px) ` : ""}saturate(1.05) contrast(1.04) sepia(0.08)` }} />
      </AbsoluteFill>
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};

const Badge: React.FC<{ k: number; x: number; y: number; r?: number; text?: string }> = ({ k, x, y, r = 150, text = "−15%" }) => {
  const f = useCurrentFrame();
  const n = 28, pts = Array.from({ length: n * 2 }).map((_, i) => { const a = Math.PI * i / n, rr = i % 2 ? r * 0.9 : r; return `${r + rr * Math.cos(a)},${r + rr * Math.sin(a)}`; }).join(" ");
  return (
    <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, scale: String(interpolate(k, [0, 1], [0.2, 1])), opacity: interpolate(k, [0, 0.2], [0, 1], clamp),
      rotate: `${-12 + Math.sin(f / 7) * 4 + (1 - k) * -90}deg`, filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.5))" }}>
      <svg width={r * 2} height={r * 2}><polygon points={pts} fill={GOLD} /><circle cx={r} cy={r} r={r * 0.8} fill="none" stroke={RED} strokeWidth={5} /></svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HEAD, fontWeight: 900, fontSize: r * 0.95, color: RED }}>{text}</div>
    </div>
  );
};

const Cta: React.FC<{ k: number; text: string; y: number }> = ({ k, text, y }) => {
  const f = useCurrentFrame();
  const pulse = 1 + 0.035 * Math.sin(f / 5);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - k) * 60}px` }}>
      <div style={{ background: "#fff", color: RED, fontFamily: SMALL, fontWeight: 700, fontSize: 40, padding: "18px 40px", borderRadius: 60, scale: String(pulse), boxShadow: "0 10px 30px rgba(0,0,0,0.4)" }}>{text}</div>
    </div>
  );
};

const Anons: React.FC<{ p: StoryNYProps }> = ({ p }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const t = f / fps;
  const s1 = interpolate(t, [0.25, 0.9], [0, 1], { ...clamp, easing: ease });
  const s2 = sp(f, fps, 0.6, { damping: 12 });
  const big = sp(f, fps, 1.5, { damping: 9, stiffness: 220, mass: 0.7 });
  const shake = t > 1.5 && t < 1.8 ? Math.sin(f * 7) * 14 * (1 - (t - 1.5) / 0.3) : 0;
  const l3 = sp(f, fps, 2.1), l4 = interpolate(t, [2.6, 3.4], [0, 1], { ...clamp, easing: ease });
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center", fontFamily: SCRIPT, fontSize: 150, color: "#fff", textShadow: shadow, clipPath: `inset(-20% ${(1 - s1) * 100}% -20% 0)` }}>Новогодняя</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 500, textAlign: "center", fontFamily: HEAD, fontWeight: 900, fontSize: 200, color: "#fff", textShadow: shadow, opacity: interpolate(s2, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - s2) * -80}px` }}>АКЦИЯ</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 960, textAlign: "center", translate: `${shake}px 0`, scale: String(interpolate(big, [0, 1], [2.4, 1])), opacity: interpolate(big, [0, 0.2], [0, 1], clamp) }}>
        <span style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 440, lineHeight: 1, background: `linear-gradient(180deg, #ff6a6a, ${RED} 55%, ${RED_D})`, WebkitBackgroundClip: "text", color: "transparent", filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.6))" }}>−15%</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1420, textAlign: "center", fontFamily: SMALL, fontWeight: 700, fontSize: 50, color: "#fff", textShadow: shadow, opacity: interpolate(l3, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - l3) * 40}px` }}>НА ГОТОВЫЕ ИЗДЕЛИЯ</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1500, textAlign: "center", fontFamily: SCRIPT, fontSize: 92, color: GOLD, textShadow: shadow, clipPath: `inset(-20% ${(1 - l4) * 100}% -20% 0)` }}>успейте до Нового года</div>
      {t > 1.5 ? <Sparkles n={26} seed="an" area={[0.1, 0.45, 0.9, 0.7]} /> : null}
    </>
  );
};

const Product: React.FC<{ p: StoryNYProps }> = ({ p }) => {
  const f = useCurrentFrame(); const { fps, width } = useVideoConfig(); const t = f / fps;
  const pk = interpolate(t, [0.2, 0.75], [0, 1], { ...clamp, easing: ease });
  const tk = sp(f, fps, 0.6), sk = interpolate(t, [0.9, 1.6], [0, 1], { ...clamp, easing: ease });
  const bk = sp(f, fps, 1.2, { damping: 9, stiffness: 200 }), ck = sp(f, fps, 1.8);
  const Y = 1180, slope = 80, off = (1 - pk) * 800;
  return (
    <>
      <svg width={width} height={1920} style={{ position: "absolute", inset: 0, translate: `0 ${off}px` }}>
        <polygon points={`0,${Y + slope} ${width},${Y} ${width},1920 0,1920`} fill={RED} />
        <polygon points={`0,${Y + slope} ${width},${Y} ${width},${Y + 8} 0,${Y + slope + 8}`} fill={GOLD} />
      </svg>
      <div style={{ position: "absolute", left: 70, top: 1250, fontFamily: HEAD, fontWeight: 900, fontSize: 170, lineHeight: 1, color: "#fff", textShadow: shadow, opacity: interpolate(tk, [0, 0.3], [0, 1], clamp), translate: `${(1 - tk) * -200}px 0` }}>{p.title}</div>
      <div style={{ position: "absolute", left: 84, top: 1420, fontFamily: SCRIPT, fontSize: 104, lineHeight: 1, color: GOLD, textShadow: shadow, clipPath: `inset(-30% ${(1 - sk) * 100}% -30% 0)` }}>{p.sub}</div>
      <Badge k={bk} x={870} y={1010} />
      <Cta k={ck} text={p.cta ?? "Пишите «СКИДКА» в Direct"} y={1560} />
    </>
  );
};

const Steps: React.FC<{ p: StoryNYProps }> = ({ p }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const t = f / fps;
  const s1 = interpolate(t, [0.2, 0.9], [0, 1], { ...clamp, easing: ease }), s2 = sp(f, fps, 0.5);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center", fontFamily: SCRIPT, fontSize: 120, color: GOLD, textShadow: shadow, clipPath: `inset(-30% ${(1 - s1) * 100}% -30% 0)` }}>как получить</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 490, textAlign: "center", fontFamily: HEAD, fontWeight: 900, fontSize: 170, color: "#fff", textShadow: shadow, opacity: interpolate(s2, [0, 0.3], [0, 1], clamp), scale: String(interpolate(s2, [0, 1], [1.3, 1])) }}>СКИДКУ −15%</div>
      {(p.steps ?? []).map((s, i) => {
        const k = sp(f, fps, 1.1 + i * 0.7);
        return (
          <div key={i} style={{ position: "absolute", left: 90, right: 90, top: 720 + i * 220, height: 170, borderRadius: 34, background: "#fff", display: "flex", alignItems: "center", gap: 34, padding: "0 30px",
            boxShadow: "0 14px 30px rgba(0,0,0,0.4)", opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `${(1 - k) * 700}px 0` }}>
            <div style={{ width: 120, height: 120, borderRadius: "50%", background: RED, color: "#fff", fontFamily: HEAD, fontWeight: 900, fontSize: 96, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{s.n}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontFamily: SMALL, fontWeight: 700, fontSize: 44, color: "#19120e" }}>{s.a}</span>
              <span style={{ fontFamily: SMALL, fontWeight: 700, fontSize: 30, color: "#78593f" }}>{s.b}</span>
            </div>
          </div>
        );
      })}
      {(() => { const k = sp(f, fps, 3.4); return (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1420, textAlign: "center", opacity: interpolate(k, [0, 0.3], [0, 1], clamp), translate: `0 ${(1 - k) * 40}px` }}>
          <div style={{ fontFamily: SMALL, fontWeight: 700, fontSize: 36, color: "#fff", textShadow: shadow }}>{p.phones}</div>
          <div style={{ fontFamily: SMALL, fontWeight: 700, fontSize: 36, color: GOLD, textShadow: shadow, marginTop: 18 }}>{p.address}</div>
        </div>); })()}
    </>
  );
};

export const StoryNY: React.FC<StoryNYProps> = (p) => {
  const ok = useFonts();
  const f = useCurrentFrame(); const { fps, durationInFrames } = useVideoConfig();
  const dark = p.kind === "steps" ? 0.62 : 0;
  const mv = p.musicVol ?? 0.55;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Clips clips={p.clips} dir={p.dir} blur={p.kind === "steps" ? 16 : 0} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(10,4,2,0.6) 0%, rgba(10,4,2,0) 30%, rgba(10,4,2,0) 50%, rgba(10,4,2,${p.kind === "anons" ? 0.85 : 0.3}) 100%)` }} />
      {dark ? <AbsoluteFill style={{ background: `rgba(10,4,2,${dark})` }} /> : null}
      <Bokeh color={GOLD} seed="sb" n={14} opacity={0.65} />
      <Snow seed={`sn${p.kind}`} n={100} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 245, textAlign: "center", fontFamily: SMALL, fontWeight: 700, fontSize: 30, letterSpacing: "0.3em", color: "#fff", textShadow: shadow }}>GRANITAS TEAM</div>
      {ok ? (p.kind === "anons" ? <Anons p={p} /> : p.kind === "product" ? <Product p={p} /> : <Steps p={p} />) : null}
      {p.kind === "anons" ? <Cta k={sp(f, fps, Math.max(3.6, durationInFrames / fps - 3.2))} text={p.cta ?? "Пишите «СКИДКА» в Direct"} y={1610} /> : null}
      {p.credit ? <div style={{ position: "absolute", left: 0, right: 0, top: 1795, textAlign: "center", fontFamily: SMALL, fontSize: 18, color: "rgba(255,255,255,0.7)" }}>{p.credit}</div> : null}
      {p.music ? <Audio src={staticFile(`${p.dir}/${p.music}`)} startFrom={Math.round((p.musicFrom ?? 0) * fps)}
        volume={(fr) => mv * interpolate(fr, [0, 12, durationInFrames - 20, durationInFrames], [0, 1, 1, 0], clamp)} /> : null}
    </AbsoluteFill>
  );
};
