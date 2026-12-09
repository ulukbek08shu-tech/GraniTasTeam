"""
Выразительная озвучка: Piper → WORLD-вокодер (расширение интонации, понижение тона, ударные слова).
  python3 pipeline/expressive_tts.py lines.txt outdir [--voice dmitri] [--range 1.8] [--shift -2.5]
Строки файла: текст фразы; *слово* — ударение (подъём тона + громкость). Опционально в начале "1.05|" — темп (length_scale).
"""
import argparse, os, re, subprocess, json
import numpy as np, soundfile as sf, pyworld as pw, librosa

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
_asr = None


def word_times(wav):
    global _asr
    if _asr is None:
        os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
        from faster_whisper import WhisperModel
        _asr = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", download_root=os.path.join(ROOT, "models"))
    y, _ = librosa.load(wav, sr=16000)
    segs, _ = _asr.transcribe(y, language="ru", word_timestamps=True)
    W = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
    return W, " ".join(s.text.strip() for s in []) if False else " ".join(w[0] for w in W)


def norm(t): return re.sub(r"[^\w]", "", t.lower().replace("ё", "е"))


def expressive(x, sr, emph_ranges, rng, shift, warp):
    x = x.astype(np.float64)
    f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=400, frame_period=5.0)
    f0 = pw.stonemask(x, f0, t, sr)
    sp = pw.cheaptrick(x, f0, t, sr); ap = pw.d4c(x, f0, t, sr)
    v = f0 > 0
    lf = np.log2(np.where(v, f0, 1))
    m = np.median(lf[v])
    # плавный контур фразы: подъём в начале, «дуга», спад к концу (как у рассказчика)
    n = len(f0); pos = np.linspace(0, 1, n)
    arc = 0.35 * np.sin(np.pi * np.clip(pos * 1.1, 0, 1)) - 0.25 * pos  # в октавах*? -> полутоны ниже
    new = m + rng * (lf - m) + shift / 12 + arc * (rng - 1) / 6
    gain = np.ones(n)
    for a, b in emph_ranges:
        k = ((t >= a) & (t <= b)).astype(float)
        k = np.convolve(k, np.hanning(21) / np.hanning(21).sum(), mode="same")
        new += k * (3.2 / 12); gain += k * 0.45
    f0n = np.where(v, 2 ** new, 0)
    if warp != 1.0:  # сдвиг формант (тембр ниже/выше)
        nb = sp.shape[1]; src = np.clip(np.arange(nb) / warp, 0, nb - 1)
        sp = np.stack([np.interp(src, np.arange(nb), row) for row in sp])
    y = pw.synthesize(f0n, sp, ap, sr, frame_period=5.0)
    g = np.interp(np.arange(len(y)) / sr, t, gain)
    return (y * g[: len(y)]).astype(np.float32)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("lines"); ap.add_argument("out")
    ap.add_argument("--voice", default="dmitri"); ap.add_argument("--range", type=float, default=1.8)
    ap.add_argument("--shift", type=float, default=-2.5); ap.add_argument("--warp", type=float, default=0.96)
    ap.add_argument("--noise", type=float, default=0.8); ap.add_argument("--noisew", type=float, default=1.0)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    model = os.path.join(ROOT, f"models/piper/ru_RU-{a.voice}-medium.onnx")
    report = []
    for i, raw in enumerate([l.strip() for l in open(a.lines, encoding="utf-8") if l.strip()]):
        ls = 0.98; opts = set()
        if "|" in raw:
            head, raw = raw.split("|", 1)
            for o in head.split(";"):
                o = o.strip()
                if o.startswith("ls="): ls = float(o[3:])
                elif o.replace(".", "").isdigit(): ls = float(o)
                elif o: opts.add(o)
        emph = [norm(w) for w in re.findall(r"\*([^*]+)\*", raw)]
        text = raw.replace("*", "")
        base = os.path.join(a.out, f"raw_{i}.wav")
        subprocess.run(["python3", "-m", "piper", "-m", model, "--length-scale", str(ls), "--noise-scale", str(a.noise),
                        "--noise-w", str(a.noisew), "--sentence-silence", "0", "-f", base], input=text, text=True, capture_output=True, check=True)
        x, sr = sf.read(base)
        W, heard = word_times(base)
        ranges = []
        for e in emph:
            for w, s, t_ in W:
                if norm(w) == e or (len(e) > 3 and norm(w).startswith(e[:4])): ranges.append((s - 0.03, t_ + 0.03)); break
        y = expressive(x, sr, ranges, a.range, a.shift, a.warp)
        if "whisper" in opts:  # шёпот: убираем тон (чистый шум по огибающей) + немного обычного голоса для разборчивости
            xx = x.astype(np.float64); f0, t = pw.harvest(xx, sr, frame_period=5.0)
            sp = pw.cheaptrick(xx, f0, t, sr); ap = np.ones_like(sp)
            w = pw.synthesize(np.zeros_like(f0), sp * 0.9, ap, sr, frame_period=5.0).astype(np.float32)
            n = min(len(w), len(y)); y = 0.8 * w[:n] / (np.abs(w).max() + 1e-9) + 0.25 * y[:n] / (np.abs(y).max() + 1e-9)
        y = y / (np.abs(y).max() + 1e-9) * (0.6 if "whisper" in opts else 0.9)
        if "breath" in opts:  # короткий вдох перед фразой
            nb = int(0.32 * sr); nz = np.random.default_rng(i).standard_normal(nb).astype(np.float32)
            from scipy.signal import butter, lfilter
            b_, a_ = butter(2, [700 / (sr / 2), 3500 / (sr / 2)], btype="band"); br = lfilter(b_, a_, nz)
            env = np.sin(np.linspace(0, np.pi, nb)) ** 2; br = br / (np.abs(br).max() + 1e-9) * env * 0.07
            y = np.concatenate([br.astype(np.float32), np.zeros(int(0.06 * sr), np.float32), y])
        out = os.path.join(a.out, f"line_{i}.wav"); sf.write(out, y, sr)
        W2, heard2 = word_times(out)
        report.append({"i": i, "text": text, "heard": heard2, "dur": round(len(y) / sr, 2), "emph_found": len(ranges), "emph": emph})
        print(f"{i}: {len(y) / sr:.2f}s | {heard2}", flush=True)
    json.dump(report, open(os.path.join(a.out, "report.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
