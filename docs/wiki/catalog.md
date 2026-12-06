<!-- wiki:code src/lib/data/db.ts src/lib/data/list-product.ts src/lib/data/products.ts src/lib/products-by-ids.ts src/lib/availability.ts src/lib/categories.ts src/lib/server/category-tree.ts src/lib/color-groups.ts src/lib/server/colour-group.ts src/lib/server/retailer-domains.ts src/lib/stores.ts src/lib/currency.ts src/lib/context/currency-context.tsx src/lib/server/fx.ts src/lib/server/bg-color.ts src/lib/server/duplicates.ts src/lib/server/embeddings.ts src/lib/server/bulk-edit.ts src/lib/server/refresh-catalogue.ts src/lib/server/product-fields.ts src/lib/server/catalogue-labels.ts src/lib/server/catalogue-profile.ts src/lib/server/mining.ts src/lib/server/field-suggestions.ts src/lib/variant-display.ts src/lib/taxonomy/ src/app/api/products/ src/app/api/brands/ src/app/api/categories/ src/app/api/color-groups/ src/app/api/exchange-rates/ src/app/api/admin/products/ src/app/api/admin/duplicates/ src/app/api/admin/retailer-domains/ src/app/api/admin/product-bg-color/ src/app/api/admin/embeddings/ src/app/api/admin/recategorize/ src/app/api/admin/restyle/ src/app/api/admin/brand-logo/ src/app/api/admin/suggest-fields/ src/app/goo-studio/products/ src/app/goo-studio/brands/ src/app/goo-studio/categories/ src/app/goo-studio/retailers/ src/app/goo-studio/duplicates/ src/lib/server/admin-products.ts src/lib/server/catalogue-page.ts src/lib/catalogue/ src/app/browse/ src/app/builder/page.tsx src/components/stylist/StylistDrawer.tsx supabase/migrations/038_admin_product_list.sql supabase/migrations/005_product_embeddings.sql supabase/migrations/006_product_fts.sql supabase/migrations/007_embeddings_openai_1536.sql supabase/migrations/010_product_subcategory.sql supabase/migrations/011_category_tree.sql supabase/migrations/012_label_audit_dismissals.sql supabase/migrations/013_subcategory_sizes.sql supabase/migrations/014_product_search_gender_filter.sql supabase/migrations/015_product_bg_color.sql supabase/migrations/018_retailer_domains.sql supabase/migrations/019_product_price_usd.sql supabase/migrations/019_product_source_price.sql supabase/migrations/020_product_codes.sql supabase/migrations/021_color_groups.sql supabase/migrations/022_retailer_default_gender.sql supabase/migrations/023_product_crop_data.sql -->
# Каталог и товары
Сверено с кодом: 2026-12-06, коммит dfdd75b

## Как работает

**Товар — одна строка в `products`.** В ней название, бренд, категория и подкатегория, пол, фото, цвета, размеры, материал, стили, цена и список магазинов «где купить» (`retailers`, JSON: магазин, ссылка, цена, валюта, наличие, «официальный магазин»). Товары попадают в каталог через расширение — см. [collect.md](collect.md). Админ может добавить или поправить товар руками в `goo-studio`.

**Цвета одной модели — разные строки.** Каждый цвет — отдельный товар со своей страницей. Их связывает `variant_group_id`, главный цвет помечен `is_group_primary`. На витрине группа сворачивается в одну карточку с кружками цветов (`groupVariants` в `db.ts`).

