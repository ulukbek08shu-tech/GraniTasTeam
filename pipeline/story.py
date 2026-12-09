"""
Reels-история из клипов по сценарию reels/*.json (композиция Story):
  python3 pipeline/story.py reels/monolith.json [--music path.mp3] [--preview]
"""
import argparse, json, os, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def prep(src, inp, dur, out, tmp):
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(src): return
    trf = tmp + ".trf"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(inp), "-t", str(dur), "-i", src, "-vf", f"vidstabdetect=shakiness=6:accuracy=12:result={trf}", "-f", "null", "-"], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(inp), "-t", str(dur), "-i", src, "-vf",
                    f"vidstabtransform=input={trf}:smoothing=18:zoom=4,scale=1080:1920:flags=lanczos,fps=30,format=yuv420p",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-c:a", "aac", "-b:a", "192k", out], check=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("cfg"); ap.add_argument("--music"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--mix-only", action="store_true"); a = ap.parse_args()
    c = json.load(open(a.cfg, encoding="utf-8")); name = c["name"]; B = c["beat"]; fps = 30
    pub = os.path.join(ROOT, "remotion/public/jobs", name); os.makedirs(pub, exist_ok=True)
    wd = os.path.join(ROOT, "work", name); os.makedirs(wd, exist_ok=True)
    shots = c["shots"] + [{**c["end"], "nat": 0}]
    jobs = []
    for i, s in enumerate(shots if not a.mix_only else []):
        dur = s["beats"] * B + 0.3
        if s.get("file"):  # готовый клип (например, фото → видео): только обрезка
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s.get("in", 0)), "-t", str(dur), "-i", os.path.join(ROOT, s["file"]),
                            "-vf", "scale=1080:1920,fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "16", "-an", os.path.join(pub, f"c{i}.mp4")], check=True)
            continue
        src = os.path.join(ROOT, "input/drive", f"IMG_{s['id']}.MOV")
        jobs.append(subprocess.Popen([sys.executable, "-c", f"import sys;sys.path.insert(0,{os.path.dirname(__file__)!r});import story;story.prep({src!r},{s['in']},{dur},{os.path.join(pub, f'c{i}.mp4')!r},{os.path.join(wd, f'c{i}')!r})"]))
        if len(jobs) >= 4: [j.wait() for j in jobs]; jobs = []
    [j.wait() for j in jobs]
    total_beats = sum(s["beats"] for s in shots)
    props = {"dir": f"jobs/{name}", "fps": fps, "durationInFrames": round(total_beats * B * fps), "beat": B, "color": c["color"], "grade": c["grade"],
             "title": c["title"], "loop": c.get("loop", False), "shots": [{"src": f"c{i}.mp4", "beats": s["beats"], "head": s.get("head"), "small": s.get("small"), "punch": s.get("punch", False),
             "flash": s.get("flash", False), "fx": s.get("fx", []), "textY": s.get("textY")} for i, s in enumerate(c["shots"])],
             "end": {**{k: c["end"][k] for k in ("line1", "big", "line2", "cta", "handle")}, "bg": f"c{len(c['shots'])}.mp4", "beats": c["end"]["beats"]}}
    pp = os.path.join(wd, "props.json"); json.dump(props, open(pp, "w"), ensure_ascii=False)
    vid = os.path.join(wd, "video.mp4")
    cmd = ["npx", "remotion", "render", "src/index.ts", "Story", vid, f"--props={pp}", "--muted", "--browser-executable=/opt/pw-browsers/chromium",
           "--concurrency=4", "--codec=h264", "--crf=17", "--log=error"] + (["--scale=0.5"] if a.preview else [])
    if not a.mix_only: subprocess.run(cmd, cwd=os.path.join(ROOT, "remotion"), check=True)
    # ---- звук
    dur = total_beats * B; music = a.music or c["music"]["file"]
    t = 0.0; nat = []; ducks = []; drop = None
    for i, s in enumerate(c["shots"]):
        d = s["beats"] * B
        if s.get("nat", 0) > 0 and not s.get("file"): nat.append((i, t, d, s["nat"]))
        if s.get("duck"): ducks.append((t, t + d))
        if s.get("drop"): drop = t
        t += d
    base = c.get("musicVol", 0.8)
    vol = str(base) if not ducks else "if(" + "+".join(f"between(t,{a0:.3f},{b0:.3f})" for a0, b0 in ducks) + f",0.3,{base})"
    ins = ["-i", vid, "-ss", str(c["music"]["start"]), "-t", f"{dur:.3f}", "-i", music]
    fl = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume='{vol}':eval=frame,afade=t=out:st={dur - 1.3:.3f}:d=1.3[m]"]; mix = ["[m]"]; n = 2
    for i, t0, d, v in nat:
        ins += ["-i", os.path.join(pub, f"c{i}.mp4")]
        fl.append(f"[{n}:a]atrim=0:{d:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.03,"
                  f"afade=t=out:st={d - 0.05:.3f}:d=0.05,volume={v},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[n{i}]"); mix.append(f"[n{i}]"); n += 1
    # голос за кадром: обработка (срез низа, присутствие, компрессия) и раскладка по времени
    for k, v in enumerate(c.get("voice", [])):
        ins += ["-i", os.path.join(ROOT, v["file"])]; ms = int(v["start"] * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,equalizer=f=3200:t=q:w=1.2:g=3,"
                  f"equalizer=f=220:t=q:w=1:g=1.5,acompressor=threshold=-18dB:ratio=3:attack=5:release=80:makeup=3,volume={c.get('voiceVol', 1.0)},adelay={ms}|{ms}[v{k}]")
        mix.append(f"[v{k}]"); n += 1
    sfx = [("whoosh", 0.0, 0.4)]
    if drop is not None: sfx += [("riser", drop - 1.5, 0.35), ("boom", drop, 0.8)]
    t = 0.0
    for s in c["shots"]:
        for nm, off, v in s.get("sfx", []): sfx.append((nm, t + off, v))
        if s.get("head") and t > 0: sfx.append(("pop", t + 0.03, 0.22))
        t += s["beats"] * B
    sfx.append(("whoosh", t - 0.15, 0.4))
    for k, (nm, tt, v) in enumerate(sfx):
        ins += ["-i", os.path.join(ROOT, f"assets/sfx/{nm}.wav")]; ms = int(max(0, tt) * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={v},adelay={ms}|{ms}[x{k}]"); mix.append(f"[x{k}]"); n += 1
    fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    sc = os.path.join(wd, "mix.ffscript"); open(sc, "w").write(";\n".join(fl))
    out = os.path.join(ROOT, "output", f"{name}{'_preview' if a.preview else ''}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", sc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac",
                    "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], check=True)
    print("ok", out, f"{dur:.2f}s")


if __name__ == "__main__":
    main()
