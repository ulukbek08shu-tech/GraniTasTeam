"""
Фэшн-ролик «Шерлок»: начало — модная съёмка образа, потом — мероприятие.
  python3 reels/build_sherlock.py [--preview]
Исходники: input/sherlock/IMG_*.mov (4K, iPhone). Музыка: Spy Glass (начало), Funkorama (мероприятие) — Kevin MacLeod, CC BY 4.0.
"""
import json, os, subprocess, sys, glob
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
NAME = "sherlock"; FPS = 30
PUB = os.path.join(ROOT, "remotion/public/jobs", NAME); WD = os.path.join(ROOT, "work", NAME)
B1, M1 = 0.5341, ("assets/music/Industrial_Cinematic.mp3", 13.166)  # бит и старт (сильная доля) музыки начала
B2, M2 = 0.6037, ("assets/music/Funkorama.mp3", 8.963)      # музыка мероприятия

# --- начало: фэшн-съёмка образа (ч/б + золотая лупа)
INTRO = [
    dict(id=2119, at=0.0, beats=2, top="ДЕЛО № 221B"),
    dict(id=2142, at=0.4, beats=1, punch=True),
    dict(id=2184, at=0.0, beats=1, punch=True),
    dict(id=2142, at=2.0, beats=1, punch=True),
    dict(id=2122, at=0.0, beats=2, ramp="fs", whip=1),
    dict(split=[(2184, 1.5), (2143, 2.5), (2113, 2.2)], beats=2),
    dict(id=2113, at=1.7, beats=2, freeze=0.55, label="LOOK 01 · ЛУПА", whip=-1),
    dict(id=2121, at=0.8, beats=7, behind=dict(text="SHERLOCK", sub="ЮНЫЙ ДЕТЕКТИВ", y=0.215), flash=True, bumps=True),
    dict(id=2185, at=1.0, beats=2, ramp="fs", whip=1),
    dict(id=2180, at=0.2, beats=2, freeze=0.55, label="LOOK 02 · ТРУБКА"),
    dict(id=2117, at=4.2, beats=1, punch=True),
    dict(id=2143, at=3.0, beats=1, punch=True),
    dict(id=2184, at=3.2, beats=1, punch=True),
    dict(id=2116, at=2.0, beats=1, punch=True),
    dict(id=2180, at=5.6, beats=4, ramp="sf", center="ЭЛЕМЕНТАРНО", centerSub="ФЭШН-ИСТОРИЯ", whip=-1),
]
# --- мероприятие: цвет, в бит
EVENT = [
    dict(id=2150, at=0.0, beats=3, poster=dict(small="дело № 221B · часть 2", big="МЕРОПРИЯТИЕ"), punch=True, nat=0.25),
    dict(id=2127, at=0.4, beats=3, poster=dict(line="Лондон Шерлока"), nat=0.2),
    dict(id=2141, at=0.0, beats=2, punch=True, nat=0.2),
    dict(id=2136, at=0.3, beats=2, nat=0.2),
    dict(id=2153, at=1.4, beats=3, poster=dict(line="гости у стенда"), nat=0.25),
    dict(id=2165, at=0.3, beats=3, nat=0.25),
    dict(id=2169, at=0.4, beats=2, poster=dict(line="герои книг"), punch=True, nat=0.2),
    dict(id=2171, at=1.6, beats=2, nat=0.2),
    dict(id=2172, at=0.8, beats=2, nat=0.2),
    dict(id=2170, at=0.4, beats=2, nat=0.2),
    dict(id=2145, at=0.0, beats=3, nat=0.25),
    dict(id=2137, at=0.3, beats=3, nat=0.25),
    dict(id=2117, at=3.5, beats=5, freeze=1.2, stamp=dict(big="ДЕЛО ЗАКРЫТО", small="CASE CLOSED", at=1.5), nat=0.0),
]


def src_of(i): return glob.glob(os.path.join(ROOT, f"input/sherlock/IMG_{i}.*"))[0]


