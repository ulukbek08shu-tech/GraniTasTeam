"""Статичные сторис (1080x1920) из кадров работ: «реалистичное фото» (лучший кадр 4K, шумодав, цвет, размытие фона по глубине)
+ оформление новогодней акции −15% в стиле промо (Fira Sans Extra Condensed 900 / Unbounded / Great Vibes, красный + золото, снег, боке).
  python3 pipeline/story_cards.py [имя ...]      → output/stories/ny15/*.jpg
Важное держим в зоне y 250–1600 (сверху имя профиля, снизу поле ответа).
"""
import os, sys, subprocess, random
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from covers import font, text, shade, W, H          # noqa: E402
from photo2video import depth_map, enhance          # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DRIVE = os.path.join(ROOT, "input", "drive")
OUT = os.path.join(ROOT, "output", "stories", "ny15"); os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(ROOT, "work", "_stories"); os.makedirs(TMP, exist_ok=True)
RED, RED_D, GOLD = (217, 19, 28), (122, 7, 16), (255, 198, 90)
WHITE = (255, 255, 255)
HEAD = lambda s: font("fira-sans-extra-condensed", 900, s)
SMALL = lambda s: font("unbounded", 700, s)
SCRIPT = lambda s: font("great-vibes", 400, s)
PHONES = "+7 705 901 98 11  ·  +7 747 528 88 88"
ADDRESS = "г. Тараз, ул. Тауке хана, 33В"


# ------------------------------------------------------------------ фото
def best_frame(clip, n=14):
    """самый резкий кадр клипа (4K, с учётом поворота)"""
    cache = os.path.join(TMP, f"{clip}.png")
    if os.path.exists(cache): return cv2.imread(cache)
    src = os.path.join(DRIVE, f"{clip}.MOV")
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
    best, bs = None, -1
    for k in range(n):
        t = dur * (0.08 + 0.84 * k / (n - 1)); p = os.path.join(TMP, "_f.png")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", p], check=True)
        im = cv2.imread(p); g = cv2.cvtColor(cv2.resize(im, (540, 960)), cv2.COLOR_BGR2GRAY)
        s = cv2.Laplacian(g, cv2.CV_64F).var()
        if s > bs: best, bs = im, s
    cv2.imwrite(cache, best); return best


def photo(img, fx=0.5, fy=0.5, zoom=1.0, bokeh=0.0, warm=0.35, bright=1.0):
    """кадр → 1080x1920 «как фото»: кадрирование по точке, шумодав, контраст, тёплый тон, размытие дальнего плана по карте глубины"""
    h, w = img.shape[:2]
    k = max(W / w, H / h) * zoom
    img = cv2.resize(img, (int(w * k + 0.5), int(h * k + 0.5)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LANCZOS4)
    h, w = img.shape[:2]; x0 = int((w - W) * fx); y0 = int((h - H) * fy)
    img = img[y0:y0 + H, x0:x0 + W].copy()
    img = enhance(img)
    if bokeh > 0:
        d = depth_map(img)
        far = np.clip((0.55 - d) / 0.45, 0, 1)[..., None]           # 1 = далеко
        bl = cv2.GaussianBlur(img, (0, 0), 14 * bokeh)
        img = (img * (1 - far) + bl * far).astype(np.uint8)
    a = img.astype(np.float32) / 255
    a = a * np.array([1 - 0.07 * warm, 1 + 0.0 * warm, 1 + 0.06 * warm]) * bright   # BGR: теплее
    a = np.clip((a - 0.5) * 1.06 + 0.5, 0, 1)
    sh = cv2.GaussianBlur(a, (0, 0), 2.0); a = np.clip(a + (a - sh) * 0.6, 0, 1)    # лёгкая резкость
    return Image.fromarray(cv2.cvtColor((a * 255).astype(np.uint8), cv2.COLOR_BGR2RGB))


def gradient(img, y0, y1, color=(10, 4, 2), a0=0.0, a1=0.85):
    m = np.zeros((H, W), np.float32); ys = np.arange(H)
    m[:] = np.clip((ys - y0) / max(1, (y1 - y0)), 0, 1)[:, None] * (a1 - a0) + a0
    m[ys < y0] = a0 if y0 > 0 else m[ys < y0]
    img.paste(Image.new("RGB", (W, H), color), (0, 0), Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)))
    return img


