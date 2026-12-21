"""Обложки Reels для трёх экспертных роликов (1080x1920; главное — в центре 3:4 для сетки профиля).
  python3 pipeline/covers.py
"""
import os, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
from fontTools.merge import Merger

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PUB = os.path.join(ROOT, "remotion", "public")
OUT = os.path.join(ROOT, "output", "covers"); os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(ROOT, "work", "_covers"); os.makedirs(TMP, exist_ok=True)
W, H = 1080, 1920


def font(base, w, size):
    p = os.path.join(TMP, f"{base}-{w}.ttf")
    if not os.path.exists(p):
        parts = []
        for sub in ("cyrillic", "latin"):
            f = TTFont(os.path.join(PUB, "fonts", f"{base}-{sub}-{w}-normal.woff2")); f.flavor = None
            q = os.path.join(TMP, f"{base}-{sub}-{w}.ttf"); f.save(q); parts.append(q)
        Merger().merge(parts).save(p)
    return ImageFont.truetype(p, size)


def frame(video, t):
    p = os.path.join(TMP, f"{os.path.basename(video)}_{t}.png")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", video, "-frames:v", "1", p], check=True)
    return Image.open(p).convert("RGB").resize((W, H), Image.LANCZOS)


def grade(img, warm=0.0, contrast=1.0, sat=1.0, vign=0.0):
    a = np.asarray(img).astype(np.float32) / 255
    a = (a - 0.5) * contrast + 0.5
    g = a.mean(2, keepdims=True); a = g + (a - g) * sat
    a = a * np.array([1 + 0.08 * warm, 1 + 0.01 * warm, 1 - 0.12 * warm])
    if vign:
        yy, xx = np.mgrid[0:H, 0:W]; d = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)
        a *= (1 - vign * np.clip(d - 0.45, 0, 1) ** 1.4)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def shade(img, box, alpha=0.6, blur=80):
    """мягкое тёмное пятно под текст"""
    m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m); d.ellipse(box, fill=int(255 * alpha))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    dark = Image.new("RGB", (W, H), (12, 7, 2))
    return Image.composite(dark, img, m)


def text(img, xy, s, f, fill=(255, 255, 255), anchor="mm", shadow=(0, 0, 0), sh=8, blur=10, stroke=0, stroke_fill=None, grad=None, spacing=0):
    """текст с мягкой тенью; grad — (верх, низ) цвета градиента (золото)"""
    layer = Image.new("L", (W, H), 0)
    ImageDraw.Draw(layer).text(xy, s, font=f, fill=255, anchor=anchor, stroke_width=stroke, align="center", spacing=spacing)
    if shadow is not None:
        sm = layer.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * 0.85))
        img.paste(Image.new("RGB", (W, H), shadow), (0, sh), sm)
    if grad:
        bb = layer.getbbox() or (0, 0, W, H)
        g = np.zeros((H, W, 3), np.float32); y0, y1 = bb[1], bb[3]
        for i, c in enumerate(grad):
            pass
        stops = np.linspace(y0, y1, len(grad))
        ys = np.arange(H)
        for ch in range(3):
            g[:, :, ch] = np.interp(ys, stops, [c[ch] for c in grad])[:, None]
        img.paste(Image.fromarray(g.astype(np.uint8)), (0, 0), layer)
    else:
        img.paste(Image.new("RGB", (W, H), fill), (0, 0), layer)
        if stroke and stroke_fill:
            pass
    return img


GOLD = [(255, 244, 200), (241, 207, 122), (201, 149, 54), (140, 91, 23)]


def travertine():
    img = frame(os.path.join(PUB, "jobs/travertine/fx/rome/colosseum.mp4"), 3.15)
    img = grade(img, warm=1.0, contrast=1.08, sat=0.95, vign=0.5)
    img = shade(img, (40, 430, 1040, 1180), 0.72, 90)
    fr = Image.open(os.path.join(PUB, "jobs/travertine/fx/rome/frame.png")).convert("RGBA")
    img.paste(fr, (0, 0), fr)
    text(img, (540, 590), "ИЗ НЕГО ПОСТРОИЛИ РИМ", font("forum", 400, 62), fill=(246, 235, 211), sh=4, blur=8)
    text(img, (540, 760), "ТРАВЕРТИН", font("forum", 400, 178), grad=GOLD, shadow=(40, 22, 4), sh=7, blur=12)
    d = ImageDraw.Draw(img)
    for sx in (-1, 1):
        d.line([(540 + sx * 40, 880), (540 + sx * 300, 880)], fill=(233, 196, 106), width=3)
    d.polygon([(540, 868), (552, 880), (540, 892), (528, 880)], fill=(233, 196, 106))
    text(img, (540, 975), "снова в моде · 2026", font("marck-script", 400, 84), fill=(241, 207, 122), sh=5, blur=10)
    img.save(os.path.join(OUT, "travertine_cover.jpg"), quality=94)