**Чтение.** Весь доступ к базе идёт через `src/lib/data/db.ts`.
- Сервер читает весь каталог — 17 000 строк, по 1000 за запрос — и держит его в памяти минуту (`readStorefrontCatalogue`). Копия одна на весь процесс: она лежит в `globalThis`, а не в переменной модуля. До G2-56 страницы и маршруты API держали по своей копии, и сайт читал каталог дважды. Из этой копии берут витрина, страницы брендов и категорий, sitemap. Сохранение товара в админке сбрасывает её сразу (`invalidateCatalogue`). Правки категорий, цветовых групп, Retailers → Apply, перекатегоризация и фон делают то же через `refreshCatalogue` (`src/lib/server/refresh-catalogue.ts`): сбрасывают кэш и обновляют `/`, `/browse`, `/builder`. Новая правка, которая меняет каталог, вызывает его же.
- **Браузер каталог целиком не получает** (G2-56). `/browse`, конструктор и стилист просят у `GET /api/products/list` одну страницу карточек под свои фильтры. Сервер фильтрует, сортирует и режет копию из памяти (`src/lib/server/catalogue-page.ts`) и отдаёт карточки, число найденного и, с `facets=1`, бренды для фильтра. Правила фильтров и сортировки — `src/lib/catalogue/query.ts`, одни для сервера и браузера. У Browse и конструктора они немного разные (поиск, сортировки, запасной подбор цвета по названию), поэтому запрос называет `surface`.
- Параметры: `q`, `brand`, `subcat`, `cat`, `gender`, `max`, `color` (номера цветовых групп), `colorName`, `style`, `sort`, `seed` (случайный порядок конструктора), `id` (карточки этих товаров, в том числе по цвету-варианту), `offset`, `limit` (до 200). Лайки посетителя — `POST` с телом `{ query, liked }`: длинный список id не влезает в адрес и не кэшируется. Карточки в урезанном виде (`list-product.ts`): без описаний, размеров и кодов, до четырёх фото. GET CDN держит 5 минут, браузер — минуту.
- Browse пишет в страницу первые две страницы карточек для фильтров из ссылки (`app/browse/page.tsx`), дальше спрашивает по 20. Конструктор берёт по 48 по мере прокрутки. Браузер помнит полученные куски по запросу (`src/lib/catalogue/use-catalogue-pages.ts`): «Назад» с товара и листание обратно показывают их сразу. Поиск уходит на сервер, когда человек 250 мс не печатает.
- `GET /api/products` без параметров по-прежнему отдаёт весь каталог в урезанном виде. Страницы сайта его больше не читают; он остался для вкладок, открытых до выкладки G2-56.
- `GET /api/products?ids=a,b` — только нужные товары, до 24 за раз, без сворачивания цветов. Так читают «Недавно смотрели», корзина и «Сохранённое» (`products-by-ids.ts`).
- `?raw=true` — весь каталог без кэша, только для админа. Его читает только поиск цвета в редакторе товара: список Products и Settings с G2-54 его не читают.
- `GET /api/admin/products` — список Products по страницам (G2-54). Поиск, фильтры, сортировку и счётчики считает база, браузер получает 50 строк. Режимы: страница (`offset`, `limit` до 500) с числом найденного, `facets=1` — всего товаров, добавлено за 30 дней и бренды, `only=ids` — все id под фильтром, `ids=a,b` — эти товары (до 200). Фильтры — `src/lib/server/admin-products.ts`.
- Колонка `embedding` (вектор для поиска) в обычное чтение не попадает: она тяжёлая и нужна только функциям поиска в базе.

**Новые колонки не роняют сайт.** Колонки, добавленные миграциями, перечислены в `OPTIONAL_COLUMNS`. Если такой колонки в базе ещё нет, запись повторяется без неё (`writeProductRow`), а чтение один раз убирает её из списка и работает дальше. Админ видит предупреждение, какое поле не сохранилось.

**Наличие.** Товар считается недоступным, только если все его магазины помечены «sold out» (`availability.ts`). Нет магазинов — считается доступным.

**Цены и валюта.**
- `price_min` / `price_max` — цена в долларах. Расширение присылает цену магазина. Сервер переводит её в доллары по курсу `open.er-api.com` (`fx.ts`, курс живёт час, при сбое — запасная таблица в коде).
- Исходная цена хранится рядом: `source_price`, `source_currency`, `fx_rate` (сколько единиц валюты за 1 доллар), `fx_date`. По ним можно проверить, ошибся курс или разбор страницы. У долларовых товаров эти поля пустые.
- `price_min_usd` / `price_max_usd` — цена для фильтров и поиска стилиста (`coalesce(price_min_usd, price_min)`). Если курса для валюты нет, цена остаётся в валюте магазина, а `price_min_usd` пуст.
- В строке магазина в `retailers` лежит цена в валюте магазина — её покупатель увидит по ссылке. «От …» на странице товара — самое дешёвое предложение в пересчёте на доллары (`cheapestOffer`).
- Переключатель валют на сайте берёт курсы из `GET /api/exchange-rates`: те же курсы из `fx.ts`, только EUR, GBP, UAH, CZK, JPY, TRY. Знаки валют — `src/lib/currency.ts`.

**Бренды.** `products.brand` — просто текст. Таблица `brands` — справочник для подсказок в редакторе и логотипов в блоке «Где купить» на главной. Импорт сам добавляет туда новый бренд. Удаление бренда товары не трогает.

**Категории.** Двухуровневое дерево хранится в базе: группы — `category_groups`, подкатегории — `category_subcategories`. У товара два поля: `category` — постоянная «корзина» вроде `footwear`, по ней фильтрует код; `subcategory` — название вроде `Sneakers`. Выбор подкатегории в редакторе пишет оба поля. У подкатегории может быть своя сетка размеров. Если таблиц нет или они пусты, сайт берёт встроенное дерево из `src/lib/categories.ts`.

