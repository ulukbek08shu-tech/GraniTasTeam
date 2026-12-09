"""
Видео → «мультик»: сглаживание, плоские цвета (общая палитра на весь клип — без мерцания), чёрные контуры.
  python3 pipeline/toonify.py in.mp4 out.mp4 [--ss 0.4] [--t 4] [--colors 10]
"""
import argparse, subprocess
import numpy as np, cv2


def toon_frame(fr, pal, edge_w=1):
    sm = cv2.bilateralFilter(fr, 9, 60, 60)
    sm = cv2.bilateralFilter(sm, 9, 60, 60)
    # плоские цвета: ближайший цвет палитры (в Lab)
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    d = ((lab[:, None, :] - pal[None, :, :]) ** 2).sum(-1)
    q = pal[d.argmin(1)].reshape(sm.shape).astype(np.uint8)
    q = cv2.cvtColor(q, cv2.COLOR_LAB2BGR)
    q = cv2.medianBlur(q, 5)
    # контуры
    g = cv2.cvtColor(cv2.bilateralFilter(sm, 9, 80, 80), cv2.COLOR_BGR2GRAY)
    g = cv2.GaussianBlur(g, (0, 0), 1.6)
    e = cv2.Canny(g, 35, 95)
    # убираем мелкий «мусор»: оставляем только длинные линии
    n, lab_, st, _ = cv2.connectedComponentsWithStats(e, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= 28
    e = (keep[lab_] * 255).astype(np.uint8)
    e = cv2.dilate(e, np.ones((2, 2), np.uint8))
    out = q.copy(); out[e > 0] = (out[e > 0] * 0.12).astype(np.uint8)
    # чуть насыщеннее, «мультяшнее»
    hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.35, 0, 255); hsv[..., 2] = np.clip(hsv[..., 2] * 1.05, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("inp"); ap.add_argument("out")
    ap.add_argument("--ss", type=float, default=0); ap.add_argument("--t", type=float, default=4); ap.add_argument("--colors", type=int, default=10)
    a = ap.parse_args()
    W, H, w, h = 1080, 1920, 432, 768
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(a.ss), "-i", a.inp, "-t", str(a.t), "-vf", f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps=30,tpad=stop_mode=clone:stop_duration=4",
                            "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", a.out], stdin=subprocess.PIPE)
    pal = None
    while True:
        buf = dec.stdout.read(w * h * 3)
        if len(buf) < w * h * 3: break
        fr = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        if pal is None:  # палитра по первому кадру
            px = cv2.cvtColor(cv2.bilateralFilter(fr, 9, 60, 60), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
            _, _, pal = cv2.kmeans(px[::7], a.colors, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3, cv2.KMEANS_PP_CENTERS)
        t = toon_frame(fr, pal)
        enc.stdin.write(cv2.resize(t, (W, H), interpolation=cv2.INTER_CUBIC).tobytes())
    enc.stdin.close(); enc.wait(); dec.wait(); print("ok", a.out)


if __name__ == "__main__":
    main()