def stones():
    img = frame(os.path.join(ROOT, "work/stones/cut.mp4"), 10.5)
    img = grade(img, warm=0.2, contrast=1.06, sat=1.05, vign=0.35)
    img = shade(img, (-120, 900, 1200, 1720), 0.75, 90)
    names = [("marble", "мрамор"), ("granite", "гранит"), ("travertine", "травертин"), ("porcelain", "керамогранит")]
    D = 176; gap = 56; x0 = (W - (4 * D + 3 * gap)) // 2; y0 = 905
    for i, (k, lab) in enumerate(names):
        sw = Image.open(os.path.join(PUB, f"jobs/stones/fx/pick/{k}.png")).convert("RGBA")
        sw = sw.crop(sw.getbbox()); s = max(sw.size); sq = Image.new("RGBA", (s, s), (0, 0, 0, 0)); sq.paste(sw, ((s - sw.width) // 2, (s - sw.height) // 2))
        sq = sq.resize((D, D), Image.LANCZOS)
        x = x0 + i * (D + gap)
        ring = Image.new("L", (D + 16, D + 16), 0); ImageDraw.Draw(ring).ellipse((0, 0, D + 15, D + 15), fill=255)
        img.paste(Image.new("RGB", (D + 16, D + 16), (255, 255, 255)), (x - 8, y0 - 8), ring)
        circ = Image.new("L", (D, D), 0); ImageDraw.Draw(circ).ellipse((0, 0, D - 1, D - 1), fill=255)
        bgc = Image.new("RGB", (D, D), (40, 40, 44)); bgc.paste(sq, (0, 0), sq)
        img.paste(bgc, (x, y0), circ)
        text(img, (x + D // 2, y0 + D + 42), lab, font("caveat", 700, 44), fill=(255, 213, 74), sh=3, blur=6)
    f = font("unbounded", 900, 112)
    text(img, (540, 1290), "ЧТО ВЫБРАТЬ", f, sh=6, blur=10)
    d = ImageDraw.Draw(img)
    bb = d.textbbox((540, 1430), "НА КУХНЮ?", font=f, anchor="mm")
    d.rounded_rectangle((bb[0] - 26, bb[1] - 18, bb[2] + 26, bb[3] + 22), radius=18, fill=(255, 213, 74))
    text(img, (540, 1430), "НА КУХНЮ?", f, fill=(20, 20, 24), shadow=None)
    img.save(os.path.join(OUT, "stones_cover.jpg"), quality=94)


def pinterest():
    img = frame(os.path.join(ROOT, "work/pinterest/cut.mp4"), 0.8)
    img = grade(img, warm=0.15, contrast=1.05, sat=1.05, vign=0.3)
    img = shade(img, (-200, 120, 1280, 520), 0.55, 80)
    img = shade(img, (-200, 1150, 1280, 1800), 0.7, 90)
    text(img, (540, 300), "КЛИЕНТ ПРИНЁС ФОТО", font("unbounded", 700, 56), sh=4, blur=8)
    text(img, (540, 380), "ИЗ PINTEREST", font("unbounded", 700, 56), fill=(255, 213, 74), sh=4, blur=8)
    text(img, (540, 1340), "«ХОЧУ ТАК ЖЕ»", font("fira-sans-extra-condensed", 900, 156), sh=8, blur=12)
    text(img, (500, 1500), "вот что я ответил", font("caveat", 700, 82), fill=(255, 213, 74), sh=4, blur=8)
    d = ImageDraw.Draw(img)   # стрелка вниз от руки
    d.line([(845, 1470), (852, 1556)], fill=(255, 213, 74), width=9); d.line([(822, 1526), (852, 1562), (880, 1522)], fill=(255, 213, 74), width=9, joint="curve")
    img.save(os.path.join(OUT, "pinterest_cover.jpg"), quality=94)


if __name__ == "__main__":
    travertine(); stones(); pinterest()
    print("done", OUT)
