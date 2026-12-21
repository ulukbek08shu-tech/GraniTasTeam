# Готовит основу для вариантов: стирает слоган «Сочно. Хрустяще…» и текст «Попробуй сейчас!».
import cv2, numpy as np, sys
src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src)
b, g, r = [im[..., i].astype(float) for i in range(3)]
lum = .299*r + .587*g + .114*b
mx, mn = im.max(-1).astype(float), im.min(-1).astype(float)
sat = (mx - mn) / np.maximum(mx, 1)
H, W = lum.shape; yy, xx = np.mgrid[:H, :W]

# 1) слоган: тёмный текст на размытом фоне -> inpaint
tag = (xx >= 760) & (xx <= 1252) & (yy <= 452) & ((yy >= 307) | ((xx >= 880) & (yy >= 291)))
dark = tag & (lum < 125)
mask = cv2.dilate(dark.astype(np.uint8) * 255, np.ones((5, 5), np.uint8), iterations=2)
im = cv2.inpaint(im, mask, 9, cv2.INPAINT_TELEA)
# лёгкое размытие заплатки, чтобы совпадало с боке
blur = cv2.GaussianBlur(im, (0, 0), 6)
m = cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), 4)[..., None]
im = (im * (1 - m) + blur * m).astype(np.uint8)

# 2) «Попробуй сейчас!»: белые буквы внутри коричневого мазка -> коричневый
cta = (xx >= 985) & (xx <= 1252) & ((yy >= 902) | ((xx >= 1040) & (yy >= 894))) & (yy <= 1032) & ~((xx >= 1160) & (yy >= 1008)) & ~((xx < 1040) & (yy < 918))
white = cta & (lum > 150) & (sat < .55)
wm = cv2.dilate(white.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2).astype(bool) & cta
brown_px = im[cta & (lum < 70)]
fill = np.median(brown_px, axis=0)
im[wm] = fill
print('inpainted', int(dark.sum()), 'px; cta recolor', int(wm.sum()), 'px; brown', fill)
cv2.imwrite(out, im)
