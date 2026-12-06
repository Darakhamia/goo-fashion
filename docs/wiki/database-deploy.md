<!-- wiki:code src/lib/supabase.ts src/lib/server/with-timeout.ts src/lib/server/db-errors.ts src/lib/server/write-row.ts src/lib/server/schema-check.ts src/lib/server/rate-limit.ts src/lib/server/storage/ src/lib/storage.ts src/app/api/admin/schema-check/ src/app/api/admin/migrations/ src/app/api/health/ scripts/migrate.mjs scripts/wiki-check.mjs scripts/ci/ supabase/migrations/000_baseline.sql supabase/migrations/026_migration_runner.sql supabase/migrations/039_schema_snapshot.sql .github/workflows/ nixpacks.toml .npmrc next.config.ts -->
# База, миграции, деплой
Сверено с кодом: 2026-12-06, G2-52

## Как работает

**Связь с базой.** База — Supabase, своя, на отдельном сервере (`supabase.goo-fashion.com`). Сайт ходит в неё только с сервера, по HTTPS через PostgREST (REST-слой над Postgres) с ключом service role. Прямого подключения к Postgres нет и не нужно. Клиент один на весь сайт — `src/lib/supabase.ts`. Ключ в браузер не попадает.

- **Нет ключей — демо-каталог.** Без `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` клиент равен `null`. Каталог берётся из встроенных демо-данных, а любая запись и загрузка падают. Это режим для локальной разработки.
- **Каждый запрос ограничен по времени.** `supabase-js` сам не ждёт с лимитом. Поэтому клиенту подсунут свой `fetch` с потолком 60 секунд (`SUPABASE_REQUEST_TIMEOUT_MS`). Потолок высокий, потому что тем же клиентом грузятся фото товаров до 20 МБ.
- **Сборка не ждёт базу.** `next build` заранее рисует sitemap, блог и часть каталога. Чтения там обёрнуты в `withTimeout` (`with-timeout.ts`): через 30 секунд страница собирается без данных, в лог пишется предупреждение. Неполный sitemap переживём, упавший деплой — нет. Такие страницы сами пересобираются в течение часа.
- **База может отставать от кода.** Миграции идут при старте, код выкатывается раньше. Поэтому код переживает отсутствие новой колонки или таблицы:
  - запись товара отбрасывает неизвестную колонку из разрешённого списка `OPTIONAL_COLUMNS` (`src/lib/data/db.ts`) и сохраняет остальное (`write-row.ts`). Колонки не из списка — настоящая ошибка;
  - чтение товара повторяется без недостающей колонки;
  - `db-errors.ts` узнаёт «таблицы ещё нет» (коды `42P01` и `PGRST205`). Разделы показывают «пока пусто» или имя нужной миграции вместо сырой ошибки.

**Хранилище файлов** — Supabase Storage, публичные корзины (папки для файлов). Каждая создаётся сама при первой загрузке:

| Корзина | Что лежит | Код |
|---|---|---|
| `product-images` | копии фото товаров с сайтов магазинов, до 20 МБ | `src/lib/server/storage/product-images.ts` |
| `generated-outfits` | картинки образов от AI | `src/lib/storage.ts` |
| `outfit-images` | фото образов, загруженные в админке | `src/app/api/upload/route.ts` |
| `site-assets` | логотипы брендов | `src/app/api/admin/brand-logo/route.ts` |

Фото магазинов копируются к себе, потому что чужие ссылки умирают и режут частые запросы. Хосты Storage разрешены для `next/image` в `next.config.ts`.

**Миграции применяются сами при деплое.** `npm run start` сначала запускает `scripts/migrate.mjs`, потом `next start`. Скрипт:

1. берёт файлы `supabase/migrations/NNN_имя.sql` по порядку номеров;
2. спрашивает таблицу `schema_migrations`, какие уже применены;
3. каждый недостающий отправляет в функцию `goo_apply_migration` (миграция `026`). Функция выполняет файл одной транзакцией и записывает его имя и контрольную сумму;
4. свои `begin;`/`commit;` в файле вырезает: транзакция и так одна.

