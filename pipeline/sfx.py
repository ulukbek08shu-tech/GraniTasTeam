"""Синтез библиотеки звуковых эффектов (без внешних файлов, без лицензий)."""
import numpy as np, soundfile as sf, os, sys

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "sfx")


def env(n, a=0.005, r=0.2, curve=4.0):
    t = np.linspace(0, 1, n)
    e = np.exp(-curve * t)
    na = max(1, int(a * SR))
    e[:na] *= np.linspace(0, 1, na)
    nr = max(1, int(r * n))
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lp(x, k):  # простой однополюсный ФНЧ, k - 0..1
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc); y[i] = acc
    return y


def bandsweep(noise, f0, f1):
    # свип "полосы" через изменение коэффициента ФНЧ минус более низкий ФНЧ
    n = len(noise); y = np.zeros(n); a = b = 0.0
    fs = np.geomspace(f0, f1, n)
    for i in range(n):
        k1 = min(1, 2 * np.pi * fs[i] / SR); k2 = min(1, 2 * np.pi * fs[i] * 0.35 / SR)
        a += k1 * (noise[i] - a); b += k2 * (noise[i] - b); y[i] = a - b
    return y


def norm(x, peak=0.9):
    return (x / (np.max(np.abs(x)) + 1e-9) * peak).astype(np.float32)


def stereo(x, width=0.0):
    return np.stack([x, x], axis=1)


def pop(freq=900, dur=0.09):
    n = int(dur * SR); t = np.arange(n) / SR
    f = freq * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(n, 0.001, 0.3, 9))


def click(dur=0.03):
    n = int(dur * SR)
    x = np.random.randn(n) * env(n, 0.0005, 0.5, 30)
    return norm(lp(x, 0.5) + 0.6 * np.sin(2 * np.pi * 2400 * np.arange(n) / SR) * env(n, 0.0005, 0.5, 40), 0.7)


def whoosh(dur=0.45, up=True):
    n = int(dur * SR)
    x = bandsweep(np.random.randn(n), 300 if up else 4000, 4000 if up else 300)
    t = np.linspace(0, 1, n)
    e = np.sin(np.pi * t) ** 1.5
    return norm(x * e, 0.8)


def swipe(dur=0.25):
    n = int(dur * SR)
    x = bandsweep(np.random.randn(n), 1200, 7000)
    t = np.linspace(0, 1, n)
    return norm(x * np.sin(np.pi * t) ** 0.8 * (1 - t) ** 0.5, 0.7)


def boom(dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 110 * np.exp(-t * 6) + 38
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    hit = lp(np.random.randn(n), 0.15) * np.exp(-t * 25)
    return norm(np.tanh(1.8 * (body + 0.6 * hit)))


def riser(dur=1.5):
    n = int(dur * SR); t = np.arange(n) / SR
    x = bandsweep(np.random.randn(n), 200, 8000)
    tone = sum(np.sin(2 * np.pi * np.cumsum(220 * (1 + 3 * t / dur) * m) / SR) for m in (1, 1.5, 2)) / 3
    e = (t / dur) ** 2
    e[-int(0.02 * SR):] *= np.linspace(1, 0, int(0.02 * SR))
    return norm((x * 0.7 + tone * 0.35) * e, 0.8)


def ding(freq=1320, dur=0.9):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * d) for a, m, d in ((1, 1, 5), (.4, 2.76, 9), (.2, 5.4, 14)))
    return norm(x * env(n, 0.002, 0.1, 0.1), 0.6)


def typing(dur=0.6, rate=14):
    n = int(dur * SR); x = np.zeros(n)
    for i in range(int(dur * rate)):
        s = int((i / rate + np.random.uniform(0, 0.02)) * SR)
        c = click(0.02) * np.random.uniform(0.5, 1)
        x[s:s + len(c)] += c[: max(0, n - s)]
    return norm(x, 0.6)


def glitch(dur=0.3):
    n = int(dur * SR); x = np.zeros(n); i = 0
    while i < n:
        L = np.random.randint(int(0.008 * SR), int(0.04 * SR))
        f = np.random.choice([200, 400, 800, 1600, 3200])
        seg = np.sign(np.sin(2 * np.pi * f * np.arange(L) / SR)) * np.random.uniform(0.2, 1)
        if np.random.rand() < 0.4: seg = np.random.randn(L) * 0.6
        x[i:i + L] = seg[: n - i]; i += L
    return norm(x * env(n, 0.001, 0.2, 1), 0.55)


def cash(dur=0.8):
    a = ding(2093, dur) ; b = ding(2637, dur)
    s = int(0.07 * SR); out = a.copy(); out[s:] += b[:-s]
    return norm(out + np.pad(click(0.05), (0, len(out) - int(0.05 * SR))) * 0.5, 0.7)


def sleigh(dur=1.6, rate=9):
    n = int(dur * SR); x = np.zeros(n); t = np.arange(int(0.12 * SR)) / SR
    for i in range(int(dur * rate)):
        s = int((i / rate + np.random.uniform(0, 0.03)) * SR)
        f0 = np.random.uniform(2400, 3600)
        b = sum(np.sin(2 * np.pi * f0 * m * t + np.random.rand() * 6) / (k + 1) for k, m in enumerate((1, 2.41, 3.9, 5.2)))
        b = b * np.exp(-t * 28) * (0.6 + 0.4 * np.random.rand())
        x[s:s + len(b)] += b[: max(0, n - s)]
    e = np.minimum(1, np.linspace(0, 4, n)) * np.minimum(1, np.linspace(3, 0, n))
    return norm(x * e, 0.6)


