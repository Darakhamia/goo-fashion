<!-- wiki:code src/lib/deploy-lag.mjs src/lib/server/build-info.ts scripts/deploy-check/ src/lib/supabase.ts src/lib/server/with-timeout.ts src/lib/server/db-errors.ts src/lib/server/write-row.ts src/lib/server/schema-check.ts src/lib/server/rate-limit.ts src/lib/server/storage/ src/lib/storage.ts src/app/api/admin/schema-check/ src/app/api/admin/migrations/ src/app/api/health/ scripts/migrate.mjs scripts/wiki-check.mjs scripts/ci/ supabase/migrations/000_baseline.sql supabase/migrations/026_migration_runner.sql supabase/migrations/039_schema_snapshot.sql .github/workflows/ nixpacks.toml .npmrc next.config.ts scripts/migration-smoke.sh Dockerfile .dockerignore -->
# База, миграции, деплой
Сверено с кодом: 2026-12-14, G2-161, G2-148, G2-145, G2-75, G2-97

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

Фото магазинов копируются к себе, потому что чужие ссылки умирают и режут частые запросы. Хосты Storage разрешены для `next/image` в `next.config.ts`. Там же rewrite `/sitemap.xml` → `/sitemap-index.xml` — оглавление карты сайта (G2-70, `docs/wiki/public-site.md`), и rewrite `?page=N` страниц брендов и категорий на `…/page/N` (G2-97, `docs/wiki/seo.md`). Постоянные редиректы там же: `/signup` → `/register` со строкой запроса (G2-106, `docs/wiki/auth-users.md`). Заголовки там же: HSTS на все адреса и `Cache-Control` на неделю для иконок `favicon.ico`, `icon.png`, `apple-icon.png` (G2-144, `docs/wiki/catalog.md`) — Next отдаёт их с `max-age=0` без ETag.

