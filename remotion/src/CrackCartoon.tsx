import React from "react";
import { AddressPin } from "./brand";
import { AbsoluteFill, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender } from "remotion";
import { sceneFontFaces } from "./SceneCaptions";
import { ShotText, Title } from "./Story";
import { Person, Bubble, PriceTag, Calendar, Lightning } from "./Toon";

// Мультфильм «Ты сэкономил на столешнице…»: нарисованные герои поверх «мультяшных» кадров работ GraniTas.
export type CScene = { key: string; dur: number; bg: string[] };
export type CrackCartoonProps = { dir: string; fps: number; durationInFrames: number; color: string; scenes: CScene[];
  title: { pre: string; preRight: string; text: string; serif: string; swap?: number } };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const OL = "#1b1b1f";
const CUSTOMER = { shirt: "#3B7DD8", pants: "#2C3550", hair: "#3A2A1E" };
const CHEAP = { shirt: "#F08A24", pants: "#5B4B3A", cap: "#8C8C8C" };
const GT = { shirt: "#D9131C", pants: "#22262E", cap: "#22262E", capText: "G" };

let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("cartoon-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) loaded = Promise.all(sceneFontFaces((f) => staticFile(f)).map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const Bg: React.FC<{ srcs: string[]; dir: string; durF: number; dim?: number; blur?: number }> = ({ srcs, dir, durF, dim = 0, blur = 0 }) => {
  const f = useCurrentFrame();
  const part = Math.min(srcs.length - 1, Math.floor((f / durF) * srcs.length));
  const z = interpolate(f, [0, durF], [1.02, 1.1]);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      {srcs.map((s, i) => i === part ? (
        <Sequence key={i} from={Math.round((i * durF) / srcs.length)} layout="none">
          <AbsoluteFill style={{ scale: String(z), filter: blur ? `blur(${blur}px)` : undefined }}>
            <OffthreadVideo src={staticFile(`${dir}/${s}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </AbsoluteFill>
        </Sequence>
      ) : null)}
      <AbsoluteFill style={{ background: `rgba(10,10,20,${dim})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 30%)" }} />
    </AbsoluteFill>
  );
};

const enter = (f: number, fps: number, d = 0) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 160 } });

