"""
(Также используется build_crack_flat.py.)
Мультфильм «Ты сэкономил на столешнице…»: python3 reels/build_crack_cartoon.py [--music feel.mp3] [--preview]
Фон — кадры работ в мультяшном стиле (pipeline/toonify.py), герои и схемы — remotion/src/CrackCartoon.tsx, голос — assets/vo/crack_story_plain.
"""
import argparse, json, os, subprocess, sys
import soundfile as sf

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
VO = "assets/vo/crack_story_plain/line_%d.wav"
# сцена: (ключ, строка голоса, [(источник, старт)])
PLAN = [("hook", 0, [("9872", 0.0)]), ("install", 1, [("1876", 0.8)]), ("month", 2, [("9876", 0.0)]), ("crack", 3, [("9876", 1.5)]),
        ("phone", 4, [("9876", 2.4)]), ("three", 5, [("8392", 0.3)]), ("cabinets", 6, [("1887", 2.4)]), ("corners", 7, [("file:assets/clips/sink_light_long.mp4", 0.0)]),
        ("seam", 8, [("8063", 0.3)]), ("work", 9, [("1744", 0.5), ("8079", 0.8), ("8576", 0.5)]), ("measure", 10, [("9892", 0.5)]), ("end", 11, [("9872", 0.5)])]
# звуки по сценам: (ключ, смещение от начала сцены, звук, громкость)
SFX = [("hook", 0.2, "pop_high", 0.4), ("hook", 0.25, "ding", 0.3), ("install", 0.05, "whoosh", 0.4)] + [("install", 0.3 + 0.27 * k, "pop_low", 0.35) for k in range(9)] + [
    ("month", 0.1, "swipe", 0.3), ("month", 0.5, "swipe", 0.3), ("month", 0.9, "swipe", 0.3), ("crack", 0.27, "crack", 0.8), ("crack", 0.3, "boom", 0.45),
    ("phone", 0.0, "ringback", 0.35), ("three", 0.1, "pop", 0.35), ("three", 0.3, "pop", 0.3), ("three", 0.5, "pop", 0.3), ("cabinets", 1.15, "crack", 0.6),
    ("corners", 0.5, "crack", 0.55), ("seam", 0.75, "boom", 0.6), ("seam", 0.9, "crack", 0.6), ("work", 0.05, "whoosh", 0.4), ("measure", 0.3, "swipe", 0.3),
    ("end", 0.1, "whoosh", 0.4), ("end", 0.5, "ding", 0.3)]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--music", default=os.path.join(ROOT, "assets/music/feel.mp3")); ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    name = "reel_crack_cartoon"; pub = os.path.join(ROOT, "remotion/public/jobs", name); wd = os.path.join(ROOT, "work", name)
    os.makedirs(pub, exist_ok=True); os.makedirs(wd, exist_ok=True)
    d = [sf.info(os.path.join(ROOT, VO % i)).duration for i in range(12)]
    scenes, jobs, t, voice = [], [], 0.0, []
    for k, (key, li, srcs) in enumerate(PLAN):
        dur = d[li] + 0.3 + (0.05 if k == 0 else 0) + (1.3 if key == "end" else 0)
        voice.append((li, t + (0.05 if k == 0 else 0) + (0.1 if key == "end" else 0)))
        bgs = []
        for j, (sid, ss) in enumerate(srcs):
            src = os.path.join(ROOT, sid[5:]) if sid.startswith("file:") else os.path.join(ROOT, "input/drive", f"IMG_{sid}.MOV")
            out = f"{key}_{j}.mp4"; bgs.append(out)
            if not os.path.exists(os.path.join(pub, out)):
                jobs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "pipeline/toonify.py"), src, os.path.join(pub, out), "--ss", str(ss), "--t", f"{dur / len(srcs) + 0.6:.2f}", "--colors", "12"]))
            if len(jobs) >= 4: [x.wait() for x in jobs]; jobs = []
        scenes.append({"key": key, "dur": round(dur, 3), "bg": bgs}); t += dur
    [x.wait() for x in jobs]
    total = sum(s["dur"] for s in scenes)
    props = {"dir": f"jobs/{name}", "fps": 30, "durationInFrames": round(total * 30), "color": "#D9131C", "scenes": scenes,
             "title": {"pre": "ты нашёл", "preRight": "столешницу", "text": "В 2 РАЗА ДЕШЕВЛЕ", "serif": "чем везде"}}
    pp = os.path.join(wd, "props.json"); json.dump(props, open(pp, "w"), ensure_ascii=False)
    vid = os.path.join(wd, "video.mp4")
    subprocess.run(["npx", "remotion", "render", "src/index.ts", "CrackCartoon", vid, f"--props={pp}", "--muted", "--browser-executable=/opt/pw-browsers/chromium",
                    "--concurrency=4", "--codec=h264", "--crf=17", "--log=error"] + (["--scale=0.5"] if a.preview else []), cwd=os.path.join(ROOT, "remotion"), check=True)
    # звук: голос (лёгкая обработка) + музыка под голосом + эффекты
    starts = {}; acc = 0.0
    for s in scenes: starts[s["key"]] = acc; acc += s["dur"]
    ins = ["-i", vid, "-t", f"{total:.3f}", "-i", a.music]
    fl = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.28,afade=t=out:st={total - 1.3:.3f}:d=1.3[m]"]; mix = ["[m]"]; n = 2
    for i, (li, st) in enumerate(voice):
        ins += ["-i", os.path.join(ROOT, VO % li)]; ms = int(st * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,equalizer=f=3200:t=q:w=1.2:g=2.5,"
                  f"acompressor=threshold=-18dB:ratio=3:attack=5:release=80:makeup=3,adelay={ms}|{ms}[v{i}]"); mix.append(f"[v{i}]"); n += 1
    for k, (key, off, nm, v) in enumerate(SFX):
        ins += ["-i", os.path.join(ROOT, f"assets/sfx/{nm}.wav")]; ms = int((starts[key] + off) * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={v},adelay={ms}|{ms}[x{k}]"); mix.append(f"[x{k}]"); n += 1
    fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    sc = os.path.join(wd, "mix.ffscript"); open(sc, "w").write(";\n".join(fl))
    out = os.path.join(ROOT, "output", f"{name}{'_preview' if a.preview else ''}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", sc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
                    "-shortest", "-movflags", "+faststart", out], check=True)
    print("ok", out, f"{total:.1f}s")


if __name__ == "__main__":
    main()
