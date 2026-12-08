import React from "react";
import {
  AbsoluteFill, Easing, interpolate, OffthreadVideo, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig,
  continueRender, delayRender,
} from "remotion";
import { sceneFontFaces } from "./SceneCaptions";

// ------------------------------------------------------------------ props
export type PromoClip = { src: string; label: string; sub?: string };
export type PromoProps = {
  dir: string; fps: number; durationInFrames: number;
  beat: number; // секунд на долю
  red: string; redDark: string; gold: string;
  intro: { src: string; script: string; big: string; brand: string };
  card: { big: string; script: string; sub: string };
  clips: PromoClip[]; clipBeats: number;
  end: { brand: string; brandSmall: string; script: string; offer: string; note: string; address: string; phones: string[]; cta: string };
  sticker: string;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const HEAD = "'Fira Sans Extra Condensed'", SMALL = "'Unbounded'", SCRIPT = "'Great Vibes'";

// ------------------------------------------------------------------ fonts
let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("promo-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(sceneFontFaces((f) => staticFile(f)).map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ атмосфера
const Snow: React.FC<{ n?: number; seed?: string; opacity?: number }> = ({ n = 120, seed = "s", opacity = 1 }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      {new Array(n).fill(0).map((_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const depth = r("d"); // 0 далеко .. 1 близко
        const size = 3 + depth * depth * 22;
        const speed = 60 + depth * 260;
        const x0 = r("x") * width, y0 = r("y") * (height + 100);
        const y = ((y0 + t * speed) % (height + 100)) - 50;
        const x = x0 + Math.sin(t * (0.6 + r("w")) + r("p") * 6) * (12 + depth * 40);
        return <div key={i} style={{
          position: "absolute", left: x, top: y, width: size, height: size, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.7) 45%, rgba(255,255,255,0) 72%)",
          filter: depth > 0.82 ? `blur(${(depth - 0.82) * 18}px)` : undefined, opacity: 0.55 + depth * 0.45,
        }} />;
      })}
    </AbsoluteFill>
  );
};

const Bokeh: React.FC<{ n?: number; color: string; seed?: string; opacity?: number }> = ({ n = 16, color, seed = "b", opacity = 1 }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen", opacity }}>
      {new Array(n).fill(0).map((_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const s = 60 + r("s") * 220;
        const x = r("x") * width + Math.sin(t * 0.4 + i) * 30, y = r("y") * height + Math.cos(t * 0.3 + i) * 40;
        const pulse = 0.35 + 0.35 * Math.sin(t * (1 + r("f")) + r("p") * 6);
        return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: "50%",
          background: `radial-gradient(circle, ${color}cc 0%, ${color}55 40%, ${color}00 70%)`, opacity: pulse, filter: "blur(6px)" }} />;
      })}
    </AbsoluteFill>
  );
};

const Sparkles: React.FC<{ n?: number; seed?: string; area?: number[] }> = ({ n = 22, seed = "sp", area = [0, 0, 1, 1] }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {new Array(n).fill(0).map((_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const period = 24 + Math.floor(r("t") * 30), ph = Math.floor(r("o") * period);
        const k = ((frame + ph) % period) / period;
        const a = Math.sin(k * Math.PI) ** 3;
        const s = 14 + r("s") * 36;
        const x = (area[0] + r("x") * area[2]) * width, y = (area[1] + r("y") * area[3]) * height;
        return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, opacity: a,
          scale: String(0.4 + a * 0.8), rotate: `${k * 90}deg`,
          background: "radial-gradient(circle, #fff 0%, #fff8 12%, #fff0 30%)",
          clipPath: "polygon(50% 0%, 56% 44%, 100% 50%, 56% 56%, 50% 100%, 44% 56%, 0% 50%, 44% 44%)" }} />;
      })}
    </AbsoluteFill>
  );
};

const Burst: React.FC<{ color: string; n?: number }> = ({ color, n = 70 }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  if (t > 1.6) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {new Array(n).fill(0).map((_, i) => {
        const r = (k: string) => random(`burst-${i}-${k}`);
        const ang = r("a") * Math.PI * 2, v = 500 + r("v") * 1300;
        const d = v * (1 - Math.exp(-t * 3.2)) / 3.2;
        const x = width / 2 + Math.cos(ang) * d, y = height * 0.47 + Math.sin(ang) * d + 220 * t * t;
        const s = 6 + r("s") * 16;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: r("q") > 0.5 ? "50%" : 2,
          background: r("c") > 0.45 ? "#fff" : color, opacity: interpolate(t, [0, 0.1, 1.2, 1.6], [0, 1, 0.9, 0]), rotate: `${t * 400 * (r("r") - 0.5)}deg`,
          boxShadow: `0 0 ${s}px ${r("c") > 0.45 ? "#fff" : color}` }} />;
      })}
    </AbsoluteFill>
  );
};