Упавший файл откатывается целиком. Следующие не запускаются: они могут от него зависеть. Сайт стартует всё равно — он умеет жить без новой колонки, а упавший старт был бы простоем. Итог пишется в лог деплоя и в `settings` под ключом `migrations_last_run`.

Связь у скрипта та же, что у сайта: PostgREST и ключ service role. Отдельного `DATABASE_URL` нет.

**Settings → Database schema** (`schema-check.ts`) показывает три вещи. Последний прогон: «Last deploy: applied NNN_….sql» или красная строка с ошибкой. Файлы, которых база ещё не видела. Около сорока важных колонок: есть ли они и что ломается без каждой. Всё это — один запрос: функция `goo_schema_snapshot` (миграция `039`, G2-59) читает колонки из каталога Postgres, список применённых миграций и итог последнего прогона. Пока `039` нет в базе, проверка идёт по-старому: проба на каждую колонку, около сорока запросов. Кнопка «Apply now» (только супер-админ) запускает тот же скрипт ещё раз, действие пишется в журнал админки. Дашборд берёт тот же отчёт для «Needs attention», с запоминанием на 10 минут.

**Новая база собирается из репозитория.** Файл `000_baseline.sql` создаёт то, на чём стоят остальные миграции и что раньше было только в корневых `supabase-schema.sql`, `supabase-migration-*.sql` или нигде: `products`, `brands`, `outfits`, `admin_audit_log`, `subscriptions`, `billing_events`, `user_likes`, `user_looks`, `pending_looks`, `stylist_chats`, `waitlist`, колонки цветовых вариантов товара, `brands.logo_url`, `outfits.source`. Номер 000, а не следующий: он должен идти раньше `004` и `008`, которые меняют `products` и `pending_looks`. На проде он выполнился один раз после остальных и ничего не изменил: каждая таблица создаётся, только если её нет, а индексы, правила доступа и стартовый список брендов — только вместе с новой таблицей. Корневые файлы теперь только история, новых таких не заводим.

Собрать новую базу (резервную, тестовую): в проекте Supabase выполнить `026_migration_runner.sql` в SQL-редакторе, затем `npm run migrate` с ключами этой базы. Корзины Storage создаются сами при первой загрузке.

**Как добавить изменение базы.** Правила — в `CLAUDE.md`, раздел «Миграции базы». Коротко: новый файл со следующим номером, имя строго `[0-9]{3}_[a-z0-9_]+.sql`; файл можно запускать повторно и он целиком проходит в одной транзакции; уже применённый файл не правим, исправление — новым файлом; миграцию, которая меняет или удаляет данные, сначала одобряет CEO.

**Деплой.** Прод живёт на Coolify. Сборка — nixpacks по `nixpacks.toml`: `npm ci`, `npm run build`, `npm run start`. Там же потолок памяти сборки 3 ГБ. `.npmrc` ставит devDependencies (без них `next build` не соберётся) и повторяет скачивание пакетов при обрывах сети. Node 22 (`.node-version`).

**Проверка живости.** `GET /api/health` отвечает 200 без базы и внешних сервисов. Так медленная база не роняет healthcheck контейнера.

**Ограничение частоты запросов** (`rate-limit.ts`) идёт через Upstash Redis. Лимиты: AI-стилист — 10 сообщений в минуту с IP и 25 в день для гостя; отчёт об ошибке, публикация и копирование образа — свои корзины; маяки аналитики — 120 в минуту с IP. Без Upstash все лимиты выключены. Если Upstash не ответил, запрос пропускается.

**CI** — `.github/workflows/ci.yml`, на каждый PR и push в `master`:

