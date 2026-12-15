"""
Клиент 2: «Предложение» — романтический вечер → предложение → друзья и салют → гулянка (динамика) → приезд домой.
  python3 reels/build_proposal.py [--preview] [--acts 1,2,...] [--mix-only]
Исходники: input/client2 (iPhone 4K, дрон — кэш DJI Fly 480x864). Цветокоррекции НЕТ (по просьбе владельца — позже).
Стабилизация vidstab на всех кадрах с рук (в ресторане — сильнее). Субтитров нет.
Звук: Night in Venice (музыка «в ресторане»: на кадрах снаружи/с дрона — приглушена, как через стекло),
Dreams Become Real (предложение), Movement Proposition (гулянка), живой звук клипов, звуки переходов. Kevin MacLeod, CC BY 4.0.
"""
import json, os, subprocess, sys, glob
import numpy as np, soundfile as sf

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "input/client2"); NAME = "proposal"
W, H, FPS = 1080, 1920, 30
WD = os.path.join(ROOT, "work", NAME); CL = os.path.join(WD, "clips"); os.makedirs(CL, exist_ok=True)
B5 = 0.4876   # доля Movement Proposition (126 BPM)

def S(src, at, dur, tr="cut", trd=0.0, **kw): return dict(src=src, at=at, dur=dur, tr=tr, trd=trd, **kw)

