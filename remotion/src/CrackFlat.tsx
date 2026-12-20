import React from "react";
import { AddressPin } from "./brand";
import { AbsoluteFill, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender } from "remotion";
import { sceneFontFaces } from "./SceneCaptions";
import { ShotText } from "./Story";
import { FlatPerson, DayBadge, SayBubble, Crack, Stress } from "./FlatToon";

// Мультик в стиле «Москва с нуля»: плоские герои и кухня поверх затемнённых кадров работ + вставки реальных кадров.
export type FScene = { key: string; dur: number; bg: string[]; text: string };
export type CrackFlatProps = { dir: string; fps: number; durationInFrames: number; color: string; scenes: FScene[] };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const CUST = { body: "#5A86C8", legs: "#2F3440", hair: "#4A3426" };
const CHEAP = { body: "#F08A24", sleeve: "#E07A18", legs: "#4E4238", cap: "#7C7F86" };
const GT = { body: "#C9361F", sleeve: "#B02D18", legs: "#23262E", cap: "#23262E", capText: "G" };

let loaded: Promise<void> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender("flat-fonts"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    if (!loaded) {
      const faces = [...sceneFontFaces((f) => staticFile(f)), new FontFace("FlatInter", `url(${staticFile("fonts/Inter-ExtraBold.otf")})`, { weight: "800" }),
        new FontFace("FlatInter", `url(${staticFile("fonts/Inter-Black.otf")})`, { weight: "900" })];
      loaded = Promise.all(faces.map((f) => f.load().then((ff) => { (document as any).fonts.add(ff); }).catch(() => undefined))).then(() => undefined);
    }
    loaded.then(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const Bg: React.FC<{ srcs: string[]; dir: string; durF: number; dim: number; blur?: number }> = ({ srcs, dir, durF, dim, blur = 0 }) => {
  const f = useCurrentFrame();
  const part = Math.min(srcs.length - 1, Math.floor((f / durF) * srcs.length));
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      {srcs.map((s, i) => i === part ? (
        <Sequence key={i} from={Math.round((i * durF) / srcs.length)} layout="none">
          <AbsoluteFill style={{ scale: String(interpolate(f, [0, durF], [1.03, 1.1])), filter: `${blur ? `blur(${blur}px) ` : ""}saturate(0.95)` }}>
            <OffthreadVideo src={staticFile(`${dir}/${s}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </AbsoluteFill>
        </Sequence>
      ) : null)}
      <AbsoluteFill style={{ background: `rgba(14,16,28,${dim})` }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ кухня в перспективе (видна поверхность столешницы)
const TOP_Y = 1210, FRONT_Y = 1290, BACK_Y = 1150;
const Kitchen: React.FC<{ sharp?: boolean; children?: React.ReactNode; stone?: string }> = ({ sharp = true, children, stone = "#C9CDD2" }) => (
  <AbsoluteFill>
    <svg width={1080} height={1920} style={{ position: "absolute" }}>
      <ellipse cx={540} cy={1760} rx={470} ry={34} fill="rgba(0,0,0,0.35)" />
      {/* шкафы */}
      {[110, 400, 690].map((x, i) => (<g key={i}><rect x={x} y={1340} width={280} height={400} rx={10} fill="#EFE7DA" />
        <rect x={x + 14} y={1356} width={252} height={368} rx={8} fill="#F7F1E7" /><rect x={x + 110} y={1380} width={60} height={12} rx={6} fill="#8E8E95" /></g>))}
      <rect x={110} y={1730} width={860} height={22} fill="#6B6156" />
      {/* столешница: верх (трапеция) + торец */}
      <polygon points={`150,${BACK_Y} 930,${BACK_Y} 990,${FRONT_Y} 90,${FRONT_Y}`} fill={stone} />
      <path d={`M 230 ${BACK_Y + 30} q 120 40 260 10 t 300 40`} stroke="#A9AEB5" strokeWidth={4} fill="none" opacity={0.8} />
      <path d={`M 170 ${BACK_Y + 90} q 200 -30 330 20 t 380 -10`} stroke="#B3B8BF" strokeWidth={3} fill="none" opacity={0.7} />
      <rect x={90} y={FRONT_Y} width={900} height={52} fill="#A3A8AF" />
      {/* мойка (вырез) */}
      <polygon points={`560,${BACK_Y + 32} 800,${BACK_Y + 32} 820,${FRONT_Y - 30} 548,${FRONT_Y - 30}`} fill="#4B5866" stroke="#3A4552" strokeWidth={4}
        strokeLinejoin={sharp ? "miter" : "round"} />
      <rect x={660} y={BACK_Y - 64} width={16} height={70} rx={6} fill="#B8BDC4" /><rect x={660} y={BACK_Y - 70} width={70} height={14} rx={7} fill="#B8BDC4" />
    </svg>
    {children}
  </AbsoluteFill>
);
const SINK_CORNER = { x: 548, y: FRONT_Y - 30 };

const enter = (f: number, fps: number, d = 0) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 160 } });

const Scene: React.FC<{ sc: FScene; p: CrackFlatProps }> = ({ sc, p }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const D = Math.round(sc.dur * fps);
  const bg = (dim: number, blur = 0) => <Bg srcs={sc.bg} dir={p.dir} durF={D} dim={dim} blur={blur} />;
  const say = <SayBubble text={sc.text} y={560} tail="none" />;
  const slide = (from: number, d = 2) => ({ translate: `${interpolate(enter(f, fps, d), [0, 1], [from, 0])}px 0` });
  switch (sc.key) {
    case "hook": return (<AbsoluteFill>{bg(0.55, 2)}
      <Kitchen />
      <div style={{ position: "absolute", left: 120, top: 860, width: 260, padding: "18px 0", background: "#22342B", border: "10px solid #6B4E2E", borderRadius: 14,
        textAlign: "center", fontFamily: "FlatInter", fontWeight: 900, fontSize: 86, color: "#FFE25C", rotate: `${Math.sin(f / 8) * 3}deg`, scale: String(enter(f, fps, 6)) }}>−50%</div>
      <div style={slide(500)}><FlatPerson x={800} y={1820} s={1.55} {...CUST} expr="happy" armL={-140} armR={20} jump={14} /></div>
      <DayBadge label="КУХНЯ · ДЕНЬ" day={1} />{say}</AbsoluteFill>);
    case "install": {
      const hit = -55 + Math.sin(f / 2.2) * 50;
      return (<AbsoluteFill>{bg(0.55, 2)}<Kitchen />
        <FlatPerson x={360} y={1800} s={1.5} {...CHEAP} expr="cool" hold="hammer" armR={hit} armL={20} />
        <div style={slide(500)}><FlatPerson x={850} y={1820} s={1.45} {...CUST} expr="happy" armL={-150} armR={150} jump={12} /></div>
        <DayBadge label="КУХНЯ · ДЕНЬ" day={1} />{say}</AbsoluteFill>);
    }
    case "month": {
      const day = Math.round(interpolate(f, [4, D - 4], [1, 30], clamp));
      const night = Math.abs(Math.sin(f / 4));
      return (<AbsoluteFill>{bg(0.55 + night * 0.25, 2)}<Kitchen />
        <DayBadge label="КУХНЯ · ДЕНЬ" day={day} />{say}</AbsoluteFill>);
    }
    case "crack": {
      const z = interpolate(f, [0, 10], [1, 1.7], { ...clamp });
      return (<AbsoluteFill>{bg(0.6, 3)}
        <AbsoluteFill style={{ scale: String(z), transformOrigin: `${SINK_CORNER.x}px ${SINK_CORNER.y}px`, translate: f > 14 && f < 24 ? `${Math.sin(f * 3) * 6}px 0` : undefined }}>
          <Kitchen>
            <Stress x={SINK_CORNER.x} y={SINK_CORNER.y} r={120} start={2} peak={14} />
            <div style={{position:"absolute",inset:0,clipPath:"polygon(150px 1150px, 930px 1150px, 990px 1290px, 990px 1342px, 90px 1342px, 90px 1290px)"}}><Crack x={SINK_CORNER.x} y={SINK_CORNER.y} ang={-3.08} len={400} wobble={0.6} start={14} dur={16} seed="k1" />
            <Crack x={SINK_CORNER.x - 140} y={SINK_CORNER.y + 6} ang={1.9} len={70} start={22} dur={8} seed="k2" width={7} branches={0} /></div>
          </Kitchen>
        </AbsoluteFill>
        <FlatPerson x={880} y={1880} s={1.35} {...CUST} expr="shock" armL={-160} armR={160} shake={3} />
        <DayBadge label="КУХНЯ · ДЕНЬ" day={30} />{say}</AbsoluteFill>);
    }
    case "phone": {
      const ring = (f % 18) / 18;
      return (<AbsoluteFill>{bg(0.7, 3)}<Kitchen><div style={{position:"absolute",inset:0,clipPath:"polygon(150px 1150px, 930px 1150px, 990px 1290px, 990px 1342px, 90px 1342px, 90px 1290px)"}}><Crack x={SINK_CORNER.x} y={SINK_CORNER.y} ang={-3.08} len={400} wobble={0.6} start={-40} seed="k1" /></div></Kitchen>
        <FlatPerson x={330} y={1800} s={1.5} {...CUST} expr="sad" hold="phone" armR={-155} />
        {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 420 - 40 - i * 34, top: 1020 - 40 - i * 34, width: 80 + i * 68, height: 80 + i * 68, borderRadius: "50%",
          border: "6px solid #79D2FF", opacity: 1 - ((ring + i / 3) % 1) }} />)}
        <div style={{ position: "absolute", left: 620, top: 950, width: 340, padding: "26px 20px", borderRadius: 40, background: "#1d1f26", border: "8px solid #444", textAlign: "center",
          fontFamily: "FlatInter", fontWeight: 800, fontSize: 38, color: "#FF6A5A", scale: String(enter(f, fps, 4)) }}>📵<br />абонент<br />недоступен</div>
        <DayBadge label="КУХНЯ · ДЕНЬ" day={31} />{say}</AbsoluteFill>);
    }
    case "three": return (<AbsoluteFill>{bg(0.12)}<ShotText head="3 ПРИЧИНЫ" small={["почему трескается камень"]} color={p.color} /></AbsoluteFill>);
    case "cabinets": {
      // вид сбоку: правый шкаф ниже → плита провисает, в середине копится напряжение, трещина снизу вверх
      const sag = interpolate(f, [8, D * 0.5], [0, 34], clamp);
      return (<AbsoluteFill>{bg(0.62, 3)}
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          <rect x={120} y={1240} width={360} height={460} rx={10} fill="#EFE7DA" /><rect x={600} y={1300} width={360} height={400} rx={10} fill="#EFE7DA" />
          <text x={780} y={1500} textAnchor="middle" fontFamily="FlatInter" fontWeight={900} fontSize={44} fill="#C9361F">−6 см</text>
          <path d={`M 90 1180 L 990 1180 L 990 ${1240 + sag * 0.2} Q 540 ${1240 + sag} 90 1240 Z`} fill="#C9CDD2" />
          <path d={`M 90 1180 Q 540 ${1180 + sag} 990 ${1180 + sag * 0.2}`} stroke="#A3A8AF" strokeWidth={6} fill="none" />
        </svg>
        {[300, 540, 780].map((x, i) => <div key={i} style={{ position: "absolute", left: x - 40, top: 1040 + Math.abs(Math.sin((f - i * 5) / 5)) * 30, width: 0, height: 0,
          borderLeft: "40px solid transparent", borderRight: "40px solid transparent", borderTop: "70px solid #FF4A3A", opacity: enter(f, fps, i * 4) }} />)}
        <Stress x={540} y={1240} r={110} start={10} peak={D * 0.5} />
        <Crack x={540} y={1240 + 18} ang={-1.57} len={80} start={Math.round(D * 0.5)} dur={10} seed="cab" width={8} branches={1} />
        <DayBadge label="ПРИЧИНА" day={1} />{say}</AbsoluteFill>);
    }
    case "corners": {
      const half = Math.round(D * 0.58), good = f > half;
      return (<AbsoluteFill>{bg(0.62, 3)}
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          <rect x={90} y={1020} width={900} height={560} rx={16} fill="#C9CDD2" />
          <rect x={300} y={1130} width={480} height={300} rx={good ? 46 : 0} fill="#4B5866" />
        </svg>
        {!good ? (<><Stress x={300} y={1430} r={140} start={4} peak={half * 0.6} />
          <Crack x={300} y={1430} ang={2.5} len={170} start={Math.round(half * 0.6)} dur={12} seed="cor" /></>)
          : (<><div style={{ position: "absolute", left: 230, top: 1350, width: 160, height: 160, borderRadius: "50%", background: "radial-gradient(circle, rgba(70,220,120,0.6), rgba(70,220,120,0) 70%)" }} />
            <div style={{ position: "absolute", left: 820, top: 1180, fontFamily: "FlatInter", fontWeight: 900, fontSize: 150, color: "#2BC26B", scale: String(enter(f, fps, half)) }}>✓</div></>)}
        <div style={{ position: "absolute", top: 1620, width, textAlign: "center", fontFamily: "FlatInter", fontWeight: 900, fontSize: 52, color: good ? "#7CF0A8" : "#FF7A6A",
          textShadow: "0 3px 10px rgba(0,0,0,.6)" }}>{good ? "скруглённый угол — нагрузка расходится" : "острый угол — вся нагрузка в одной точке"}</div>
        <DayBadge label="ПРИЧИНА" day={2} />{say}</AbsoluteFill>);
    }
    case "seam": {
      const drop = spring({ frame: f - 14, fps, config: { damping: 9, stiffness: 120 } });
      const open = interpolate(f, [24, 34], [0, 10], clamp);
      return (<AbsoluteFill>{bg(0.62, 3)}
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          <rect x={110} y={1290} width={300} height={420} rx={10} fill="#EFE7DA" /><rect x={670} y={1290} width={300} height={420} rx={10} fill="#EFE7DA" />
          <rect x={420} y={1330} width={240} height={380} rx={10} fill="#9BA3AD" /><text x={540} y={1540} textAnchor="middle" fontFamily="FlatInter" fontWeight={800} fontSize={34} fill="#fff">посудомойка</text>
          <rect x={90} y={1230} width={450 - open} height={56} fill="#C9CDD2" /><rect x={540 + open} y={1230} width={450 - open} height={56} fill="#C9CDD2" />
        </svg>
        <div style={{ position: "absolute", left: 540 - 120, top: interpolate(drop, [0, 1], [760, 1070]), width: 240, height: 160, background: "#9AA0A8", borderRadius: "18px 18px 40px 40px",
          display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "FlatInter", fontWeight: 900, fontSize: 64, color: "#1e1e22" }}>10 кг</div>
        <Stress x={540} y={1258} r={100} start={14} peak={24} />
        <div style={{ position: "absolute", top: 1760, width, textAlign: "center", fontFamily: "FlatInter", fontWeight: 900, fontSize: 48, color: "#FF7A6A", textShadow: "0 3px 10px rgba(0,0,0,.6)" }}>шов над пустотой</div>
        <DayBadge label="ПРИЧИНА" day={3} />{say}</AbsoluteFill>);
    }
    case "work": {
      const second = f > D * 0.62;
      return (<AbsoluteFill>{bg(0.12)}{second ? <ShotText key="b" head="ЭТО РАБОТА" color={p.color} /> : <ShotText key="a" head="НЕ ТОЛЬКО КАМЕНЬ" color={p.color} />}</AbsoluteFill>);
    }
    case "measure": return (<AbsoluteFill>{bg(0.55, 2)}<Kitchen sharp={false} />
      <FlatPerson x={330} y={1800} s={1.5} {...GT} expr="smile" hold="level" armR={-95} armL={10} />
      <div style={slide(500)}><FlatPerson x={840} y={1820} s={1.4} {...CUST} expr="smile" armL={-30} /></div>
      <DayBadge label="GRANITAS · ЗАМЕР" day={1} />{say}</AbsoluteFill>);
    case "end": {
      const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 15, stiffness: 180 } });
      const up = (k: number) => ({ opacity: interpolate(k, [0, 0.4], [0, 1], clamp), translate: `0 ${interpolate(k, [0, 1], [40, 0])}px` });
      return (<AbsoluteFill>{bg(0.5, 8)}
        <AbsoluteFill style={{ alignItems: "center" }}>
          <div style={{ position: "absolute", top: height * 0.12, fontFamily: "Unbounded", fontWeight: 700, fontSize: 52, color: "#fff", ...up(sp(0)) }}>пришли фото своей кухни</div>
          <div style={{ position: "absolute", top: height * 0.16, fontFamily: "'Fira Sans Extra Condensed'", fontWeight: 900, fontSize: 250, color: p.color, transform: "scaleY(1.28)", ...up(sp(4)) }}>В DIRECT</div>
          <div style={{ position: "absolute", top: height * 0.335, fontFamily: "'Cormorant Garamond'", fontWeight: 300, fontSize: 84, color: "#fff", textTransform: "uppercase", ...up(sp(8)) }}>подскажем бесплатно</div>
          <div style={{ position: "absolute", top: height * 0.43, padding: "24px 52px", borderRadius: 999, background: "#fff", fontFamily: "FlatInter", fontWeight: 900, fontSize: 50, color: "#111",
            ...up(sp(12)), scale: String(1 + 0.03 * Math.sin(f / 4.5)) }}>Пиши «КУХНЯ» в Direct</div>
          <div style={{ position: "absolute", top: height * 0.5, fontFamily: "FlatInter", fontWeight: 800, fontSize: 40, color: "#ffffffcc", ...up(sp(16)) }}>@granitasteam.kz · Тараз</div>
          <div style={{ position: "absolute", top: height * 0.548, ...up(sp(20)) }}><AddressPin size={34} font="FlatInter, sans-serif" /></div>
        </AbsoluteFill>
        <FlatPerson x={330} y={1880} s={1.35} {...CUST} expr="happy" armL={-150} armR={30} jump={10} />
        <FlatPerson x={760} y={1880} s={1.35} {...GT} expr="smile" hold="thumb" armR={-150} />
      </AbsoluteFill>);
    }
    default: return null;
  }
};

export const CrackFlat: React.FC<CrackFlatProps> = (p) => {
  const ok = useFonts();
  const { fps } = useVideoConfig();
  if (!ok) return <AbsoluteFill style={{ background: "#000" }} />;
  let acc = 0;
  return (<AbsoluteFill style={{ background: "#000" }}>
    {p.scenes.map((sc, i) => { const from = Math.round(acc * fps); acc += sc.dur; const to = Math.round(acc * fps);
      return <Sequence key={i} from={from} durationInFrames={to - from}><Scene sc={sc} p={p} /></Sequence>; })}
  </AbsoluteFill>);
};