**Заголовки защиты браузера (G2-178).** На всех ответах, кроме голых редиректов из `next.config.ts` (их Next отдаёт без `headers()`): `X-Frame-Options: DENY` и `Content-Security-Policy: frame-ancestors 'none'` — сайт нельзя встроить в чужую страницу; `X-Content-Type-Options: nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`; `Permissions-Policy: camera=(), microphone=(), geolocation=()` — сайт их не просит, а «Поделиться» и буфер обмена работают. `x-powered-by` выключен (`poweredByHeader: false`). Полная политика содержимого (CSP — список, откуда странице можно грузить код) пока только `Content-Security-Policy-Report-Only`: браузер пишет в консоль, что запретил бы, и ничего не запрещает. Разрешены Clerk (хост берётся из ключа `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, плюс `clerk.goo-fashion.com`), Cloudflare Turnstile, PostHog, `cloudflare.com` (страна для аналитики), картинки с любого https (фото с CDN магазинов). Встроенные скрипты Next и темы требуют `'unsafe-inline'`; включать CSP всерьёз — после nonce у скриптов, отдельной задачей. Всё описано в `src/lib/security-headers.ts`; новый внешний сервис в браузере — добавить его хост туда.

**Миграции применяются сами при деплое.** `npm run start` сначала запускает `scripts/migrate.mjs`, потом `next start`. Скрипт:

1. берёт файлы `supabase/migrations/NNN_имя.sql` по порядку номеров;
2. спрашивает таблицу `schema_migrations`, какие уже применены;
3. каждый недостающий отправляет в функцию `goo_apply_migration` (миграция `026`). Функция выполняет файл одной транзакцией и записывает его имя и контрольную сумму;
4. свои `begin;`/`commit;` в файле вырезает: транзакция и так одна.

Упавший файл откатывается целиком. Следующие не запускаются: они могут от него зависеть. Сайт стартует всё равно — он умеет жить без новой колонки, а упавший старт был бы простоем. Итог пишется в лог деплоя и в `settings` под ключом `migrations_last_run`.

Связь у скрипта та же, что у сайта: PostgREST и ключ service role. Отдельного `DATABASE_URL` нет.

**Порядок файлов.** Скрипт сортирует имена файлов как текст и берёт все, которых нет в `schema_migrations`.

- Пропуски в номерах не мешают. Сейчас нет 035 и 036: номер занимает PR, который ещё не влит.
- Два файла с одним номером работают (`019_product_price_usd.sql` и `019_product_source_price.sql`), но новых таких не заводим.
- Файл с меньшим номером, влитый позже большего, всё равно применится на следующем деплое — после уже применённых. Поэтому новая миграция не должна рассчитывать, что файл с меньшим номером из чужого открытого PR уже есть.
- Режимы: на деплое (`npm run start`) скрипт всегда выходит с кодом 0. `npm run migrate` и CI запускают его с `--strict`: любая проблема — код 1.

**Settings → Database schema** (`schema-check.ts`) показывает три вещи. Последний прогон: «Last deploy: applied NNN_….sql» или красная строка с ошибкой. Файлы, которых база ещё не видела. Около сорока важных колонок: есть ли они и что ломается без каждой (с G2-25 там и счёт картинок образа — `outfit_image_monthly_usage`, миграция `046`; с G2-24 — бесплатная первая картинка, `outfit_image_free_trial`, миграция `048`). Всё это — один запрос: функция `goo_schema_snapshot` (миграция `039`, G2-59) читает колонки из каталога Postgres, список применённых миграций и итог последнего прогона. Пока `039` нет в базе, проверка идёт по-старому: проба на каждую колонку, около сорока запросов. Кнопка «Apply now» (только супер-админ) запускает тот же скрипт ещё раз, действие пишется в журнал админки. Дашборд берёт тот же отчёт для «Needs attention», с запоминанием на 10 минут.

Что может показать блок:

- «Migrations are still applied by hand» — в базе нет `schema_migrations`. Значит, `026` ни разу не выполняли. Выполнить её один раз в SQL-редакторе Supabase.
- «Not applied yet: …» — файлы этой сборки, которых база ещё не видела. Их применит следующий деплой.
- «Last deploy: nothing new to apply / applied …» — всё хорошо.
- Красная строка «… failed and was rolled back — ошибка» — файл упал.

**«Apply now».** Кнопка видна только супер-админу и только когда список «Not applied yet» не пуст. Она запускает `migrate.mjs --strict` внутри работающего сайта, до 5 минут, и показывает его лог под кнопкой. Применяет только файлы, которые уже есть в этой сборке: исправление сначала вливается и деплоится. Строка «Last deploy» после неё тоже обновляется. В журнал админки пишется действие `settings.migrations_applied` с кодом выхода и хвостом лога. Нужна, когда во время деплоя база не отвечала.

**Красная строка — что делать.**

1. Прочитать ошибку: она в самой строке и в логе деплоя, строки `[migrate]`.
2. Сайт работает, но без этого файла и всех следующих. Код живёт без новых колонок, так что спешки нет, но новые миграции не придут, пока этот файл не пройдёт.
3. Упавший файл не записан в `schema_migrations`, и каждый следующий запуск начинает с него. Поэтому новый файл с исправлением не поможет: до него очередь не дойдёт. Исправлять нужно сам упавший файл — это можно, он ни разу не применился. Правило «применённый файл не правим» относится только к записанным файлам.
4. Проверить исправление в CI (`migrations apply cleanly`), влить, задеплоить. Если база в момент деплоя не отвечала — «Apply now».

**Новая база собирается из репозитория.** Файл `000_baseline.sql` создаёт то, на чём стоят остальные миграции и что раньше было только в корневых `supabase-schema.sql`, `supabase-migration-*.sql` или нигде: `products`, `brands`, `outfits`, `admin_audit_log`, `subscriptions`, `billing_events`, `user_likes`, `user_looks`, `pending_looks`, `stylist_chats`, `waitlist`, колонки цветовых вариантов товара, `brands.logo_url`, `outfits.source`. Номер 000, а не следующий: он должен идти раньше `004` и `008`, которые меняют `products` и `pending_looks`. На проде он выполнился один раз после остальных и ничего не изменил: каждая таблица создаётся, только если её нет, а индексы, правила доступа и стартовый список брендов — только вместе с новой таблицей. Корневые файлы теперь только история, новых таких не заводим.

Собрать новую базу (резервную, тестовую): в проекте Supabase выполнить `026_migration_runner.sql` в SQL-редакторе, затем `npm run migrate` с ключами этой базы. Корзины Storage создаются сами при первой загрузке.

**Как добавить изменение базы.** Правила — в `CLAUDE.md`, раздел «Миграции базы». Коротко: новый файл со следующим номером, имя строго `[0-9]{3}_[a-z0-9_]+.sql`; файл можно запускать повторно и он целиком проходит в одной транзакции; уже применённый файл не правим, исправление — новым файлом; миграцию, которая меняет или удаляет данные, сначала одобряет CEO.

**Деплой.** Прод живёт на Coolify. Сейчас сборка — nixpacks по `nixpacks.toml`: `npm ci`, `npm run build`, `npm run start`, потолок памяти сборки 3 ГБ. Coolify пометил Nixpacks устаревшим (G2-67), поэтому есть замена — свой `Dockerfile` (Coolify: Build Pack → Dockerfile). Railpack не выбран: он не читает `nixpacks.toml`, а `Dockerfile` CI собирает тем же `docker build`, что и Coolify. `.npmrc` ставит devDependencies (без них `next build` не соберётся) и повторяет скачивание пакетов при обрывах сети. Node 22 (`.node-version`).

**Образ из `Dockerfile`.** Две стадии на `node:22-bookworm-slim`. Сборка: `npm ci` (с devDependencies), `npm run build` с потолком памяти 3 ГБ, как было в `nixpacks.toml`. Запуск: весь собранный проект без `.next/cache`, пользователь `node`, порт 3000, команда `npm run start` — миграции, потом сайт. В образе есть `curl` для healthcheck Coolify, свой `HEALTHCHECK` на `/api/health`, и `ca-certificates`: в slim-образе нет корневых сертификатов, а `next.config.ts` велит Turbopack брать системные (`turbopackUseSystemTlsCerts`), и без них `next build` не скачает шрифты Google. Переменные сборки (`NEXT_PUBLIC_*`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) объявлены `ARG` только в стадии сборки и в готовый образ не попадают; при запуске Coolify передаёт переменные заново. `.dockerignore` не пускает в образ `.env*`, `docs/`, `.git` и `node_modules`. `nixpacks.toml` остаётся, пока прод не переключён: Coolify с Build Pack «Dockerfile» его не читает. После переключения его удалить.

**Как переключить Coolify на `Dockerfile`.** Сначала тестовое приложение, прод — только когда оно работает (G2-67):
1. В Coolify создать новое приложение из этого же репозитория и ветки, Build Pack — Dockerfile, порт 3000.
2. Переменные скопировать из прода. Галочку «Build Variable» поставить у `NEXT_PUBLIC_*`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — как сейчас.
3. Healthcheck: путь `/api/health`, порт 3000, код 200.
4. Deploy. В логе сборки — `next build` без ошибок, в логе запуска — строки `[migrate]` («up to date» на рабочей базе) и `Ready`. Сайт по временному адресу отвечает на `/api/health`. Вход Clerk на временном домене не работает — это нормально.
5. Прод: Build Pack → Dockerfile, Redeploy. Если сборка упала — вернуть Build Pack «Nixpacks» и Redeploy.

**Запуск в контейнере.** `npm run start` = `node scripts/migrate.mjs; next start -H 0.0.0.0 -p ${PORT:-3000}`. Порт 3000, если Coolify не задал `PORT`. Сайту не нужен свой диск: всё состояние лежит в Supabase. Единственная запись на диск — временный кеш шрифтов для экспорта карточек (`src/lib/server/card-image.ts`, папка `tmpdir()`), его можно терять.

**Переменные в Coolify.** Список и что без каждой ломается — `.env.example`. Переменные `NEXT_PUBLIC_*`, `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` отмечаются как доступные при сборке: первые вшиваются в код страниц, вторые нужны, чтобы сборка нарисовала страницы по базе. `NEXT_PUBLIC_SITE_URL` — без `www`: сайт отвечает на `www` переадресацией 308, и вебхуки monobank ушли бы на переадресацию. Плановые задачи продления — в [billing.md](billing.md).

**Проверка живости.** `GET /api/health` (и `HEAD`) отвечает 200 и `{"status":"ok"}` без базы и внешних сервисов. Так медленная база не роняет healthcheck контейнера. Значит это только «процесс жив». Что сайт работает, проверяет `scripts/migration-smoke.sh`. Healthcheck в Coolify настраивается так: путь `/api/health`, порт сайта, код 200. Coolify вызывает его через `curl` или `wget` внутри контейнера. Если деплой откатывается на healthcheck, первым делом проверить, что они есть в образе.

**Зависшая выкладка (G2-75).** 07.12 сборка в Coolify остановилась, три слияния не дошли до сайта, а заметили это только по `uptime`. Теперь `/api/health` отдаёт ещё `commit` — из какого коммита собран сайт (`src/lib/server/build-info.ts`). Источник — `SOURCE_COMMIT`: Coolify задаёт его в каждом контейнере, который запускает, и у застрявшей выкладки там остаётся старый коммит. Если его нет — `GOO_BUILD_COMMIT`, который `next.config.ts` вшивает при сборке (`SOURCE_COMMIT` или `GITHUB_SHA` сборки, иначе `git rev-parse HEAD`; в Docker-сборке `.git` нет, поэтому там только переменная). Сверку с master делает `src/lib/deploy-lag.mjs` через открытый API GitHub, без ключа: `compare` даёт, отстаёт ли сайт и на сколько коммитов, а список коммитов master — когда master ушёл вперёд. Время берётся у первого шага master после коммита сайта (цепочка первых родителей, дата слияния), а не у самого старого коммита ветки: ветка может быть трёхдневной, а слита минуту назад. Отставание меньше часа — идёт выкладка, зелёное. Его видят двое:
- задача `deploy: live site on master` в `speed-prod.yml` раз в 6 часов (`scripts/deploy-check/check.mjs`). Красная, если сайт отстаёт от master час и больше, его коммита нет в репозитории, он не из master или сайт не назвал коммит. GitHub шлёт письмо о красном запуске, как у проверки скорости. Ручной запуск с полем `commit` проверяет этот коммит вместо сайта;
- дашборд: строка «Сайт собран из старого коммита» в Needs attention ([admin-health.md](admin-health.md)).

**Две сборки сразу (G2-160).** 13.12 около 17:33 после слияния #1225 Coolify оставил работать два контейнера сайта: старый (`261dfe40`) и новый (`cfdbf303`). Прокси Coolify отдавал запросы им по очереди. Страница от одной сборки просила свои скрипты у другой, получала 404 и показывала «Application error». Так было на всех страницах много часов, и новые слияния тоже не выкатывались. Узнали случайно.

Теперь это ловит `.github/workflows/prod-watch.yml` — задача `deploy: one build, from master` (`scripts/deploy-check/builds.mjs`). Запускается после каждого push в master и по расписанию раз в 10 минут (GitHub запускает расписание гораздо реже: 14.12 — один раз за день). Только внешние запросы, без секретов и без доступа к Coolify. Красная, если:
- `/api/health` на 10 запросов (каждый — новое соединение, иначе прокси отдаёт их одному контейнеру) называет два и больше `commit`, и через 5 минут повторов (раз в 30 секунд) — всё ещё два. Обычная выкладка меняет контейнер за секунды, поэтому короткое раздвоение не красное;
- `commit` отстаёт от master на 30 минут и больше, не из master или его нет в репозитории (та же сверка `src/lib/deploy-lag.mjs`, что у G2-75, но порог 30 минут вместо часа);
- скрипт или стиль главной (`/_next/static/…`) отвечает не 200;
- главная, открытая в Chrome 3 раза, показывает «Application error», не открывается или не грузит кусок скрипта.

После push (G2-175) проверка сначала ждёт выкладки: раз в 20 секунд спрашивает `/api/health`, пока сайт не назовёт этот коммит или более поздний коммит master, который его содержит. Ждёт до 20 минут; не дождалась — красная: выкладка упала или застряла, смотреть деплой в Coolify. Дождалась — те же четыре проверки. Новый push отменяет запуск, который ещё ждёт прошлый; запуски по расписанию и ручные идут в своей очереди и запуск после слияния не отменяют. Локально: `--wait-for=<коммит> --wait=<минуты>`.

GitHub шлёт письмо о красном запуске владельцу задачи — тому, кто последним менял расписание в этом файле. Что именно не так, видно в Summary запуска. Ручной запуск — Actions → «Live site one build» → Run workflow. Локально: `NODE_PATH=$(npm root -g) node scripts/deploy-check/builds.mjs` (`--window=1` — ждать минуту, а не пять; `--no-browser` — без браузера).

**Вкладки посетителей при деплое (G2-161).** Пока Coolify меняет контейнер, или если два контейнера остались надолго, страница от одной сборки может просить файлы другой. Сайт сам перезагружает такую страницу один раз (`src/lib/chunk-recovery.ts`), а ошибка корневого макета показывает обычный экран ошибки (`global-error.tsx`), не белый. Подробно — [public-site.md](public-site.md). Это не заменяет починку двух сборок: при долгом раздвоении страница после перезагрузки всё равно частично сломана.

**Что делать, когда красная из-за двух сборок.** В Coolify у приложения сайта: Deployments → видно, какая выкладка последняя. Затем одно из двух:
1. Остановить старый контейнер: на сервере `docker ps` покажет два контейнера приложения, остановить тот, чей `SOURCE_COMMIT` (или время запуска) старше: `docker stop <id>`.
2. Или Redeploy последнего коммита master: Coolify поднимет один новый контейнер и уберёт остальные. Если старый всё равно остался — шаг 1.

После этого `curl https://goo-fashion.com/api/health` несколько раз подряд должен давать один и тот же `commit`, а ручной запуск задачи — зелёный. Если красная из-за отставания от master при одной сборке — это зависшая выкладка, как в G2-75: Coolify → Redeploy, лог сборки.

**Что сайт берёт у Supabase.** Только PostgREST (все `.from(...)` и `.rpc(...)`) и Storage. Вход — Clerk, не Supabase Auth. Realtime, Edge Functions и пулер подключений не используются. Функции базы, которые зовёт код: `match_products` (поиск по смыслу, расширение `vector`), `search_products` (полнотекстовый поиск), `stylist_candidates`, `admin_product_brands`, `goo_analytics_report`, `goo_record_mono_charge` и `goo_apply_migration`.

**Ссылки на файлы хранятся полными.** При загрузке код берёт `getPublicUrl` и пишет в базу адрес целиком: `https://supabase.goo-fashion.com/storage/v1/object/public/…`. Поэтому домен `supabase.goo-fashion.com` менять нельзя: другой адрес потребует переписать все ссылки в товарах, образах, статьях и логотипах.

**Переезд базы или сайта на другой сервер.** Что из кода важно:

- Supabase переезжает под тем же доменом и с теми же `JWT_SECRET` и ключом service role. Новые ключи — и `SUPABASE_SERVICE_ROLE_KEY` сайта перестанет подходить.
- Переносятся и база, и файлы Storage: файлы лежат в томе Supabase, не у сайта.
- `schema_migrations` едет вместе с базой. Деплой на новом месте применит только то, чего в ней нет.
- Вход Clerk работает только на `goo-fashion.com`. На временном домене админку не проверить. Новый сервер до переключения DNS проверяют на настоящем домене в обход DNS: `RESOLVE_IP=<новый IP> INSECURE=1 scripts/migration-smoke.sh`.

**Ограничение частоты запросов** (`rate-limit.ts`) идёт через Upstash Redis. Лимиты: AI-стилист — 10 сообщений в минуту с IP и 25 в день для гостя; отчёт об ошибке, публикация и копирование образа — свои корзины; маяки аналитики — 120 в минуту с IP. Без Upstash все лимиты выключены, и в «Needs attention» на дашборде висит строка «Rate limits are off». Выключенная проверка помечает ответ `off` (G2-179, [looks-ai.md](looks-ai.md)). Если Upstash не ответил, запрос пропускается. IP — последнее значение `X-Forwarded-For`, его ставит прокси Coolify (G2-50).

**CI** — `.github/workflows/ci.yml`, на каждый PR и push в `master`:

- `lint / typecheck / build` — eslint, `tsc`, словари админки (`npm run i18n:check`), история чата стилиста (`npm run stylist:check`, [looks-ai.md](looks-ai.md)), язык, цены и бюджет ответа стилиста (`npm run stylist:reply-check`, [looks-ai.md](looks-ai.md)), правила онбординга (`npm run onboarding:check`, [onboarding.md](onboarding.md)), цена вещи (`npm run price:check`, [catalog.md](catalog.md)), итог равен сумме строк (`npm run total:check`, [public-site.md](public-site.md)), порядок размеров на странице товара (`npm run size:check`, [public-site.md](public-site.md)), название вещи на витрине (`npm run name:check`, [catalog.md](catalog.md)), категория вещи при сборе (`npm run category:check`, [category-audit.md](category-audit.md)), ключи браузера в политике cookie (`npm run cookie:check`, [public-site.md](public-site.md)), длина заголовков страниц 30–65 знаков (`npm run title:check`, [seo.md](seo.md)), мусорные названия цвета (`npm run colour:check`, [collect.md](collect.md)), лимиты без ключей Upstash (`npm run ratelimit:check`, [looks-ai.md](looks-ai.md)), `next build`. Всё блокирует слияние.
- `migrations apply cleanly` — чистый Postgres 15 с pgvector и PostgREST 14.6 (как на проде). Пустая база: только роли Supabase и `026`, потом вся цепочка от `000` тем же `migrate.mjs --strict`. Корневые файлы и заглушки не участвуют. Второй прогон должен сказать «up to date».
- `docs: wiki` — `node scripts/wiki-check.mjs`. Ловит битые ссылки между страницами wiki и несуществующие пути в строке `wiki:code`, страницы без ссылки из `README.md` wiki, таблицы и переменные `.env.example` без упоминания в wiki. В PR (`--base`) ещё проверяет: изменился код из строки `wiki:code` страницы, а сама страница нет — ошибка. Исключение — строка «docs: не нужно — почему» в описании PR или в сообщении коммита. Описание PR читается через GitHub API, поэтому после правки описания достаточно перезапустить задачу.
- `docker image: build and start` — собирает `Dockerfile` и запускает образ, как Coolify, против той же пустой базы, что `migrations apply cleanly` (`scripts/ci/docker-smoke.sh`). Красный, если образ не собрался, при старте миграции не прошли или не запускались, `/api/health` не ответил, в образе нет `curl` или сайт работает от root. Clerk отвечает на каждый запрос и без ключей падает, поэтому сборка получает пустышку `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` через `--build-arg` — заодно видно, что переменные сборки доходят до `next build`.
- `speed: pages within limits` — стенд скорости: сборка сайта на базе размером с прод, замер каждой страницы и сравнение с порогами `scripts/db-speed/budgets.json`. Лишние запросы, мегабайты или время — красный. Подробно — [db-speed.md](db-speed.md).

**Скорость живого сайта** — `.github/workflows/speed-prod.yml`, раз в 6 часов и вручную: публичные страницы `goo-fashion.com` против порогов `prod` из того же файла ([db-speed.md](db-speed.md)).

## Где лежит

| Что | Файл |
|---|---|
| Клиент Supabase и потолок запроса | `src/lib/supabase.ts` |
| Терпимость к отстающей базе | `src/lib/server/write-row.ts`, `src/lib/server/db-errors.ts`, `OPTIONAL_COLUMNS` в `src/lib/data/db.ts` |
| Таймаут чтений при сборке | `src/lib/server/with-timeout.ts` |
| Применение миграций | `scripts/migrate.mjs`, функция в `supabase/migrations/026_migration_runner.sql` |
| Settings → Database schema | `src/lib/server/schema-check.ts`, `src/app/api/admin/schema-check/`, «Apply now» — `src/app/api/admin/migrations/` |
| Сборка и старт | `Dockerfile`, `.dockerignore`, `nixpacks.toml` (до переключения), `.npmrc`, `package.json` (`start`, `migrate`) |
| CI | `.github/workflows/ci.yml`, скорость живого сайта — `.github/workflows/speed-prod.yml`, одна сборка на проде — `.github/workflows/prod-watch.yml` (`scripts/deploy-check/builds.mjs`), помощники `scripts/ci/`, проверка wiki `scripts/wiki-check.mjs` |
| Лимиты запросов | `src/lib/server/rate-limit.ts` |
| Заголовки защиты браузера и их проверка | `src/lib/security-headers.ts`, `scripts/security-headers-check.mjs` |
| Проверка живого сайта и Storage снаружи | `scripts/migration-smoke.sh` |

## Переменные окружения

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — адрес и ключ базы. Нужны и при сборке, не только при запуске: сборка рисует страницы по базе, без них туда попадёт демо-каталог.
- `SUPABASE_REQUEST_TIMEOUT_MS` — потолок одного запроса, мс. По умолчанию 60000.
- `NEXT_PUBLIC_SUPABASE_URL` — обычно не нужна. Её читает только `/api/looks/image` как ещё один разрешённый адрес фото.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — Redis для лимитов. Без них лимиты выключены.
- `SOURCE_COMMIT` — коммит выкладки. Задаёт Coolify сам, руками не ставить. При сборке Docker-образу он приходит, только если в Coolify включено «Include Source Commit in Build» (по умолчанию выключено, чтобы работал кэш слоёв), — это не нужно: сайт читает его при запуске.
- `GOO_BUILD_COMMIT` — не задаётся руками: его вшивает `next.config.ts` при сборке, запасной путь для `/api/health` вне Coolify.
- `GOO_BUILD_DATE` — тоже не задаётся руками: день сборки (UTC), его вшивает `next.config.ts`; показывается в штампе версии в подвале вместе с коротким коммитом (G2-100, [public-site.md](public-site.md)).
- `SUPABASE_REST_URL` — только для CI: прямой адрес PostgREST для `migrate.mjs`. В `.env.example` её нет, на проде не задаётся.

## Таблицы

- `schema_migrations` — применённые миграции: имя файла, контрольная сумма, кто применил (`deploy` или `baseline`). Создаёт `026`. При первом запуске `026` записала 001–024 как уже применённые.
- `settings`, ключ `migrations_last_run` — итог последнего прогона для Settings → Database schema.

## Как проверить

- Локально как в CI: повторить шаги задачи `migrations` из `ci.yml`, затем `npm run migrate` (тот же скрипт со строгим кодом выхода).
- Образ: `docker build -t goo:ci .`, затем база как в задаче `docker` из `ci.yml` и `IMAGE=goo:ci SUPABASE_REST_URL=… SUPABASE_SERVICE_ROLE_KEY=… bash scripts/ci/docker-smoke.sh`.
- Wiki: `node scripts/wiki-check.mjs`, для PR — `node scripts/wiki-check.mjs --base=origin/master`.
- После деплоя: Settings → Database schema, строка «Last deploy». Или лог деплоя, строки `[migrate]`: «up to date (N applied)», «applied …» или «FAILED and was rolled back».
- Дошла ли выкладка: `curl https://goo-fashion.com/api/health` → `commit`, или `node scripts/deploy-check/check.mjs` (`--commit=<sha>` — проверить любой коммит; выдуманный даёт красное).
- Одна ли сборка отвечает: `curl` к `/api/health` несколько раз подряд — `commit` один и тот же; или `node scripts/deploy-check/builds.mjs` (раздел «Две сборки сразу»).
- Заголовки защиты: `node scripts/security-headers-check.mjs [--base=…]` — 10 адресов (страницы, API, файл, 404, редирект). С `--browser` (Playwright, `NODE_PATH=$(npm root -g)`) открывает 10 страниц — главная с согласием на cookies, каталог, товар, вход и регистрация (формы Clerk), тарифы, оплата, окно стилиста, конструктор, картинки образов — и считает ошибки консоли и нарушения CSP; потом встраивает `/login` в чужую страницу и ждёт отказа. `--inject` подставляет заголовки этой ветки в ответы прода — проверка до деплоя. Ответы сервера 4xx/5xx (упавшее хранилище, API) печатаются отдельно и проверку не валят; `--strict` — валят.
- Сайт снаружи: `scripts/migration-smoke.sh` — главная, каталог, sitemap, картинки из Storage. Код выхода — число провалов. `BASE=` и `SUPA=` меняют адреса, `RESOLVE_IP=` и `INSECURE=1` проверяют другой сервер в обход DNS. Ожидаемые числа товаров и адресов в sitemap сняты в августе 2026, проверка идёт на «не меньше». Число товаров берётся из заголовка `X-Total-Count` ответа `/api/products?limit=1`: весь каталог этот адрес больше не отдаёт (G2-94).

## Подводные камни

- `migrate.mjs` без ключей и при недоступной базе молча пропускает шаг и выходит с кодом 0. Сайт стартует, но миграций нет. Видно только в логе и в Settings.
- Упавшая миграция блокирует все следующие, а код тихо пишет без новых колонок. Чинить правкой самого упавшего файла, не новым файлом (выше, «Красная строка»).
- Домен `supabase.goo-fashion.com` зашит в данные: в базе полные ссылки на файлы.
- Правка уже применённого файла ни на что не влияет. Скрипт только предупредит в логе.
- Функция с новым набором аргументов: `create or replace` создаст вторую копию, и PostgREST перестанет её вызывать. Сначала `drop function if exists` со старыми аргументами.
- Новое изменение базы — только новым файлом со следующим номером. `000` — исключение для исходной схемы, второго такого не будет.
- Как запускается деплой (по push в `master` или руками в Coolify) и включён ли healthcheck в Coolify, в репозитории не записано.