# ------------------------------------------------------------------ монтажный лист
ACTS = []
# 1. ПРИЕЗД: дрон-город, машина, он открывает ей дверь (музыка ресторана слышна приглушённо)
ACTS.append(dict(name="arrival", shots=[
    S("dji_191306", 2.0, 4.6, "black", 1.2, out=1, slow=0.8),
    S("dji_191231", 27.0, 4.2, "fade", 0.8, out=1),
    S("IMG_2213", 0.3, 2.6, "fade", 0.6, out=1, nat=0.15),
    S("IMG_2214", 4.0, 2.4, "cut", out=1, nat=0.15),
    S("IMG_2217", 2.6, 1.9, "cut", out=1, nat=0.15),
    S("dji_193745", 2.2, 4.4, "fade", 0.5, out=1),
    S("IMG_2222", 0.6, 2.4, "cut", out=1, nat=0.2),
    S("IMG_2223", 1.2, 2.8, "cut", out=1, nat=0.2),
    S("IMG_2218", 3.2, 3.0, "cut", out=1, nat=0.25),
    S("IMG_2224", 0.6, 4.2, "cut", out=1, nat=0.3),
    S("IMG_2224", 15.6, 3.6, "fade", 0.4, out=1, nat=0.3),
    S("dji_194035", 0.0, 4.6, "fade", 0.5, out=1),
    S("dji_194046", 0.2, 3.6, "cut", out=1),
]))
# 2. РЕСТОРАН: вход (музыка «открывается»), лифт, к столу, ужин; кадры окон с дрона — музыка снова за стеклом
ACTS.append(dict(name="dinner", shots=[
    S("IMG_2229", 0.3, 3.8, "fade", 0.5, nat=0.25),
    S("IMG_2230", 0.2, 2.4, "cut", nat=0.25),
    S("IMG_2230", 5.2, 3.0, "cut", nat=0.25),
    S("IMG_2231", 0.0, 1.55, "cut", nat=0.25),
    S("IMG_2232", 10.5, 4.0, "cut", nat=0.2),
    S("IMG_2233", 0.4, 3.6, "fade", 0.4, nat=0.2),
    S("IMG_2235", 0.2, 5.0, "cut", nat=0.2),
    S("dji_191356", 11.0, 4.8, "fade", 0.8, out=1),
    S("IMG_2238", 0.3, 2.6, "fade", 0.6, nat=0.15),
    S("IMG_2241", 0.2, 3.2, "cut", nat=0.2),
    S("IMG_2240", 2.0, 2.6, "cut", nat=0.2),
    S("IMG_2250", 0.3, 3.0, "cut", nat=0.25),
    S("IMG_2252", 0.4, 3.0, "cut", nat=0.2),
    S("IMG_2253", 0.2, 2.6, "cut", nat=0.2),
    S("IMG_2244", 0.0, 3.0, "cut", nat=0.25),
    S("IMG_2245", 0.2, 2.6, "cut", nat=0.2),
    S("dji_191320", 0.0, 3.4, "fade", 0.7, out=1),
    S("IMG_2254", 3.0, 4.2, "fade", 0.6, nat=0.3),
    S("IMG_2259", 1.0, 3.4, "cut", nat=0.3),
    S("IMG_2260", 0.3, 2.8, "cut", nat=0.25),
    S("IMG_2247", 0.3, 3.2, "cut", nat=0.25),
    S("IMG_2257", 0.3, 2.6, "fade", 0.5, nat=0.15),
    S("IMG_2258", 0.5, 2.8, "cut", nat=0.15),
    S("dji_211348", 38.0, 4.0, "fade", 0.8, out=1),
]))
# 3. ПРЕДЛОЖЕНИЕ: кольцо в розах, он встаёт, она закрывает лицо, кольцо на пальце, огромный букет, поцелуй
ACTS.append(dict(name="proposal", shots=[
    S("IMG_2284", 0.0, 3.4, "black", 1.0, nat=0.0),
    S("IMG_2289", 0.0, 2.15, "fade", 0.5),
    S("IMG_2263", 0.2, 3.2, "fade", 0.5, nat=0.3),
    S("IMG_2264", 2.6, 7.6, "cut", nat=0.6),
    S("IMG_2265", 0.0, 1.85, "cut", nat=0.5),
    S("IMG_2266", 1.6, 3.6, "cut", nat=0.5),
    S("IMG_2293", 0.0, 3.1, "cut", nat=0.5),
    S("IMG_2267", 0.6, 3.4, "cut", nat=0.5),
    S("IMG_2290", 0.3, 3.0, "fade", 0.5),
    S("IMG_2269", 8.4, 6.4, "fade", 0.5, nat=0.5),
    S("IMG_2270", 0.0, 2.65, "cut", nat=0.4),
    S("IMG_2281", 0.8, 4.6, "cut", nat=0.4),
    S("IMG_2292", 0.2, 2.8, "fade", 0.8),
]))
# 4. ВЫХОД: с дрона — к ним выходят, ждут друзья, машины, салют (толпа)
ACTS.append(dict(name="friends", shots=[
    S("dji_211348", 0.3, 4.0, "white", 0.5),
    S("dji_194020", 0.3, 4.6, "cut"),
    S("dji_210048", 0.0, 2.25, "cut", crowd=1),
    S("dji_210007", 0.0, 3.6, "cut", crowd=1),
    S("dji_210056", 0.0, 3.6, "cut", crowd=1),
    S("IMG_2381", 0.3, 3.2, "cut", nat=0.7, crowd=1),
    S("IMG_2382", 0.2, 2.8, "cut", nat=0.7, crowd=1),
    S("IMG_2427", 0.0, 3.25, "cut", nat=1.0, crowd=1),
]))
# 5. ГУЛЯНКА: динамика в бит (2 доли = 0.975 с), эффекты: тряска, RGB-сдвиг, шлейф, стробоскоп; «пьяный клуб» на спаде трека
P = []
party = [("IMG_2386", 0.5), ("IMG_2387", 0.6), ("IMG_2388", 0.5), ("IMG_2384", 2.0), ("IMG_2385", 0.8), ("IMG_2389", 0.6),
         ("IMG_2403", 0.5), ("IMG_2403", 5.5), ("dji_211540", 6.0), ("IMG_2404", 1.0), ("IMG_2405", 6.5), ("IMG_2406", 7.0),
         ("IMG_2407", 1.0), ("IMG_2408", 3.5), ("IMG_2409", 6.0), ("dji_211608", 3.0), ("IMG_2410", 14.0), ("IMG_2411", 18.5),
         ("IMG_2411", 6.0), ("IMG_2412", 8.0), ("IMG_2413", 3.0), ("IMG_2414", 0.5), ("dji_211626", 4.0), ("IMG_2415", 2.0),
         ("IMG_2416", 2.0), ("IMG_2416", 10.0), ("IMG_2390", 0.3), ("IMG_2417", 3.5), ("IMG_2418", 1.5), ("IMG_2419", 4.0),
         ("IMG_2420", 3.0), ("IMG_2420", 12.0), ("IMG_2422", 2.0), ("IMG_2422", 9.0), ("IMG_2413", 9.0), ("IMG_2410", 25.0),
         ("IMG_2412", 18.0), ("IMG_2409", 1.0), ("dji_211540", 18.0), ("IMG_2406", 15.0)]