const Scene: React.FC<{ sc: CScene; p: CrackCartoonProps }> = ({ sc, p }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const D = Math.round(sc.dur * fps);
  const bgProps = { srcs: sc.bg, dir: p.dir, durF: D };
  const ent = enter(f, fps, 2);
  const slideIn = (from: number) => interpolate(ent, [0, 1], [from, 0]);
  switch (sc.key) {
    case "hook": return (<AbsoluteFill>
      <Bg {...bgProps} />
      <PriceTag x={620} y={640} text="−50%" />
      <div style={{ translate: `${slideIn(-500)}px 0` }}><Person x={300} y={1860} scale={1.7} {...CUSTOMER} expr="joy" armR={-150} armL={20} jump={18} /></div>
      <Title p={{ title: p.title, color: p.color } as any} />
    </AbsoluteFill>);
    case "install": {
      const swing = -60 + Math.sin(f / 2.2) * 55;
      return (<AbsoluteFill>
        <Bg {...bgProps} />
        {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 560, top: 1250 + i * 60, width: 160, height: 10, borderRadius: 5, background: "#fff",
          opacity: 0.6 + 0.4 * Math.sin(f / 2 + i), translate: `${Math.sin(f / 2 + i) * 30}px 0` }} />)}
        <Person x={790} y={1880} scale={1.65} {...CHEAP} expr="cool" item="hammer" armR={swing} armL={15} />
        <div style={{ translate: `${slideIn(-400)}px 0` }}><Person x={270} y={1880} scale={1.55} {...CUSTOMER} expr="happy" armL={-150} armR={150} jump={14} /></div>
        <ShotText head="ЗА 1 ДЕНЬ" small={["ты счастлив"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "month": return (<AbsoluteFill>
      <Bg {...bgProps} dim={0.45} />
      <Calendar x={width / 2} y={height * 0.48} from={1} to={30} durF={D} />
      <ShotText small={["через месяц…"]} color={p.color} />
    </AbsoluteFill>);
    case "crack": {
      const sh = f > 8 && f < 18 ? Math.sin(f * 3) * 12 : 0;
      return (<AbsoluteFill style={{ translate: `${sh}px 0` }}>
        <Bg {...bgProps} />
        <Lightning x={120} y={1235} len={820} rot={-11} delay={8} />
        <Lightning x={520} y={1170} len={260} rot={35} delay={14} />
        <div style={{ translate: `${slideIn(500)}px 0` }}><Person x={860} y={1900} scale={1.45} {...CUSTOMER} expr="shock" armL={-160} armR={160} shake={4} /></div>
        <ShotText head="ТРЕЩИНА" small={["прямо возле мойки"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "phone": {
      const ring = (f % 20) / 20;
      return (<AbsoluteFill>
        <Bg {...bgProps} dim={0.6} />
        <Person x={290} y={1880} scale={1.45} {...CUSTOMER} expr="sad" item="phone" armR={-150} />
        {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 360 - 40 - i * 30, top: 1080 - 40 - i * 30, width: 80 + i * 60, height: 80 + i * 60,
          borderRadius: "50%", border: "6px solid #6FD3FF", opacity: 1 - ((ring + i / 3) % 1) }} />)}
        <Bubble x={330} y={1000} text="Алло?.. Мастер?.." delay={4} w={460} />
        <Person x={820} y={1650} scale={1.15} {...CHEAP} expr="cool" headphones armL={-120 + Math.sin(f / 4) * 30} armR={120 + Math.sin(f / 4) * 30} jump={20} />
        <Bubble x={860} y={1110} text="♪ ♪ ♪" delay={10} w={240} />
        <div style={{ position: "absolute", top: height * 0.15, width, textAlign: "center", fontFamily: "Unbounded", fontWeight: 700, fontSize: 56, color: "#FF5A5A",
          textShadow: "0 3px 12px rgba(0,0,0,.6)", opacity: ent }}>абонент не отвечает</div>
      </AbsoluteFill>);
    }
    case "three": return (<AbsoluteFill>
      <Bg {...bgProps} dim={0.35} />
      {["?", "?", "?"].map((q, i) => <div key={i} style={{ position: "absolute", left: 300 + i * 230, top: 900 - Math.abs(Math.sin((f + i * 8) / 7)) * 60, fontFamily: "'Fira Sans Extra Condensed'",
        fontWeight: 900, fontSize: 200, color: "#FFD23F", WebkitTextStroke: `6px ${OL}`, opacity: enter(f, fps, i * 5) }}>{q}</div>)}
      <Person x={540} y={1880} scale={1.6} {...CUSTOMER} expr="think" item="magnifier" armR={-110} armL={20} />
      <ShotText head="3 ПРИЧИНЫ" color={p.color} />
    </AbsoluteFill>);
    case "cabinets": {
      const tilt = interpolate(f, [10, 30], [0, 5], clamp);
      return (<AbsoluteFill>
        <Bg {...bgProps} dim={0.55} />
        <div style={{ position: "absolute", left: 170, top: 1180, width: 340, height: 420, background: "#C98B4B", border: `${8}px solid ${OL}`, borderRadius: 16 }} />
        <div style={{ position: "absolute", left: 570, top: 1240, width: 340, height: 360, background: "#C98B4B", border: `${8}px solid ${OL}`, borderRadius: 16 }} />
        <div style={{ position: "absolute", left: 130, top: 1120, width: 820, height: 70, background: "#8FA3A0", border: `${8}px solid ${OL}`, borderRadius: 12,
          rotate: `${tilt}deg`, transformOrigin: "20% 100%" }} />
        {[300, 540, 780].map((x, i) => <div key={i} style={{ position: "absolute", left: x - 45, top: 960 + Math.abs(Math.sin((f - i * 5) / 5)) * 40, width: 0, height: 0,
          borderLeft: "45px solid transparent", borderRight: "45px solid transparent", borderTop: "80px solid #FF2A2A", opacity: enter(f, fps, i * 4) }} />)}
        <Lightning x={500} y={1160} len={200} rot={70} delay={34} color="#111" />
        <ShotText head="КРИВЫЕ ШКАФЫ" small={["плиту ломает её вес"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "corners": {
      const half = Math.round(D * 0.6);
      const good = f > half;
      const r = good ? interpolate(f, [half, half + 10], [0, 46], clamp) : 0;
      return (<AbsoluteFill>
        <Bg {...bgProps} dim={0.5} />
        <div style={{ position: "absolute", left: 140, top: 980, width: 800, height: 460, background: "#E8E6E1", border: `8px solid ${OL}`, borderRadius: 20 }}>
          <div style={{ position: "absolute", left: 180, top: 110, width: 440, height: 240, background: "#9FB3C8", border: `8px solid ${OL}`, borderRadius: r }} />
        </div>
        {!good ? (<>
          <div style={{ position: "absolute", left: 760 - 70, top: 1090 - 70, width: 140, height: 140, borderRadius: "50%", border: "12px solid #FF2A2A",
            scale: String(enter(f, fps, 6) * (1 + 0.06 * Math.sin(f / 3))) }} />
          <Lightning x={760} y={1090} len={220} rot={-40} delay={14} />
        </>) : (
          <div style={{ position: "absolute", left: 720, top: 1050, fontSize: 120, fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, color: "#25C26E",
            WebkitTextStroke: `5px ${OL}`, scale: String(enter(f, fps, half)) }}>✓</div>
        )}
        {good ? <div style={{ position: "absolute", top: 1480, width, textAlign: "center", fontFamily: "Unbounded", fontWeight: 700, fontSize: 48, color: "#fff",
          textShadow: "0 3px 12px rgba(0,0,0,.7)" }}>углы скругляем</div> : null}
        <ShotText head="ОСТРЫЕ УГЛЫ" small={["трещина начинается там"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "seam": {
      const drop = spring({ frame: f - 18, fps, config: { damping: 9, stiffness: 120 } });
      return (<AbsoluteFill>
        <Bg {...bgProps} dim={0.5} />
        <div style={{ position: "absolute", left: 120, top: 1250, width: 840, height: 90, background: "#8FA3A0", border: `8px solid ${OL}`, borderRadius: 12 }} />
        <div style={{ position: "absolute", left: 536, top: 1250, width: 8, height: 90, background: "repeating-linear-gradient(0deg, #111 0 12px, transparent 12px 20px)" }} />
        <div style={{ position: "absolute", left: 540 - 130, top: interpolate(drop, [0, 1], [700, 1060]), width: 260, height: 190, background: "#9AA0A8",
          border: `8px solid ${OL}`, borderRadius: "20px 20px 40px 40px", display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: 80, color: OL }}>10 кг</div>
        <Lightning x={540} y={1340} len={180} rot={80} delay={26} />
        <Lightning x={540} y={1340} len={160} rot={105} delay={28} />
        <ShotText head="ШОВ" small={["в нагруженном месте"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "work": {
      const second = f > D * 0.62;
      return (<AbsoluteFill>
        <Bg {...bgProps} />
        <div style={{ translate: `${slideIn(500)}px 0` }}><Person x={820} y={1880} scale={1.5} {...GT} expr="happy" item="thumb" armR={-150} armL={10} /></div>
        {second ? <ShotText key="b" head="ЭТО РАБОТА" color={p.color} /> : <ShotText key="a" head="НЕ ТОЛЬКО КАМЕНЬ" color={p.color} />}
      </AbsoluteFill>);
    }
    case "measure": {
      const ext = interpolate(f, [8, D * 0.7], [0, 620], clamp);
      return (<AbsoluteFill>
        <Bg {...bgProps} />
        <Person x={250} y={1880} scale={1.5} {...GT} expr="happy" item="tape" armR={-80} armL={10} />
        <div style={{ position: "absolute", left: 470, top: 1512, width: ext * 0.85, height: 34, background: "repeating-linear-gradient(90deg, #FFC531 0 28px, #1b1b1f 28px 31px)",
          border: `4px solid ${OL}`, borderRadius: 4 }} />
        <ShotText head="ЗАМЕР" small={["проверяем всё заранее"]} color={p.color} />
      </AbsoluteFill>);
    }
    case "end": {
      const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 15, stiffness: 180 } });
      const up = (k: number) => ({ opacity: interpolate(k, [0, 0.4], [0, 1], clamp), translate: `0 ${interpolate(k, [0, 1], [40, 0])}px` });
      return (<AbsoluteFill>
        <Bg {...bgProps} blur={10} dim={0.45} />
        <AbsoluteFill style={{ alignItems: "center" }}>
          <div style={{ position: "absolute", top: height * 0.12, fontFamily: "Unbounded", fontWeight: 700, fontSize: 52, color: "#fff", ...up(sp(0)) }}>пришли фото своей кухни</div>
          <div style={{ position: "absolute", top: height * 0.16, fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: 250, color: p.color, transform: "scaleY(1.28)",
            ...up(sp(4)), textShadow: "0 8px 30px rgba(0,0,0,.4)" }}>В DIRECT</div>
          <div style={{ position: "absolute", top: height * 0.335, fontFamily: "'Cormorant Garamond'", fontWeight: 300, fontSize: 84, color: "#fff", textTransform: "uppercase", ...up(sp(8)) }}>подскажем бесплатно</div>
          <div style={{ position: "absolute", top: height * 0.43, padding: "24px 52px", borderRadius: 999, background: "#fff", fontFamily: "Unbounded", fontWeight: 700, fontSize: 48,
            color: "#111", ...up(sp(12)), scale: String(1 + 0.03 * Math.sin(f / 4.5)) }}>Пиши «КУХНЯ» в Direct</div>
          <div style={{ position: "absolute", top: height * 0.5, fontFamily: "Unbounded", fontWeight: 700, fontSize: 40, color: "#ffffffcc", ...up(sp(16)) }}>@granitasteam.kz · Тараз</div>
          <div style={{ position: "absolute", top: height * 0.548, ...up(sp(20)) }}><AddressPin size={34} font="'Unbounded', sans-serif" /></div>
        </AbsoluteFill>
        <Person x={330} y={1900} scale={1.35} {...CUSTOMER} expr="joy" armL={-150} armR={30} jump={12} />
        <Person x={760} y={1900} scale={1.35} {...GT} expr="happy" item="thumb" armR={-150} />
      </AbsoluteFill>);
    }
    default: return null;
  }
};

export const CrackCartoon: React.FC<CrackCartoonProps> = (p) => {
  const ok = useFonts();
  const { fps } = useVideoConfig();
  if (!ok) return <AbsoluteFill style={{ background: "#000" }} />;
  let acc = 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {p.scenes.map((sc, i) => {
        const from = Math.round(acc * fps); acc += sc.dur; const to = Math.round(acc * fps);
        return <Sequence key={i} from={from} durationInFrames={to - from}><Scene sc={sc} p={p} /></Sequence>;
      })}
    </AbsoluteFill>
  );
};