- `lint / typecheck / build` — eslint, `tsc`, словари админки (`npm run i18n:check`), `next build`. Всё блокирует слияние.
- `migrations apply cleanly` — чистый Postgres 15 с pgvector и PostgREST 14.6 (как на проде). Пустая база: только роли Supabase и `026`, потом вся цепочка от `000` тем же `migrate.mjs --strict`. Корневые файлы и заглушки не участвуют. Второй прогон должен сказать «up to date».
- `docs: wiki` — `node scripts/wiki-check.mjs`. Ловит битые ссылки между страницами wiki и несуществующие пути в строке `wiki:code`, страницы без ссылки из `README.md` wiki, таблицы и переменные `.env.example` без упоминания в wiki. В PR (`--base`) ещё проверяет: изменился код из строки `wiki:code` страницы, а сама страница нет — ошибка. Исключение — строка «docs: не нужно — почему» в описании PR или в сообщении коммита. Описание PR читается через GitHub API, поэтому после правки описания достаточно перезапустить задачу.

## Где лежит

| Что | Файл |
|---|---|
| Клиент Supabase и потолок запроса | `src/lib/supabase.ts` |
| Терпимость к отстающей базе | `src/lib/server/write-row.ts`, `src/lib/server/db-errors.ts`, `OPTIONAL_COLUMNS` в `src/lib/data/db.ts` |
| Таймаут чтений при сборке | `src/lib/server/with-timeout.ts` |
| Применение миграций | `scripts/migrate.mjs`, функция в `supabase/migrations/026_migration_runner.sql` |
| Settings → Database schema | `src/lib/server/schema-check.ts`, `src/app/api/admin/schema-check/`, «Apply now» — `src/app/api/admin/migrations/` |
| Сборка и старт | `nixpacks.toml`, `.npmrc`, `package.json` (`start`, `migrate`) |
| CI | `.github/workflows/ci.yml`, помощники `scripts/ci/`, проверка wiki `scripts/wiki-check.mjs` |
| Лимиты запросов | `src/lib/server/rate-limit.ts` |

## Переменные окружения

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — адрес и ключ базы. Нужны и при сборке, не только при запуске: сборка рисует страницы по базе, без них туда попадёт демо-каталог.
- `SUPABASE_REQUEST_TIMEOUT_MS` — потолок одного запроса, мс. По умолчанию 60000.
- `NEXT_PUBLIC_SUPABASE_URL` — обычно не нужна. Её читает только `/api/looks/image` как ещё один разрешённый адрес фото.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — Redis для лимитов. Без них лимиты выключены.
- `SUPABASE_REST_URL` — только для CI: прямой адрес PostgREST для `migrate.mjs`. В `.env.example` её нет, на проде не задаётся.

## Таблицы

- `schema_migrations` — применённые миграции: имя файла, контрольная сумма, кто применил (`deploy` или `baseline`). Создаёт `026`. При первом запуске `026` записала 001–024 как уже применённые.
- `settings`, ключ `migrations_last_run` — итог последнего прогона для Settings → Database schema.

## Как проверить

- Локально как в CI: повторить шаги задачи `migrations` из `ci.yml`, затем `npm run migrate` (тот же скрипт со строгим кодом выхода).
- Wiki: `node scripts/wiki-check.mjs`, для PR — `node scripts/wiki-check.mjs --base=origin/master`.
- После деплоя: Settings → Database schema, строка «Last deploy». Или лог деплоя, строки `[migrate]`.

## Подводные камни

- `migrate.mjs` без ключей и при недоступной базе молча пропускает шаг и выходит с кодом 0. Сайт стартует, но миграций нет. Видно только в логе и в Settings.
- Упавшая миграция блокирует все следующие. Пока её не исправят новым файлом, новые колонки не появятся, а код тихо пишет без них.
- Правка уже применённого файла ни на что не влияет. Скрипт только предупредит в логе.
- Функция с новым набором аргументов: `create or replace` создаст вторую копию, и PostgREST перестанет её вызывать. Сначала `drop function if exists` со старыми аргументами.
- Новое изменение базы — только новым файлом со следующим номером. `000` — исключение для исходной схемы, второго такого не будет.
- В комментариях `nixpacks.toml`, `.npmrc` и `rate-limit.ts` платформа названа Railway или Vercel. Это устарело: прод на Coolify.
- Как запускается деплой (по push в `master` или руками в Coolify) и включён ли healthcheck в Coolify, в репозитории не записано.
