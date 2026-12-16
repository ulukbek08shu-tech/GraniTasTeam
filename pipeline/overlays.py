"""Процедурные футажи-переходы (на чёрном фоне, накладываются режимом screen): засвет плёнки, прожиг, блик-анаморф, пыль/боке.
  python3 pipeline/overlays.py  →  assets/overlays/*.mp4 (1080x1920, 30 fps)"""
import numpy as np, subprocess, os
W, H, FPS = 540, 960, 30            # считаем в половине, кодек растягивает в 1080x1920
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "overlays")
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); xx /= W; yy /= H
rng = np.random.default_rng(3)

def write(name, frames):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-vf", "scale=1080:1920:flags=bicubic,gblur=sigma=2,format=yuv420p", "-c:v", "libx264", "-crf", "16", os.path.join(OUT, name + ".mp4")], stdin=subprocess.PIPE)
    for f in frames: p.stdin.write(np.clip(f * 255, 0, 255).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()

def blob(cx, cy, rx, ry): return np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2))
env = lambda t: np.sin(np.pi * np.clip(t, 0, 1)) ** 1.5      # вспыхнуть и погаснуть

def light_leak(n=40, warm=True):
    cols = [np.array([1.0, 0.55, 0.2]), np.array([1.0, 0.25, 0.15]), np.array([1.0, 0.85, 0.5])] if warm else \
           [np.array([0.6, 0.4, 1.0]), np.array([1.0, 0.4, 0.7]), np.array([0.5, 0.8, 1.0])]
    for i in range(n):
        t = i / (n - 1); e = env(t)
        f = np.zeros((H, W, 3), np.float32)
        f += blob(-0.1 + 0.9 * t, 0.3 + 0.1 * np.sin(t * 3), 0.55, 0.45)[..., None] * cols[0] * 1.3
        f += blob(1.1 - 0.7 * t, 0.75, 0.4, 0.5)[..., None] * cols[1] * 0.9
        f += blob(0.5, 0.5 - 0.3 * t, 0.25, 0.2)[..., None] * cols[2] * 0.8 * e
        yield f * e * 0.55

def film_burn(n=36):
    # прожиг: яркое оранжево-белое пятно растёт от края с рваной границей
    noise = rng.random((H // 8, W // 8)).astype(np.float32)
    import cv2
    noise = cv2.resize(cv2.GaussianBlur(noise, (0, 0), 2), (W, H))
    for i in range(n):
        t = i / (n - 1)
        r = np.sqrt((xx - 0.9) ** 2 + ((yy - 0.15) * 0.6) ** 2) + 0.25 * noise
        grow = 0.1 + 0.75 * np.clip(t * 1.4, 0, 1)
        m = np.clip((grow - r) * 4, 0, 1) * env(t) ** 0.6
        core = np.clip((grow - 0.3 - r) * 5, 0, 1)
        f = m[..., None] * np.array([1.0, 0.45, 0.1]) + core[..., None] * np.array([0.0, 0.3, 0.25])
        yield f * 0.7 * (1 - np.clip((t - 0.7) * 3.3, 0, 1))

def flare(n=30):
    # анаморфный блик: горизонтальная синяя полоса + ореол проходят по кадру
    for i in range(n):
        t = i / (n - 1); cx = -0.2 + 1.4 * t; e = env(t)
        streak = np.exp(-((yy - 0.45) / 0.008) ** 2) * np.exp(-((xx - cx) / 0.9) ** 2)
        halo = blob(cx, 0.45, 0.12, 0.07)
        f = streak[..., None] * np.array([0.5, 0.75, 1.0]) * 1.6 + halo[..., None] * np.array([1.0, 0.9, 0.8]) * 1.2
        f += blob(cx, 0.45, 0.6, 0.35)[..., None] * np.array([0.25, 0.3, 0.5]) * 0.6
        yield f * e

def bokeh(n=60):
    pts = rng.random((26, 5)).astype(np.float32)
    for i in range(n):
        t = i / (n - 1); f = np.zeros((H, W, 3), np.float32)
        for x, y, r, c, s in pts:
            cx, cy = x, (y - 0.15 * t * (0.5 + s)) % 1.0; rr = 0.02 + 0.05 * r
            d = np.sqrt(((xx - cx) * W / H) ** 2 + (yy - cy) ** 2)
            disc = np.clip((rr - d) / 0.004, 0, 1) * (0.25 + 0.15 * s)
            col = np.array([1.0, 0.8, 0.45]) if c > 0.35 else np.array([1.0, 0.55, 0.6])
            f += disc[..., None] * col
        yield f * env(t) ** 0.4

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    write("leak_warm", light_leak()); write("leak_cool", light_leak(warm=False))
    write("burn", film_burn()); write("flare", flare()); write("bokeh", bokeh())
    print("ok")