def sparkle(dur=1.4):
    n = int(dur * SR); x = np.zeros(n)
    for _ in range(26):
        s = int(np.random.uniform(0, dur * 0.8) * SR); L = int(0.25 * SR); t = np.arange(L) / SR
        f = np.random.choice([2093, 2349, 2637, 3136, 3520, 4186])
        tone = np.sin(2 * np.pi * f * t) * np.exp(-t * 14)
        x[s:s + L] += tone[: max(0, n - s)] * np.random.uniform(0.3, 1)
    return norm(x * np.linspace(1, 0.3, n), 0.5)


def crack(dur=0.9):
    n = int(dur * SR); x = np.zeros(n); t0 = 0
    for k in range(14):
        L = int(np.random.uniform(0.004, 0.02) * SR); s0 = int(t0 * SR)
        burst = np.random.randn(L) * np.exp(-np.linspace(0, 6, L)) * np.random.uniform(0.4, 1)
        x[s0:s0 + L] += burst[: max(0, n - s0)]; t0 += np.random.uniform(0.01, 0.05)
    tt = np.arange(n) / SR
    x += 0.5 * np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 12)
    return norm(x)


def ringback(dur=2.6):
    tt = np.arange(int(dur * SR)) / SR
    on = ((tt % 2.0) < 1.0).astype(float)
    x = np.sin(2 * np.pi * 425 * tt) * on
    x = lp(x, 0.35) if False else x
    return norm(x * 0.6, 0.45)


def shutter(dur=0.32):
    # затвор фотоаппарата: два механических щелчка + короткий шум зеркала
    n = int(dur * SR); x = np.zeros(n)
    for t0, amp, k in [(0.0, 1.0, 0.55), (0.11, 0.8, 0.45)]:
        i0 = int(t0 * SR); m = int(0.045 * SR)
        nz = np.random.randn(m) * env(m, 0.0005, 0.3, 30)
        x[i0:i0 + m] += amp * lp(nz, k)
        tt = np.arange(m) / SR
        x[i0:i0 + m] += 0.35 * amp * np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt * 90)
    m = int(0.09 * SR); i0 = int(0.015 * SR)
    x[i0:i0 + m] += 0.18 * lp(np.random.randn(m), 0.2) * env(m, 0.002, 0.5, 6)
    return norm(x, 0.85)


def key(dur=0.08):
    # одна клавиша печатной машинки
    n = int(dur * SR); tt = np.arange(n) / SR
    x = lp(np.random.randn(n), 0.6) * np.exp(-tt * 70) + 0.4 * np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt * 120)
    return norm(x, 0.7)


def _band(x, f0, f1):
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR)
    X[(fr < f0) | (fr > f1)] = 0
    return np.fft.irfft(X, len(x))


def saw(dur=0.75):
    # алмазный диск режет камень: визг диска + скрежет, модуляция оборотами, треск крошки
    n = int(dur * SR); tt = np.arange(n) / SR
    bite = np.clip(tt / 0.08, 0, 1)                       # диск «садится» в камень — тон проседает
    f0 = 3150 - 420 * bite
    ph = 2 * np.pi * np.cumsum(f0) / SR
    whine = np.sin(ph) + 0.45 * np.sin(2 * ph + 0.3) + 0.25 * np.sin(3.01 * ph)
    grind = _band(np.random.randn(n), 900, 7500)
    am = 1 + 0.35 * np.sin(2 * np.pi * 88 * tt) + 0.15 * np.sin(2 * np.pi * 23 * tt)
    crackle = np.zeros(n)
    for k in range(int(dur * 70)):
        i0 = np.random.randint(0, n - 300)
        crackle[i0:i0 + 300] += np.random.randn(300) * np.exp(-np.linspace(0, 8, 300)) * np.random.uniform(0.3, 1)
    x = 0.35 * whine * (0.4 + 0.6 * bite) + 0.55 * grind * am * bite + 0.35 * _band(crackle, 1500, 9000)
    e = np.ones(n); a = int(0.03 * SR); r = int(0.18 * SR)
    e[:a] = np.linspace(0, 1, a); e[-r:] = np.linspace(1, 0, r) ** 2
    return norm(x * e, 0.8)


def thud(dur=0.7):
    # тяжёлый камень встал на пол
    n = int(dur * SR); tt = np.arange(n) / SR
    f = 70 * np.exp(-tt * 3) + 38
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9)
    x += 0.5 * lp(np.random.randn(n), 0.08) * np.exp(-tt * 22)
    x += 0.25 * _band(np.random.randn(n), 2000, 6000) * np.exp(-tt * 60)
    return norm(x, 0.9)


LIB = {
    "pop": lambda: pop(900), "pop_low": lambda: pop(500, 0.12), "pop_high": lambda: pop(1500, 0.07),
    "click": click, "whoosh": lambda: whoosh(0.45, True), "whoosh_down": lambda: whoosh(0.5, False),
    "swipe": swipe, "boom": boom, "riser": riser, "ding": ding, "typing": typing, "glitch": glitch, "cash": cash, "sleigh": sleigh, "sparkle": sparkle, "crack": crack, "ringback": ringback,
    "shutter": shutter, "key": key, "saw": saw, "thud": thud,
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    np.random.seed(7)
    for name, fn in LIB.items():
        sf.write(os.path.join(OUT, name + ".wav"), stereo(fn()), SR)
        print("sfx", name)
