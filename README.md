# Vothera Land Trust — сайт продажи земли в США

Статический сайт на HTML/CSS/JS без сборки и без сервера. Язык сайта — английский.

**Адрес после публикации:** https://veryhappyman84.github.io/land-parcel/

## Страницы

| Файл | Страница |
|---|---|
| `index.html` | Главная: поиск (штат, цена, площадь, назначение, статус), избранные участки, преимущества |
| `catalog.html` | Каталог: фильтры (штат, назначение, цена, площадь, статус For Sale / Sold / All, поиск), сортировка, общая карта |
| `parcel.html?id=VLT-1001` | Страница участка: галерея, характеристики, карта, форма заявки |
| `services.html` | How We Help: 8 услуг для покупателей + форма, Fast Cash Buyout и Sell Your Land + форма продажи |
| `land-value.html` | Land Value Analysis: Free Land Estimate (форма) и AI Market Forecast (пример графика «Sample data» + запись в лист ожидания) |
| `about.html` | О компании |
| `contact.html` | Контакты, форма заявки, FAQ |
| `404.html` | Страница «не найдено» |

## Структура

```
assets/css/style.css     — все стили (цвета в начале файла, блок :root)
assets/js/config.js      — КОНТАКТЫ и ID формы Formspree (редактировать здесь)
assets/js/app.js         — логика сайта
assets/img/logo.svg      — логотип (он же иконка вкладки)
assets/img/hero.svg      — фон главного экрана
assets/img/parcels/      — фото участков (сейчас демо-картинки)
data/parcels.json        — СПИСОК УЧАСТКОВ (редактировать здесь)
```

---

## 1. Публикация на GitHub Pages (пошагово)

1. Откройте репозиторий `land-parcel` на GitHub.
2. **Settings → General**, внизу раздел **Danger Zone → Change repository visibility → Change to public**. Подтвердите.
   (На бесплатном аккаунте GitHub Pages работает только для публичных репозиториев.)
3. **Settings → Pages** (меню слева).
4. В блоке **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main`, папка `/ (root)`
   - Нажмите **Save**.
5. Подождите 1–2 минуты и обновите страницу Settings → Pages. Сверху появится ссылка:
   `https://veryhappyman84.github.io/land-parcel/`
6. После каждого нового коммита в `main` сайт обновляется автоматически (1–2 минуты).

**Свой домен (необязательно):** Settings → Pages → Custom domain. Введите домен, затем у регистратора добавьте DNS-запись `CNAME` → `veryhappyman84.github.io`. Включите **Enforce HTTPS**.

## 2. Подключение формы заявок (Formspree)

1. Зарегистрируйтесь на https://formspree.io (бесплатный план — 50 заявок в месяц).
2. **New Form**: укажите имя (например, `Vothera website`) и почту, на которую будут приходить заявки.
3. Скопируйте ID формы. Это часть адреса после `/f/`: в `https://formspree.io/f/xyzabcde` ID = `xyzabcde`.
4. Откройте `assets/js/config.js` и замените `YOUR_FORM_ID` на ваш ID.
5. Закоммитьте изменение. Отправьте тестовую заявку с сайта. Первую заявку Formspree попросит подтвердить по почте.

Пока ID не указан, при отправке форма показывает сообщение «форма ещё не подключена».

Все формы сайта отправляют заявки в одну форму Formspree. Различить их можно по теме письма и полю `form_type`:

| Форма | Тема письма | form_type |
|---|---|---|
| Заявка по участку | Inquiry: VLT-xxxx (...) | — (поле `parcel` с ID участка) |
| Contact | New inquiry from website | — |
| How We Help → покупка | New land buyer request | Buy land |
| How We Help → продажа / выкуп | New land seller request | Sell land |
| Free Land Estimate | Free land estimate request | Free estimate |
| AI Forecast, лист ожидания | AI Market Forecast waitlist | Forecast waitlist |

Бесплатный план Formspree — 50 заявок в месяц на все формы вместе.

## AI Market Forecast

Сейчас на странице `land-value.html` показан **пример** графика с пометкой «Sample data». Цифры генерируются в браузере и не являются реальными данными. Настоящий AI-агент, сбор рыночных данных и платная подписка требуют сервера и платёжной системы — это отдельный этап разработки.

## 3. Контакты компании

Откройте `assets/js/config.js` и замените `phone`, `email`, `address`, `hours`.
Они автоматически подставятся в подвал всех страниц и на страницу Contact.

## 4. Как добавить или изменить участки

Все участки хранятся в `data/parcels.json`. Сейчас там 4 **демо-участка** (`"demo": true`). Их нужно удалить и добавить реальные.

Пример одного участка:

```json
{
  "id": "VLT-1001",
  "demo": false,
  "status": "available",
  "featured": true,
  "title": "2.5-Acre Desert Lot near Kingman",
  "use": "Residential",
  "state": "Arizona",
  "county": "Mohave County",
  "acres": 2.5,
  "price": 14900,
  "lat": 35.1894,
  "lng": -114.0530,
  "apn": "123-45-678",
  "zoning": "Residential",
  "access": "Graded dirt road",
  "utilities": "Electric nearby",
  "terrain": "Flat",
  "images": ["assets/img/parcels/vlt-1001-1.jpg", "assets/img/parcels/vlt-1001-2.jpg"],
  "description": "Short description of the property.",
  "features": ["Mountain views", "No HOA"]
}
```

Поля:
- `id`: уникальный код, используется в ссылке `parcel.html?id=...`.
- `status`: `available` (в продаже), `pending` (в процессе сделки), `sold` (продан).
  **Проданные участки не удаляйте**: просто поставьте `"sold"`. Участок останется на сайте с плашкой SOLD, будет виден в каталоге при фильтре Sold / All, форма заявки на его странице скрывается.
- `use`: назначение земли, ровно одно из: `Farm`, `Residential`, `Commercial`.
- `featured`: `true`, чтобы показать на главной (максимум 3).
- `price`: число без `$` и запятых. `acres`: число.
- `lat`, `lng`: координаты (числа). Можно взять в Google Maps: правый клик по точке → скопировать координаты.
- `images`: пути к фото. Первое фото — обложка карточки. Фото кладите в `assets/img/parcels/`. Рекомендуется JPG шириной около 1600 px и весом до 400 КБ.
- `demo`: `false` для реальных участков (иначе показывается плашка «Demo»).

Следите за правильностью JSON: запятые между участками, нет запятой после последнего. Проверить можно на https://jsonlint.com.

## Локальный просмотр

Из-за загрузки `data/parcels.json` сайт нельзя открыть двойным кликом по файлу. Запустите локальный сервер в папке проекта:

```
python3 -m http.server 8000
```

и откройте http://localhost:8000

## Технологии

- Карты: Leaflet 1.9.4 + OpenStreetMap (бесплатно, без ключей).
- Шрифты: Google Fonts (Fraunces, Inter).
- Формы: Formspree.
