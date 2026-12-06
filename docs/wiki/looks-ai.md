<!-- wiki:code src/app/builder/ src/app/look/ src/app/saved/ src/app/api/looks/ src/app/api/user/looks/ src/app/api/user/look-submissions/ src/app/api/outfits/ src/app/api/generate-outfit/ src/app/api/stylist/ src/app/api/admin/ai-outfits/ src/app/api/admin/pending-looks/ src/app/api/admin/prompts/ src/app/api/admin/embeddings/ src/app/api/admin/users/[id]/stylist-usage/ src/app/goo-studio/outfits/ src/app/goo-studio/prompts/ src/lib/server/ai-outfits/ src/lib/server/stylist/ src/lib/server/embeddings.ts src/lib/server/get-openai-key.ts src/lib/server/get-prompt.ts src/lib/server/prompt-defaults.ts src/lib/server/replicate-ai.ts src/lib/server/outfit-image.ts src/lib/server/look-outfit.ts src/lib/looks-storage.ts src/lib/outfit-limits.ts src/lib/outfit-kind.ts src/lib/outfit-gender.ts src/lib/seasons.ts src/lib/look-generation.ts src/lib/look-copy.ts src/lib/suggest-look-copy.ts src/lib/download-look-photo.ts src/components/look/ src/components/stylist/ scripts/ai-outfits-check.ts supabase/migrations/000_baseline.sql supabase/migrations/003_stylist_usage.sql supabase/migrations/007_embeddings_openai_1536.sql supabase/migrations/008_pending_looks_look_id.sql supabase/migrations/009_user_looks_share.sql supabase/migrations/017_pending_look_details.sql supabase/migrations/030_outfit_seasons.sql supabase/migrations/031_ai_outfit_runs.sql supabase/migrations/032_outfit_gender.sql supabase/migrations/033_stylist_candidates.sql -->
# Образы и AI
Сверено с кодом: 2026-12-06, коммит 333a21d

## Как работает

**Образ** (outfit) — набор вещей из каталога: до 6 штук, по слотам «верх, низ, обувь, верхняя одежда, два аксессуара». Число 6 лежит в `src/lib/outfit-limits.ts`. Это предел вещей в образе, а не лимит по плану.

**Как образ попадает на сайт.** Путь один, через очередь модерации:

1. Человек собирает образ в конструкторе (`/builder`) или ИИ собирает его в студии.
2. Образ уходит в очередь `pending_looks` (`POST /api/looks/submit`). У покупателя обязательна картинка образа, у админа — нет.
3. Админ в Outfits → Pending смотрит, правит название, описание, сезоны, пол и одобряет или отклоняет.
4. При одобрении (`/api/looks/approve`) цены вещей берутся заново из каталога, и в `outfits` появляется строка.

Давид 27.10: отдельной формы «New outfit» в студии больше нет, и образ админа тоже идёт через очередь.

**Метка образа.** На карточке пишется «AI generated» или «Community». Правило одно: флаг `is_ai_generated`. Он ставится, если в очереди у образа было поле `ai_meta`, то есть его собрал ИИ. Колонка `source` — только для справки.

**Сезоны и пол.** У образа может быть несколько сезонов (`seasons`, миграция 030). Пол (`gender`, миграция 032) — женский, мужской или unisex. Если пол не задан, он считается по вещам: только женские вещи — женский образ, только мужские — мужской, иначе unisex.

**Свои образы покупателя («My looks», `/saved`).** Конструктор сохраняет образ сначала в браузере (localStorage). Если человек вошёл, образ ещё и копируется в `user_looks` через `/api/user/looks`. Так образы видны с другого устройства. Код `looks-storage.ts` отличает образ, удалённый на другом устройстве, от образа, который просто ещё не синхронизирован.

**Ссылка на образ.** Кнопка Share вызывает `POST /api/looks/share`. Она пишет снимок образа в `user_looks` и отдаёт адрес `/look/[id]`. Страница открывается любому, даже без входа. Если записать не вышло, ссылка несёт весь образ прямо в адресе (`?d=`). Такие страницы и образы, которыми поделились без входа, не индексируются поисковиками.

**Картинка образа.** Генерирует `google/nano-banana-2` на Replicate (`src/lib/server/outfit-image.ts`). На вход идут фото вещей и текст-задание. Три стиля: манекен, раскладка сверху (flatlay) и примерка на фото человека (try-on). Результат копируется в наше хранилище Supabase, корзина `generated-outfits`, иначе ссылка Replicate умерла бы через час. Для покупателя это `POST /api/generate-outfit`, нужен план с правом `imageGeneration` (Basic и выше, см. [billing.md](billing.md)).

**Название и описание.** Один «копирайтер» на весь сайт: `ai-outfits/write-copy.ts`, модель OpenAI `gpt-4.1-mini`. Его зовут кнопка Suggest в конструкторе и в My looks (`/api/looks/copy`) и окно проверки в студии. Ответ модели проверяет `copy.ts`: убирает эмодзи и кавычки, а цены, чужие бренды и пустые фразы заменяет простой фразой из вещей.

