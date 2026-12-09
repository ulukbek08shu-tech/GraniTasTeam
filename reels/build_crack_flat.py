"""
Мультик в стиле «Москва с нуля» про трещину: python3 reels/build_crack_flat.py [--preview]
Фон — затемнённые реальные кадры работ, поверх — плоские герои/кухня/механика трещины (remotion/src/CrackFlat.tsx);
сцены «three» и «work» — реальные кадры почти без затемнения. Голос — assets/vo/crack_story_plain.
"""
import argparse, json, os, subprocess, sys
import soundfile as sf
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "reels"))
from build_crack_cartoon import VO, SFX as SFX_OLD
TEXTS = ["Ты нашёл столешницу из камня — в два раза дешевле, чем везде.", "Мастер поставил её за один день. Ты счастлив.", "Через месяц…",
         "Тонкая трещина, прямо возле мойки.", "Мастер не берёт трубку.", "Ты разбираешься… и узнаёшь три вещи.",
         "Первая. Шкафы стояли криво — плиту ломал её собственный вес.", "Вторая. Острые углы выреза под мойку. Трещина начинается именно там.",
         "Третья. Шов — в самом нагруженном месте.", "Хорошая столешница — это не только камень. Это работа.", "Мы в Таразе проверяем всё это ещё на замере.",
         "Пришли фото своей кухни в директ — подскажем бесплатно."]
PLAN = [("hook", 0, [("9872", 0.0)]), ("install", 1, [("1876", 0.8)]), ("month", 2, [("9876", 0.0)]), ("crack", 3, [("9876", 1.5)]),
        ("phone", 4, [("9876", 2.4)]), ("three", 5, [("8392", 0.3)]), ("cabinets", 6, [("1887", 2.4)]), ("corners", 7, [("file:assets/clips/sink_light_long.mp4", 0.0)]),
        ("seam", 8, [("8063", 0.3)]), ("work", 9, [("1744", 0.5), ("8079", 0.8), ("8576", 0.5)]), ("measure", 10, [("9892", 0.5)]), ("end", 11, [("9872", 0.5)])]
SFX = [x for x in SFX_OLD if x[0] not in ("crack", "corners", "cabinets", "seam")] + [
    ("crack", 0.45, "crack", 0.8), ("crack", 0.5, "boom", 0.45), ("cabinets", 2.6, "crack", 0.6), ("corners", 1.6, "crack", 0.6), ("corners", 2.9, "ding", 0.35),
    ("seam", 0.75, "boom", 0.6), ("seam", 0.85, "crack", 0.6)]


def prep(src, out, ss, t):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(ss), "-i", src, "-t", f"{t:.2f}", "-vf",
                    "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,tpad=stop_mode=clone:stop_duration=4,format=yuv420p",
                    "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", out], check=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--music", default=os.path.join(ROOT, "assets/music/feel.mp3")); ap.add_argument("--preview", action="store_true"); a = ap.parse_args()
    name = "reel_crack_flat"; pub = os.path.join(ROOT, "remotion/public/jobs", name); wd = os.path.join(ROOT, "work", name)
    os.makedirs(pub, exist_ok=True); os.makedirs(wd, exist_ok=True)
    d = [sf.info(os.path.join(ROOT, VO % i)).duration for i in range(12)]
    scenes, t, voice = [], 0.0, []
    for k, (key, li, srcs) in enumerate(PLAN):
        dur = d[li] + 0.3 + (0.05 if k == 0 else 0) + (1.3 if key == "end" else 0)
        voice.append((li, t + (0.05 if k == 0 else 0) + (0.1 if key == "end" else 0)))
        bgs = []
        for j, (sid, ss) in enumerate(srcs):
            src = os.path.join(ROOT, sid[5:]) if sid.startswith("file:") else os.path.join(ROOT, "input/drive", f"IMG_{sid}.MOV")
            out = f"{key}_{j}.mp4"; bgs.append(out)
            if not os.path.exists(os.path.join(pub, out)): prep(src, os.path.join(pub, out), ss, dur / len(srcs) + 0.6)
        scenes.append({"key": key, "dur": round(dur, 3), "bg": bgs, "text": TEXTS[li]}); t += dur
    total = sum(s["dur"] for s in scenes)
    props = {"dir": f"jobs/{name}", "fps": 30, "durationInFrames": round(total * 30), "color": "#D9131C", "scenes": scenes}
    pp = os.path.join(wd, "props.json"); json.dump(props, open(pp, "w"), ensure_ascii=False)
    vid = os.path.join(wd, "video.mp4")
    subprocess.run(["npx", "remotion", "render", "src/index.ts", "CrackFlat", vid, f"--props={pp}", "--muted", "--browser-executable=/opt/pw-browsers/chromium",
                    "--concurrency=4", "--codec=h264", "--crf=17", "--log=error"] + (["--scale=0.5"] if a.preview else []), cwd=os.path.join(ROOT, "remotion"), check=True)
    starts = {}; acc = 0.0
    for s in scenes: starts[s["key"]] = acc; acc += s["dur"]
    ins = ["-i", vid, "-t", f"{total:.3f}", "-i", a.music]
    fl = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.28,afade=t=out:st={total - 1.3:.3f}:d=1.3[m]"]; mix = ["[m]"]; n = 2
    for i, (li, st) in enumerate(voice):
        ins += ["-i", os.path.join(ROOT, VO % li)]; ms = int(st * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-18dB:ratio=3:attack=5:release=80:makeup=3,adelay={ms}|{ms}[v{i}]")
        mix.append(f"[v{i}]"); n += 1
    for k, (key, off, nm, v) in enumerate(SFX):
        ins += ["-i", os.path.join(ROOT, f"assets/sfx/{nm}.wav")]; ms = int((starts[key] + off) * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={v},adelay={ms}|{ms}[x{k}]"); mix.append(f"[x{k}]"); n += 1
    fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    sc = os.path.join(wd, "mix.ffscript"); open(sc, "w").write(";\n".join(fl))
    out = os.path.join(ROOT, "output", f"{name}{'_preview' if a.preview else ''}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", sc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], check=True)
    print("ok", out, f"{total:.1f}s")


if __name__ == "__main__":
    main()
