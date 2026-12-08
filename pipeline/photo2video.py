"""
Фото → видео с 2.5D-параллаксом (карта глубины Depth Anything V2) и движением камеры.
  python3 pipeline/photo2video.py in.jpg out.mp4 --dur 1.8 --pan 0.6 0.4 --zoom 1.0 1.1 --y 0.5 --parallax 0.035
--pan: центр окна 9:16 по горизонтали (доля ширины фото) в начале и в конце; --zoom: приближение окна.
"""
import argparse, subprocess
import numpy as np, cv2, onnxruntime as ort, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def depth_map(img):
    s = ort.InferenceSession(os.path.join(ROOT, "models/vision/depth_anything_v2_s.onnx"), providers=["CPUExecutionProvider"])
    h, w = img.shape[:2]; k = 518 / min(h, w)
    nh, nw = int(round(h * k / 14)) * 14, int(round(w * k / 14)) * 14
    x = cv2.resize(cv2.cvtColor(img, cv2.COLOR_BGR2RGB), (nw, nh), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
    d = s.run(None, {"pixel_values": x})[0][0]
    d = cv2.resize(d, (w, h), interpolation=cv2.INTER_CUBIC)
    d = (d - np.percentile(d, 2)) / (np.percentile(d, 98) - np.percentile(d, 2) + 1e-6)
    return cv2.GaussianBlur(np.clip(d, 0, 1), (0, 0), 3).astype(np.float32)  # 1 = близко


def enhance(img):
    img = cv2.fastNlMeansDenoisingColored(img, None, 3, 3, 7, 21)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB); l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(8, 8)).apply(l)
    img = cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)
    # мягкий баланс белого (серый мир, 50%)
    m = img.reshape(-1, 3).mean(0); g = m.mean()
    img = np.clip(img * (1 + 0.5 * (g / m - 1)), 0, 255).astype(np.uint8)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp"); ap.add_argument("out"); ap.add_argument("--dur", type=float, default=1.8)
    ap.add_argument("--pan", type=float, nargs=2, default=[0.5, 0.5]); ap.add_argument("--zoom", type=float, nargs=2, default=[1.0, 1.1])
    ap.add_argument("--y", type=float, default=0.5); ap.add_argument("--parallax", type=float, default=0.035)
    ap.add_argument("--w", type=int, default=1080); ap.add_argument("--h", type=int, default=1920); ap.add_argument("--fps", type=int, default=30)
    a = ap.parse_args()
    src = enhance(cv2.imread(a.inp))
    H, W = src.shape[:2]
    dep = depth_map(src)
    n = int(round(a.dur * a.fps))
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{a.w}x{a.h}", "-r", str(a.fps), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", a.out], stdin=subprocess.PIPE)
    uu, vv = np.meshgrid(np.arange(a.w, dtype=np.float32), np.arange(a.h, dtype=np.float32))
    for i in range(n):
        t = i / max(1, n - 1); e = t * t * (3 - 2 * t)  # плавный старт/стоп
        z = a.zoom[0] + (a.zoom[1] - a.zoom[0]) * e
        wh = H / z; ww = wh * a.w / a.h
        if ww > W: ww = W; wh = ww * a.h / a.w
        cx = (a.pan[0] + (a.pan[1] - a.pan[0]) * e) * W; cy = a.y * H
        cx = min(max(cx, ww / 2), W - ww / 2); cy = min(max(cy, wh / 2), H - wh / 2)
        x = cx - ww / 2 + uu * (ww / a.w); y = cy - wh / 2 + vv * (wh / a.h)
        d = cv2.remap(dep, x, y, cv2.INTER_LINEAR)
        # параллакс: ближние планы сдвигаются сильнее по ходу движения камеры + лёгкий «наезд» по глубине
        p = e - 0.5
        dirx = -1 if a.pan[1] < a.pan[0] else 1
        x2 = x - (d - 0.5) * a.parallax * W * p * dirx - (x - cx) * (d - 0.5) * a.parallax * 1.2 * p
        y2 = y - (y - cy) * (d - 0.5) * a.parallax * 1.2 * p
        fr = cv2.remap(src, x2, y2, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        bl = cv2.GaussianBlur(fr, (0, 0), 1.4); fr = cv2.addWeighted(fr, 1.55, bl, -0.55, 0)  # резкость после апскейла
        enc.stdin.write(fr.tobytes())
    enc.stdin.close(); enc.wait(); print("ok", a.out)


if __name__ == "__main__":
    main()