**Цветовые фильтры.** 13 базовых цветов в `color_groups`. У товара — список номеров `color_group_ids`: одна вещь может быть в нескольких цветах. Импорт сопоставляет цвет магазина с базовым по имени. Список правится только миграцией; если таблица недоступна, сайт берёт тот же список из `db.ts`.

**Магазины.** Имя магазина и флаг «официальный» по умолчанию угадываются по адресу ссылки. Правило на домен в `retailer_domains` это исправляет: имя, «магазин самого бренда», пол по умолчанию для вещей без пола. Правило действует на новые импорты, кнопка Apply переписывает уже собранные товары этого домена.

**Коды товара.** `gtin` (штрихкод), `mpn` (номер производителя), `sku` (артикул магазина). Импорт по `gtin`, затем по бренду и `mpn` находит ту же вещь из другого магазина и добавляет магазин к существующему товару. `sku` для склейки не используется.

**Поиск.** На `/browse` поиск идёт на сервере по названию, бренду и категории (в конструкторе — по названию и бренду), простым совпадением куска текста. В базе есть два поиска для AI-стилиста (см. [looks-ai.md](looks-ai.md)): полнотекстовый `search_products` по колонке `fts` и смысловой `match_products` по `embedding` (OpenAI `text-embedding-3-small`, 1536 чисел). Оба умеют фильтр по категории, цене в долларах и полу.

**Фон фото** (`bg_color`). Карточка дополняет фото цветом его фона, а не белым. Цвет меряется на сервере по четырём углам фото: `null` — ещё не мерили, `none` — общего фона нет, `#rrggbb` — цвет. Меряется при создании товара и после замены фото; для старых — кнопка на экране Products.

**Кадрирование** (`crop_data`). Рамка и точка фокуса, которые админ задал в редакторе фото. Их читают карточка на сайте и выгрузка карточек картинкой.

**Дубли.** Одна вещь, собранная из двух магазинов, может лежать двумя карточками. Экран Duplicates ищет их тем же правилом, что импорт: по кодам или по бренду, названию и цвету. Слияние оставляет одну карточку со всеми магазинами и переносит на неё лайки, образы и луки пользователей. «Это разные вещи» запоминается в `label_audit_dismissals`.

Язык товаров (перевод на английский) — [product-language.md](product-language.md). Страница товара в поиске Google — [seo.md](seo.md).

## Экраны админки

- **Products** — таблица каталога: поиск, фильтры, «чего не хватает», массовая правка выбранных товаров (`bulk-edit`: одно значение всем, добавить цвет или стиль, приставка или замена в названии), связывание цветов в группу. Кнопки обслуживания: Fix categories (переклассифицировать товары без подкатегории), Measure photo backdrops (фон фото), сброс стилей к пяти базовым. Таблица получает с сервера одну страницу в 50 строк, «Load 50 more» добавляет следующую. Поиск ищет фразу целиком в названии, бренде или категории, как раньше. «Выбрать все» и «Download cards» по фильтру спрашивают у сервера только id, в момент нажатия.
- **Товар** (`/goo-studio/products/<id>`, `new` — новый) — редактор одного товара. Подсказки полей по уже размеченному каталогу (`suggest-fields`), рядом — карточка, как на сайте, и история правок.
- **Brands** — справочник брендов и их логотипы (файлы в бакете `site-assets`).
- **Categories** — дерево категорий. Переименование или перенос подкатегории тянет за собой товары; рядом с названием — число товаров.
- **Retailers** — правила доменов и список доменов, найденных в каталоге.
- **Duplicates** — две вкладки: дубли и цветовые группы (разные модели в одной группе — разделить; цвета одной модели отдельными карточками — объединить).

Сам интерфейс админки описан в [admin.md](admin.md).

## Где лежит

