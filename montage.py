#!/usr/bin/env python3
"""
Конвейер монтажа «говорящей головы».

  python3 montage.py transcribe input/video.mp4 [--name NAME] [--model large-v3-turbo] [--lang ru]
  python3 montage.py autocut NAME            # паузы/оговорки/повторы/дубли -> plan.json + review.txt
  python3 montage.py drop NAME P12 w40-55    # вручную выкинуть фразы/слова
  python3 montage.py keep NAME w40-42        # вернуть
  python3 montage.py cut NAME [--pace tight|normal|relaxed]
  python3 montage.py draft NAME [--format vertical|horizontal|square]   # creative.json по умолчанию
  python3 montage.py image NAME "запрос" [--count 3]                     # найти картинки в интернете
  python3 montage.py music NAME --mood energetic|calm|inspiring|dramatic|funny|tech|dark|happy
  python3 montage.py render NAME [--preview]                             # итоговый ролик в output/
  python3 montage.py auto input/video.mp4 [...]                          # всё подряд
"""
import argparse, json, os, re, subprocess, sys, math, shutil, random, time, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(ROOT, "work")
OUT = os.path.join(ROOT, "output")
REMOTION = os.path.join(ROOT, "remotion")
PUBLIC = os.path.join(REMOTION, "public")
UA = "video-montage-pipeline/1.0"
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")


# ---------------------------------------------------------------- utils
def jdir(name):
    d = os.path.join(WORK, name); os.makedirs(d, exist_ok=True); return d

def load(name, f):
    with open(os.path.join(WORK, name, f), encoding="utf-8") as fh: return json.load(fh)

def save(name, f, data):
    with open(os.path.join(jdir(name), f), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)

def sh(cmd, **kw):
    print("  $", " ".join(cmd) if isinstance(cmd, list) else cmd, file=sys.stderr)
    return subprocess.run(cmd, check=True, **kw)

def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path],
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout)

def video_info(path):
    p = probe(path); v = next(s for s in p["streams"] if s["codec_type"] == "video")
    w, h = int(v["width"]), int(v["height"])
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd: rot = int(sd["rotation"])
    if "rotate" in v.get("tags", {}): rot = int(v["tags"]["rotate"])
    if abs(rot) in (90, 270): w, h = h, w
    num, den = v.get("avg_frame_rate", "30/1").split("/")
    fps = float(num) / float(den) if float(den) else 30.0
    return {"w": w, "h": h, "fps": fps, "dur": float(p["format"]["duration"])}

def norm(t):
    t = t.lower().replace("ё", "е")
    return re.sub(r"[^\w\-]+", "", t).strip("-")

def fmt(t):
    return f"{int(t // 60):02d}:{t % 60:04.1f}"

def http_get(url, dest=None, tries=5):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if dest:
                with open(dest, "wb") as fh: fh.write(data)
            return data
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503) and k < tries - 1:
                time.sleep(2 + 3 * k); continue
            raise
        except Exception:
            if k < tries - 1: time.sleep(2); continue
            raise


# ---------------------------------------------------------------- 1. transcribe
FILLER_PROMPT = "Ээ, ну, эм, короче, вот. Мм, это самое... Так, значит, э-э, ну вот."

def cmd_transcribe(a):
    src = os.path.abspath(a.video)
    name = a.name or re.sub(r"\W+", "_", os.path.splitext(os.path.basename(src))[0])
    d = jdir(name)
    wav = os.path.join(d, "audio16k.wav")
    sh(["ffmpeg", "-y", "-v", "error", "-i", src, "-vn", "-ac", "1", "-ar", "16000", wav])
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device="cpu", compute_type="int8", cpu_threads=os.cpu_count(),
                         download_root=os.path.join(ROOT, "models"))
    t0 = time.time()
    import soundfile as sf, numpy as np
    pcm, _ = sf.read(wav, dtype="float32")
    segs, info = model.transcribe(pcm, language=a.lang, word_timestamps=True, vad_filter=False,
                                  initial_prompt=FILLER_PROMPT if (a.lang or "ru") == "ru" else None,
                                  condition_on_previous_text=False, beam_size=5)
    words = []
    for s in segs:
        for w in s.words or []:
            words.append({"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3),
                          "p": round(w.probability, 3)})
        print(f"  {fmt(s.start)} {s.text.strip()}", file=sys.stderr)
    vi = video_info(src)
    save(name, "words.json", {"source": src, "lang": info.language, "video": vi, "words": words})
    print(f"[transcribe] {name}: {len(words)} слов, {vi['dur']:.1f}s видео, {time.time() - t0:.0f}s")
    return name


# ---------------------------------------------------------------- 2. autocut
FILLERS = {"э", "ээ", "эээ", "эээ", "э-э", "э-э-э", "эм", "эмм", "мм", "ммм", "м-м", "хм", "хмм", "аа", "ааа", "а-а",
           "uh", "um", "umm", "uhm", "erm", "er", "ah", "hmm", "mm"}
SENT_END = re.compile(r"[.!?…]$")


def phrases_of(words, pause=0.6):
    ph, cur = [], []
    for i, w in enumerate(words):
        if cur and (w["start"] - words[cur[-1]]["end"] > pause):
            ph.append(cur); cur = []
        cur.append(i)
        if SENT_END.search(w["text"]): ph.append(cur); cur = []
    if cur: ph.append(cur)
    return ph


def cmd_autocut(a):
    data = load(a.name, "words.json"); W = data["words"]
    tok = [norm(w["text"]) for w in W]
    drop = {}
    # 1) слова-паразиты (междометия)
    for i, t in enumerate(tok):
        if t in FILLERS: drop[i] = "филлер"
        elif not t: drop[i] = "знак препинания"
    # 2) заикания / оборванные слова
    for i in range(len(W) - 1):
        if W[i]["text"].endswith(("-", "—", "…")) and tok[i + 1].startswith(tok[i][:2] or "#"):
            drop.setdefault(i, "оборванное слово")
    # 3) повторы n-грамм подряд ("мы пошли мы пошли" -> оставить второй)
    live = [i for i in range(len(W)) if i not in drop]
    for n in range(8, 0, -1):
        k = 0
        while k + 2 * n <= len(live):
            A = [tok[j] for j in live[k:k + n]]; B = [tok[j] for j in live[k + n:k + 2 * n]]
            if A == B and (n > 1 or len(A[0]) > 2 or A[0] not in {"да", "но", "ну", "не", "и"}):
                for j in live[k:k + n]: drop.setdefault(j, f"повтор x{n}")
                live = live[:k] + live[k + n:]
            else:
                k += 1
    # 4) неудачные дубли: фраза начинается так же, как одна из следующих (перезапуск)
    live_set = set(i for i in range(len(W)) if i not in drop)
    PH = [[i for i in p if i in live_set] for p in phrases_of(W)]
    PH = [p for p in PH if p]
    for k, p in enumerate(PH):
        head = [tok[i] for i in p]
        for m in (1, 2):
            if k + m >= len(PH): break
            q = [tok[i] for i in PH[k + m]]
            L = min(3, len(head))
            if L >= 2 and head[:L] == q[:L] or (len(head) <= 2 and head == q[:len(head)] and len(q) > len(head)):
                for j in range(k, k + m):
                    if j == k or len(PH[j]) <= 4:
                        for i in PH[j]: drop.setdefault(i, "дубль (перезаписан ниже)")
                break
    plan = {"drop": {str(k): v for k, v in sorted(drop.items())}}
    save(a.name, "plan.json", plan)
    write_review(a.name)
    print(f"[autocut] выкинуто слов: {len(drop)}. Смотри work/{a.name}/review.txt")


