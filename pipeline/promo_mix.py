"""Сведение звука для промо-ролика Promo: музыка в бит + звуки на события. 
python3 pipeline/promo_mix.py work/promo_ny_video.mp4 music.mp3 START_SEC output/out.mp4 [beat] [clips]"""
import subprocess, sys
video, music, mstart, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
B = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5108; n = int(sys.argv[6]) if len(sys.argv) > 6 else 6
fps = 30; introF = round(4 * B * fps); ps = 2 * introF; clipF = 3 * B * fps
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True).stdout)
cs = [round(ps + i * clipF) / fps for i in range(n)]; end = round(ps + n * clipF) / fps
ev = [("sleigh", 0.0, 0.45), ("sparkle", 0.35, 0.3), ("whoosh", introF / fps - 0.2, 0.5), ("boom", introF / fps + 0.03, 0.75), ("sparkle", introF / fps + 0.08, 0.5)]
ev += [("pop_high", t + 0.1, 0.3) for t in cs] + [("swipe", t - 0.05, 0.18) for t in cs]
ev += [("whoosh", end - 0.2, 0.5), ("ding", end + 0.5, 0.35), ("sparkle", end + 0.6, 0.4), ("sleigh", end + 2.2, 0.3)]
ins = ["-i", video, "-ss", str(mstart), "-t", str(dur), "-i", music]
fl = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.85,afade=t=in:d=0.05,afade=t=out:st={dur - 1.4:.2f}:d=1.4[m]"]; mix = ["[m]"]
for k, (nm, t, v) in enumerate(ev):
    ins += ["-i", f"assets/sfx/{nm}.wav"]; ms = int(max(0, t) * 1000)
    fl.append(f"[{k + 2}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{k}]"); mix.append(f"[s{k}]")
fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
open("work/promo_mix.ffscript", "w").write(";\n".join(fl))
subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", "work/promo_mix.ffscript", "-map", "0:v", "-map", "[a]",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], check=True)
print("ok", out)