def snow(img, n=160, seed=1, big=False):
    rnd = random.Random(seed)
    for layer, (cnt, r0, r1, bl, al) in enumerate([(n, 2, 5, 0.6, 210), (n // 3, 6, 11, 2.5, 150)] + ([(n // 10, 14, 24, 7, 90)] if big else [])):
        m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
        for _ in range(cnt):
            x, y, r = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(r0, r1)
            d.ellipse((x - r, y - r, x + r, y + r), fill=int(al * rnd.uniform(0.5, 1)))
        img.paste(Image.new("RGB", (W, H), WHITE), (0, 0), m.filter(ImageFilter.GaussianBlur(bl)))
    return img


def lights(img, n=26, seed=2, top=True):
    """золотые огни-боке (как гирлянда не в фокусе)"""
    rnd = random.Random(seed)
    m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
    for _ in range(n):
        x = rnd.uniform(-60, W + 60); y = rnd.uniform(-40, 330) if top else rnd.uniform(0, H)
        r = rnd.uniform(18, 60); d.ellipse((x - r, y - r, x + r, y + r), fill=int(rnd.uniform(70, 170)))
    m = m.filter(ImageFilter.GaussianBlur(6))
    base = np.asarray(img).astype(np.float32); g = np.asarray(m).astype(np.float32)[..., None] / 255
    out = 255 - (255 - base) * (1 - g * np.array(GOLD) / 255)      # screen
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def round_paste(img, ph, box, r=36, border=0, bcol=WHITE, shadow=True):
    x0, y0, x1, y1 = box; ph = ph.resize((x1 - x0, y1 - y0), Image.LANCZOS)
    if shadow:
        sm = Image.new("L", (W, H), 0); ImageDraw.Draw(sm).rounded_rectangle((x0, y0 + 18, x1, y1 + 18), r, fill=150)
        img.paste(Image.new("RGB", (W, H), (0, 0, 0)), (0, 0), sm.filter(ImageFilter.GaussianBlur(22)))
    if border:
        bm = Image.new("L", (W, H), 0); ImageDraw.Draw(bm).rounded_rectangle((x0 - border, y0 - border, x1 + border, y1 + border), r + border, fill=255)
        img.paste(Image.new("RGB", (W, H), bcol), (0, 0), bm)
    m = Image.new("L", (x1 - x0, y1 - y0), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), r, fill=255)
    img.paste(ph, (x0, y0), m)
    return img


def badge(img, cx, cy, r=150, rot=-12, label="−15%"):
    """круглая наклейка −15%: золото, красный текст, поворот"""
    S = r * 2 + 40
    b = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    n = 28; pts = []
    for i in range(n * 2):
        a = np.pi * i / n; rr = r if i % 2 == 0 else r * 0.9
        pts.append((S / 2 + rr * np.cos(a), S / 2 + rr * np.sin(a)))
    d.polygon(pts, fill=GOLD + (255,))
    d.ellipse((S / 2 - r * 0.8, S / 2 - r * 0.8, S / 2 + r * 0.8, S / 2 + r * 0.8), outline=RED + (255,), width=5)
    d.text((S / 2, S / 2 + 4), label, font=HEAD(int(r * 0.95)), fill=RED + (255,), anchor="mm")
    b = b.rotate(rot, resample=Image.BICUBIC)
    sh = Image.new("L", (W, H), 0); sh.paste(b.split()[3].point(lambda v: int(v * 0.55)), (int(cx - S / 2), int(cy - S / 2 + 14)))
    img.paste(Image.new("RGB", (W, H), (0, 0, 0)), (0, 0), sh.filter(ImageFilter.GaussianBlur(14)))
    img.paste(b, (int(cx - S / 2), int(cy - S / 2)), b)
    return img


def brand(img, y=262, col=WHITE):
    text(img, (540, y), "G R A N I T A S   T E A M", SMALL(30), fill=col, sh=2, blur=6)
    return img


def red_panel(img, y, slope=70, col=RED):
    """красная плашка снизу со скошенным верхом"""
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, y + slope), (W, y), (W, H), (0, H)], fill=255)
    img.paste(Image.new("RGB", (W, H), col), (0, 0), m)
    g = Image.new("L", (W, H), 0); ImageDraw.Draw(g).polygon([(0, y + slope), (W, y), (W, y + 8), (0, y + slope + 8)], fill=255)
    img.paste(Image.new("RGB", (W, H), GOLD), (0, 0), g)
    return img


def arrow_down(img, cx, y, col=WHITE, s=1.0):
    d = ImageDraw.Draw(img)
    d.line([(cx, y), (cx, y + 70 * s)], fill=col, width=int(10 * s))
    d.line([(cx - 34 * s, y + 40 * s), (cx, y + 78 * s), (cx + 34 * s, y + 40 * s)], fill=col, width=int(10 * s), joint="curve")


