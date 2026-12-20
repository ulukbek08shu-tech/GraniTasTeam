"""
B-roll (вставки процесса) и киношные переходы.
  python3 pipeline/broll.py add NAME path/to/clip.mov [--as saw]   # импорт + анализ
Функции для montage.py: resolve_broll(...) — подбирает точки входа/выхода под матч-кат и маску.
"""
import argparse, json, os, re, subprocess, sys
import numpy as np, cv2

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
AW = 160  # ширина кадра для анализа


def _desc(img):
    """Описание формы кадра: размытая карта краёв + яркость (для матч-ката)."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    h = int(round(g.shape[0] * AW / g.shape[1]))
    g = cv2.resize(g, (AW, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    e = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    e = cv2.GaussianBlur(e, (0, 0), 3)
    lum = cv2.GaussianBlur(g, (0, 0), 6)
    f = np.dstack([e / (e.mean() + 1e-6), (lum - lum.mean()) / (lum.std() + 1e-6) * 0.5])
    return f


def _occlusion(img):
    """Насколько кадр перекрыт (тёмный/плоский предмет у объектива): 0..1"""
    g = cv2.cvtColor(cv2.resize(img, (AW, int(img.shape[0] * AW / img.shape[1]))), cv2.COLOR_BGR2GRAY).astype(np.float32)
    dark = (g < 40).mean()
    flat = 1 - min(1, cv2.Laplacian(g, cv2.CV_32F).var() / 150)
    return float(max(dark, flat * 0.9))


def _centroid(img):
    g = cv2.cvtColor(cv2.resize(img, (AW, int(img.shape[0] * AW / img.shape[1]))), cv2.COLOR_BGR2GRAY).astype(np.float32)
    e = cv2.GaussianBlur(cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)), (0, 0), 4)
    ys, xs = np.mgrid[0:e.shape[0], 0:e.shape[1]]
    s = e.sum() + 1e-6
    return [float((xs * e).sum() / s / e.shape[1]), float((ys * e).sum() / s / e.shape[0])]


def cmd_add(a):
    name = a.name; src = os.path.abspath(a.clip)
    alias = a.alias or re.sub(r"\W+", "_", os.path.splitext(os.path.basename(src))[0]).strip("_").lower()
    pub = os.path.join(ROOT, "remotion/public/jobs", name, "broll"); os.makedirs(pub, exist_ok=True)
    wd = os.path.join(ROOT, "work", name, "broll"); os.makedirs(wd, exist_ok=True)
    out = os.path.join(pub, alias + ".mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-vf", "scale='if(gt(iw,ih),-2,min(1080,iw))':'if(gt(iw,ih),min(1080,ih),-2)',fps=30,format=yuv420p",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-g", "1", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out], check=True)
    cap = cv2.VideoCapture(out); fps = cap.get(cv2.CAP_PROP_FPS)
    occ, cen, descs = [], [], []
    while True:
        ok, fr = cap.read()
        if not ok: break
        occ.append(round(_occlusion(fr), 3)); cen.append([round(v, 3) for v in _centroid(fr)])
        descs.append(_desc(fr).astype(np.float16))
    cap.release()
    np.save(os.path.join(wd, alias + "_desc.npy"), np.stack(descs))
    has_audio = bool(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", out],
                                    capture_output=True, text=True).stdout.strip())
    info = {"file": f"broll/{alias}.mp4", "fps": fps, "frames": len(occ), "dur": len(occ) / fps, "occ": occ, "cen": cen, "audio": has_audio}
    json.dump(info, open(os.path.join(wd, alias + ".json"), "w"))
    peaks = [i for i in range(1, len(occ) - 1) if occ[i] > 0.75 and occ[i] >= occ[i - 1] and occ[i] >= occ[i + 1]]
    print(f"[broll] {alias}: {info['dur']:.1f}s, перекрытий объектива: {len(peaks)} {[round(p / fps, 2) for p in peaks[:6]]} -> broll/{alias}.mp4")


def _load(name, alias):
    wd = os.path.join(ROOT, "work", name, "broll")
    return json.load(open(os.path.join(wd, alias + ".json"))), np.load(os.path.join(wd, alias + "_desc.npy")).astype(np.float32)


def best_match(a_img, desc, lo, hi):
    """Кадр B (в диапазоне lo..hi), который по форме совпадает с кадром A; и сдвиг для точного совпадения."""
    da = _desc(a_img)
    best = (-1, lo, 0.0, 0.0)
    for i in range(lo, hi):
        db = desc[i]
        if db.shape != da.shape: db = cv2.resize(db, (da.shape[1], da.shape[0]))
        (dx, dy), resp = cv2.phaseCorrelate(np.ascontiguousarray(da[..., 0]), np.ascontiguousarray(db[..., 0]))
        # совпадение после сдвига: корреляция краёв и яркости
        M = np.float32([[1, 0, -dx], [0, 1, -dy]])
        sh = cv2.warpAffine(db, M, (da.shape[1], da.shape[0]), borderMode=cv2.BORDER_REFLECT)
        sim = float(np.corrcoef(da[..., 0].ravel(), sh[..., 0].ravel())[0, 1] * 0.7 + np.corrcoef(da[..., 1].ravel(), sh[..., 1].ravel())[0, 1] * 0.3)
        pen = 0.002 * (abs(dx) + abs(dy))  # предпочитаем небольшой сдвиг
        if sim - pen > best[0]: best = (sim - pen, i, dx / da.shape[1], dy / da.shape[0])
    return best


def frame_at(video, t):
    cap = cv2.VideoCapture(video); cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000); ok, fr = cap.read(); cap.release()
    return fr if ok else None


def _face(video, t):
    """Центр и ширина лица (доли кадра) на кадре t — для кружка со спикером."""
    img = frame_at(video, t)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    det = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    f = det.detectMultiScale(g, 1.1, 5, minSize=(g.shape[1] // 10, g.shape[1] // 10))
    if len(f) == 0:
        return [0.5, 0.38, 0.35]
    x, y, w, h = max(f, key=lambda r: r[2] * r[3])
    H, W = g.shape
    return [round((x + w / 2) / W, 4), round((y + h / 2) / H, 4), round(w / W, 4)]


def resolve_broll(name, items, words_at, has_fg):
    """items из creative.json -> готовые к рендеру вставки (точки входа, сдвиги, маски)."""
    out = []
    cut = os.path.join(ROOT, "work", name, "cut.mp4")
    for it in items:
        alias = os.path.splitext(os.path.basename(it["src"]))[0]
        info, desc = _load(name, alias)
        fps = info["fps"]; occ = info["occ"]
        start = words_at(it["at"]); dur = float(it.get("duration", 3))
        tin, tout = it.get("tin", "cut"), it.get("tout", "cut")
        need = int(dur * fps)
        x = {"src": info["file"], "start": start, "duration": dur, "tin": tin, "tout": tout,
             "jlead": float(it.get("jlead", 0.5)), "ltail": float(it.get("ltail", 0.6)), "vol": float(it.get("vol", 0.5)),
             "audio": info["audio"], "align": [0, 0], "maskIn": None, "maskOut": None}
        inp = it.get("in", "auto")
        if tin == "match" and inp == "auto":
            a = frame_at(cut, max(0, start - 1 / 30))
            sc, i, dx, dy = best_match(a, desc, 0, max(1, info["frames"] - need))
            inp = i / fps; x["align"] = [round(dx, 4), round(dy, 4)]; x["matchScore"] = round(sc, 3)
            # слабое совпадение по контурам -> совмещаем центр лица с центром главного объекта B
            face = None
            sp = os.path.join(ROOT, "work", name, "scene.json")
            if os.path.exists(sp):
                fr = json.load(open(sp))["frames"]; fa = fr[min(len(fr) - 1, int(start * 30))]["f"]
                if fa: face = [fa[0] + fa[2] / 2, fa[1] + fa[3] / 2]
            if sc < 0.35 and face:
                cb = info["cen"][i]; x["align"] = [round(cb[0] - face[0], 4), round(cb[1] - face[1], 4)]; x["matchBy"] = "centroid"
        elif tin == "mask":
            # начать с момента, когда объектив закрыт, — сцена «открывается» из-за предмета
            cands = [k for k in range(0, max(1, info["frames"] - need)) if occ[k] > 0.75]
            if inp == "auto" and cands:
                inp = max(cands[:int(fps * 3)] or cands, key=lambda k: occ[k]) / fps; x["maskIn"] = "occlusion"
            elif inp != "auto" and occ[min(len(occ) - 1, int(float(inp) * fps))] > 0.75:
                x["maskIn"] = "occlusion"
            else:
                inp = 0.0 if inp == "auto" else inp; x["maskIn"] = "person" if has_fg else "whip"
        elif inp == "auto":
            inp = 0.0
        x["in"] = float(inp)
        if tin == "pip":   # кружок со спикером: B-roll на весь экран, спикер в круге; лицо ищем на кадре начала
            x["pos"] = it.get("pos", "tl"); x["label"] = it.get("label")
            x["face"] = it.get("face") or _face(cut, start)
        if tout == "mask":
            lo = int((x["in"] + dur * 0.6) * fps); hi = min(info["frames"] - 1, int((x["in"] + dur + 1.5) * fps))
            cands = [k for k in range(lo, hi) if occ[k] > 0.75]
            if cands:
                k = max(cands, key=lambda k: occ[k]); x["duration"] = dur = (k - x["in"] * fps) / fps; x["maskOut"] = "occlusion"
            else:
                x["maskOut"] = "person" if has_fg else "whip"
        out.append(x)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); s = ap.add_subparsers(dest="c", required=True)
    p = s.add_parser("add"); p.add_argument("name"); p.add_argument("clip"); p.add_argument("--as", dest="alias")
    a = ap.parse_args()
    if a.c == "add": cmd_add(a)