**Генератор образов в студии** (Outfits → Pending → Generate with AI). Админ задаёт число образов (до 10), стили, цвета, бренды, пол и стиль картинки. Список брендов с числом вещей для формы считает база (`goo_listed_brand_counts`, миграция `042`, G2-57); сам запуск читает весь каталог, как раньше. Дальше по шагам:

1. `candidates.ts` выбирает короткий список вещей на каждый слот. Пол и стиль — фильтр. Цвета и бренды — только пожелание (Давид 27.10).
2. `model.ts` просит `gpt-4.1-mini` собрать образы по строгой схеме ответа.
3. `validate.ts` проверяет каждый образ: полный, вещи из списка, один пол, цвета сочетаются, не копия уже существующего. Отказанные уходят модели на второй круг с причиной.
4. `copy.ts` чистит название и описание.
5. `outfit-image.ts` рисует картинку, по две одновременно.
6. Образ попадает в очередь с `ai_meta`.

Запуск идёт минуты, поэтому запрос отвечает сразу, а работа продолжается в фоне. Прогресс пишется в `ai_outfit_runs`, студия читает его каждые 4 секунды. Одновременно идёт только один запуск. Запуск, который не двигался 15 минут, считается оборванным (например, сервер перезапустился).

**AI-стилист** — чат в конструкторе, каталоге и на странице товара (`StylistDrawer`). Каждый ход (`POST /api/stylist/chat`):

1. Проверяются лимиты: 10 запросов в минуту на IP; аноним — 25 в сутки на IP; вошедший — по плану 20 / 50 / 150 / без лимита в день (`STYLIST_DAILY_LIMITS` в `src/lib/plans.ts`). Счётчик вошедших — в `stylist_daily_usage`.
2. `stylist/intent.ts` читает из сообщения, что нужно: вещи, пол, бюджет. Короткое «а подешевле?» читается вместе с прошлыми сообщениями (`stylist/request.ts`).
3. Функция базы `stylist_candidates` (миграция 033) даёт короткий список подходящих товаров. Если её нет — старый поиск `search_products`.
4. Если включён смысловой поиск, к списку добавляются товары, похожие по смыслу (см. ниже).
5. Модель `openai/gpt-4.1` через Replicate отвечает и советует товары только из этого списка.

История чата хранится в `stylist_chats` (`/api/stylist/chat/history`, `/sessions`), только для вошедших.

**Смысловой поиск** (semantic search — поиск по смыслу, не по словам). Для каждого товара заранее считается вектор (embedding — набор чисел про смысл текста) моделью OpenAI `text-embedding-3-small`. Векторы лежат в `products.embedding`. При поиске вектор считается и для запроса, база находит близкие товары (`match_products`). Векторы товаров досчитывает админ: `POST /api/admin/embeddings`, по 100 товаров за вызов, до 200.

**Тексты заданий для моделей (промпты).** Экран Prompts (`/goo-studio/prompts`) правит любой админ. Изменённый текст хранится в таблице `settings` строкой с ключом `prompt_…`. «Сбросить» удаляет строку, и тогда действует текст по умолчанию из `prompt-defaults.ts`. Читает их `get-prompt.ts`. Ключи: `prompt_ai_outfits_styling`, `prompt_ai_outfits_copy` (правила стиля и названий для генератора), `prompt_image_fidelity`, `prompt_image_mannequin`, `prompt_image_flatlay`, `prompt_image_tryon` (картинки), а также промпты блога (в том числе `prompt_blog_auto` для статей на автомате, см. [journal.md](journal.md)) и письма. Задание стилиста в чате на экране не правится: оно в коде, в `stylist/chat/route.ts`.

**Ключ OpenAI** берёт `get-openai-key.ts`: сначала `OPENAI_API_KEY` из окружения, потом строка `openai_api_key` в `settings` (её вводят в Settings админки).

## Где лежит

| Что | Где |
|---|---|
| Конструктор | `src/app/builder/page.tsx` |
| My looks | `src/app/saved/page.tsx`, `src/components/look/MyLooksPanel.tsx` |
| Страница образа по ссылке | `src/app/look/[id]/page.tsx` |
| Очередь, ссылка, Suggest, скачать фото | `src/app/api/looks/` (`submit`, `pending`, `approve`, `reject`, `share`, `copy`, `image`) |
| Образ в каталог: цены и запись строки | `src/lib/server/look-outfit.ts` |
| Образы каталога: чтение, правка, удаление | `src/app/api/outfits/` |
| Картинка образа | `src/app/api/generate-outfit/route.ts`, `src/lib/server/outfit-image.ts` |
| Генератор образов | `src/lib/server/ai-outfits/`, `src/app/api/admin/ai-outfits/route.ts`, `src/app/goo-studio/outfits/ai-generator.tsx` |
| Переделать фото и текст в окне проверки | `src/app/api/admin/pending-looks/[id]/`, `ai-outfits/review.ts` |
| Стилист | `src/app/api/stylist/`, `src/lib/server/stylist/`, `src/components/stylist/` |
| Вызов модели через Replicate | `src/lib/server/replicate-ai.ts` |
| Векторы товаров | `src/lib/server/embeddings.ts`, `src/app/api/admin/embeddings/route.ts` |
| Промпты | `src/lib/server/get-prompt.ts`, `prompt-defaults.ts`, `src/app/goo-studio/prompts/` |
| Сброс счётчика стилиста у человека | `src/app/api/admin/users/[id]/stylist-usage/route.ts` |
| Сезоны, пол, метка образа | `src/lib/seasons.ts`, `outfit-gender.ts`, `outfit-kind.ts` |