# ------------------------------------------------------------------ сторис
def s01_announce():
    img = photo(best_frame("IMG_9871"), fx=0.5, fy=0.55, bokeh=0.5, warm=0.5)
    img = gradient(img, 0, 520, a0=0.55, a1=0.0); img = gradient(img, 900, 1500, a0=0.0, a1=0.88)
    img = lights(img, 30, 3); img = snow(img, 170, 4, big=True)
    brand(img)
    text(img, (540, 430), "Новогодняя", SCRIPT(150), sh=5, blur=10)
    text(img, (540, 590), "АКЦИЯ", HEAD(200), sh=8, blur=14)
    text(img, (540, 1230), "−15%", HEAD(440), grad=[(255, 90, 90), RED, RED_D], shadow=(0, 0, 0), sh=10, blur=18)
    text(img, (540, 1450), "НА ГОТОВЫЕ ИЗДЕЛИЯ", SMALL(50), sh=4, blur=8)
    text(img, (540, 1555), "успейте до Нового года", SCRIPT(96), fill=GOLD, sh=4, blur=8)
    return img


def product(name, clip=None, still=None, fx=0.5, fy=0.5, zoom=1.0, title="", sub="", panel=RED, bokeh=0.8):
    ph = photo(best_frame(clip) if clip else cv2.imread(still), fx=fx, fy=fy, zoom=zoom, bokeh=bokeh, warm=0.4)
    img = ph.copy()
    img = gradient(img, 0, 420, a0=0.5, a1=0.0)
    img = snow(img, 120, hash(name) % 97)
    img = red_panel(img, 1180, 80, panel)
    brand(img)
    text(img, (70, 1345), title, HEAD(170), anchor="lm", sh=6, blur=10)
    text(img, (84, 1462), sub, SCRIPT(104), fill=GOLD, anchor="lm", sh=4, blur=8)
    badge(img, 870, 1010, 150, -12)
    text(img, (540, 1590), "Пишите «СКИДКА» в Direct", SMALL(40), sh=3, blur=6)
    return img


def s03_sinks():
    sk = os.path.join(ROOT, "input", "sinks")
    bg = photo(cv2.imread(os.path.join(sk, "sink_grey.jpg")), bokeh=0.0, warm=0.3)
    img = bg.filter(ImageFilter.GaussianBlur(28)); img = gradient(img, 0, H, a0=0.45, a1=0.75)
    img = lights(img, 24, 7); img = snow(img, 140, 8)
    brand(img)
    big = photo(cv2.imread(os.path.join(sk, "sink_light.jpg")), fy=0.45, bokeh=0.0, warm=0.3)
    bigc = big.crop((60, 300, 1020, 1173))
    bigc = gradient(bigc.resize((W, H)), 0, 700, a0=0.75, a1=0.0).resize((960, 873))
    round_paste(img, bigc, (90, 330, 990, 1150), 40, border=8)
    s1 = photo(cv2.imread(os.path.join(sk, "sink_grey.jpg")), fy=0.4, warm=0.3).crop((40, 640, 1040, 1280))
    s2 = Image.fromarray(cv2.cvtColor(cv2.imread(os.path.join(sk, "sink_dark.jpg")), cv2.COLOR_BGR2RGB)).crop((80, 200, 1200, 917))
    round_paste(img, s1, (90, 1190, 525, 1470), 28, border=7)
    round_paste(img, s2, (555, 1190, 990, 1470), 28, border=7)
    text(img, (140, 440), "РАКОВИНЫ", HEAD(150), anchor="lm", sh=6, blur=10)
    text(img, (150, 545), "из керамогранита", SCRIPT(90), fill=GOLD, anchor="lm", sh=4, blur=8)
    badge(img, 880, 1130, 120, 12)
    text(img, (540, 1560), "Пишите «СКИДКА» в Direct", SMALL(40), sh=3, blur=6)
    return img


def s06_how():
    img = photo(best_frame("IMG_9873"), bokeh=0.0, warm=0.4).filter(ImageFilter.GaussianBlur(18))
    img = gradient(img, 0, H, a0=0.62, a1=0.8); img = lights(img, 26, 11); img = snow(img, 110, 12)
    brand(img)
    text(img, (540, 430), "как получить", SCRIPT(120), fill=GOLD, sh=5, blur=10)
    text(img, (540, 590), "СКИДКУ −15%", HEAD(170), sh=8, blur=12)
    steps = [("1", "Выберите изделие", "из готовых работ"), ("2", "Напишите «СКИДКА»", "в Direct или WhatsApp"), ("3", "Приезжайте в цех", "покажем изделие вживую")]
    d = ImageDraw.Draw(img)
    for i, (n, a, b) in enumerate(steps):
        y = 800 + i * 220
        d.rounded_rectangle((90, y - 85, 990, y + 85), 34, fill=(255, 255, 255))
        d.ellipse((120, y - 60, 240, y + 60), fill=RED)
        d.text((180, y + 4), n, font=HEAD(96), fill=WHITE, anchor="mm")
        d.text((275, y - 26), a, font=SMALL(44), fill=(25, 18, 14), anchor="lm")
        d.text((275, y + 36), b, font=SMALL(30), fill=(120, 90, 70), anchor="lm")
    text(img, (540, 1480), PHONES, SMALL(34), sh=3, blur=6)
    text(img, (540, 1560), ADDRESS, SMALL(34), fill=GOLD, sh=3, blur=6)
    return img