def write_review(name):
    W = load(name, "words.json")["words"]; drop = {int(k): v for k, v in load(name, "plan.json")["drop"].items()}
    lines = []
    for k, p in enumerate(phrases_of(W)):
        parts = []
        for i in p:
            t = W[i]["text"]
            parts.append(f"[~{t}~]" if i in drop else t)
        reasons = sorted(set(drop[i] for i in p if i in drop))
        lines.append(f"P{k:<3} w{p[0]}-{p[-1]} {fmt(W[p[0]]['start'])}  {' '.join(parts)}" +
                     (f"   <- {', '.join(reasons)}" if reasons else ""))
    with open(os.path.join(WORK, name, "review.txt"), "w", encoding="utf-8") as fh: fh.write("\n".join(lines) + "\n")


def parse_refs(name, refs):
    W = load(name, "words.json")["words"]; PH = phrases_of(W); ids = set()
    for r in refs:
        m = re.fullmatch(r"[Pp](\d+)(?:-(\d+))?", r)
        if m:
            for k in range(int(m[1]), int(m[2] or m[1]) + 1): ids.update(PH[k])
            continue
        m = re.fullmatch(r"w?(\d+)(?:-(\d+))?", r)
        if m: ids.update(range(int(m[1]), int(m[2] or m[1]) + 1)); continue
        raise SystemExit(f"не понял ссылку {r}")
    return ids


def cmd_drop(a, keep=False):
    plan = load(a.name, "plan.json")
    for i in parse_refs(a.name, a.refs):
        if keep: plan["drop"].pop(str(i), None)
        else: plan["drop"][str(i)] = a.reason or "вручную"
    save(a.name, "plan.json", plan); write_review(a.name)
    print(f"[{'keep' if keep else 'drop'}] ок, выкинуто всего: {len(plan['drop'])}")


# ---------------------------------------------------------------- 3. cut
PACE = {"tight": (0.04, 0.07, 0.18), "normal": (0.07, 0.12, 0.30), "relaxed": (0.10, 0.18, 0.45)}


def rms_snap(audio, sr, t, win=0.06):
    import numpy as np
    hop = int(0.005 * sr); fr = int(0.01 * sr)
    a0, a1 = max(0, int((t - win) * sr)), min(len(audio) - fr, int((t + win) * sr))
    if a1 <= a0: return t
    best, bt = 1e9, t
    for s in range(a0, a1, hop):
        e = float((audio[s:s + fr] ** 2).mean())
        if e < best * 0.999: best, bt = e, (s + fr / 2) / sr
    return bt


def cmd_cut(a):
    import numpy as np, soundfile as sf
    data = load(a.name, "words.json"); W = data["words"]; vi = data["video"]
    drop = set(int(k) for k in load(a.name, "plan.json")["drop"])
    pad_in, pad_out, maxgap = PACE[a.pace]
    fps = 30 if vi["fps"] > 31 or vi["fps"] < 20 else round(vi["fps"] * 1000) / 1000
    audio, sr = sf.read(os.path.join(WORK, a.name, "audio16k.wav"))
    # сегменты из подряд идущих оставленных слов
    segs = []
    prev = None
    for i, w in enumerate(W):
        if i in drop: prev = None; continue
        s, e = w["start"], max(w["end"], w["start"] + 0.08)
        if prev is not None and segs and s - segs[-1][1] <= maxgap:
            segs[-1][1] = e; segs[-1][2].append(i)
        else:
            segs.append([s, e, [i]])
        prev = i
    out = []
    for k, (s, e, ids) in enumerate(segs):
        lo = out[-1][1] if out else 0.0
        s2 = max(lo, rms_snap(audio, sr, s - pad_in)); e2 = rms_snap(audio, sr, e + pad_out)
        e2 = min(e2, vi["dur"])
        if k + 1 < len(segs): e2 = min(e2, (e + segs[k + 1][0]) / 2 + 0.02)
        s2 = math.floor(s2 * fps) / fps; e2 = math.ceil(e2 * fps) / fps
        if e2 - s2 >= 2 / fps: out.append([s2, e2, ids])
    # склеить перекрывающиеся
    merged = []
    for s, e, ids in out:
        if merged and s <= merged[-1][1] + 1e-6: merged[-1][1] = max(e, merged[-1][1]); merged[-1][2] += ids
        else: merged.append([s, e, ids])
    # ffmpeg
    d = os.path.join(WORK, a.name); fl = []
    short = min(vi["w"], vi["h"]); tgt = min(1080, short)
    scale = (f"scale=-2:{tgt}" if vi["w"] >= vi["h"] else f"scale={tgt}:-2") + ",setsar=1"
    for k, (s, e, _) in enumerate(merged):
        fd = min(0.012, (e - s) / 4)
        fl.append(f"[0:v]trim={s:.4f}:{e:.4f},setpts=PTS-STARTPTS[v{k}];")
        fl.append(f"[0:a]atrim={s:.4f}:{e:.4f},asetpts=PTS-STARTPTS,afade=t=in:d={fd:.3f},"
                  f"afade=t=out:st={e - s - fd:.4f}:d={fd:.3f}[a{k}];")
    fl.append("".join(f"[v{k}][a{k}]" for k in range(len(merged))) + f"concat=n={len(merged)}:v=1:a=1[cv][ca];")
    fl.append(f"[cv]fps={fps},{scale},format=yuv420p[ov]")
    script = os.path.join(d, "cut.ffscript")
    with open(script, "w") as fh: fh.write("\n".join(fl))
    cut = os.path.join(d, "cut.mp4")
    sh(["ffmpeg", "-y", "-v", "error", "-i", data["source"], "-filter_complex_script", script,
        "-map", "[ov]", "-map", "[ca]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-g", str(int(fps)),
        "-c:a", "aac", "-b:a", "256k", "-ar", "48000", cut])
    # пересчитать таймкоды слов
    cw, cuts, off = [], [], 0.0
    for s, e, ids in merged:
        cuts.append(round(off, 4))
        for i in ids:
            w = W[i]
            ns = max(off, w["start"] - s + off); ne = min(off + e - s, w["end"] - s + off)
            cw.append({"i": i, "text": w["text"], "start": round(ns, 3), "end": round(max(ne, ns + 0.05), 3)})
        off += e - s
    ci = video_info(cut)
    save(a.name, "cut.json", {"fps": fps, "w": ci["w"], "h": ci["h"], "duration": ci["dur"], "cuts": cuts[1:], "words": cw})
    print(f"[cut] {vi['dur']:.1f}s -> {ci['dur']:.1f}s ({len(merged)} кусков, {100 * (1 - ci['dur'] / vi['dur']):.0f}% вырезано)")