const RedBg: React.FC<{ p: PromoProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 42%, #ff3a3f 0%, ${p.red} 38%, ${p.redDark} 100%)` }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame * 0.25}deg at 50% 45%, rgba(255,255,255,0.07) 0deg 7deg, rgba(255,255,255,0) 7deg 20deg)`,
        maskImage: "radial-gradient(circle at 50% 45%, #000 0%, #0000 70%)", WebkitMaskImage: "radial-gradient(circle at 50% 45%, #000 0%, #0000 70%)" }} />
      <Bokeh color={p.gold} seed="rb" opacity={0.8} />
    </AbsoluteFill>
  );
};

/** красная лента-переход по диагонали */
const Ribbon: React.FC<{ at: number; color: string }> = ({ at, color }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const k = interpolate(frame, [at - 7, at + 7], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  if (k <= 0 || k >= 1) return null;
  const x = interpolate(k, [0, 1], [-width * 1.6, width * 1.6]);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - width * 0.2, top: -height * 0.25, width: width * 1.4, height: height * 1.5, rotate: "18deg",
        background: `linear-gradient(90deg, #fff 0 2.5%, ${color} 2.5% 97.5%, #fff 97.5% 100%)`, boxShadow: "0 0 60px rgba(0,0,0,0.35)" }} />
    </AbsoluteFill>
  );
};

const Flash: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [at - 1, at, at + 5], [0, 0.85, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: "#fff8ea", opacity: o, pointerEvents: "none" }} /> : null;
};

// ------------------------------------------------------------------ сцены
const GRADE = "saturate(1.12) contrast(1.06) brightness(1.03) sepia(0.10)";

const VideoScene: React.FC<{ src: string; durF: number; push?: number }> = ({ src, durF, push = 0.08 }) => {
  const frame = useCurrentFrame();
  const inZoom = interpolate(frame, [0, 6], [1.12, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ scale: String(inZoom * interpolate(frame, [0, durF], [1, 1 + push])), filter: GRADE }}>
        <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(40,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

const Intro: React.FC<{ p: PromoProps; durF: number }> = ({ p, durF }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const sIn = spring({ frame: frame - 8, fps, config: { damping: 12, stiffness: 170 } });
  const write = interpolate(frame, [2, 22], [0, 100], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <AbsoluteFill>
      <VideoScene src={`${p.dir}/${p.intro.src}`} durF={durF} push={0.1} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${p.redDark}ee 0%, ${p.red}aa 30%, rgba(0,0,0,0) 58%)` }} />
      <Bokeh color={p.gold} seed="ib" opacity={0.7} />
      <AbsoluteFill style={{ alignItems: "center" }}>
        <div style={{ position: "absolute", top: 150, fontFamily: SMALL, fontWeight: 700, fontSize: 34, letterSpacing: "0.3em", color: "#fff",
          opacity: interpolate(frame, [0, 10], [0, 1], clamp) }}>{p.intro.brand}</div>
        <div style={{ position: "absolute", top: 250, fontFamily: SCRIPT, fontSize: 210, color: "#fff", lineHeight: 1,
          clipPath: `inset(0 ${100 - write}% 0 0)`, textShadow: `0 0 30px ${p.gold}aa, 0 6px 20px rgba(0,0,0,0.35)`, whiteSpace: "nowrap" }}>{p.intro.script}</div>
        <div style={{ position: "absolute", top: 470, fontFamily: HEAD, fontWeight: 900, fontSize: 300, lineHeight: 0.85, color: "#fff",
          transform: "scaleY(1.25)", scale: String(interpolate(sIn, [0, 1], [0.6, 1])), opacity: interpolate(sIn, [0, 0.3], [0, 1], clamp),
          letterSpacing: "0.02em", textShadow: "0 10px 40px rgba(80,0,0,0.5)", width, textAlign: "center" }}>{p.intro.big}</div>
      </AbsoluteFill>
      <Sparkles seed="isp" area={[0.05, 0.08, 0.9, 0.35]} />
    </AbsoluteFill>
  );
};

const Card: React.FC<{ p: PromoProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = spring({ frame: frame - 2, fps, config: { damping: 7, stiffness: 180, mass: 0.8 } });
  const shake = frame < 14 ? Math.sin(frame * 2.2) * (14 - frame) * 1.2 : 0;
  const sub = spring({ frame: frame - 12, fps, config: { damping: 15 } });
  return (
    <AbsoluteFill>
      <RedBg p={p} />
      <Burst color={p.gold} />
      <AbsoluteFill style={{ alignItems: "center", translate: `${shake}px 0` }}>
        <div style={{ position: "absolute", top: 440, fontFamily: SCRIPT, fontSize: 150, color: "#fff", opacity: sub,
          textShadow: `0 0 24px ${p.gold}`, translate: `0 ${interpolate(sub, [0, 1], [40, 0])}px` }}>{p.card.script}</div>
        <div style={{ position: "absolute", top: 620, fontFamily: HEAD, fontWeight: 900, fontSize: 560, lineHeight: 0.8, color: "#fff",
          transform: "scaleY(1.18)", scale: String(interpolate(s, [0, 1], [2.2, 1])), opacity: interpolate(s, [0, 0.2], [0, 1], clamp),
          textShadow: `0 0 50px ${p.gold}88, 0 18px 50px rgba(60,0,0,0.6)`, letterSpacing: "-0.02em" }}>{p.card.big}</div>
        <div style={{ position: "absolute", top: 1190, fontFamily: SMALL, fontWeight: 700, fontSize: 56, color: "#fff", width, textAlign: "center",
          opacity: sub, translate: `0 ${interpolate(sub, [0, 1], [30, 0])}px` }}>{p.card.sub}</div>
      </AbsoluteFill>
      <Snow seed="cs" n={90} />
      <Sparkles seed="csp" n={30} />
    </AbsoluteFill>
  );
};

const Sticker: React.FC<{ p: PromoProps; delay?: number }> = ({ p, delay = 3 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 9, stiffness: 200 } });
  return (
    <div style={{ position: "absolute", right: 70, top: 230, width: 250, height: 250, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #ff4a4f, ${p.red} 60%, ${p.redDark})`,
      border: "8px solid #fff", boxShadow: "0 18px 40px rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center",
      scale: String(s), rotate: `${interpolate(s, [0, 1], [-60, -12]) + Math.sin(frame / 8) * 3}deg` }}>
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 120, color: "#fff", transform: "scaleY(1.15)", letterSpacing: "-0.02em" }}>{p.sticker}</div>
    </div>
  );
};