FX = ["shake", "rgb", "", "shake", "trail", "", "rgb", "shake", "", "strobe", "shake", "rgb", "", "trail", "shake", "", "rgb", "shake",
      "strobe", "", "shake", "rgb", "", "shake", "trail", "rgb", "", "shake", "strobe", "",
      "club", "club", "club", "club", "club", "club", "club", "club", "club", "club"]
TRS = ["zoom", "cut", "cut", "whip", "cut", "cut", "cut", "whipr", "cut", "cut", "cut", "zoom", "cut", "cut", "whip", "cut", "cut", "cut",
       "white", "cut", "cut", "whipr", "cut", "cut", "cut", "cut", "zoom", "cut", "cut", "cut",
       "blur", "cut", "blur", "cut", "blur", "cut", "blur", "cut", "blur", "cut"]
for k, ((src, at), fx, tr) in enumerate(zip(party, FX, TRS)):
    beats = 2 if fx != "club" else 2
    P.append(S(src, at, beats * B5 + (0.15 if tr != "cut" else 0), tr, 0.15 if tr != "cut" else 0, fx=fx, nat=0.45, stab=0.5,
               speed=1.6 if k in (3, 8, 15, 22) else 1.0))
P[0]["tr"], P[0]["trd"] = "zoom", 0.35
ACTS.append(dict(name="party", shots=P))
# 6. ДОМ: приезд, казахские традиции (музыку пришлёт владелец)
ACTS.append(dict(name="home", shots=[
    S("IMG_2428", 0.4, 3.4, "black", 0.8, nat=0.6),
    S("IMG_2431", 2.0, 3.6, "cut", nat=0.6),
    S("IMG_2426", 0.0, 0.95, "cut", nat=0.7),
    S("IMG_2434", 0.0, 2.85, "cut", nat=0.9),
]))

XF = {"fade": "fade", "black": "fadeblack", "white": "fadewhite", "whip": "smoothleft", "whipr": "smoothright", "zoom": "zoomin", "blur": "hblur"}


def src_path(name): return glob.glob(os.path.join(SRC, name + ".*"))[0]


