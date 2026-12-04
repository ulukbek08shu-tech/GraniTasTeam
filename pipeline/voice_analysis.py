"""Анализ голоса: python3 pipeline/voice_analysis.py NAME  (нужен work/NAME/words.json от transcribe)"""
import json, os, re, sys, subprocess
import numpy as np, librosa

ROOT = os.path.join(os.path.dirname(__file__), "..")
name = sys.argv[1]
d = os.path.join(ROOT, "work", name)
data = json.load(open(os.path.join(d, "words.json"), encoding="utf-8"))
W = data["words"]; src = data["source"]

y, sr = librosa.load(os.path.join(d, "audio16k.wav"), sr=16000)
VOW = re.compile(r"[аеёиоуыэюяaeiouy]", re.I)

# --- темп
speech = [(w["start"], w["end"]) for w in W]
gaps = np.array([W[i + 1]["start"] - W[i]["end"] for i in range(len(W) - 1)])
syl = sum(len(VOW.findall(w["text"])) for w in W)
total = W[-1]["end"] - W[0]["start"]
pauses = gaps[gaps > 0.25]
voiced_time = total - pauses.sum()
out = {}
out["Длительность речи, с"] = round(total, 1)
out["Слов в минуту (с паузами)"] = round(len(W) / total * 60)
out["Слогов в секунду (без пауз)"] = round(syl / voiced_time, 2)
out["Пауз > 0.25 с"] = int(len(pauses))
out["Средняя пауза, с"] = round(float(pauses.mean()), 2) if len(pauses) else 0
out["Медиана паузы, с"] = round(float(np.median(pauses)), 2) if len(pauses) else 0
out["Самая длинная пауза, с"] = round(float(pauses.max()), 2) if len(pauses) else 0
out["Разброс пауз (CV)"] = round(float(pauses.std() / pauses.mean()), 2) if len(pauses) else 0
# фразы
ph, cur = [], [W[0]]
for i in range(1, len(W)):
    if W[i]["start"] - W[i - 1]["end"] > 0.25: ph.append(cur); cur = []
    cur.append(W[i])
ph.append(cur)
out["Средняя фраза, слов"] = round(np.mean([len(p) for p in ph]), 1)

# --- высота тона
f0, vflag, vprob = librosa.pyin(y, fmin=60, fmax=450, sr=sr, frame_length=1024, hop_length=160)
f0v = f0[~np.isnan(f0)]
semis = 12 * np.log2(f0v / np.median(f0v))
out["Высота голоса: медиана, Гц"] = round(float(np.median(f0v)))
out["Диапазон (5–95%), Гц"] = f"{np.percentile(f0v, 5):.0f}–{np.percentile(f0v, 95):.0f}"
out["Интонационный размах, полутонов"] = round(float(np.percentile(semis, 95) - np.percentile(semis, 5)), 1)
# мелодика по фразам: подъём/спад в конце
ends = []
t_f0 = np.arange(len(f0)) * 160 / sr
for p in ph:
    s, e = p[0]["start"], p[-1]["end"]
    m = (t_f0 >= s) & (t_f0 <= e) & ~np.isnan(f0)
    if m.sum() < 20: continue
    seg = f0[m]; k = max(5, len(seg) // 4)
    ends.append(12 * np.log2(np.median(seg[-k:]) / np.median(seg[:k])))
ends = np.array(ends)
out["Фразы с понижением в конце, %"] = round(100 * float((ends < -1).mean()))
out["Фразы с повышением в конце, %"] = round(100 * float((ends > 1).mean()))
out["Разброс мелодики между фразами (std, полутонов)"] = round(float(ends.std()), 2)

# --- громкость и тембр
rms = librosa.feature.rms(y=y, frame_length=800, hop_length=160)[0]
db = 20 * np.log10(rms + 1e-9)
t_r = np.arange(len(rms)) * 160 / sr
inside = np.zeros_like(rms, bool)
for s, e in speech: inside |= (t_r >= s) & (t_r <= e)
out["Динамика голоса (p95-p10), дБ"] = round(float(np.percentile(db[inside], 95) - np.percentile(db[inside], 10)), 1)
gap_db = db[~inside]
out["Уровень в паузах относительно голоса, дБ"] = round(float(np.median(gap_db) - np.median(db[inside])), 1)
cent = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=160)[0]
out["Спектральный центроид (яркость), Гц"] = round(float(np.median(cent[inside[: len(cent)]])))
flat = librosa.feature.spectral_flatness(y=y, hop_length=160)[0]
out["Спектральная плоскость в паузах"] = round(float(np.median(flat[~inside[: len(flat)]])), 3)

r = subprocess.run(["ffmpeg", "-hide_banner", "-i", src, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
r = r.split("Summary:")[-1]; m = re.search(r"I:\s+(-?[\d.]+) LUFS", r); m2 = re.search(r"LRA:\s+([\d.]+) LU", r)
out["Громкость, LUFS"] = float(m[1]) if m else None
out["LRA, LU"] = float(m2[1]) if m2 else None

# --- чистота речи
probs = np.array([w["p"] for w in W])
out["Уверенность распознавания (средняя)"] = round(float(probs.mean()), 3)
fillers = [w["text"] for w in W if re.sub(r"\W", "", w["text"].lower()) in {"э", "ээ", "эм", "мм", "ну", "короче", "типа", "вот"}]
out["Слова-паразиты"] = len(fillers)

json.dump(out, open(os.path.join(d, "voice.json"), "w"), ensure_ascii=False, indent=1)
for k, v in out.items(): print(f"{k:<52} {v}")
