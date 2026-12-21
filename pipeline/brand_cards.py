"""Фирменные статичные сторис (не праздничные): факты, советы, опросы, викторина, связь.
Стиль как у одобренных обложек: Unbounded 900 белым + Caveat жёлтым, жёлтая плашка-рубрика, тёмные градиенты.
  python3 pipeline/brand_cards.py [имя ...]   → output/stories/brand/*.jpg
"""
import os, sys, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from covers import font, text, W, H                                   # noqa: E402
from story_cards import best_frame, photo, gradient, arrow_down, ROOT  # noqa: E402

OUT = os.path.join(ROOT, "output", "stories", "brand"); os.makedirs(OUT, exist_ok=True)
Y = (255, 213, 74); WHITE = (255, 255, 255); INK = (20, 20, 22)
BIG = lambda s: font("unbounded", 900, s)
MID = lambda s: font("unbounded", 700, s)
HAND = lambda s: font("caveat", 700, s)
WA = "WhatsApp: +7 705 901 98 11"
ADDR = "г. Тараз, ул. Тауке хана, 33В"


def pill(img, cx, cy, s, size=34, bg=Y, fg=INK, padx=28, pady=14):
    d = ImageDraw.Draw(img); f = MID(size)
    bb = d.textbbox((cx, cy), s, font=f, anchor="mm")
    d.rounded_rectangle((bb[0] - padx, bb[1] - pady, bb[2] + padx, bb[3] + pady + 2), 60, fill=bg)
    d.text((cx, cy), s, font=f, fill=fg, anchor="mm")
    return bb


def head(img, kicker):
    text(img, (540, 262), "G R A N I T A S   T E A M", MID(28), sh=2, blur=6)
    pill(img, 540, 330, kicker)


def frame_of(path_or_clip, t=None):
    if path_or_clip.endswith(".mp4"):
        p = os.path.join(ROOT, "work", "_stories", os.path.basename(path_or_clip) + ".png")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-sseof" if t is None else "-ss", "-0.1" if t is None else str(t), "-i", path_or_clip, "-frames:v", "1", p], check=True)
        return cv2.imread(p)
    return best_frame(path_or_clip)


def block(img, lines, y_bottom, size=84, sub=None, sub_size=72, x=70):
    """заголовок (строки) + рукописная подпись, выровнены по левому краю, низ блока на y_bottom"""
    f = BIG(size); lh = int(size * 1.1)
    hs = int(sub_size * 1.15) if sub else 0
    y = y_bottom - hs - lh * len(lines)
    for i, ln in enumerate(lines):
        text(img, (x, y + i * lh), ln, f, anchor="la", sh=6, blur=10)
    if sub:
        text(img, (x + 6, y + lh * len(lines) + 6), sub, HAND(sub_size), fill=Y, anchor="la", sh=4, blur=8)