# ---------------------------------------------------------------- 4. creative draft
STOP = set("это этот эта эти который которые которая потому поэтому просто сейчас вообще конечно значит короче "
           "потом тогда здесь чтобы сегодня because really actually something".split())
FORMATS = {"vertical": (1080, 1920), "horizontal": (1920, 1080), "square": (1080, 1080)}


def cmd_draft(a):
    c = load(a.name, "cut.json")
    p = os.path.join(WORK, a.name, "creative.json")
    if os.path.exists(p) and not a.force:
        print("[draft] creative.json уже есть (--force чтобы перезаписать)"); return
    hl = []
    last = -99
    for k, w in enumerate(c["words"]):
        t = norm(w["text"])
        if (re.search(r"\d", t) or (len(t) >= 9 and t not in STOP)) and w["start"] - last > 2.5:
            hl.append(k); last = w["start"]
    cr = {
        "format": a.format,
        "title": {"text": "", "duration": 3.0},
        "captions": {"enabled": True, "maxChars": 16 if a.format == "vertical" else 28, "uppercase": True,
                     "position": 0.70 if a.format == "vertical" else 0.82, "color": "#FFFFFF",
                     "activeColor": "#FFE14D", "highlightBg": "#FF2E63"},
        "highlights": hl,
        "zoom": {"jumpCutZoom": True, "punchOnHighlights": True, "drift": True, "focusY": 0.38},
        "inserts": [],
        "music": {"file": "", "volume": 0.14},
        "sfx": {"auto": True, "extra": []},
        "progressBar": True,
    }
    save(a.name, "creative.json", cr)
    print(f"[draft] work/{a.name}/creative.json создан ({len(hl)} авто-выделений)")


