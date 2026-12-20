"""
«Режиссёр» встроенных субтитров: место в кадре, шрифты по ролям слов, цвета под кадр.
Используется из montage.py build_props, если есть work/NAME/scene.json.
"""
import colorsys, json, os, re
import numpy as np, cv2

THEMES = {
    # strict — основной строгий, hand — рукописный для служебных слов, accents — каллиграфия/курсив для главных слов
    "modern":  {"strict": ("Unbounded", 900, 0.80), "hand": ("Caveat", 700, 0.46), "accents": [("Great Vibes", 400, 0.50), ("Playfair Display", 900, 0.60, "italic")]},
    "classic": {"strict": ("Montserrat", 900, 0.74), "hand": ("Marck Script", 400, 0.48), "accents": [("Playfair Display", 900, 0.60, "italic"), ("Great Vibes", 400, 0.50)]},
    "bold":    {"strict": ("Russo One", 400, 0.66), "hand": ("Caveat", 700, 0.46), "accents": [("Lobster", 400, 0.52), ("Marck Script", 400, 0.48)]},
}
SMALL = set("и в во на у от из за без для по к ко с со о об а но что чтобы как это же ли бы то не ни раз вы я мы он она они ты его её их мой твой ваш наш".split())
BRAND = [(255, 201, 60), (255, 46, 77), (255, 255, 255)]
# «постер» (образец alex.amadeo): один насыщенный цвет заголовка на весь ролик
POSTER_COLORS = {
    "красный": "#8E1B1B", "синий": "#1F56A6", "желтый": "#F4C63D", "зеленый": "#7CF03C",
    "оранжевый": "#F2701D", "розовый": "#E8457A", "бирюзовый": "#13928F", "фиолетовый": "#5B2A86", "белый": "#FFFFFF",
}


def pick_poster_color(bg_rgb, want=None):
    if want:
        return POSTER_COLORS.get(want.lower().replace("ё", "е"), want)
    best, bc = None, -1
    for name, hx in POSTER_COLORS.items():
        if name == "белый": continue
        rgb = tuple(int(hx[i:i + 2], 16) for i in (1, 3, 5))
        c = contrast(rgb, bg_rgb)
        h1 = colorsys.rgb_to_hsv(*[v / 255 for v in rgb])[0]; h0 = colorsys.rgb_to_hsv(*[v / 255 for v in bg_rgb])[0]
        harmony = 1 + 0.4 * abs(abs(h1 - h0) - 0.5) * -2 + 0.4  # ближе к противоположному оттенку — лучше
        score = c * harmony
        if score > bc: best, bc = hx, score
    return best


