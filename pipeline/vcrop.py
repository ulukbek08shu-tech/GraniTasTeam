"""Горизонтальный (4K) клип → вертикальный 1080x1920 с плавным наездом/отъездом и панорамой (субпиксельно, без дрожи zoompan).
  python3 pipeline/vcrop.py IN OUT --ss 0.5 --dur 3 --c0 0.70,0.55 --c1 0.62,0.45 --z0 2.2 --z1 1.0 [--ease inout|out|lin] [--grade warm]
  c0/c1 — центр кадра в долях исходника (x,y) в начале/конце; z — увеличение относительно полного вертикального выреза по высоте.
"""
import argparse, subprocess, json
import numpy as np, cv2

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("out")
ap.add_argument("--ss", type=float, default=0); ap.add_argument("--dur", type=float, default=3)
ap.add_argument("--c0", default="0.5,0.5"); ap.add_argument("--c1", default=None)
ap.add_argument("--z0", type=float, default=1.0); ap.add_argument("--z1", type=float, default=None)
ap.add_argument("--ease", default="inout"); ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--speed", type=float, default=1.0, help="скорость исходника (0.5 — замедление)")
a = ap.parse_args()
W, H = 1080, 1920
info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                                  "-of", "json", a.src], capture_output=True, text=True).stdout)["streams"][0]
iw, ih = info["width"], info["height"]
c0 = [float(v) for v in a.c0.split(",")]; c1 = [float(v) for v in (a.c1 or a.c0).split(",")]
z1 = a.z1 if a.z1 is not None else a.z0
n = int(round(a.dur * a.fps))
srcdur = a.dur * a.speed + 0.2
rd = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(a.ss), "-t", str(srcdur), "-i", a.src,
                       "-vf", f"setpts=PTS/{a.speed},fps={a.fps}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
wr = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(a.fps), "-i", "-",
                       "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-shortest",
                       "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-g", "1", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", a.out],
                      stdin=subprocess.PIPE)


def ease(u):
    if a.ease == "lin": return u
    if a.ease == "out": return 1 - (1 - u) ** 3
    return u * u * (3 - 2 * u)


fsz = iw * ih * 3; last = None
for i in range(n):
    buf = rd.stdout.read(fsz)
    if len(buf) == fsz:
        last = np.frombuffer(buf, np.uint8).reshape(ih, iw, 3)
    fr = last
    u = ease(i / max(1, n - 1))
    z = z0 = a.z0 * (z1 / a.z0) ** u          # геометрическая интерполяция — равномерная скорость зума
    cx = (c0[0] + (c1[0] - c0[0]) * u) * iw; cy = (c0[1] + (c1[1] - c0[1]) * u) * ih
    ch = ih / z; cw = ch * W / H                       # размер выреза в пикселях исходника
    cx = min(max(cx, cw / 2), iw - cw / 2); cy = min(max(cy, ch / 2), ih - ch / 2)
    s = H / ch
    M = np.float32([[s, 0, W / 2 - cx * s], [0, s, H / 2 - cy * s]])
    out = cv2.warpAffine(fr, M, (W, H), flags=cv2.INTER_LANCZOS4 if s > 1 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
    wr.stdin.write(out.tobytes())
wr.stdin.close(); wr.wait(); rd.kill()
print("done", a.out, n, "frames")