const Product: React.FC<{ p: PromoProps; c: PromoClip; durF: number; i: number }> = ({ p, c, durF, i }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const l = spring({ frame: frame - 3, fps, config: { damping: 15, stiffness: 170 } });
  return (
    <AbsoluteFill>
      <VideoScene src={`${p.dir}/${c.src}`} durF={durF} />
      <AbsoluteFill style={{ background: `linear-gradient(0deg, ${p.redDark}f0 0%, ${p.red}99 22%, rgba(0,0,0,0) 42%)` }} />
      <Snow seed={`ps${i}`} n={70} opacity={0.9} />
      <Sticker p={p} />
      <div style={{ position: "absolute", left: 70, right: 70, bottom: 360, display: "flex", flexDirection: "column",
        opacity: interpolate(l, [0, 0.4], [0, 1], clamp), translate: `${interpolate(l, [0, 1], [-80, 0])}px 0` }}>
        <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 130, lineHeight: 0.9, color: "#fff", transform: "scaleY(1.2)", transformOrigin: "left bottom",
          textShadow: "0 8px 30px rgba(0,0,0,0.45)", maxWidth: width - 140 }}>{c.label}</div>
        {c.sub ? <div style={{ fontFamily: SCRIPT, fontSize: 96, color: "#fff", marginTop: 6, textShadow: `0 0 20px ${p.gold}aa` }}>{c.sub}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC<{ p: PromoProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const sp = (d: number, damping = 14) => spring({ frame: frame - d, fps, config: { damping, stiffness: 170 } });
  const a = sp(0, 11), b = sp(8), c = sp(16), d = sp(24), e = sp(32, 10);
  const up = (k: number) => ({ opacity: interpolate(k, [0, 0.4], [0, 1], clamp), translate: `0 ${interpolate(k, [0, 1], [50, 0])}px` });
  return (
    <AbsoluteFill>
      <RedBg p={p} />
      <AbsoluteFill style={{ alignItems: "center" }}>
        <div style={{ position: "absolute", top: 250, fontFamily: HEAD, fontWeight: 900, fontSize: 250, lineHeight: 0.85, color: "#fff",
          transform: "scaleY(1.2)", letterSpacing: "0.01em", scale: String(interpolate(a, [0, 1], [0.7, 1])), opacity: interpolate(a, [0, 0.3], [0, 1], clamp),
          textShadow: "0 12px 40px rgba(60,0,0,0.5)" }}>{p.end.brand}</div>
        <div style={{ position: "absolute", top: 545, fontFamily: SMALL, fontWeight: 700, fontSize: 40, letterSpacing: "0.55em", color: "#fff", ...up(a) }}>{p.end.brandSmall}</div>
        <div style={{ position: "absolute", top: 640, fontFamily: SCRIPT, fontSize: 170, color: "#fff", whiteSpace: "nowrap",
          clipPath: `inset(0 ${100 - interpolate(frame, [8, 30], [0, 100], clamp)}% 0 0)`, textShadow: `0 0 30px ${p.gold}` }}>{p.end.script}</div>
        <div style={{ position: "absolute", top: 880, padding: "22px 60px 26px", borderRadius: 30, background: "#fff", color: p.red, display: "flex",
          flexDirection: "column", alignItems: "center", boxShadow: "0 14px 40px rgba(0,0,0,0.35)", ...up(c) }}>
          <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 150, lineHeight: 0.9, transform: "scaleY(1.12)" }}>{p.end.offer.split("|")[0]}</div>
          <div style={{ fontFamily: SMALL, fontWeight: 700, fontSize: 40, marginTop: 8, whiteSpace: "nowrap" }}>{p.end.offer.split("|")[1] ?? ""}</div>
        </div>
        <div style={{ position: "absolute", top: 1170, fontFamily: SCRIPT, fontSize: 84, color: "#fff", textShadow: `0 0 20px ${p.gold}`, ...up(d) }}>{p.end.note}</div>
        {p.end.phones.map((ph, i) => (
          <div key={i} style={{ position: "absolute", top: 1275 + i * 96, fontFamily: HEAD, fontWeight: 900, fontSize: 82, color: "#fff", transform: "scaleY(1.12)",
            textShadow: "0 6px 20px rgba(60,0,0,0.5)", ...up(sp(28 + i * 5)) }}>{ph}</div>
        ))}
        <div style={{ position: "absolute", top: 1480, fontFamily: SMALL, fontWeight: 700, fontSize: 34, color: "#ffffffdd", width, textAlign: "center", ...up(d) }}>{p.end.address}</div>
        <div style={{ position: "absolute", top: 1565, padding: "24px 46px", borderRadius: 999, background: "#fff", color: p.red,
          fontFamily: SMALL, fontWeight: 700, fontSize: 44, boxShadow: "0 16px 40px rgba(0,0,0,0.35)", whiteSpace: "nowrap",
          scale: String(interpolate(e, [0, 1], [0.5, 1]) * (1 + 0.035 * Math.sin(frame / 4.5))), opacity: interpolate(e, [0, 0.3], [0, 1], clamp) }}>{p.end.cta}</div>
        <div style={{ position: "absolute", top: 1700 + Math.abs(Math.sin(frame / 6)) * 34, opacity: interpolate(e, [0, 0.5], [0, 1], clamp),
          width: 0, height: 0, borderLeft: "44px solid transparent", borderRight: "44px solid transparent", borderTop: "56px solid #fff",
          filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.4))" }} />
      </AbsoluteFill>
      <Snow seed="es" n={110} />
      <Sparkles seed="esp" n={26} area={[0.05, 0.1, 0.9, 0.5]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ main
export const Promo: React.FC<PromoProps> = (p) => {
  const ok = useFonts();
  const { fps, durationInFrames } = useVideoConfig();
  const B = p.beat * fps;
  const introF = Math.round(4 * B), cardF = Math.round(4 * B), clipF = p.clipBeats * B;
  const productsStart = introF + cardF;
  const endStart = Math.round(productsStart + p.clips.length * clipF);
  if (!ok) return <AbsoluteFill style={{ background: p.red }} />;
  return (
    <AbsoluteFill style={{ background: p.redDark }}>
      <Sequence durationInFrames={introF + 2}><Intro p={p} durF={introF} /></Sequence>
      <Sequence from={introF} durationInFrames={cardF}><Card p={p} /></Sequence>
      {p.clips.map((c, i) => {
        const from = Math.round(productsStart + i * clipF), to = Math.round(productsStart + (i + 1) * clipF);
        return <Sequence key={i} from={from} durationInFrames={to - from}><Product p={p} c={c} durF={to - from} i={i} /></Sequence>;
      })}
      <Sequence from={endStart} durationInFrames={durationInFrames - endStart}><End p={p} /></Sequence>
      {/* переходы в бит */}
      <Ribbon at={introF} color={p.red} />
      <Ribbon at={endStart} color={p.red} />
      {p.clips.map((_, i) => <Flash key={i} at={Math.round(productsStart + i * clipF)} />)}
    </AbsoluteFill>
  );
};
