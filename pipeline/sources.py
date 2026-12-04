"""
Анализ всех исходников в папке: python3 pipeline/sources.py input/drive [--no-asr]
Пишет work/_sources/report.json и раскадровки work/_sources/sheets/*.jpg
"""
import argparse, glob, json, os, re, subprocess, sys
import numpy as np, cv2

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path], capture_output=True, text=True)
    p = json.loads(r.stdout); v = next((s for s in p["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in p["streams"] if s["codec_type"] == "audio"), None)
    rot = 0
    for sd in (v or {}).get("side_data_list", []) or []:
        if "rotation" in sd: rot = int(sd["rotation"])
    w, h = int(v["width"]), int(v["height"])
    if abs(rot) in (90, 270): w, h = h, w
    n, d = v.get("avg_frame_rate", "30/1").split("/")
    return {"dur": round(float(p["format"]["duration"]), 2), "w": w, "h": h, "fps": round(float(n) / float(d), 1) if float(d) else 0,
            "codec": v["codec_name"], "audio": a is not None, "created": p["format"].get("tags", {}).get("creation_time", "")}


def visual(path, face_det, sheet_path, n_samples=24):
    cap = cv2.VideoCapture(path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    idx = np.linspace(0, total - 1, n_samples).astype(int)
    faces, bright, sharp, occ, thumbs = [], [], [], [], []
    prev = None; motion = []
    for k, i in enumerate(idx):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(i)); ok, fr = cap.read()
        if not ok: continue
        sm = cv2.resize(fr, (320, int(320 * fr.shape[0] / fr.shape[1])))
        g = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY)
        face_det.setInputSize((sm.shape[1], sm.shape[0])); _, fs = face_det.detect(sm)
        big = [f for f in (fs if fs is not None else []) if f[2] * f[3] > 0.01 * sm.shape[0] * sm.shape[1]]
        faces.append(len(big) > 0)
        bright.append(float(g.mean())); sharp.append(float(cv2.Laplacian(g, cv2.CV_32F).var()))
        occ.append(float((g < 35).mean()))
        if prev is not None and prev.shape == g.shape:
            flow = cv2.calcOpticalFlowFarneback(prev, g, None, 0.5, 2, 15, 2, 5, 1.2, 0)
            motion.append(float(np.median(np.linalg.norm(flow, axis=2))))
        prev = g
        if k % 4 == 0: thumbs.append(cv2.resize(fr, (180, int(180 * fr.shape[0] / fr.shape[1]))))
    cap.release()
    if thumbs:
        hmax = max(t.shape[0] for t in thumbs)
        thumbs = [cv2.copyMakeBorder(t, 0, hmax - t.shape[0], 0, 4, cv2.BORDER_CONSTANT) for t in thumbs]
        cv2.imwrite(sheet_path, np.hstack(thumbs), [cv2.IMWRITE_JPEG_QUALITY, 80])
    return {"face_ratio": round(float(np.mean(faces)), 2) if faces else 0, "brightness": round(float(np.mean(bright)), 1),
            "sharpness": round(float(np.median(sharp)), 1), "motion": round(float(np.median(motion)), 2) if motion else 0,
            "dark_frames": int(sum(o > 0.6 for o in occ))}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("folder"); ap.add_argument("--no-asr", action="store_true"); a = ap.parse_args()
    out = os.path.join(ROOT, "work/_sources"); os.makedirs(os.path.join(out, "sheets"), exist_ok=True)
    rp = os.path.join(out, "report.json")
    report = json.load(open(rp)) if os.path.exists(rp) else {}
    face = cv2.FaceDetectorYN.create(os.path.join(ROOT, "models/vision/yunet.onnx"), "", (320, 320), 0.7, 0.3, 50)
    model = None
    files = sorted(glob.glob(os.path.join(a.folder, "*.MOV")) + glob.glob(os.path.join(a.folder, "*.mov")) + glob.glob(os.path.join(a.folder, "*.mp4")))
    for f in files:
        name = os.path.splitext(os.path.basename(f))[0]
        if name in report and "speech" in report[name]: continue
        r = probe(f); r.update(visual(f, face, os.path.join(out, "sheets", name + ".jpg")))
        if r["audio"] and not a.no_asr:
            wav = os.path.join(out, name + ".wav")
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", f, "-vn", "-ac", "1", "-ar", "16000", wav], check=True)
            if model is None:
                from faster_whisper import WhisperModel
                model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=os.cpu_count(), download_root=os.path.join(ROOT, "models"))
            import soundfile as sf
            pcm, _ = sf.read(wav, dtype="float32")
            segs, info = model.transcribe(pcm, language="ru", vad_filter=True, condition_on_previous_text=False)
            segs = list(segs)
            HALL = re.compile(r"продолжение следует|субтитры|редактор субтитров|спасибо за просмотр|подписывайтесь", re.I)
            good = [s for s in segs if s.no_speech_prob < 0.6 and not HALL.search(s.text)]
            text = " ".join(s.text.strip() for s in good)
            speech_t = min(r["dur"], sum(min(s.end, r["dur"]) - s.start for s in good))
            rms = np.sqrt(np.mean(pcm ** 2)) if len(pcm) else 0
            r.update({"speech": round(speech_t / max(r["dur"], 0.1), 2), "text": text, "loud_db": round(float(20 * np.log10(rms + 1e-9)), 1)})
            os.remove(wav)
        else:
            r.update({"speech": 0, "text": "", "loud_db": None})
        report[name] = r
        print(f"{name}: {r['dur']}s {r['w']}x{r['h']}@{r['fps']} лицо={r['face_ratio']} речь={r['speech']} движ={r['motion']} | {r['text'][:90]}", flush=True)
        json.dump(report, open(rp, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