def prep(i, s):
    """кусок: вырезка, стабилизация, 1080x1920, скорость, эффекты; звук отдельно"""
    out = os.path.join(CL, f"s{i:03d}.mp4"); wav = os.path.join(CL, f"s{i:03d}.wav")
    sp = s.get("speed", 1.0) * (s.get("slow") or 1.0)
    need = s["dur"] * sp
    key = json.dumps([s, need], sort_keys=True)
    kf = out + ".key"
    if os.path.exists(out) and os.path.exists(kf) and open(kf).read() == key: return
    src = src_path(s["src"]); drone = s["src"].startswith("dji")
    base = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
    if drone: base += ",unsharp=5:5:0.8:5:5:0.0"
    vf = []
    if not drone:
        trf = out.replace(".mp4", ".trf")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["at"]), "-t", f"{need + 0.2:.3f}", "-i", src, "-vf",
                        f"scale=720:-2,vidstabdetect=shakiness=8:accuracy=12:result={trf}", "-f", "null", "-"], check=True)
        sm = 30 if s.get("stab", 1) >= 1 else 12
        vf.append(f"scale=720:-2,vidstabtransform=input={trf}:smoothing={sm}:optzoom=0:zoom={6 if sm > 20 else 9}:interpol=bicubic")
    vf.append(base)
    if sp != 1.0: vf.append(f"setpts=PTS/{sp}")
    fx = s.get("fx", "")
    if fx == "shake":
        vf.append(f"scale={int(W*1.1)}:{int(H*1.1)},crop={W}:{H}:x='{int(W*0.05)}+{int(W*0.045)}*sin(t*41)*sin(t*7.3)':y='{int(H*0.05)}+{int(H*0.03)}*cos(t*33)*sin(t*9.1)'")
    elif fx == "rgb": vf.append("rgbashift=rh=-16:bh=16:rv=5:bv=-5")
    elif fx == "trail": vf.append("tmix=frames=6")
    elif fx == "strobe": vf.append(f"eq=brightness='0.45*lt(mod(t,{B5}),0.07)':eval=frame")
    elif fx == "club":
        vf.append("tmix=frames=5,rgbashift=rh=-12:bh=12,hue=H='2*PI*t*0.35':s=1.35,"
                  f"eq=brightness='0.35*lt(mod(t,{B5}),0.06)-0.04':eval=frame,vignette=PI/4")
        vf.append(f"scale={int(W*1.06)}:{int(H*1.06)},crop={W}:{H}:x='{int(W*0.03)}+{int(W*0.03)}*sin(t*2.1)':y='{int(H*0.03)}+{int(H*0.025)}*sin(t*1.7)'")
    vf.append(f"fps={FPS},format=yuv420p,trim=duration={s['dur']:.3f},setpts=PTS-STARTPTS")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["at"]), "-t", f"{need + 0.2:.3f}", "-i", src, "-vf", ",".join(vf),
                    "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-r", str(FPS), out], check=True)
    # живой звук (со скоростью — без него)
    has_a = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", src],
                           capture_output=True, text=True).stdout.strip()
    if has_a and sp == 1.0:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["at"]), "-t", f"{s['dur']:.3f}", "-i", src, "-vn", "-ac", "2", "-ar", "48000",
                        "-af", "highpass=f=60", wav], check=True)
    elif os.path.exists(wav): os.remove(wav)
    open(kf, "w").write(key)


def timeline():
    """глобальные времена начала каждого кадра с учётом наложений переходов"""
    shots = [s for a in ACTS for s in a["shots"]]
    t = 0.0; starts = []
    for k, s in enumerate(shots):
        if k == 0: starts.append(0.0); t = s["dur"]; continue
        d = s["trd"] if s["tr"] != "cut" else 0.0
        st = t - d; starts.append(st); t = st + s["dur"]
    return shots, starts, t


def chain(inputs, durs, trs, out, crf="17"):
    """склейка списка видео: cut (concat) или xfade с наложением"""
    ins = sum([["-i", x] for x in inputs], [])
    fl = [f"[{j}:v]fps={FPS},scale={W}:{H},setsar=1,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS[v{j}]" for j in range(len(inputs))]
    last = "[v0]"; t = durs[0]
    for j in range(1, len(inputs)):
        tr, d = trs[j]
        if tr == "cut" or d <= 0:
            fl.append(f"{last}[v{j}]concat=n=2:v=1:a=0,settb=AVTB[c{j}]"); t += durs[j]
        else:
            off = t - d
            fl.append(f"{last}[v{j}]xfade=transition={XF[tr]}:duration={d:.3f}:offset={off:.3f},settb=AVTB[c{j}]"); t = off + durs[j]
        last = f"[c{j}]"
    sc = out + ".ff"; open(sc, "w").write(";\n".join(fl))
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex_script", sc, "-map", last, "-c:v", "libx264", "-preset", "medium",
                    "-crf", crf, "-pix_fmt", "yuv420p", "-r", str(FPS), out], check=True)