def s07_poll():
    top = photo(best_frame("IMG_9876"), fy=0.6, bokeh=0.7, warm=0.45)
    bot = photo(cv2.imread(os.path.join(ROOT, "input", "sinks", "sink_light.jpg")), fy=0.5, warm=0.3)
    img = Image.new("RGB", (W, H))
    img.paste(top.crop((0, 380, W, 380 + 960)), (0, 0)); img.paste(bot.crop((0, 380, W, 380 + 960)), (0, 960))
    img = gradient(img, 0, 700, a0=0.9, a1=0.0)
    img = snow(img, 110, 14)
    d = ImageDraw.Draw(img); d.rectangle((0, 952, W, 968), fill=GOLD)
    brand(img)
    text(img, (540, 380), "ЧТО ВЫБЕРЕТЕ", HEAD(132), sh=8, blur=12)
    text(img, (540, 500), "СО СКИДКОЙ −15%?", SMALL(50), fill=GOLD, sh=5, blur=10)
    for y, lab in ((800, "СТОЛЕШНИЦА"), (1720, "РАКОВИНА")):
        bb = d.textbbox((540, y), lab, font=SMALL(46), anchor="mm")
        d.rounded_rectangle((bb[0] - 30, bb[1] - 20, bb[2] + 30, bb[3] + 22), 40, fill=RED)
        d.text((540, y), lab, font=SMALL(46), fill=WHITE, anchor="mm")
    return img


def s08_countdown():
    img = photo(best_frame("IMG_9875"), fy=0.45, bokeh=0.0, warm=0.5).filter(ImageFilter.GaussianBlur(10))
    img = gradient(img, 0, H, a0=0.5, a1=0.7); img = lights(img, 60, 21, top=False); img = snow(img, 200, 22, big=True)
    brand(img)
    text(img, (540, 470), "до Нового года", SCRIPT(140), fill=GOLD, sh=5, blur=10)
    text(img, (540, 640), "ОСТАЛОСЬ", HEAD(190), sh=8, blur=12)
    arrow_down(img, 540, 760, GOLD)
    # место под стикер «Обратный отсчёт» — y 880–1150
    text(img, (540, 1300), "Скидка −15% на готовые изделия", SMALL(40), sh=4, blur=8)
    text(img, (540, 1380), "действует до Нового года", SMALL(40), fill=GOLD, sh=4, blur=8)
    text(img, (540, 1540), "Пишите «СКИДКА» в Direct", SMALL(38), sh=3, blur=6)
    return img


def s09_questions():
    img = photo(best_frame("IMG_0090"), fy=0.4, bokeh=0.6, warm=0.4).filter(ImageFilter.GaussianBlur(6))
    img = gradient(img, 0, H, a0=0.55, a1=0.75); img = lights(img, 26, 31); img = snow(img, 120, 32)
    brand(img)
    text(img, (540, 470), "есть вопросы", SCRIPT(140), fill=GOLD, sh=5, blur=10)
    text(img, (540, 640), "ПО АКЦИИ?", HEAD(190), sh=8, blur=12)
    text(img, (540, 770), "что входит · размеры · материалы", SMALL(34), sh=3, blur=6)
    arrow_down(img, 540, 840, GOLD)
    # место под стикер «Вопросы» — y 960–1300
    text(img, (540, 1450), "Ответим в следующих сторис", SMALL(38), sh=3, blur=6)
    text(img, (540, 1540), "скидка −15% на готовые изделия", SCRIPT(76), fill=GOLD, sh=4, blur=8)
    return img


STORIES = {
    "01_anons": s01_announce,
    "02_stoleshnicy": lambda: product("st", "IMG_9873", fx=0.5, fy=0.5, title="СТОЛЕШНИЦЫ", sub="из мрамора"),
    "03_rakoviny": s03_sinks,
    "04_balyustrady": lambda: product("bal", "IMG_0090", fx=0.5, fy=0.35, title="БАЛЮСТРАДЫ", sub="из гранита", panel=(150, 14, 22)),
    "05_stupeni": lambda: product("stp", "IMG_8081", fx=0.5, fy=0.4, title="СТУПЕНИ", sub="и лестницы"),
    "06_kak_poluchit": s06_how,
    "07_opros": s07_poll,
    "08_otschet": s08_countdown,
    "09_voprosy": s09_questions,
}

if __name__ == "__main__":
    names = sys.argv[1:] or list(STORIES)
    for n in names:
        STORIES[n]().save(os.path.join(OUT, f"{n}.jpg"), quality=93)
        print("ok", n)