| Что | Где |
|---|---|
| Чтение и запись товаров, кэш, группы цветов | `src/lib/data/db.ts` |
| Урезанный товар для списков | `src/lib/data/list-product.ts` |
| Дерево категорий | `src/lib/categories.ts`, `src/lib/server/category-tree.ts` |
| Курсы и пересчёт в доллары | `src/lib/server/fx.ts`, `src/lib/context/currency-context.tsx` |
| Правила доменов | `src/lib/server/retailer-domains.ts` |
| Поиск дублей | `src/lib/server/duplicates.ts`, `src/lib/server/colour-group.ts` |
| Фон фото | `src/lib/server/bg-color.ts` |
| Словари одежды, цветов, стилей | `src/lib/taxonomy/` |
| Подсказки полей | `src/lib/server/field-suggestions.ts`, `mining.ts` |
| Демо-товары для локального запуска без базы | `src/lib/data/products.ts` |
| Список Products: страница, фильтры, счётчики, бренды | `src/lib/server/admin-products.ts`, `src/app/api/admin/products/route.ts`, миграция `038` |
| Каталог посетителю по страницам: правила, ответ, загрузка кусками | `src/lib/catalogue/query.ts`, `src/lib/server/catalogue-page.ts`, `src/app/api/products/list/route.ts`, `src/lib/catalogue/use-catalogue-pages.ts`, `src/app/browse/query.ts` |

## Переменные окружения

`OPENAI_API_KEY` — для векторов поиска. Если её нет, ключ берётся из `settings` (Settings → OpenAI key). Курсы валют ключа не требуют.

## Таблицы

- `products` — товары. Пишут импорт, редактор, массовая правка, Duplicates, Retailers → Apply, задачи обслуживания. Читает весь сайт. Колонки `catalogue_fingerprint` и `catalogue_checked_at` остались от удалённой AI-проверки и не читаются.
- `brands` — справочник брендов: `name` и `logo_url`. Пишут экран Brands и импорт, читают редактор, главная и импорт.
- `category_groups` — группы дерева: `id` (он же значение `?category=` в адресе), название, порядок.
- `category_subcategories` — подкатегории: название (`products.subcategory`), `value` (`products.category`), порядок, сетка размеров `size_type` / `sizes`. Название уникально во всём дереве.
- `color_groups` — 13 базовых цветов: имя, цвет кружка, порядок. Читают фильтры, редактор и импорт.
- `retailer_domains` — правило на домен: `domain`, `name`, `is_official`, `default_gender`, `note`. Пишет экран Retailers, читают импорт и редактор.
- `label_audit_dismissals` — отказы «это не дубль» (`field = 'duplicate'`) и «это не одна модель» (`field = 'colourway'`) с экрана Duplicates. Таблица создана для старой проверки разметки, которой больше нет. Её строки с другими `field` никто не читает.

## Как проверить

- Каталог: `GET /api/products/list?surface=browse&limit=20&facets=1` — первая страница, число и бренды; `GET /api/products?ids=<id>` — один товар целиком.
- Список Products (войти админом): `GET /api/admin/products?limit=5&missing=english` — 5 строк и `total`, `GET /api/admin/products?facets=1` — счётчики шапки и бренды.
- Курсы: `GET /api/exchange-rates`.
- Дерево: `GET /api/categories` — в ответе `source`: `db` или встроенное.
- Settings → Database schema покажет, каких колонок товара нет в базе.
- Покрытие векторами: Settings → Embeddings.

## Подводные камни

- Векторы для поиска стилиста сами не считаются. Новый товар попадает в смысловой поиск только после кнопки в Settings → Embeddings. Правка названия или описания вектор не обновляет: пересчитываются только пустые.
- `GET /api/products/list` (страницы каталога, конструктор, стилист) CDN держит до 5 минут, браузер — минуту, а вкладка помнит полученные куски 5 минут. Сброс кэша на сервере эти ответы не обновляет. Так и при сохранении товара. Первая страница `/browse` собирается на сервере при каждом заходе и показывает правку сразу.
- Порядок «Featured» на Browse — перемешивание каталога с постоянным зерном: он не меняется, пока не изменился каталог. На этом держится «Назад» на ту же страницу. Конструктор перемешивает по-своему, зерно (`seed`) выбирает браузер раз за визит.
- Фильтр каталога меняется в одном месте — `src/lib/catalogue/query.ts`. Браузер больше не фильтрует товары сам.
- Колонки цветовых групп (`variant_group_id`, `color_hex`, `is_group_primary`) и `color_images` создаёт `000_baseline.sql`.
- Две миграции с номером 019. Обе нужны, порядок между ними не важен.
- Поиск на `/browse` — простое совпадение куска текста. Опечаток он не прощает, русский запрос не найдёт английское название.
- Кнопка сброса стилей на Products заменяет стили всех товаров и стирает стили у всех образов. Отменить нельзя.
- Новый фильтр на Products пишется в двух местах: кнопка в `goo-studio/products/page.tsx` и условие для базы в `admin-products.ts`. Браузер товары больше не фильтрует.
- Без миграции `038` список Products работает, но медленнее: бренды для фильтра читаются по 1000 строк, а «Not in English» не смотрит на цвета.
