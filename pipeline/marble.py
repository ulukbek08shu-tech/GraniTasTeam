"""Процедурные текстуры мрамора/травертина: python3 pipeline/marble.py OUT_DIR"""
import numpy as np, cv2, sys, os

def fbm(h, w, seed, octaves=6, base=4):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        g = base * 2 ** o
        n = rng.random((g + 1, int(g * w / h) + 1)).astype(np.float32)
        out += cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) * amp; tot += amp; amp *= 0.5
    return out / tot

def marble(h, w, seed, angle=0.6, freq=3.2, turb=9.0, base=(240, 237, 232), vein=(92, 96, 104), gold=None):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); s = max(h, w); x /= s; y /= s
    t = fbm(h, w, seed, octaves=7, base=3)
    t2 = fbm(h, w, seed + 5, octaves=7, base=5)
    d = x * np.cos(angle) + y * np.sin(angle)
    # главные прожилки: разная толщина (толщина плавает по шуму)
    v = np.abs(np.sin(d * freq * np.pi + t * turb))
    width = 0.07 + 0.15 * fbm(h, w, seed + 11, base=2)
    main = np.clip(1 - v / width, 0, 1) ** 1.3
    # тонкая сетка второстепенных прожилок под другим углом
    v2 = np.abs(np.sin((x * np.cos(angle + 1.1) + y * np.sin(angle + 1.1)) * freq * 2.3 * np.pi + t2 * turb * 1.3))
    fine = np.clip(1 - v2 / 0.025, 0, 1) * (fbm(h, w, seed + 13, base=3) > 0.5)
    # облачные серые разводы
    cloud = np.clip((fbm(h, w, seed + 17, octaves=6, base=2) - 0.45) * 2.2, 0, 1) * 0.35
    halo = cv2.GaussianBlur(main, (0, 0), s * 0.012) * 0.45
    k = np.clip(main * 0.9 + fine * 0.45 + halo + cloud, 0, 1)[..., None]
    img = np.array(base, np.float32)[None, None] * (0.95 + 0.05 * t2[..., None])
    img = img * (1 - k * 0.8) + np.array(vein, np.float32) * (k * 0.8)
    if gold is not None:
        v3 = np.abs(np.sin((x * np.cos(angle + 0.5) + y * np.sin(angle + 0.5)) * freq * 0.8 * np.pi + fbm(h, w, seed + 3, base=3) * turb))
        g = np.clip(1 - v3 / 0.03, 0, 1) * (fbm(h, w, seed + 19, base=2) > 0.45)
        img = img * (1 - g[..., None] * 0.75) + np.array(gold, np.float32) * g[..., None] * 0.75
    sheen = np.clip(1 - np.hypot(x - 0.25, y - 0.15) * 1.2, 0, 1) ** 2 * 16
    img = np.clip(img + sheen[..., None], 0, 255)
    return cv2.cvtColor(img.astype(np.uint8), cv2.COLOR_RGB2BGR)

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    cv2.imwrite(f"{out}/slabA.jpg", marble(1536, 1024, 11, angle=0.9, gold=(196, 158, 86)), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/slabB.jpg", marble(1536, 1024, 29, angle=2.3, freq=2.4, turb=11, vein=(64, 68, 78)), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/face_front.jpg", marble(768, 1024, 41, angle=0.4), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/face_top.jpg", marble(768, 1024, 41, angle=1.3), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/face_side.jpg", marble(768, 768, 52, angle=0.8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/cutL.jpg", marble(768, 768, 11, angle=0.9, gold=(196, 158, 86)), [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f"{out}/cutR.jpg", marble(768, 768, 29, angle=2.3, freq=2.4, turb=11, vein=(64, 68, 78)), [cv2.IMWRITE_JPEG_QUALITY, 92])
    print("ok")