def split(top, bot, seam=960):
    img = Image.new("RGB", (W, H)); img.paste(top.crop((0, (H - seam) // 2, W, (H - seam) // 2 + seam)), (0, 0))
    img.paste(bot.crop((0, (H - (H - seam)) // 2, W, (H - (H - seam)) // 2 + (H - seam))), (0, seam))
    ImageDraw.Draw(img).rectangle((0, seam - 7, W, seam + 7), fill=Y)
    return img


# ------------------------------------------------------------------ карточки
def f01_mramor_kislota():
    img = photo(best_frame("IMG_9882"), fy=0.5, bokeh=0.6, warm=0.3)
    img = gradient(img, 0, 520, a0=0.6, a1=0.0); img = gradient(img, 820, 1500, a0=0.0, a1=0.88)
    head(img, "ФАКТ")
    block(img, ["Мрамор", "боится кислоты"], 1250, 88, "оставляет матовые пятна:", 70)
    x = 70
    for w in ("ЛИМОН", "УКСУС", "ВИНО"):
        bb = ImageDraw.Draw(img).textbbox((0, 0), w, font=MID(40))
        cx = x + (bb[2] - bb[0]) // 2 + 30
        pill(img, cx, 1340, w, 40, bg=WHITE, fg=(200, 30, 40))
        x += bb[2] - bb[0] + 90
    text(img, (70, 1450), "На кухню, где много готовят, — лучше гранит", MID(30), anchor="la", sh=3, blur=6)
    return img


def f02_granit():
    img = photo(best_frame("IMG_8081"), fy=0.5, bokeh=0.5, warm=0.2)
    img = gradient(img, 0, 520, a0=0.6, a1=0.0); img = gradient(img, 820, 1500, a0=0.0, a1=0.88)
    head(img, "ФАКТ")
    block(img, ["Гранит не боится", "горячей", "сковороды"], 1420, 80, "и ножа тоже", 80)
    return img


def f03_odinakovyh_net():
    a = photo(best_frame("IMG_9882"), fy=0.45, warm=0.3); b = photo(best_frame("IMG_9879"), fy=0.6, warm=0.3)
    img = Image.new("RGB", (W, H)); img.paste(a.crop((0, 0, W // 2, H)), (0, 0)); img.paste(b.crop((W // 2, 0, W, H)), (W // 2, 0))
    ImageDraw.Draw(img).rectangle((W // 2 - 6, 0, W // 2 + 6, H), fill=Y)
    img = gradient(img, 0, 520, a0=0.65, a1=0.0); img = gradient(img, 900, 1520, a0=0.0, a1=0.9)
    head(img, "ФАКТ")
    d = ImageDraw.Draw(img); d.ellipse((540 - 90, 720 - 90, 540 + 90, 720 + 90), fill=Y)
    for yy in (690, 750):                     # знак «≠» рисуем линиями (в шрифте его нет)
        d.rounded_rectangle((485, yy - 9, 595, yy + 9), 9, fill=INK)
    d.line([(575, 640), (505, 800)], fill=INK, width=18)
    block(img, ["Двух одинаковых", "плит не бывает"], 1440, 80, "поэтому плиту выбираем вместе — в цеху", 60)
    return img


def f04_kolizey():
    img = photo(frame_of(os.path.join(ROOT, "remotion/public/jobs/travertine/fx/rome/colosseum.mp4")), fy=0.5, warm=0.5)
    img = gradient(img, 0, 520, a0=0.6, a1=0.0); img = gradient(img, 820, 1500, a0=0.0, a1=0.9)
    head(img, "ФАКТ")
    block(img, ["Колизей", "построен", "из травертина"], 1420, 92, "этому камню тысячи лет", 76)
    return img


def f05_kromka():
    src = cv2.imread(os.path.join(ROOT, "input/sinks/sink_grey.jpg"))
    img = photo(src, fy=0.45, zoom=1.25, warm=0.25)
    img = gradient(img, 0, 520, a0=0.6, a1=0.0); img = gradient(img, 860, 1520, a0=0.0, a1=0.9)
    head(img, "СОВЕТ")
    block(img, ["Слабое место", "керамогранита —", "кромка"], 1420, 72, "её нужно правильно обработать", 66)
    return img


def f06_opros_mramor_granit():
    top = photo(best_frame("IMG_9882"), fy=0.5, warm=0.3); bot = photo(best_frame("IMG_8388"), fy=0.5, warm=0.2)
    img = split(top, bot)
    img = gradient(img, 0, 700, a0=0.85, a1=0.0)
    head(img, "ОПРОС")
    text(img, (540, 480), "МРАМОР ИЛИ ГРАНИТ", BIG(66), sh=6, blur=10)
    text(img, (540, 575), "на кухню?", HAND(96), fill=Y, sh=4, blur=8)
    pill(img, 540, 860, "МРАМОР", 44, bg=WHITE)
    pill(img, 540, 1740, "ГРАНИТ", 44, bg=WHITE)
    return img


def f07_viktorina():
    pores = Image.open(os.path.join(ROOT, "remotion/public/jobs/travertine/fx/rome/pores.png")).convert("RGB").resize((W, H))
    img = gradient(pores, 0, 700, a0=0.75, a1=0.0); img = gradient(img, 1300, H, a0=0.0, a1=0.6)
    head(img, "ВИКТОРИНА")
    text(img, (540, 480), "УГАДАЙТЕ КАМЕНЬ", BIG(70), sh=6, blur=10)
    text(img, (540, 575), "по фактуре", HAND(100), fill=Y, sh=4, blur=8)
    arrow_down(img, 540, 650, Y)
    # место под стикер «Викторина» — y 800–1200
    text(img, (540, 1560), "ответ — в следующей сторис", MID(32), sh=3, blur=6)
    return img


def f07b_otvet():
    pores = Image.open(os.path.join(ROOT, "remotion/public/jobs/travertine/fx/rome/pores.png")).convert("RGB").resize((W, H))
    img = gradient(pores, 0, 600, a0=0.7, a1=0.0); img = gradient(img, 800, 1500, a0=0.0, a1=0.9)
    head(img, "ОТВЕТ")
    pill(img, 540, 760, "ТРАВЕРТИН", 72, padx=46, pady=22)
    block(img, ["Поры — следы", "пузырьков газа"], 1430, 82, "камень рождается у горячих источников", 62)
    return img


def f08_opros_mat_glyanec():
    top = photo(best_frame("IMG_9872"), fy=0.5, warm=0.3); bot = photo(best_frame("IMG_8082"), fy=0.5, warm=0.2)
    img = split(top, bot)
    img = gradient(img, 0, 700, a0=0.85, a1=0.0)
    head(img, "ОПРОС")
    text(img, (540, 480), "ГЛЯНЕЦ ИЛИ МАТ?", BIG(76), sh=6, blur=10)
    text(img, (540, 575), "какой камень вам ближе", HAND(84), fill=Y, sh=4, blur=8)
    pill(img, 540, 860, "ГЛЯНЕЦ", 44, bg=WHITE)
    pill(img, 540, 1740, "МАТ", 44, bg=WHITE)
    return img


def f09_raschet():
    img = photo(best_frame("IMG_1737"), fy=0.5, warm=0.3).filter(ImageFilter.GaussianBlur(12))
    img = gradient(img, 0, H, a0=0.6, a1=0.82)
    head(img, "БЕСПЛАТНО")
    text(img, (540, 520), "Пришлите фото", BIG(84), sh=6, blur=10)
    text(img, (540, 625), "кухни или эскиз", BIG(84), sh=6, blur=10)
    text(img, (540, 745), "посчитаем бесплатно", HAND(110), fill=Y, sh=4, blur=8)
    d = ImageDraw.Draw(img)
    steps = [("1", "Фото и размеры", "в WhatsApp или Direct"), ("2", "Подберём камень", "мрамор, гранит, травертин,\nкерамогранит"), ("3", "Сделаем в своём цеху", "в Таразе")]
    for i, (n, a, b) in enumerate(steps):
        y = 930 + i * 190
        d.rounded_rectangle((90, y - 78, 990, y + 78), 30, fill=WHITE)
        d.ellipse((115, y - 52, 219, y + 52), fill=Y)
        d.text((167, y + 2), n, font=BIG(60), fill=INK, anchor="mm")
        d.text((250, y - 30), a, font=MID(40), fill=INK, anchor="lm")
        d.multiline_text((250, y + 4), b, font=MID(24), fill=(110, 110, 116), anchor="la", spacing=2)
    text(img, (540, 1500), WA, MID(36), sh=3, blur=6)
    text(img, (540, 1570), ADDR, MID(32), fill=Y, sh=3, blur=6)
    return img


CARDS = {"f01_mramor_kislota": f01_mramor_kislota, "f02_granit_skovoroda": f02_granit, "f03_odinakovyh_net": f03_odinakovyh_net,
         "f04_kolizey": f04_kolizey, "f05_kromka": f05_kromka, "f06_opros_mramor_granit": f06_opros_mramor_granit,
         "f07_viktorina": f07_viktorina, "f07b_otvet": f07b_otvet, "f08_opros_glyanec_mat": f08_opros_mat_glyanec, "f09_raschet": f09_raschet}

if __name__ == "__main__":
    for n in sys.argv[1:] or list(CARDS):
        CARDS[n]().save(os.path.join(OUT, f"{n}.jpg"), quality=93); print("ok", n)