def dur_of(f): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout)


def assemble(shots, starts, preview):
    idx = 0; acts = []
    for a in ACTS:
        ids = list(range(idx, idx + len(a["shots"]))); idx += len(a["shots"])
        files = [os.path.join(CL, f"s{i:03d}.mp4") for i in ids]
        out = os.path.join(WD, f"act_{a['name']}.mp4")
        chain(files, [dur_of(f) for f in files], [(shots[i]["tr"], shots[i]["trd"]) for i in ids], out)
        acts.append((out, ids[0]))
    vid = os.path.join(WD, "video.mp4")
    chain([o for o, _ in acts], [dur_of(o) for o, _ in acts], [(shots[i]["tr"], shots[i]["trd"]) for _, i in acts], vid, "17" if not preview else "22")
    return vid


# ------------------------------------------------------------------ звук (numpy)
SR = 48000
def load(path, start=0.0, dur=None, af=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)] + (["-t", f"{dur:.3f}"] if dur else []) + ["-i", path, "-ac", "2", "-ar", str(SR)] + \
          (["-af", af] if af else []) + ["-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()

def env_from(segs, n, ramp=0.35):
    """огибающая 0..1 из отрезков [(t0,t1,val)], сглаженная"""
    e = np.zeros(n, np.float32)
    for a, b, v in segs: e[int(a * SR):int(b * SR)] = v
    k = int(ramp * SR); ker = np.ones(k, np.float32) / k
    return np.convolve(e, ker, mode="same")

def place(buf, x, t0, vol=1.0):
    i = int(t0 * SR); x = x[:max(0, len(buf) - i)]; buf[i:i + len(x)] += x * vol

def fade(x, a=0.05, b=0.08):
    na, nb = int(a * SR), int(b * SR); x = x.copy()
    if len(x) > na + nb: x[:na] *= np.linspace(0, 1, na)[:, None]; x[-nb:] *= np.linspace(1, 0, nb)[:, None]
    return x

def mix(shots, starts, total, vid, out):
    n = int(total * SR) + SR; buf = np.zeros((n, 2), np.float32)
    act_start = {}; idx = 0
    for a in ACTS: act_start[a["name"]] = (starts[idx], starts[idx + len(a["shots"]) - 1] + a["shots"][-1]["dur"]); idx += len(a["shots"])
    M = lambda f: os.path.join(ROOT, "assets/music", f)
    # 1–2: музыка ресторана; снаружи — «через стекло» (ФНЧ + отражения)
    a0, a1 = act_start["arrival"][0], act_start["dinner"][1]
    L = a1 - a0 + 2.0
    full = load(M("Night_in_Venice.mp3"), 0.65, L)
    muff = load(M("Night_in_Venice.mp3"), 0.65, L, "lowpass=f=450,lowpass=f=700,highpass=f=90,aecho=0.8:0.7:60|140:0.35|0.25,volume=0.75")
    m = min(len(full), len(muff)); full, muff = full[:m], muff[:m]
    segs = [(starts[i] - a0, starts[i] - a0 + s["dur"], 1.0) for i, s in enumerate(shots) if s.get("out") and starts[i] <= a1]
    e = env_from(segs, m, 0.5)[:, None]
    mus = full * (1 - e) + muff * e
    mus *= np.minimum(1, np.linspace(0, L / 2.0, m))[:, None]          # плавный вход в начале
    tail = int(2.0 * SR); mus[-tail:] *= np.linspace(1, 0, tail)[:, None]
    place(buf, mus, a0, 0.55)
    # 3: предложение — пианино; нарастание к кольцу
    p0, p1 = act_start["proposal"]
    ring_t = starts[[k for k, s in enumerate(shots) if s["src"] == "IMG_2265"][0]]
    pst = max(0.0, 45.0 - (ring_t - p0))                                   # нарастание трека (~45 с) — на кольцо
    pl = load(M("Dreams_Become_Real.mp3"), pst, (act_start["friends"][1] - p0) + 1.0)
    pl = fade(pl, 1.2, 2.5); place(buf, pl, p0 - 0.6, 1.6)
    # 4: друзья — толпа (живой звук) + салют
    # 5: гулянка — трек в бит; на «клубе» — глухо, как из-за стены клуба
    g0, g1 = act_start["party"]
    gl = g1 - g0 + 0.6
    gf = load(M("Movement_Proposition.mp3"), 3.39, gl)
    gm = load(M("Movement_Proposition.mp3"), 3.39, gl, "lowpass=f=380,aecho=0.8:0.8:40|90:0.4|0.3,volume=1.4")
    m = min(len(gf), len(gm)); gf, gm = gf[:m], gm[:m]
    club = [(starts[i] - g0, starts[i] - g0 + s["dur"], 0.85) for i, s in enumerate(shots) if s.get("fx") == "club"]
    e = env_from(club, m, 0.25)[:, None]
    gmus = gf * (1 - e) + gm * e
    gmus = fade(gmus, 0.02, 1.2); place(buf, gmus, g0, 0.75)
    # живой звук кадров
    for i, s in enumerate(shots):
        w = os.path.join(CL, f"s{i:03d}.wav")
        if s.get("nat", 0) > 0 and os.path.exists(w):
            x, _ = sf.read(w, dtype="float32")
            if x.ndim == 1: x = np.stack([x, x], 1)
            place(buf, fade(x, 0.08, 0.15), starts[i], s["nat"])
    # толпа для кадров с дрона (нет звука): берём гул людей из клипов с улицы, тихо и шире
    crowd_src = load(src_path("IMG_2381"), 0.0, 4.0, "highpass=f=200,lowpass=f=4000")
    crowd_src = np.concatenate([crowd_src, load(src_path("IMG_2382"), 0.0, 3.2, "highpass=f=200,lowpass=f=4000")])
    for i, s in enumerate(shots):
        if s.get("crowd") and s["src"].startswith("dji"):
            k = int(s["dur"] * SR); x = np.resize(crowd_src, (k, 2)); place(buf, fade(x, 0.3, 0.3), starts[i], 0.8)
    # звуки переходов
    SF = lambda nme: sf.read(os.path.join(ROOT, f"assets/sfx/{nme}.wav"), dtype="float32")[0]
    for i, s in enumerate(shots):
        if s["tr"] in ("whip", "whipr", "zoom"): place(buf, SF("whoosh"), max(0, starts[i] - 0.12), 0.35)
        if s["tr"] == "white": place(buf, SF("whoosh_down"), max(0, starts[i] - 0.2), 0.3)
    place(buf, SF("riser"), g0 - 1.5, 0.35); place(buf, SF("boom"), g0, 0.6)
    h0 = act_start["home"][0]
    # концовка: плавное затухание
    end = int(total * SR); buf[end - int(2.5 * SR):end] *= np.linspace(1, 0, int(2.5 * SR))[:, None]
    buf = buf[:end]
    wav = os.path.join(WD, "mix.wav"); sf.write(wav, np.clip(buf, -1, 1), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=14", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out], check=True)


def main():
    preview = "--preview" in sys.argv
    shots, starts, total = timeline()
    if "--mix-only" not in sys.argv:
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(6) as ex: list(ex.map(lambda a: prep(*a), enumerate(shots)))
        vid = assemble(shots, starts, preview)
    else: vid = os.path.join(WD, "video.mp4")
    out = os.path.join(ROOT, "output", f"{NAME}{'_preview' if preview else ''}.mp4")
    mix(shots, starts, total, vid, out)
    json.dump([dict(i=i, t=round(starts[i], 2), **s) for i, s in enumerate(shots)], open(os.path.join(WD, "edl.json"), "w"), ensure_ascii=False, indent=0)
    print("ok", out, f"{total:.1f}s", "shots", len(shots))


if __name__ == "__main__":
    main()