## Переменные окружения

- `OPENAI_API_KEY` — ключ OpenAI для генератора образов, копирайтера и векторов. Если пусто, берётся ключ из Settings админки.
- `REPLICATE_API_TOKEN` — ключ Replicate. Без него нет картинок образов (ответ 501) и не работает чат стилиста (501).
- `STYLIST_LLM_MODEL` — модель чата стилиста на Replicate. По умолчанию `openai/gpt-4.1`. Если модель не принимает список сообщений, код один раз повторяет запрос простым текстом.
- `STYLIST_SEMANTIC_SEARCH` — включает смысловой поиск стилиста: `1`, `true` или `yes`. По умолчанию выключен. Включать, только когда векторы товаров досчитаны.
- `STYLIST_SEMANTIC_MIN_SIM` — порог похожести для смыслового поиска. По умолчанию `0.2`. Ниже порога товар считается случайным.

Все переменные читаются при старте приложения: после смены нужен перезапуск.

## Таблицы

- `outfits` — опубликованные образы. Название, описание, вещи (`items`, с ценами), картинка, стили, `seasons`, `gender`, `is_ai_generated`, `is_homepage_featured`. Колонки `seasons`, `source`, `gender` необязательные: если их нет в базе, запись идёт без них. `source` создаёт `000_baseline.sql`.
- `pending_looks` — очередь модерации. На проде создана вручную, в репозитории её создаёт `000_baseline.sql`. Миграции дописали колонки: `008` — `look_id` (связь с образом в My looks, чтобы показать статус публикации), `017` — `name`, `description`, `occasion`, `season`, `030` — `seasons`, `031` — `ai_meta` (образ собран ИИ, что поправил копирайтер), `032` — `gender`. Поле `status`: `pending`, `approved`, `rejected`. Покупатель видит свои заявки через `/api/user/look-submissions`.
- `user_looks` — образы покупателей из My looks и снимки для ссылок `/look/[id]`. Миграции `009` (название и описание), `030`, `032`.
- `ai_outfit_runs` — запуски генератора: что заказали, сколько сделано и сколько не вышло, журнал шагов, цена в долларах (только модель OpenAI, без картинок Replicate), статус `running` / `done` / `failed`. Миграция `031`.
- `stylist_daily_usage` — сколько сообщений стилисту отправил вошедший человек за день (по UTC). Ключ — `user_id` + `usage_date`. Миграция `003`.
- `stylist_chats` — история чата стилиста: одна строка на пользователя, экран и контекст (`user_id`, `surface`, `context_id`), `messages`, `updated_at`. Создаёт `000_baseline.sql`.
- `settings` — промпты (`prompt_…`) и ключ `openai_api_key`.

## Как проверить

- `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Генератор без моделей: `npx tsx scripts/ai-outfits-check.ts`. Подставная модель отдаёт хорошие и плохие образы, скрипт проверяет, что проверки их правильно отсеивают.
- Стилист: на проде под админом `POST /api/stylist/chat?debug=1` вернёт, какие товары нашёл поиск.
- Векторы: `GET /api/admin/embeddings` показывает, у скольких товаров вектора нет.
- Картинки и генератор проверяются только на проде или стенде с ключами OpenAI и Replicate.

## Подводные камни

- **Новые товары не получают вектор.** Импорт вектор не считает. При включённом смысловом поиске новые вещи находятся только по словам, пока админ не вызовет `POST /api/admin/embeddings`.
- **Обещания `/plans` не держит код.** Страница пишет «50 / 180 / 450 генераций в месяц», «скорость» и «качество картинок». Код квоту картинок не считает, модель и качество у всех одни. Права `saveOutfits`, `stylistMemory`, `exclusiveStyles` из `src/lib/plans.ts` нигде не проверяются.
- **Без Upstash нет лимитов по IP.** Лимит в минуту и дневной лимит анонимов работают через Upstash Redis (`src/lib/server/rate-limit.ts`). Без него они просто пропускают всё.
- **Счётчик стилиста не атомарный.** Код читает число и записывает +1. Два одновременных запроса могут посчитаться за один.
- Ссылка `/look/[id]`, записанная без входа, принимает картинки только с нашего хранилища или из каталога. Это защита: иначе кто угодно публиковал бы чужие картинки на нашем домене.
- Генератор считает в `cost_usd` только OpenAI. Картинки Replicate в цену запуска не входят.
