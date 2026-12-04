"""
Анализ сцены для «встроенных» субтитров.
  python3 pipeline/scene.py NAME [--format vertical]
Читает work/NAME/cut.mp4, пишет:
  work/NAME/scene.json           — по кадрам: лицо, верх головы, рамка человека, трекинг камеры; палитра
  remotion/public/jobs/NAME/fg.webm  — человек с альфа-каналом (для эффекта «текст за человеком»)
  work/NAME/busy.npz             — карты «занятости» кадра (для выбора пустого места)
"""
import argparse, json, os, subprocess, sys
import numpy as np, cv2, onnxruntime as ort

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FORMATS = {"vertical": (1080, 1920), "horizontal": (1920, 1080), "square": (1080, 1080)}


def visible_rect(sw, sh, W, H, fx=0.5, fy=0.38):
    """Какая часть исходника видна после кадрирования cover (в пикселях исходника)."""
    k = max(W / sw, H / sh)
    vw, vh = W / k, H / k
    x0 = (sw - vw) * fx; y0 = (sh - vh) * min(1, max(0, fy))
    return [x0, y0, vw, vh]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("name"); ap.add_argument("--format", default=None)
    ap.add_argument("--no-fg", action="store_true"); a = ap.parse_args()
    d = os.path.join(ROOT, "work", a.name)
    cut = os.path.join(d, "cut.mp4")
    cr_path = os.path.join(d, "creative.json")
    cr = json.load(open(cr_path, encoding="utf-8")) if os.path.exists(cr_path) else {}
    fmt = a.format or cr.get("format", "vertical")
    W, H = FORMATS[fmt]
    cutinfo = json.load(open(os.path.join(d, "cut.json"), encoding="utf-8"))
    cuts = cutinfo.get("cuts", [])
    cap = cv2.VideoCapture(cut)
    fps = cap.get(cv2.CAP_PROP_FPS); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    sw, sh = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    z = cr.get("zoom", {})
    vis = visible_rect(sw, sh, W, H, z.get("focusX", 0.5), z.get("focusY", 0.38))

    # модели
    mod = ort.InferenceSession(os.path.join(ROOT, "models/vision/modnet.onnx"), providers=["CPUExecutionProvider"])
    mname = mod.get_inputs()[0].name
    mw, mh = (288, 512) if sh > sw else (512, 288) if sw > sh else (384, 384)
    face = cv2.FaceDetectorYN.create(os.path.join(ROOT, "models/vision/yunet.onnx"), "", (320, 320), 0.7, 0.3, 50)
    aw = 480; ah = int(round(sh * aw / sw / 2) * 2)  # размер для анализа
    face.setInputSize((aw, ah))

    # выход альфа-видео человека
    pub = os.path.join(ROOT, "remotion/public/jobs", a.name); os.makedirs(pub, exist_ok=True)
    fg_proc = None
    if not a.no_fg:
        fg_proc = subprocess.Popen(
            ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{sw}x{sh}", "-r", str(fps), "-i", "-",
             "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "30", "-deadline", "realtime", "-cpu-used", "8",
             "-row-mt", "1", "-auto-alt-ref", "0", os.path.join(pub, "fg.webm")], stdin=subprocess.PIPE)

    frames = []; prev_gray = None; prev_bg = None
    T = np.eye(3)  # накопленное преобразование: координаты кадра 0 -> кадр t (внутри одного куска)
    cut_frames = set(int(round(c * fps)) for c in cuts)
    busy_acc = np.zeros((ah // 4, aw // 4), np.float32); person_acc = np.zeros_like(busy_acc); cnt = 0
    busy_series = []
    pal_samples = []
    i = 0
    while True:
        ok, fr = cap.read()
        if not ok: break
        small = cv2.resize(fr, (aw, ah), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        # --- маска человека
        x = cv2.resize(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB), (mw, mh), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        x = ((x - 0.5) / 0.5).transpose(2, 0, 1)[None]
        m = mod.run(None, {mname: x})[0][0, 0]
        m_small = cv2.resize(m, (aw, ah))
        if fg_proc:
            mf = cv2.resize(m, (sw, sh), interpolation=cv2.INTER_LINEAR)
            mf = np.clip((mf - 0.05) / 0.9, 0, 1)
            rgba = np.dstack([cv2.cvtColor(fr, cv2.COLOR_BGR2RGB), (mf * 255).astype(np.uint8)])
            fg_proc.stdin.write(rgba.tobytes())
        # --- лицо
        _, fs = face.detect(small)
        fbox = None
        if fs is not None and len(fs):
            f = max(fs, key=lambda r: r[2] * r[3])
            fbox = [float(f[0] / aw), float(f[1] / ah), float(f[2] / aw), float(f[3] / ah)]
        # --- рамка человека
        ys, xs = np.where(m_small > 0.5)
        pbox = [float(xs.min() / aw), float(ys.min() / ah), float((xs.max() - xs.min()) / aw), float((ys.max() - ys.min()) / ah)] if len(xs) > 50 else None
        head_top = None
        if pbox: head_top = pbox[1]
        if fbox:
            ht = fbox[1] - fbox[3] * 0.45
            head_top = min(head_top, ht) if head_top is not None else ht
        # --- трекинг камеры по фону
        if prev_gray is not None and i not in cut_frames:
            bgmask = ((m_small < 0.2) & (prev_bg)).astype(np.uint8) * 255
            pts = cv2.goodFeaturesToTrack(prev_gray, 300, 0.01, 8, mask=bgmask)
            M = None
            if pts is not None and len(pts) >= 12:
                nxt, st, _ = cv2.calcOpticalFlowPyrLK(prev_gray, gray, pts, None, winSize=(21, 21), maxLevel=3)
                good = st.ravel() == 1
                if good.sum() >= 10:
                    M, inl = cv2.estimateAffinePartial2D(pts[good], nxt[good], method=cv2.RANSAC, ransacReprojThreshold=2.0)
            if M is not None:
                # нормированные координаты (0..1 по ширине/высоте анализа)
                S = np.diag([aw, ah, 1.0]); Si = np.linalg.inv(S)
                D = Si @ np.vstack([M, [0, 0, 1]]) @ S
                T = D @ T
        elif i in cut_frames:
            T = np.eye(3)
        prev_gray = gray; prev_bg = m_small < 0.2
        # --- занятость: края + человек
        edges = cv2.Canny(gray, 60, 160).astype(np.float32) / 255
        b = cv2.resize(cv2.GaussianBlur(edges, (0, 0), 6), (aw // 4, ah // 4))
        p = cv2.resize(m_small, (aw // 4, ah // 4))
        if i % 3 == 0:
            busy_series.append(np.round(b * 255).astype(np.uint8));
        busy_acc += b; person_acc += p; cnt += 1
        if i % 15 == 0: pal_samples.append(cv2.resize(small, (64, int(64 * ah / aw))).reshape(-1, 3))
        frames.append({"f": fbox, "h": head_top, "p": pbox, "T": [round(float(v), 5) for v in (T[0, 0], T[0, 1], T[0, 2], T[1, 0], T[1, 1], T[1, 2])]})
        i += 1
        if i % 150 == 0: print(f"  scene {i}/{n}", file=sys.stderr)
    cap.release()
    # сглаживание траектории камеры внутри каждого куска (убирает дрожание оценки, движение остаётся)
    bounds = [0] + sorted(f for f in cut_frames if 0 < f < len(frames)) + [len(frames)]
    for b0, b1 in zip(bounds, bounds[1:]):
        if b1 - b0 < 3: continue
        arr = np.array([frames[k]["T"] for k in range(b0, b1)])
        k = np.exp(-0.5 * (np.arange(-6, 7) / 2.0) ** 2); k /= k.sum()
        pad = np.pad(arr, ((6, 6), (0, 0)), mode="edge")
        sm = np.stack([np.convolve(pad[:, j], k, mode="valid") for j in range(6)], 1)
        for idx, k2 in enumerate(range(b0, b1)): frames[k2]["T"] = [round(float(v), 5) for v in sm[idx]]
    if fg_proc: fg_proc.stdin.close(); fg_proc.wait()
    # палитра кадра (k-means)
    px = np.vstack(pal_samples).astype(np.float32)
    _, lab, cen = cv2.kmeans(px, 6, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(lab.ravel(), minlength=6)
    palette = [{"rgb": [int(c[2]), int(c[1]), int(c[0])], "share": round(float(k / counts.sum()), 3)} for c, k in sorted(zip(cen, counts), key=lambda t: -t[1])]
    np.savez_compressed(os.path.join(d, "busy.npz"), busy=np.stack(busy_series), step=3,
                        busy_mean=busy_acc / max(cnt, 1), person_mean=person_acc / max(cnt, 1))
    json.dump({"fps": fps, "w": sw, "h": sh, "format": fmt, "visible": [vis[0] / sw, vis[1] / sh, vis[2] / sw, vis[3] / sh],
               "palette": palette, "frames": frames, "hasFg": os.path.exists(os.path.join(pub, "fg.webm"))},
              open(os.path.join(d, "scene.json"), "w"), separators=(",", ":"))
    print(f"[scene] {a.name}: {len(frames)} кадров, лицо найдено в {sum(1 for f in frames if f['f'])}, палитра {[p['rgb'] for p in palette[:3]]}")


if __name__ == "__main__":
    main()
