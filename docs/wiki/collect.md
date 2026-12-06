<!-- wiki:code extension/ src/app/goo-studio/parser/ src/app/api/admin/parser/ src/lib/server/parser/ -->
# Сбор товаров: расширение и парсер
Сверено с кодом: 2026-12-06, ветка задачи G2-48

## Как работает

Товары попадают в каталог одним путём: через расширение Chrome «Goo Collect».

1. Админ открывает страницу магазина и нажимает кнопку в расширении.
2. Расширение открывает страницы магазина в браузере админа и читает их.
3. Само расширение к нашему API не ходит. Оно передаёт страницы вкладке `/goo-studio/parser/collect` («приёмник»). Приёмник уже вошёл как админ и вызывает API сам.
4. API один: `POST /api/admin/parser/collect`. У него два действия:
   - `plan` — по странице каталога, sitemap и robots.txt решает, какие адреса открыть;
   - `ingest` — из одной страницы товара делает товар в каталоге или обновляет уже собранный.
5. Сервер сам в магазин не ходит. Всё, что он знает о магазине, прислал браузер.

**Выбор по правилу.** При сборе всего магазина админ может написать, что брать: «только обувь». Тогда модель OpenAI выбирает категории меню и вещи по названию. Это стоит денег, поэтому есть месячный лимит. Лимит кончился или нет ключа — сбор идёт дальше без выбора, расширение показывает жёлтую плашку.

**Экран Parser** (`/goo-studio/parser`) ведёт на приёмник и хранит две настройки, которые читает `ingest`:
- рецепты сайтов: для домена — бренд, категория или пол принудительно, и регулярки для полей;
- «AI & images»: добирать ли поля моделью на слабых страницах, копировать ли фото к нам. Там же блок «AI when collecting a store»: модель и месячный лимит выбора по правилу и сколько потрачено в этом месяце (G2-48). Это те же значения, что читает расширение. Смена пишется в журнал действий как `parser.config_updated`, в записи — было и стало.

Давид 05.12, задача G2-07: разделы Quality audit, AI check и импорт CSV удалены. После сбора товар больше никто не перепроверяет в фоне.

## Где лежит

| Что | Где |
|---|---|
| Расширение | `extension/` (инструкция для людей — `extension/README.md`) |
| Экран Parser | `src/app/goo-studio/parser/page.tsx` |
| Приёмник | `src/app/goo-studio/parser/collect/page.tsx` |
| API сбора | `src/app/api/admin/parser/collect/route.ts` |
| API настроек | `src/app/api/admin/parser/config/route.ts` |
| Какие адреса открыть | `src/lib/server/parser/plan-collection.ts`, `robots.ts`, `sitemap.ts` |
| Разбор страницы | `parse-page.ts`, `extract.ts`, `gallery.ts`, `shopify.ts`, `ai-extract.ts`, `normalize.ts` |
| Запись в каталог, склейка дублей и цветов | `import-product.ts`, `same-item.ts`, `variant-group.ts`, `catalogue-match.ts` |
| Выбор по правилу | `pick-categories.ts`, `pick-pieces.ts`, `rule-choice.ts` |
| Модель, лимит и учёт расходов | `ai-budget.ts` |
| Настройки парсера | `configs.ts` |

Все файлы без папки — в `src/lib/server/parser/`.

## Переменные окружения

- `OPENAI_API_KEY` — ключ OpenAI. Если его нет в окружении, берётся ключ из Settings админки.

## Таблицы

- `products`, `brands`, `retailer_domains` — сюда пишет импорт.
- `category_groups`, `category_subcategories`, `color_groups` — импорт читает их, чтобы разложить товар.
- `settings` — строки `parser_site_configs` (рецепты), `parser_ai_settings` («AI & images»), `catalogue_check` (модель и месячный лимит выбора по правилу).
- `catalogue_check_runs` — сколько стоил выбор по правилу. Одна строка в день, `trigger = 'collect'`. По ней считается лимит.

## Как проверить

- `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Экраны без ключей: `bash scripts/admin-screens/setup.sh`, затем `shoot.js --only=parser,parser-ai,parser-collect,parser-collect-run`. Ноутбук 1280 — `--vp=laptop`.
- Настоящий сбор проверяется только на проде или стенде с ключами: открыть приёмник, запустить расширение на странице каталога, дождаться итога «imported / updated».

## Подводные камни

- **Лимит и модель** лежат в строке `catalogue_check` таблицы `settings`. Если строки нет — `gpt-4o-mini` и $5 в месяц, больше $100 не ставится. Экран Parser меняет в строке только `model` и `monthlyBudgetUsd`, старые поля AI check (`mode`, `notes`) не трогает. Траты считаются с 1-го числа по UTC.
- Имена `catalogue_check` и `catalogue_check_runs` остались от AI check. Переименование — это миграция, её не делали.
- В тексте расширения ещё упоминается AI check (плашка про лимит, `extension/README.md`). Расширение в G2-07 не меняли, чтобы не выпускать новую версию.
- Путь приёмника `/goo-studio/parser/collect` зашит в `extension/manifest.json`, `bridge.js` и `background.js`. Переносить страницу можно только вместе с новой версией расширения.
- Приёмник должен быть открыт во вкладке всё время сбора.
