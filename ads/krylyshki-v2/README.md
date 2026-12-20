# Крылышки от DÄM FOOD: 3 варианта в стиле рекламы «Чикены»

| Вариант | Квадрат (лента) | Сторис / статус |
|---|---|---|
| К новогоднему столу | `krylyshki-k-stolu-1080x1080.png` | `krylyshki-k-stolu-1080x1920.png` |
| На ужин всей семьёй | `krylyshki-na-uzhin-1080x1080.png` | `krylyshki-na-uzhin-1080x1920.png` |
| На мероприятия и тои | `krylyshki-na-meropriyatie-1080x1080.png` | `krylyshki-na-meropriyatie-1080x1920.png` |

## Как поменять
- Тексты вариантов, цена и подписи заданы в начале `<script>` в `index.html` (`COMMON`, `VARIANTS`).
- Положение элементов задано в объекте `L` (`sq` квадрат, `st` сторис).
- Рисунки еды (ведро, крылышки, соусы, стол, мазки) генерирует `python3 gen_assets.py` в папку `assets/`.
- Пересобрать картинки: `node render.js`.