# ---------------------------------------------------------------- 5. media: images & music
def cmd_image(a):
    d = os.path.join(PUBLIC, "jobs", a.name, "images"); os.makedirs(d, exist_ok=True)
    got = []
    # 1) Openverse (CC/PD изображения)
    try:
        q = urllib.parse.urlencode({"q": a.query, "page_size": 20, "mature": "false"})
        res = json.loads(http_get(f"https://api.openverse.org/v1/images/?{q}"))["results"]
        for r in res:
            if r.get("license") in ("by-nc", "by-nc-sa", "by-nc-nd", "by-nd") and not a.any_license: continue
            if (r.get("width") or 0) < 600: continue
            got.append({"url": r["url"], "alt": f"https://api.openverse.org/v1/images/{r['id']}/thumb/?full_size=true", "title": r.get("title"), "credit": r.get("attribution") or r.get("creator"),
                        "license": r.get("license"), "w": r.get("width"), "h": r.get("height")})
    except Exception as e:
        print("  openverse:", e, file=sys.stderr)
    # 2) Wikimedia Commons
    if len(got) < a.count:
        q = urllib.parse.urlencode({"action": "query", "format": "json", "generator": "search", "gsrsearch": f"{a.query} filetype:bitmap",
                                    "gsrnamespace": 6, "gsrlimit": 20, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
                                    "iiurlwidth": 1600})
        try:
            pages = json.loads(http_get(f"https://commons.wikimedia.org/w/api.php?{q}")).get("query", {}).get("pages", {})
            for pg in sorted(pages.values(), key=lambda x: x.get("index", 0)):
                ii = pg["imageinfo"][0]
                if ii.get("width", 0) < 600: continue
                md = ii.get("extmetadata", {})
                got.append({"url": ii.get("thumburl") or ii["url"], "title": pg["title"],
                            "credit": re.sub("<[^>]+>", "", md.get("Artist", {}).get("value", "")),
                            "license": md.get("LicenseShortName", {}).get("value", ""), "w": ii["width"], "h": ii["height"]})
        except Exception as e:
            print("  commons:", e, file=sys.stderr)
    slug = re.sub(r"\W+", "_", a.query.lower()).strip("_")[:40]
    saved = []
    for r in got:
        if len(saved) >= a.count: break
        ext = os.path.splitext(urllib.parse.urlparse(r["url"]).path)[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"): ext = ".jpg"
        fn = f"{slug}_{len(saved) + 1}{ext}"
        ok = False
        for u in (r["url"], r.get("alt")):
            if not u: continue
            try:
                http_get(u, os.path.join(d, fn), tries=2); ok = True; break
            except Exception as e:
                print("  skip", u[:80], e, file=sys.stderr)
        if not ok: continue
        try:
            from PIL import Image
            with Image.open(os.path.join(d, fn)) as im:
                r["w"], r["h"] = im.size
                if min(im.size) < 400: os.remove(os.path.join(d, fn)); continue
        except Exception:
            pass
        r["file"] = f"images/{fn}"; saved.append(r)
        print(f"  images/{fn}  {r['w']}x{r['h']}  {r['license']}  {(r['title'] or '')[:60]}")
    cred = os.path.join(jdir(a.name), "credits.json")
    allc = json.load(open(cred)) if os.path.exists(cred) else []
    json.dump(allc + saved, open(cred, "w"), ensure_ascii=False, indent=1)
    print(f"[image] '{a.query}': {len(saved)} шт. -> remotion/public/jobs/{a.name}/images/")


MOODS = {
    "energetic": ["Driving", "Action", "Bouncy", "Uplifting"], "calm": ["Calming", "Relaxed", "Peaceful"],
    "inspiring": ["Inspiring", "Uplifting", "Epic"], "dramatic": ["Dramatic", "Epic", "Tense", "Suspenseful"],
    "funny": ["Humorous", "Quirky", "Silly", "Playful"], "tech": ["Electronica", "Mechanical", "Driving", "Mysterious"],
    "dark": ["Dark", "Ominous", "Mysterious", "Eerie"], "happy": ["Bright", "Happy", "Playful", "Bouncy"],
    "chill": ["Relaxed", "Calming", "Grooving"], "sad": ["Somber", "Sad", "Melancholy"],
}
AVOID = {"inspiring": ["dark", "somber", "eerie", "ominous", "tense", "suspenseful", "unnerving"],
         "happy": ["dark", "somber", "eerie", "ominous", "sad"], "funny": ["dark", "somber", "eerie", "ominous", "epic"],
         "energetic": ["somber", "sad", "calming"], "calm": ["intense", "action", "dark", "eerie"],
         "chill": ["intense", "dark", "eerie", "epic"], "tech": ["medieval", "ren faire"]}


def cmd_music(a):
    pieces = json.loads(http_get("https://incompetech.com/music/royalty-free/pieces.json"))
    want = [m.lower() for m in MOODS.get(a.mood, [a.mood])]
    c = load(a.name, "cut.json") if os.path.exists(os.path.join(WORK, a.name, "cut.json")) else {"duration": 60}
    cands = []
    for p in pieces:
        feel = [f.strip().lower() for f in (p.get("feel") or "").split(",")]
        score = sum(2 if f == want[0] else 1 for f in feel if f in want)
        if not score: continue
        score -= 3 * sum(f in AVOID.get(a.mood, []) for f in feel)
        if "medieval" in feel or "ren faire" in feel: score -= 2
        desc = (p.get("description") or "").lower() + " " + p["title"].lower()
        if str(p.get("genre")) == "4" or any(k in desc for k in ("written by", "christmas", "wedding", "bride", "holiday", "funeral")):
            continue
        if a.track and a.track.lower() not in p["title"].lower(): continue
        m, s = (p.get("length") or "00:00:00").split(":")[-2:]
        L = int(m) * 60 + int(s)
        if L < min(c["duration"], 150) * 0.6: score -= 1
        cands.append((score, random.random(), p))
    cands.sort(key=lambda x: (-x[0], x[1]))
    if not cands: raise SystemExit("нет треков под это настроение")
    d = os.path.join(PUBLIC, "jobs", a.name, "music"); os.makedirs(d, exist_ok=True)
    print("[music] варианты:")
    for sc, _, p in cands[:8]: print(f"   {p['title']:<40} {p.get('length')}  bpm={p.get('bpm')}  {p.get('feel')}")
    pick = cands[min(a.pick, len(cands) - 1)][2]
    fn = re.sub(r"\W+", "_", pick["title"]).strip("_") + ".mp3"
    http_get("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + urllib.parse.quote(pick["filename"]),
             os.path.join(d, fn))
    p = os.path.join(WORK, a.name, "creative.json")
    if os.path.exists(p):
        cr = json.load(open(p, encoding="utf-8")); cr["music"]["file"] = f"music/{fn}"
        cr["music"]["credit"] = f'"{pick["title"]}" Kevin MacLeod (incompetech.com), Licensed under CC BY 4.0'
        save(a.name, "creative.json", cr)
    print(f"[music] выбран: {pick['title']} -> music/{fn}")


# ---------------------------------------------------------------- 6. render
def build_props(name, preview=False):
    c = load(name, "cut.json"); cr = load(name, "creative.json")
    W, H = FORMATS[cr.get("format", "vertical")]
    fps = c["fps"]; words = [dict(w) for w in c["words"]]
    for k, v in (cr.get("fixes") or {}).items():  # исправления распознавания: {"2": "испортите"}
        words[int(str(k).lstrip("w"))]["text"] = v
    hl = set(cr.get("highlights", []))
    # страницы субтитров
    cap = cr["captions"]; scene_style = cap.get("style", "scene") == "scene" and os.path.exists(os.path.join(WORK, name, "scene.json"))
    maxc = cap.get("sceneMaxChars", 24) if scene_style else cap.get("maxChars", 16); maxw = 5 if scene_style else 4
    pages, cur = [], []
    for k, w in enumerate(words):
        txt = w["text"]
        ln = sum(len(words[j]["text"]) + 1 for j in cur) + len(txt)
        gap = (w["start"] - words[cur[-1]]["end"]) if cur else 0
        if cur and (ln > maxc or gap > 0.45 or len(cur) >= maxw): pages.append(cur); cur = []
        cur.append(k)
        if re.search(r"[.!?…]$", txt): pages.append(cur); cur = []
    if cur: pages.append(cur)
    cap_pages = []
    for p in pages:
        s = words[p[0]]["start"]; e = words[p[-1]]["end"]
        cap_pages.append({"start": s, "end": e, "words": [
            {"text": re.sub(r"[,.;:]+$", "", words[k]["text"]), "start": words[k]["start"], "end": words[k]["end"],
             "hl": k in hl} for k in p]})
    for a_, b_ in zip(cap_pages, cap_pages[1:]):  # держать субтитр до следующего, если пауза короткая
        if b_["start"] - a_["end"] < 0.6: a_["end"] = b_["start"]
    # вставки: время по индексу слова или секундам
    def at(v):
        if isinstance(v, str) and v.startswith("w"): return words[int(v[1:])]["start"]
        return float(v)
    inserts = []
    # плашки, поверх которых субтитры не нужны (финальная кнопка): убираем страницы субтитров в их промежутке
    for ins in cr.get("inserts", []):
        if ins.get("hideCaptions"):
            h0 = at(ins["at"]); h1 = h0 + float(ins.get("duration", 2.5))
            if ins.get("type") == "cover" and ins.get("out"): h1 = at(ins["out"]) + 0.02   # субтитры возвращаются под перелистывание
            # страница, начатая до плашки, обрезается по её началу; начатые внутри — убираются
            for pg in cap_pages:
                if pg["start"] < h0 - 0.3 and pg["end"] > h0: pg["end"] = h0
            cap_pages[:] = [pg for pg in cap_pages if pg["end"] <= h0 + 0.05 or pg["start"] >= h1]
    for ins in cr.get("inserts", []):
        x = dict(ins); x["start"] = at(ins["at"]); x["duration"] = float(ins.get("duration", 2.5))
        if x.get("type") == "checks":   # пункты всплывают на своих словах: время относительно начала карточки
            x["items"] = [{"text": it["text"], "ok": bool(it.get("ok", True)), "t": max(0.0, at(it.get("at", ins["at"])) - x["start"])} for it in x.get("items", [])]
        if x.get("type") == "scene":    # уход на моушн-фон: слова речи в промежутке, время относительно начала
            acc = set(x.get("accentWords", []))
            x["words"] = [{"text": words[k]["text"], "t": words[k]["start"] - x["start"], "e": words[k]["end"] - x["start"], "accent": (k in hl) or (k in acc)}
                          for k in range(len(words)) if x["start"] - 0.05 <= words[k]["start"] < x["start"] + x["duration"] - 0.1]
            x["visuals"] = [{"t": max(0.0, at(v["at"]) - x["start"] - 0.1), "kind": v["kind"]} for v in x.get("visuals", [])]
            for v in x["visuals"]:   # готовый 3D-рендер блока (pipeline/block3d.py → fx/block3d): кадры + точки искр/плит
                mp = os.path.join(REMOTION, "public", "jobs", name, "fx", "block3d", "meta.json")
                if v["kind"] == "block" and os.path.exists(mp):
                    v["seq"] = json.load(open(mp))
        if x.get("type") == "rome":     # римский стиль: слова речи в промежутке, метки и пункты — по словам (время от начала вставки)
            acc = set(x.get("accentWords", []))
            x["words"] = [{"text": words[k]["text"], "t": words[k]["start"] - x["start"], "e": words[k]["end"] - x["start"], "accent": (k in hl) or (k in acc)}
                          for k in range(len(words)) if x["start"] - 0.05 <= words[k]["start"] < x["start"] + x["duration"] - 0.1]
            x["marks"] = {kk: max(0.0, at(vv) - x["start"]) for kk, vv in (ins.get("marks") or {}).items()}
            x["items"] = [{**{k2: v2 for k2, v2 in it.items() if k2 != "at"}, "t": max(0.0, at(it["at"]) - x["start"])} for it in ins.get("items", [])]
        if x.get("type") == "cover":    # обложка журнала: строки/наклейка/ретушь/перелистывание на своих словах
            rel = lambda v: max(0.0, at(v) - x["start"])
            x["lines"] = [{"text": ln["text"], "t": rel(ln.get("at", ins["at"])), "big": bool(ln.get("big"))} for ln in ins.get("lines", [])]
            if ins.get("sticker"): x["sticker"] = {"text": ins["sticker"]["text"], "t": rel(ins["sticker"].get("at", ins["at"]))}
            if ins.get("retouch"): x["retouch"] = rel(ins["retouch"])
            if ins.get("out"): x["out"] = rel(ins["out"])
        rel = lambda v, x=x: max(0.0, at(v) - x["start"])
        if x.get("type") == "shatter":   # стоп-кадры начала/конца перехода из cut.mp4
            fxd = os.path.join(PUBLIC, "jobs", name, "fx", "shatter"); os.makedirs(fxd, exist_ok=True)
            cutp = os.path.join(WORK, name, "cut.mp4")
            for key, tt in (("a", x["start"]), ("b", x["start"] + x["duration"] - 1 / 30)):
                if ins.get(key, True) is False: x[key] = None; continue
                fn = f"{int(round(tt * 1000))}_{key}.jpg"; fp = os.path.join(fxd, fn)
                if not os.path.exists(fp) or os.path.getmtime(fp) < os.path.getmtime(cutp):
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{tt:.3f}", "-i", cutp, "-frames:v", "1", "-q:v", "2", fp], check=True)
                x[key] = f"jobs/{name}/fx/shatter/{fn}"
        if x.get("type") == "scanner":
            mp = os.path.join(PUBLIC, "jobs", name, "fx", "scan", "meta.json")
            x["meta"] = json.load(open(mp)) if os.path.exists(mp) else None
            x["callouts"] = [{"key": c["key"], "text": c["text"], "t": rel(c["at"])} for c in ins.get("callouts", [])]
        if x.get("type") == "transform":
            ps = ins.get("pairs", [])
            x["pairs"] = []
            for j, pr in enumerate(ps):
                t0 = rel(pr["at"]); t1 = rel(ps[j + 1]["at"]) if j + 1 < len(ps) else x["duration"]
                x["pairs"].append({**{k: v for k, v in pr.items() if k != "at"}, "t": t0, "d": t1 - t0})
        if x.get("type") == "dims":
            x["dims"] = [{**{k: v for k, v in d.items() if k != "at"}, "t": rel(d["at"])} for d in ins.get("dims", [])]
            if ins.get("edgeAt"): x["edgeT"] = rel(ins["edgeAt"])
        if x.get("type") == "zoomcard":  # уход в карточку с лучами: надписи на своих словах
            rel = lambda v: max(0.0, at(v) - x["start"])
            for kk in ("head", "script"):
                if ins.get(kk): x[kk] = {"text": ins[kk]["text"], "t": rel(ins[kk]["at"])}
            if ins.get("out"): x["out"] = rel(ins["out"])
        if x.get("type") == "pick":     # карточки над головой + курсор: всё по словам, лицо — по трекингу scene.json
            rel = lambda v: max(0.0, at(v) - x["start"])
            x["items"] = [{"src": it["src"], "label": it["label"], "t": rel(it["at"])} for it in ins.get("items", [])]
            x["way"] = [{"t": rel(w["at"]) + float(w.get("shift", 0)), **({"item": int(w["item"])} if "item" in w else {"at": "center"})} for w in ins.get("way", [])]
            if ins.get("click"): x["click"] = {"t": rel(ins["click"]["at"]), "item": int(ins["click"]["item"]), "mark": ins["click"].get("mark", "x")}
            if ins.get("tip"): x["tip"] = {"text": ins["tip"]["text"], "t0": rel(ins["tip"]["at"]), "t1": rel(ins["tip"]["until"])}
            if ins.get("out"): x["out"] = rel(ins["out"])
            zc = cr.get("zoom", {}); x["focus"] = [zc.get("focusX", 0.5), zc.get("focusY", 0.38)]
            sp = os.path.join(WORK, name, "scene.json"); tr = []
            if os.path.exists(sp):
                fr = json.load(open(sp))["frames"]; last = [0.45, 0.28, 0.17]
                for k in range(int(round(x["start"] * 30)), int(round((x["start"] + x["duration"]) * 30)) + 1):
                    fa = fr[min(len(fr) - 1, k)]["f"]
                    if fa: last = [fa[0] + fa[2] / 2, fa[1] + fa[3] / 2, fa[2]]
                    tr.append(last)
                win = 9; sm = []
                for k in range(len(tr)):
                    seg = tr[max(0, k - win):k + win + 1]
                    sm.append([round(sum(v[j] for v in seg) / len(seg), 4) for j in range(3)])
                tr = sm
            x["track"] = tr or [[0.45, 0.28, 0.17]]
        if x.get("type") == "ring":     # кольцо постеров: остановки, вылет карточек, уход — на своих словах
            rel = lambda v: max(0.0, at(v) - x["start"])
            x["stops"] = [{"t": rel(st["at"]), "poster": int(st["poster"])} for st in ins.get("stops", [])]
            x["heroes"] = [{**{k: v for k, v in h.items() if k != "at"}, "t": rel(h["at"])} for h in ins.get("heroes", [])]
            if ins.get("out"): x["out"] = rel(ins["out"])
            if not x.get("face"):
                sys.path.insert(0, os.path.join(ROOT, "pipeline")); from broll import _face
                x["face"] = [float(v) for v in _face(os.path.join(WORK, name, "cut.mp4"), x["start"] + 0.3)]
        if x.get("type") == "icons":    # карточки-иконки: появление на слове at, отметка ✓/✗ на слове mark
            x["items"] = [{"emoji": it["emoji"], "label": it.get("label", ""), "t": max(0.0, at(it["at"]) - x["start"]),
                           **({"ok": bool(it["ok"]), "tm": max(0.0, at(it.get("mark", it["at"])) - x["start"]) + (0 if "mark" in it else 0.35)} if "ok" in it else {})}
                          for it in x.get("items", [])]
        inserts.append(x)
    # B-roll (процесс) с переходами
    broll = []
    if cr.get("broll"):
        sys.path.insert(0, os.path.join(ROOT, "pipeline"))
        from broll import resolve_broll
        broll = resolve_broll(name, cr["broll"], at, os.path.exists(os.path.join(PUBLIC, "jobs", name, "fg.webm")))
    # зумы
    z = cr.get("zoom", {}); dur = c["duration"]
    zooms = []
    if z.get("punchOnHighlights", True):
        last = -9
        for k in sorted(hl):
            if k < len(words) and words[k]["start"] - last > 1.5:
                zooms.append({"start": words[k]["start"] - 0.04, "end": words[k]["start"] + z.get("punchHold", 1.2), "scale": z.get("punchScale", 1.22)})
                last = words[k]["start"]
    # звуки
    sfx = []
    if cr.get("sfx", {}).get("auto", True):
        if cr.get("title", {}).get("text"): sfx.append({"t": 0.05, "name": "whoosh", "vol": 0.55})
        for x in inserts:
            if x.get("type") in ("mood", "scene", "icons", "checks", "cta", "cover", "ring", "pick", "zoomcard", "shatter", "macro", "scanner", "transform", "dims", "rome"): nm = None
            if x.get("type") == "shatter": sfx += [{"t": x["start"], "name": "glitch", "vol": 0.3}, {"t": x["start"] + 0.05, "name": "whoosh", "vol": 0.4}]
            if x.get("type") == "macro": sfx += [{"t": x["start"], "name": "riser", "vol": 0.22}, {"t": x["start"] + x["duration"] * 0.8, "name": "click", "vol": 0.35}]
            if x.get("type") == "scanner":
                sfx.append({"t": x["start"] + 0.1, "name": "riser", "vol": 0.25})
                for cc in x.get("callouts", []): sfx.append({"t": x["start"] + cc["t"], "name": "pop_high", "vol": 0.3})
            if x.get("type") == "transform":
                for pr in x.get("pairs", []): sfx += [{"t": x["start"] + pr["t"], "name": "pop", "vol": 0.3}, {"t": x["start"] + pr["t"] + pr["d"] * 0.3, "name": "whoosh", "vol": 0.35}]
            if x.get("type") == "dims":
                for d in x.get("dims", []): sfx.append({"t": x["start"] + d["t"], "name": "swipe", "vol": 0.3})
                if x.get("edgeT") is not None: sfx.append({"t": x["start"] + x["edgeT"], "name": "sparkle", "vol": 0.25})
            if x.get("type") == "zoomcard":
                sfx.append({"t": x["start"], "name": "whoosh_down", "vol": 0.4})
                if x.get("head"): sfx.append({"t": x["start"] + x["head"]["t"], "name": "boom", "vol": 0.25})
                if x.get("script"): sfx.append({"t": x["start"] + x["script"]["t"], "name": "sparkle", "vol": 0.3})
                sfx.append({"t": x["start"] + x.get("out", x["duration"] - 0.45), "name": "whoosh", "vol": 0.4})
            if x.get("type") == "pick":
                for it in x["items"]: sfx.append({"t": x["start"] + it["t"] + 0.05, "name": "pop_high", "vol": 0.3})
                if x.get("click"):
                    sfx.append({"t": x["start"] + x["click"]["t"], "name": "click", "vol": 0.6})
                    sfx.append({"t": x["start"] + x["click"]["t"] + 0.08, "name": "pop_low" if x["click"]["mark"] == "x" else "ding", "vol": 0.45})
                if x.get("out"): sfx.append({"t": x["start"] + x["out"], "name": "whoosh", "vol": 0.3})
            if x.get("type") == "ring":
                sfx.append({"t": max(0, x["start"] - 0.08), "name": "whoosh", "vol": 0.45})
                for st in x.get("stops", [])[1:]: sfx.append({"t": x["start"] + st["t"] - 0.05, "name": "whoosh", "vol": 0.35})
                for h in x.get("heroes", []): sfx.append({"t": x["start"] + h["t"], "name": "pop_high", "vol": 0.35})
                sfx.append({"t": x["start"] + x.get("out", x["duration"] - 0.4), "name": "whoosh_down", "vol": 0.4})
            if x.get("type") == "cover":
                sfx.append({"t": x["start"], "name": "shutter", "vol": 0.5})
                for ln in x.get("lines", []): sfx.append({"t": x["start"] + ln["t"], "name": "pop_high", "vol": 0.3})
                if x.get("retouch") is not None: sfx.append({"t": x["start"] + x["retouch"], "name": "sparkle", "vol": 0.3})
                if x.get("sticker"): sfx.append({"t": x["start"] + x["sticker"]["t"] + 0.12, "name": "pop", "vol": 0.35})
                sfx.append({"t": x["start"] + x.get("out", x["duration"] - 0.4), "name": "swipe", "vol": 0.45})
            else: nm = {"image": "whoosh", "text": "pop", "number": "riser_short", "list": "pop", "emoji": "pop_high"}.get(x.get("type"), "swipe")
            if nm == "riser_short": nm = "swipe"
            if nm: sfx.append({"t": max(0, x["start"] - (0.15 if nm == "whoosh" else 0)), "name": nm, "vol": 0.5})
            if x.get("type") == "list":
                for j in range(1, len(x.get("items", []))): sfx.append({"t": x["start"] + 0.45 * j, "name": "pop_high", "vol": 0.35})
            if x.get("type") == "number": sfx.append({"t": x["start"] + 1.0, "name": "ding", "vol": 0.3})
            if x.get("type") == "checks":
                for it in x["items"]: sfx.append({"t": x["start"] + it["t"], "name": "pop_high" if it["ok"] else "pop_low", "vol": 0.32})
            if x.get("type") == "icons":
                for it in x["items"]:
                    sfx.append({"t": x["start"] + it["t"], "name": "pop", "vol": 0.3})
                    if "tm" in it: sfx.append({"t": x["start"] + it["tm"], "name": "pop_high" if it["ok"] else "pop_low", "vol": 0.3})
            if x.get("type") == "scene": sfx += [{"t": max(0, x["start"] - 0.12), "name": "whoosh", "vol": 0.45}, {"t": x["start"] + x["duration"] - 0.25, "name": "whoosh_down", "vol": 0.35}]
            for v in (x.get("visuals") or []) if x.get("type") == "scene" else []:
                if v.get("seq"):   # 3D-блок: удар о пол, пила на распиле, взмах при раскрытии плит
                    q = v["seq"]; t0 = x["start"] + v["t"]; fr = 30.0
                    sfx += [{"t": t0 + q["land"] / fr - 0.02, "name": "thud", "vol": 0.42},
                            {"t": t0 + q["cut"][0] / fr, "name": "saw", "vol": 0.15},
                            {"t": t0 + q["open"][0] / fr, "name": "whoosh", "vol": 0.3}]
            if x.get("type") == "rome":
                kd = x.get("kind"); s0 = x["start"]; mk = x.get("marks", {})
                if kd in ("arch", "year", "origin", "pores", "duo", "options"): sfx.append({"t": max(0, s0 - 0.1), "name": "whoosh", "vol": 0.4})
                if kd == "arch" and "big" in mk: sfx += [{"t": s0 + mk["big"] - 0.02, "name": "boom", "vol": 0.45}, {"t": s0 + mk["big"], "name": "thud", "vol": 0.35}]
                if kd == "year" and "year" in mk: sfx += [{"t": s0 + 0.05, "name": "thud", "vol": 0.3}, {"t": s0 + mk["year"], "name": "sparkle", "vol": 0.35}]
                if kd == "origin":
                    for kk in ("spring", "lime", "pores"):
                        if kk in mk: sfx.append({"t": s0 + mk[kk], "name": "pop_high", "vol": 0.28})
                if kd == "duo":
                    for kk, nmm in (("matte", "thud"), ("gloss", "swipe"), ("ok", "ding"), ("x", "pop_low")):
                        if kk in mk: sfx.append({"t": s0 + mk[kk], "name": nmm, "vol": 0.32})
                if kd == "options":
                    for kk in ("one", "two"):
                        if kk in mk: sfx.append({"t": s0 + mk[kk], "name": "thud", "vol": 0.32})
                    if "polish" in mk: sfx.append({"t": s0 + mk["polish"], "name": "sparkle", "vol": 0.3})
                if kd == "plaque": sfx.append({"t": s0 + 0.05, "name": "thud", "vol": 0.3})
                if kd == "medals":
                    for it in x.get("items", []): sfx.append({"t": s0 + it["t"], "name": "pop", "vol": 0.3})
                if kd == "scroll":
                    sfx += [{"t": s0, "name": "swipe", "vol": 0.45}, {"t": s0 + x["duration"] - 0.3, "name": "whoosh_down", "vol": 0.35}]
                    for kk in ("floor", "stairs", "bath"):
                        if kk in mk: sfx.append({"t": s0 + mk[kk], "name": "pop", "vol": 0.32})
                    if "important" in mk: sfx += [{"t": s0 + mk["important"], "name": "boom", "vol": 0.4}, {"t": s0 + mk["important"], "name": "thud", "vol": 0.35}]
                    if "acid" in mk: sfx += [{"t": s0 + mk["acid"] + 0.45 + i * 0.12, "name": "pop_low", "vol": 0.3} for i in range(3)] + [{"t": s0 + mk["acid"] + 0.5, "name": "glitch", "vol": 0.15}]
                    if "protectStart" in mk: sfx.append({"t": s0 + mk["protectStart"] + 0.2, "name": "swipe", "vol": 0.3})
                    if "protect" in mk: sfx += [{"t": s0 + mk["protect"] + 0.15, "name": "ding", "vol": 0.3}, {"t": s0 + mk["protect"] + 0.2, "name": "sparkle", "vol": 0.25}]
                    if "neutralStart" in mk: sfx.append({"t": s0 + mk["neutralStart"] + 0.1, "name": "whoosh", "vol": 0.25})
                    if "neutral" in mk: sfx.append({"t": s0 + mk["neutral"] + 0.2, "name": "ding", "vol": 0.3})
                if kd == "seal":
                    sfx += [{"t": s0 + 0.1, "name": "thud", "vol": 0.5}, {"t": s0 + 0.12, "name": "boom", "vol": 0.25}]
                    for it in x.get("items", []): sfx.append({"t": s0 + it["t"], "name": "pop_high" if it.get("ok") else "pop_low", "vol": 0.32})
            if x.get("type") == "mood": sfx.append({"t": x["start"], "name": "whoosh" if x.get("kind") == "warm" else "sparkle", "vol": 0.3})
            if x.get("type") == "cta": sfx.append({"t": x["start"] + 0.27, "name": "ding", "vol": 0.3})
        last = -9
        for p in cap_pages:
            for w in p["words"]:
                if w["hl"] and w["start"] - last > 2.0:
                    sfx.append({"t": w["start"], "name": "pop", "vol": 0.28}); last = w["start"]
    for e in cr.get("sfx", {}).get("extra", []):
        sfx.append({"t": at(e["at"]), "name": e["name"], "vol": e.get("vol", 0.5)})
    for b in broll:
        if b.get("maskIn") == "whip": sfx.append({"t": max(0, b["start"] - 0.15), "name": "whoosh", "vol": 0.45})
    for i, b in enumerate(broll):   # кружок со спикером: свист на сжатие/раскрытие, мягкий свайп на смене клипа под кружком
        if b.get("tin") != "pip": continue
        prev = broll[i - 1] if i else None; nxt = broll[i + 1] if i + 1 < len(broll) else None
        joined_in = prev is not None and prev.get("tin") == "pip" and abs(prev["start"] + prev["duration"] - b["start"]) < 0.08
        joined_out = nxt is not None and nxt.get("tin") == "pip" and abs(b["start"] + b["duration"] - nxt["start"]) < 0.08
        sfx.append({"t": b["start"] - (0 if joined_in else 0.08), "name": "swipe" if joined_in else "whoosh", "vol": 0.22 if joined_in else 0.4})
        if not joined_out: sfx.append({"t": b["start"] + b["duration"] - 0.42, "name": "whoosh_down", "vol": 0.35})
        if b.get("maskOut") == "whip": sfx.append({"t": max(0, b["start"] + b["duration"] - 0.2), "name": "whoosh_down", "vol": 0.4})
    sfx = [s for s in sfx if s["t"] < dur]
    props = {
        "video": f"jobs/{name}/cut.mp4", "fps": fps, "width": W, "height": H,
        "durationInFrames": int(math.floor(dur * fps)), "srcW": c["w"], "srcH": c["h"],
        "title": cr.get("title", {}), "captions": {**cap, "pages": cap_pages},
        "cuts": c["cuts"] if z.get("jumpCutZoom", True) else [], "zooms": zooms,
        "drift": z.get("drift", True), "focusY": z.get("focusY", 0.38), "focusX": z.get("focusX", 0.5),
        "inserts": inserts, "progressBar": cr.get("progressBar", True), "jobDir": f"jobs/{name}",
        "scene": None, "segCuts": c["cuts"], "broll": broll,
        "grade": cr.get("grade") or ("saturate(0.82) contrast(0.93) sepia(0.14) brightness(1.03)" if cap.get("theme") == "poster" else ""),
        "fgSrc": f"jobs/{name}/fg.webm" if os.path.exists(os.path.join(PUBLIC, "jobs", name, "fg.webm")) else None,
        "rome": ({**cr["rome"], "frame": f"jobs/{name}/{cr['rome'].get('frame', 'fx/rome/frame.png')}"} if cr.get("rome") else None),
    }
    if cap.get("style", "scene") == "scene" and os.path.exists(os.path.join(WORK, name, "scene.json")):
        sys.path.insert(0, os.path.join(ROOT, "pipeline"))
        from styler import style_pages
        sp, track, has_fg = style_pages(os.path.join(WORK, name), cap_pages, cr, fps)
        tdur = float(cr.get("title", {}).get("duration", 0)) if cr.get("title", {}).get("text") else 0
        if cap.get("theme") == "poster" and tdur:  # пока висит заголовок-постер, верхние субтитры не показываем
            sp = [pg for pg in sp if pg["end"] > tdur + 0.2]
            for pg in sp: pg["start"] = max(pg["start"], tdur + 0.1)
        for pg in sp:  # над B-roll субтитры не привязаны к сцене
            if pg.get("style") != "rome" and any(pg["start"] < b["start"] + b["duration"] and pg["end"] > b["start"] for b in broll):
                pg["mode"] = "overlay"
                pg["box"] = [0.05, 0.13, 0.9, 0.24] if pg.get("style") == "poster" else ([0.08, 0.58, 0.84, 0.17] if H > W else [0.15, 0.68, 0.7, 0.18])
        props["scene"] = {"pages": sp, "track": track, "fg": f"jobs/{name}/fg.webm" if has_fg else None}
        props["captions"]["enabled"] = False
        pc = next((pg["colors"].get("headline") for pg in sp if pg.get("style") == "poster"), None)
        if pc: props["captions"]["posterColor"] = pc
        if cr.get("sfx", {}).get("auto", True):  # звуки на появление встроенного текста
            last = -9
            for pg in sp:
                if pg["mode"] == "behind":
                    sfx.append({"t": max(0, pg["start"] - 0.12), "name": "whoosh", "vol": 0.4}); last = pg["start"]
                elif pg["start"] - last > 1.2:
                    sfx.append({"t": pg["start"], "name": "swipe", "vol": 0.16}); last = pg["start"]
            sfx[:] = [x for x in sfx if x["t"] < dur]
    return props, cr, sfx


def cmd_render(a):
    name = a.name; d = os.path.join(WORK, name)
    pub = os.path.join(PUBLIC, "jobs", name); os.makedirs(pub, exist_ok=True)
    cut = os.path.join(d, "cut.mp4"); pc = os.path.join(pub, "cut.mp4")
    if not os.path.exists(pc) or os.path.getmtime(pc) < os.path.getmtime(cut): shutil.copy(cut, pc)
    props, cr, sfx = build_props(name, a.preview)
    with open(os.path.join(d, "props.json"), "w", encoding="utf-8") as fh: json.dump(props, fh, ensure_ascii=False)
    silent = os.path.join(d, "render_video.mp4")
    cmd = ["npx", "remotion", "render", "src/index.ts", "Montage", silent, f"--props={os.path.join(d, 'props.json')}",
           "--muted", "--browser-executable=/opt/pw-browsers/chromium", "--concurrency=1",  # при >1 часть кадров рисовалась без субтитров (мигание) — проверено 19.12
           "--codec=h264", "--crf=18", "--log=error"]
    if a.preview: cmd += ["--scale=0.5"]
    if a.frames: cmd += [f"--frames={a.frames}"]
    sh(cmd, cwd=REMOTION)
    # ---- звук: голос + музыка с дакингом + эффекты
    dur = props["durationInFrames"] / props["fps"]
    ins = ["-i", silent, "-i", cut]; fl = []; mix = []
    fl.append("[1:a]highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,asplit=2[voice][sc]")
    mix.append("[voice]")
    n = 2
    mus = cr.get("music", {}).get("file")
    if mus:
        ins += ["-stream_loop", "-1", "-i", os.path.join(pub, mus)]
        vol = cr["music"].get("volume", 0.14)
        mst = float(cr["music"].get("start", 0))
        fl.append(f"[{n}:a]atrim={mst:.3f}:{mst + dur:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume={vol},"
                  f"afade=t=in:d=1,afade=t=out:st={max(0, dur - 2.5):.3f}:d=2.5[mraw]")
        fl.append("[mraw][sc]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=400:makeup=1[music]")
        mix.append("[music]"); n += 1
    else:
        fl.append("[sc]anullsink")
    for k, b in enumerate(props.get("broll", [])):
        if not b.get("audio"): continue
        lead = min(b["jlead"], b["start"], b["in"]); tot = lead + b["duration"] + b["ltail"]
        ins += ["-ss", f"{b['in'] - lead:.3f}", "-t", f"{tot:.3f}", "-i", os.path.join(pub, b["src"])]
        ms = int((b["start"] - lead) * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={b['vol']},"
                  f"afade=t=in:d={max(0.05, lead):.3f},afade=t=out:st={max(0, tot - max(0.05, b['ltail'])):.3f}:d={max(0.05, b['ltail']):.3f},"
                  f"adelay={ms}|{ms}[b{k}]")
        mix.append(f"[b{k}]"); n += 1
    sfxdir = os.path.join(ROOT, "assets", "sfx")
    for k, s in enumerate(sfx):
        f = os.path.join(sfxdir, s["name"] + ".wav")
        if not os.path.exists(f): print("  нет звука", s["name"], file=sys.stderr); continue
        ins += ["-i", f]; ms = int(s["t"] * 1000)
        fl.append(f"[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={s['vol']},adelay={ms}|{ms}[s{k}]")
        mix.append(f"[s{k}]"); n += 1
    fl.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,"
              f"loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]")
    script = os.path.join(d, "mix.ffscript")
    with open(script, "w") as fh: fh.write(";\n".join(fl))
    os.makedirs(OUT, exist_ok=True)
    final = os.path.join(OUT, f"{name}{'_preview' if a.preview else ''}.mp4")
    sh(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex_script", script, "-map", "0:v", "-map", "[aout]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", final])
    # описание с авторскими правами
    credits = []
    if mus and cr["music"].get("credit"): credits.append("Music: " + cr["music"]["credit"])
    cp = os.path.join(d, "credits.json")
    if os.path.exists(cp):
        used = {i.get("src") for i in cr.get("inserts", [])}
        for r in json.load(open(cp)):
            if r["file"] in used: credits.append(f"Image: {r.get('title')} — {r.get('credit')} ({r.get('license')})")
    with open(os.path.join(OUT, f"{name}_credits.txt"), "w", encoding="utf-8") as fh: fh.write("\n".join(credits) + "\n")
    print(f"[render] готово: {final}")


# ---------------------------------------------------------------- auto
def cmd_auto(a):
    name = cmd_transcribe(a); a.name = name
    cmd_autocut(a); cmd_cut(a); a.force = False; cmd_draft(a)
    print(f"Дальше: правь work/{name}/creative.json и запускай render {name}")


def main():
    P = argparse.ArgumentParser(); S = P.add_subparsers(dest="cmd", required=True)
    s = S.add_parser("transcribe"); s.add_argument("video"); s.add_argument("--name"); s.add_argument("--model", default="large-v3-turbo"); s.add_argument("--lang", default="ru")
    s = S.add_parser("auto"); s.add_argument("video"); s.add_argument("--name"); s.add_argument("--model", default="large-v3-turbo"); s.add_argument("--lang", default="ru")
    s.add_argument("--pace", default="normal"); s.add_argument("--format", default="vertical")
    s = S.add_parser("autocut"); s.add_argument("name")
    for c in ("drop", "keep"):
        s = S.add_parser(c); s.add_argument("name"); s.add_argument("refs", nargs="+"); s.add_argument("--reason")
    s = S.add_parser("cut"); s.add_argument("name"); s.add_argument("--pace", default="normal", choices=PACE)
    s = S.add_parser("draft"); s.add_argument("name"); s.add_argument("--format", default="vertical", choices=FORMATS); s.add_argument("--force", action="store_true")
    s = S.add_parser("image"); s.add_argument("name"); s.add_argument("query"); s.add_argument("--count", type=int, default=3); s.add_argument("--any-license", action="store_true")
    s = S.add_parser("music"); s.add_argument("name"); s.add_argument("--mood", default="energetic"); s.add_argument("--pick", type=int, default=0); s.add_argument("--track", help="часть названия трека")
    s = S.add_parser("render"); s.add_argument("name"); s.add_argument("--preview", action="store_true"); s.add_argument("--frames")
    a = P.parse_args()
    {"transcribe": cmd_transcribe, "auto": cmd_auto, "autocut": cmd_autocut, "drop": cmd_drop,
     "keep": lambda a: cmd_drop(a, True), "cut": cmd_cut, "draft": cmd_draft, "image": cmd_image,
     "music": cmd_music, "render": cmd_render}[a.cmd](a)


if __name__ == "__main__":
    main()