def lum(rgb):
    r, g, b = [c / 255 for c in rgb]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def contrast(a, b):
    la, lb = lum(a), lum(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def hexc(rgb): return "#%02X%02X%02X" % tuple(int(max(0, min(255, c))) for c in rgb)


def pick_colors(bg_rgb, palette):
    h, s, v = colorsys.rgb_to_hsv(*[c / 255 for c in bg_rgb])
    main = (255, 255, 255) if lum(bg_rgb) < 0.55 else (22, 22, 26)
    cands = []
    for dh in (0.5, 0.42, 0.58, 1 / 3, -1 / 3):  # комплементарный и триада
        r, g, b = colorsys.hsv_to_rgb((h + dh) % 1, 0.78, 1.0)
        cands.append((r * 255, g * 255, b * 255))
    for p in palette[:4]:  # насыщенные цвета самого кадра
        ph, ps, pv = colorsys.rgb_to_hsv(*[c / 255 for c in p["rgb"]])
        if ps > 0.35:
            r, g, b = colorsys.hsv_to_rgb(ph, min(1, ps * 1.2), 1.0); cands.append((r * 255, g * 255, b * 255))
    cands += BRAND[:2]
    # главный критерий — контраст с фоном, но цвет должен отличаться от основного
    best = max(cands, key=lambda c: contrast(c, bg_rgb) * (0.6 if contrast(c, main) < 1.4 else 1))
    accent = best
    dark = tuple(c * 0.28 for c in bg_rgb) if main == (255, 255, 255) else tuple(min(255, c * 0.5 + 128) for c in bg_rgb)
    ext_accent = tuple(c * 0.45 for c in accent)
    return {"main": hexc(main), "accent": hexc(accent), "extrude": hexc(dark), "extrudeAccent": hexc(ext_accent),
            "hand": hexc(accent if contrast(accent, bg_rgb) > 2.2 else main)}


def roles(words, hl_flags):
    out = []
    for w, hl in zip(words, hl_flags):
        t = re.sub(r"[^\w\-]", "", w.lower())
        if hl: out.append("accent")
        elif t in SMALL or len(t) <= 2: out.append("hand")
        else: out.append("strict")
    if "accent" not in out and len(words) >= 4:  # в длинной фразе выделяем самое длинное слово
        cand = [i for i, r in enumerate(out) if r == "strict"]
        if cand:
            out[max(cand, key=lambda i: len(words[i]))] = "accent"
    return out


def make_lines(words, rl, max_chars=11):
    lines, cur = [], []
    for i, (w, r) in enumerate(zip(words, rl)):
        if r == "accent":
            if cur: lines.append(cur); cur = []
            lines.append([i]); continue
        ln = sum(len(words[j]) + 1 for j in cur) + len(w)
        if cur and ln > max_chars: lines.append(cur); cur = []
        cur.append(i)
    if cur: lines.append(cur)
    return lines


def style_pages(work_dir, cap_pages, cr, fps):
    scene = json.load(open(os.path.join(work_dir, "scene.json")))
    busy = np.load(os.path.join(work_dir, "busy.npz"))
    B = busy["busy"]; step = int(busy["step"]); bh, bw = B.shape[1:]
    V = scene["visible"]; vx0, vy0, vw, vh = V
    vertical = scene["format"] == "vertical"
    cap = cv2.VideoCapture(os.path.join(work_dir, "cut.mp4"))
    cc = cr.get("captions", {})
    theme = THEMES.get(cc.get("theme", "modern"), THEMES["modern"])
    safe_top, safe_bot, safe_r = (0.11, 0.22, 0.14) if vertical else (0.06, 0.12, 0.04)
    poster = cc.get("theme") == "poster"
    poster_color = None
    out = []; behind_count = 0
    for k, pg in enumerate(cap_pages):
        f0 = min(len(scene["frames"]) - 1, int(round(pg["start"] * fps)))
        fr = scene["frames"][f0]
        words = [w["text"] for w in pg["words"]]
        rl = roles(words, [w["hl"] for w in pg["words"]])
        head = fr["h"] if fr["h"] is not None else vy0 + vh * 0.35
        face = fr["f"]
        x_l = vx0 + vw * 0.06; x_r = vx0 + vw * (1 - safe_r)
        top = vy0 + vh * safe_top
        sky_h = head - 0.015 - top
        bi = B[min(len(B) - 1, f0 // step)].astype(np.float32) / 255
        def busy_of(x0, y0, x1, y1):
            a = bi[int(max(0, y0) * bh):max(int(max(0, y0) * bh) + 1, int(min(1, y1) * bh)), int(max(0, x0) * bw):max(int(max(0, x0) * bw) + 1, int(min(1, x1) * bw))]
            return float(a.mean()) if a.size else 1.0
        short = len(words) <= 3 and len("".join(words)) <= 16
        mode = "lower"
        if cc.get("behind", True) and face and short and any(w["hl"] for w in pg["words"]) and behind_count * 4 <= k and k > 1:
            mode = "behind"
        elif sky_h >= vh * 0.15:
            mode = "sky"
        # рамка текста (нормированные координаты исходника)
        if mode == "behind":
            bwid = x_r - x_l
            # на уровне лба и волос: буквы выглядывают по бокам и сверху
            box = [x_l, face[1] - face[3] * 0.75, bwid, face[3] * 0.9]
            behind_count += 1
        elif mode == "sky":
            hgt = min(sky_h, vh * 0.30)
            box = [x_l, head - 0.015 - hgt, x_r - x_l, hgt]
            # прижать к самому спокойному месту по высоте
            best, by = 9, box[1]
            for y in np.linspace(top, head - 0.015 - hgt, 5) if sky_h > hgt else [box[1]]:
                b = busy_of(x_l, y, x_r, y + hgt)
                if b < best: best, by = b, y
            box[1] = float(by)
        else:
            box = [x_l, vy0 + vh * (1 - safe_bot - 0.17), x_r - x_l, vh * 0.15]
        # цвет фона под текстом
        cap.set(cv2.CAP_PROP_POS_FRAMES, f0); ok, img = cap.read()
        if ok:
            ih, iw = img.shape[:2]
            reg = img[int(max(0, box[1]) * ih):int(min(1, box[1] + box[3]) * ih), int(box[0] * iw):int((box[0] + box[2]) * iw)]
            bg = tuple(float(c) for c in reg.reshape(-1, 3).mean(0)[::-1]) if reg.size else (128, 128, 128)
        else:
            bg = (128, 128, 128)
        colors = pick_colors(bg, scene["palette"])
        if poster:
            # постер: всегда верхняя треть, полная ширина; заголовок — главное слово в цвете ролика
            if poster_color is None: poster_color = pick_poster_color(bg, cc.get("posterColor"))
            box = [vx0 + vw * 0.05, vy0 + vh * (safe_top + 0.02), vw * 0.9, vh * 0.24]
            hl_idx = [i for i, w in enumerate(pg["words"]) if w["hl"]]
            # постер закреплён на экране (как в образце): поверх видео, без зума и трекинга
            box = [0.05, safe_top + 0.02, 0.9, 0.24]
            out.append({"start": pg["start"], "end": pg["end"], "mode": "overlay", "style": "poster", "box": [round(v, 4) for v in box],
                        "frame0": f0, "colors": {**colors, "headline": poster_color, "small": "#FFFFFF"},
                        "words": [{**w, "role": "headline" if i in hl_idx else "small",
                                   "text": w["text"].upper() if i in hl_idx else w["text"].lower()} for i, w in enumerate(pg["words"])],
                        "lines": [], "fonts": {}, "anim": "poster", "tilt": 0})
            continue
        if cc.get("theme") == "rome":   # римские капители внизу окна рамки, закреплены на экране; главные слова — золотом
            box = cc.get("romeBox", [0.1, 0.705, 0.8, 0.12])
            out.append({"start": pg["start"], "end": pg["end"], "mode": "overlay", "style": "rome", "box": box, "frame0": f0,
                        "colors": colors, "words": pg["words"], "lines": [], "fonts": {}, "anim": "rome", "tilt": 0})
            continue
        lines = make_lines([w.upper() if r == "strict" else w for w, r in zip(words, rl)], rl)
        acc = theme["accents"][k % len(theme["accents"])]
        fonts = {"strict": theme["strict"], "hand": theme["hand"], "accent": acc}
        out.append({
            "start": pg["start"], "end": pg["end"], "mode": mode, "box": [round(v, 4) for v in box], "frame0": f0,
            "colors": colors, "anim": ["flip", "depth", "swing"][k % 3], "tilt": (-1 if (k % 2) else 1),
            "fonts": {r: {"family": f[0], "weight": f[1], "style": f[3] if len(f) > 3 else "normal"} for r, f in fonts.items()},
            "words": [{**w, "role": r, "text": (w["text"].upper() if r == "strict" else w["text"])} for w, r in zip(pg["words"], rl)],
            "lines": lines,
        })
    cap.release()
    # без «дыр» между страницами: страница держится до начала следующей (если пауза короче 0.7 с) — текст не мигает
    for a, b in zip(out, out[1:]):
        if 0 < b["start"] - a["end"] < 0.7: a["end"] = b["start"]
    track = [f["T"] for f in scene["frames"]]
    return out, track, scene["hasFg"]
