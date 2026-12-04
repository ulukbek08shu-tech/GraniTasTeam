# Конвейер монтажа роликов

Пользователь присылает видео «говорящей головы», Claude монтирует. Запуск в новой сессии: `./setup.sh`.

## Порядок работы над роликом
1. Видео кладём в `input/`. Запускаем `python3 montage.py auto input/X.mp4 --format vertical` (или horizontal/square).
   Получаем распознавание, автонарезку, `work/X/cut.mp4` и черновик `work/X/creative.json`.
2. **Читаем `work/X/review.txt` целиком.** Автоматика ловит филлеры, повторы n-грамм, перезапуски фраз.
   Неудачные дубли, оговорки по смыслу и «мусор» Claude выкидывает сам: `montage.py drop X P12 w40-55`,
   возвращает: `montage.py keep X w41`. Потом `montage.py cut X [--pace tight|normal|relaxed]`.
   Обрати внимание: после повторного cut индексы слов в cut.json меняются, поэтому creative собирать после финального cut.
3. Смотрим `work/X/cut.json` (слова с индексами), заполняем `creative.json` по смыслу:
   - `title.text`: цепляющий заголовок, 2 строки через `\n`
   - `highlights`: индексы главных слов (1 на 2–4 секунды)
   - `inserts`: `at` (`"w12"` или секунды), `duration`, `type`:
     `image` (src, layout full|top|pip, caption), `text` (text, sub), `number` (value, prefix, suffix, label),
     `list` (title, items), `emoji` (emoji)
   - картинки: `montage.py image X "english query" --count 3` → `images/...`
   - музыка: `montage.py music X --mood energetic|calm|inspiring|dramatic|funny|tech|dark|happy|chill|sad [--pick N|--track name]`
   - `sfx.extra`: `[{"at":"w30","name":"boom"}]`. Звуки: pop pop_low pop_high click whoosh whoosh_down swipe boom riser ding typing glitch cash
   - `zoom.focusY` / `focusX`: куда смотрит кадрирование и зум (лицо)
4. `montage.py render X --preview` (половинное разрешение, быстро), проверить кадры, затем `montage.py render X`.
   Результат: `output/X.mp4` + `output/X_credits.txt` (атрибуция музыки и картинок, CC BY: вставить в описание).

## Устройство
- `montage.py`: весь пайплайн (whisper large-v3-turbo int8, ffmpeg-нарезка, сборка props, сведение звука с дакингом музыки и loudnorm −14 LUFS)
- `remotion/src/Montage.tsx`: субтитры, заголовок, зумы (смена крупности на стыках + панчи на выделениях), вставки, прогресс-бар
- `pipeline/sfx.py`: синтезирует звуки в `assets/sfx`
- Сеть: HuggingFace (модель), api.openverse.org, commons/upload.wikimedia.org, live.staticflickr.com, incompetech.com
- Также: tiktok (yt-dlp) и Google Drive (для приёма исходников) — хосты добавляются в сетевые настройки окружения по необходимости.
- Анализ голоса/подачи: `python3 pipeline/voice_analysis.py NAME` (после transcribe).

## Проект: Instagram @granitasteam.kz
- GraniTas Team, Тараз (Тауке хана 33Б), свой цех: столешницы, подоконники, лестницы, столы, памятники из натурального камня и керамогранита. WhatsApp wa.me/77059019811.
- Цель владельца: рост просмотров и заказов. Съёмка 3–4 часа в неделю → 5 роликов в неделю.
- Позиционирование: «Делаем из камня то, за что другие не берутся. Свой цех в Таразе.» Любая сложность/изгибы/нестандарт.
  Цены, сроки и гарантия пока не известны владельцу — не придумывать, CTA: «Пришлите фото/эскиз в WhatsApp — посчитаем бесплатно».
- Рубрики: «Сложный заказ», процесс без слов (ASMR станка), советы владельца в кадре (крючок в первые 2 с), тесты материалов, было/стало.
- Выводы аудита: процесс и реальные работы набирают в ~3 раза больше, чем глянцевые/AI-обложки; на постах были чужие водяные знаки — не использовать чужой контент.
- Исходники присылаются через ссылку на папку Google Drive (оригинальное качество, iPhone, часто HEVC .MOV).