def prep(i, s, intro):
    k = 1.35 if s.get("ramp") else s.get("rate", 1)
    need = s["beats"] * (B1 if intro else B2) * k + 0.4
    out = os.path.join(PUB, f"c_{s['id']}_{s['at']}_{need:.2f}_{int(intro)}.mp4")
    if os.path.exists(out): return out
    trf = out.replace(".mp4", ".trf")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["at"]), "-t", f"{need:.3f}", "-i", src_of(s["id"]), "-vf",
                    f"scale=1080:-2,vidstabdetect=shakiness=6:accuracy=12:result={trf}", "-f", "null", "-"], check=True)
    grade = ("colorhold=color=0xD8B030:similarity=0.18:blend=0.12,eq=contrast=1.28:brightness=-0.05:gamma=0.9" if intro
             else "eq=saturation=1.12:contrast=1.04,colorbalance=rs=0.03:bs=-0.03")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["at"]), "-t", f"{need:.3f}", "-i", src_of(s["id"]), "-vf",
                    f"scale=1080:-2,vidstabtransform=input={trf}:smoothing=20:zoom=5,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,"
                    f"{grade},fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-c:a", "aac", "-b:a", "192k", out], check=True)
    return out


def matte(clip, out):
    """альфа-видео героя (MODNet) для текста «за героем»"""
    if os.path.exists(out): return
    import cv2, onnxruntime as ort
    mod = ort.InferenceSession(os.path.join(ROOT, "models/vision/modnet.onnx"), providers=["CPUExecutionProvider"])
    nm = mod.get_inputs()[0].name
    cap = cv2.VideoCapture(clip); W, H = int(cap.get(3)), int(cap.get(4))
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", "30", "-i", "-",
                          "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "28", "-deadline", "good", "-cpu-used", "4",
                          "-row-mt", "1", "-auto-alt-ref", "0", out], stdin=subprocess.PIPE)
    prev = None
    while True:
        ok, fr = cap.read()
        if not ok: break
        x = cv2.resize(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB), (288, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        m = mod.run(None, {nm: ((x - 0.5) / 0.5).transpose(2, 0, 1)[None]})[0][0, 0]
        m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
        m = np.clip((m - 0.08) / 0.84, 0, 1)
        if prev is not None: m = 0.6 * m + 0.4 * prev   # сглаживание мерцания
        prev = m
        p.stdin.write(np.dstack([cv2.cvtColor(fr, cv2.COLOR_BGR2RGB), (m * 255).astype(np.uint8)]).tobytes())
    p.stdin.close(); p.wait()


def main():
    preview = "--preview" in sys.argv; nomusic = "--no-music" in sys.argv; mixonly = "--mix-only" in sys.argv or nomusic
    os.makedirs(PUB, exist_ok=True); os.makedirs(WD, exist_ok=True)
    shots = []; t = 0.0; i = 0; sfx = []; nat = []
    from concurrent.futures import ThreadPoolExecutor
    plan = [(s, True) for s in INTRO] + [(s, False) for s in EVENT]
    def prep_any(a):
        i, (s, intro) = a
        if s.get("split"):
            return [prep(i, dict(id=x, at=y, beats=s["beats"]), intro) for x, y in s["split"]]
        return prep(i, s, intro)
    with ThreadPoolExecutor(4) as ex: files = list(ex.map(prep_any, enumerate(plan)))
    files = [f if isinstance(f, list) else f for f in files]
    intro_end = None
    for i, (s, intro) in enumerate(plan):
        B = B1 if intro else B2
        d = s["beats"] * B
        if not intro and intro_end is None: intro_end = round(t * FPS)
        fl = files[i]
        sh = dict(src=os.path.basename(fl[0] if isinstance(fl, list) else fl), startF=round(t * FPS), durF=round((t + d) * FPS) - round(t * FPS), part="intro" if intro else "event")
        if isinstance(fl, list): sh["srcs"] = [os.path.basename(x) for x in fl]; sfx += [("swipe", t + j * d / 3 * 0.75, 0.35) for j in range(3)]
        for k in ("rate", "flash", "punch", "top", "center", "centerSub", "poster", "ramp"):
            if s.get(k) is not None: sh[k] = s[k]
        if intro and s.get("punch"): sh["shakeIn"] = True; sfx.append(("pop_low", t, 0.25))
        if s.get("bumps"): sh["bumps"] = B * FPS
        if s.get("whip"):
            sh["whipIn"] = s["whip"]
            if shots: shots[-1]["whipOut"] = s["whip"]
            sfx.append(("whoosh", t - 0.2, 0.5))
        if s.get("ramp") == "fs": sfx.append(("whoosh_down", t + d * 0.4, 0.3))
        if s.get("freeze") is not None:
            sh["freezeAt"] = round(s["freeze"] * FPS); sh["freezeLabel"] = s.get("label")
            sfx.append(("shutter", t + s["freeze"], 0.9))
        if s.get("stamp"):
            st = s["stamp"]; sh["stamp"] = dict(big=st["big"], small=st["small"], at=round(st["at"] * FPS))
            sfx += [("boom", t + st["at"] + 5 / FPS, 0.7), ("pop_low", t + st["at"] + 5 / FPS, 0.5)]
        if s.get("behind"):
            fg = os.path.basename(fl).replace(".mp4", "_fg.webm"); matte(fl, os.path.join(PUB, fg))
            sh["behind"] = {**s["behind"], "fg": fg}; sfx += [("boom", t + 2 / FPS, 0.55), ("typing", t + 14 / FPS, 0.35)]
        if s.get("top"): sfx.append(("typing", t + 4 / FPS, 0.4))
        if s.get("center"): sfx += [("whoosh_down", t + 2 / FPS, 0.35), ("typing", t + 12 / FPS, 0.3)]
        if s.get("flash"): sfx.append(("shutter", t, 0.7))
        if s.get("punch") and t > 0: sfx.append(("whoosh", t - 0.12, 0.28))
        if s.get("poster", {}).get("big"): sfx.append(("pop", t + 0.03, 0.3))
        elif s.get("poster"): sfx.append(("pop_high", t + 0.15, 0.22))
        if s.get("nat", 0) > 0: nat.append((i, t, d, s["nat"]))
        shots.append(sh); t += d
    total = t; t_split = intro_end / FPS
    props = dict(dir=f"jobs/{NAME}", fps=FPS, durationInFrames=round(total * FPS), introEnd=intro_end, shots=shots)
    pp = os.path.join(WD, "props.json"); json.dump(props, open(pp, "w"), ensure_ascii=False, indent=1)
    vid = os.path.join(WD, "video.mp4")
    if not mixonly: subprocess.run(["npx", "remotion", "render", "src/index.ts", "Fashion", vid, f"--props={pp}", "--muted", "--browser-executable=/opt/pw-browsers/chromium",
                    "--concurrency=4", "--codec=h264", "--crf=17", "--log=error"] + (["--scale=0.5"] if preview else []), cwd=os.path.join(ROOT, "remotion"), check=True)
    # ---- звук
    sfx += [("riser", t_split - 1.4, 0.3), ("boom", t_split, 0.6), ("whoosh", t_split - 0.2, 0.45)]
    ins = ["-i", vid,
           "-ss", str(M1[1]), "-t", f"{t_split + 0.4:.3f}", "-i", os.path.join(ROOT, M1[0]),
           "-ss", str(M2[1]), "-t", f"{total - t_split:.3f}", "-i", os.path.join(ROOT, M2[0])]
    fl = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={0 if nomusic else 0.95},afade=t=out:st={t_split - 0.25:.3f}:d=0.6[m1]",
          f"[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={0 if nomusic else 0.8},afade=t=in:d=0.05,afade=t=out:st={total - t_split - 1.5:.3f}:d=1.5,"
          f"adelay={int(t_split * 1000)}|{int(t_split * 1000)}[m2]"]
    mix = ["[m1]", "[m2]"]; n = 3
    for i, t0, d, v in nat:
        ins += ["-i", files[i]]
        fl.append(f"[{n}:a]atrim=0:{d:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.04,"
                  f"afade=t=out:st={d - 0.06:.3f}:d=0.06,volume={v},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[n{i}]"); mix.append(f"[n{i}]"); n += 1
    for k, (nm, tt, v) in enumerate(sfx):
        ins += ["-i", os.path.join(ROOT, f"assets/sfx/{nm}.wav")]; ms = int(max(0, tt) * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={v},adelay={ms}|{ms}[x{k}]"); mix.append(f"[x{k}]"); n += 1
    fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=longest,atrim=0:{total:.3f},loudnorm=I={-20 if nomusic else -14}:TP=-1.5:LRA=11,aresample=48000[a]")
    sc = os.path.join(WD, "mix.ffscript"); open(sc, "w").write(";\n".join(fl))
    out = os.path.join(ROOT, "output", f"{NAME}{'_preview' if preview else ''}{'_no_music' if nomusic else ''}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", sc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac",
                    "-b:a", "256k", "-movflags", "+faststart", out], check=True)
    print("ok", out, f"{total:.1f}s", "split", round(t_split, 2))


if __name__ == "__main__":
    main()
