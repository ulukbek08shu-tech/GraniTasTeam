"""Собирает reels/crack_story.json под выбранную папку озвучки: python3 reels/build_crack_story.py assets/vo/crack_story_plain"""
import json, sys, soundfile as sf
VD = sys.argv[1] if len(sys.argv) > 1 else "assets/vo/crack_story_plain"
F = 30; V = VD + "/line_%d.wav"; d = [sf.info(V % i).duration for i in range(12)]; gap = 0.3
crack = [[0.18, 0.715], [0.26, 0.68], [0.33, 0.69], [0.41, 0.645], [0.48, 0.655], [0.56, 0.61], [0.63, 0.62], [0.72, 0.575], [0.8, 0.585], [0.9, 0.55]]
plan = [
 ([0], [("9872", 0.4, 1)], {}),
 ([1], [("1876", 0.8, 1)], dict(head="ЗА 1 ДЕНЬ", small=["ты счастлив"])),
 ([2], [("9876", 0.6, 1)], {}),
 ([3], [("9876", 2.2, 1)], dict(head="ТРЕЩИНА", small=["прямо у мойки"], fx=[{"type": "crack", "delay": 0.3, "pts": crack}], sfx=[["crack", 0.3, 0.7]])),
 ([4], [("1876", 2.6, 1)], dict(fx=[{"type": "dark", "text": "абонент не отвечает"}], sfx=[["ringback", 0.0, 0.35]])),
 ([5], [("8392", 0.5, 1)], dict(head="3 ПРИЧИНЫ", punch=True, sfx=[["boom", 0.05, 0.5]])),
 ([6], [("1887", 2.4, 1)], dict(head="КРИВЫЕ ШКАФЫ", small=["плиту ломает её вес"], fx=[{"type": "arrows", "y": 0.42, "delay": 1.0}])),
 ([7], [("file:assets/clips/sink_light_long.mp4", 0, 1)], dict(head="ОСТРЫЕ УГЛЫ", small=["трещина идёт отсюда"], textY=0.62, fx=[{"type": "circle", "x": 0.685, "y": 0.27, "r": 0.11, "delay": 1.0}])),
 ([8], [("8063", 0.5, 1)], dict(head="ШОВ", small=["в нагруженном месте"])),
 ([9], [("1744", 0.5, 0.34), ("8079", 0.8, 0.33), ("8576", 0.5, 0.33)], dict(head="НЕ ТОЛЬКО КАМЕНЬ")),
 ([10], [("9889", 0.3, 1)], dict(head="ЗАМЕР", small=["проверяем всё заранее"])),
]
shots = []; voice = []; t = 0.0
for lines, sh, tx in plan:
    first = not voice
    seg = sum(d[i] for i in lines) + gap + (0.05 if first else 0)
    voice.append({"file": V % lines[0], "start": round(t + (0.05 if first else 0), 3)})
    tot = round(seg * F); acc = 0
    for j, (sid, inp, frac) in enumerate(sh):
        fr = tot - acc if j == len(sh) - 1 else round(tot * frac); acc += fr
        s = {"in": inp, "beats": fr, "nat": 0.1}
        if sid.startswith("file:"): s["file"] = sid[5:]; s["nat"] = 0
        else: s["id"] = sid
        if j == 0: s.update(tx)
        if sid == "8576": s.update(head="ЭТО РАБОТА", punch=True)
        shots.append(s)
    t += tot / F
voice.append({"file": V % 11, "start": round(t + 0.1, 3)})
end_fr = round((d[11] + 0.1 + 1.2) * F)
cfg = {"name": "reel_crack_story", "music": {"file": "feel.mp3", "start": 0.0, "credit": "\"I Can Feel it Coming\" Kevin MacLeod (incompetech.com), CC BY 4.0"},
       "beat": 1 / 30, "color": "#D9131C", "musicVol": 0.3, "voiceVol": 1.0, "loop": True,
       "grade": "saturate(0.9) contrast(1.08) sepia(0.06) brightness(1.0)",
       "title": {"pre": "ты нашёл", "preRight": "столешницу", "text": "В 2 РАЗА ДЕШЕВЛЕ", "serif": "чем везде"},
       "shots": shots, "voice": voice,
       "end": {"id": "9872", "in": 1.0, "beats": end_fr, "line1": "пришли фото своей кухни", "big": "В DIRECT", "line2": "подскажем бесплатно",
               "cta": "Пиши «КУХНЯ» в Direct", "handle": "@granitasteam.kz · Тараз"}}
json.dump(cfg, open("reels/crack_story.json", "w"), ensure_ascii=False, indent=1)
print("total", round((sum(s["beats"] for s in shots) + end_fr) / F, 1), "s")
