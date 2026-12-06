# Карта репозитория
Сверено с кодом: 2026-12-06, коммит 6f7e36d

Сайт goo-fashion.com — приложение Next.js. Данные в Supabase: сайт ходит туда по HTTPS через PostgREST. Вход через Clerk, оплата через monobank, почта через Resend. Сайт работает на Coolify.

## Стек

| Что | Чем |
|---|---|
| Сайт | Next.js 16 (App Router), React 19, TypeScript. Node 22 (`.node-version`, `package.json` требует `>=22.13.0`) |
| Стили | Tailwind CSS v4, токены в `src/app/globals.css`. Правила — [design-system.md](design-system.md) |
| Вход | Clerk: тариф и флаг админа — в `publicMetadata` пользователя |
| База и файлы | своя Supabase (`supabase.goo-fashion.com`): PostgREST и Storage, только с сервера, ключ service role. Подробно — [database-deploy.md](database-deploy.md) |
| AI | Replicate — стилист и картинки образов. OpenAI — поиск по смыслу, разбор страниц в парсере, статьи, письма |
| Почта, оплата, аналитика, лимиты | Resend, monobank (гривна), PostHog и свои таблицы, Upstash Redis |
| Прод | Coolify, сборка nixpacks. Docker-файла нет |

## Как запустить локально

```bash
npm ci
cp .env.example .env.local   # вписать нужные ключи
npm run dev                  # http://localhost:3000, админка — /goo-studio
```

- Без `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` сайт показывает встроенный демо-каталог. Сохранения, загрузки и админка не работают, а страница товара демо-данных не знает и отвечает «не найдено».
- Без ключей Clerk сборка проходит (в `layout.tsx` подставлен ключ-заглушка), но вход и `/goo-studio` не работают. Для входа нужен dev-инстанс Clerk.
- В админку пускает `ADMIN_USER_IDS`: вписать туда свой Clerk id (`user_…`).
- Что делает каждая переменная и что без неё ломается — комментарии в `.env.example`.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | сайт для разработки |
| `npm run lint` | ESLint. Ошибок быть не должно, CI их не пропускает |
| `npx tsc --noEmit` | проверка типов |
| `npm run i18n:check` | словари админки: ключи и тексты мимо словаря |
| `npm run build` | сборка как на проде |
| `npm run start` | миграции, потом сайт на `0.0.0.0:${PORT:-3000}` |
| `npm run migrate` | только миграции, со строгим кодом выхода |
| `node scripts/wiki-check.mjs` | проверка этой документации |

Автотестов нет. Перед PR — `lint`, `tsc`, `i18n:check`, `build` и проверка wiki: CI делает то же.

## Корень

| Что | Где |
|---|---|
| Код сайта | `src/` |
| Изменения базы, применяются сами при деплое | `supabase/migrations/NNN_*.sql`, запускает `scripts/migrate.mjs` |
| Расширение Chrome для сбора товаров | `extension/` |
| Скрипты, см. ниже | `scripts/` |
| Проверки на каждый PR: сборка, миграции, wiki | `.github/workflows/ci.yml`, см. [database-deploy.md](database-deploy.md) |
| Роадмап GOO 2.0, единственный план | `docs/GOO_2_ROADMAP.md` |
| Новая техдокументация. CI проверяет её на каждом PR (задача `docs: wiki`) | `docs/wiki/` |
| Правила для Claude | `CLAUDE.md`, скилл менеджера `.claude/skills/project-manager/` |
| Граф кода для поиска | `graphify-out/` |
| Исходная схема базы, деплой её не применяет | `supabase-schema.sql`, `supabase-migration-*.sql` |

## `scripts/`

| Скрипт | Что делает |
|---|---|
| `migrate.mjs` | применяет миграции при деплое, [database-deploy.md](database-deploy.md) |
| `ci/` | помощники CI: токен service role для тестовой базы |
| `wiki-check.mjs`, `i18n-check.mjs` | проверки документации и словарей админки |
| `migration-smoke.sh` | проверка живого сайта и Storage снаружи, в том числе другого сервера в обход DNS |
| `db-speed/` | стенд замеров запросов к базе, [db-speed.md](db-speed.md) |
| `site-screens/`, `admin-screens/` | снимки экранов сайта и админки без боевых ключей |
| `ai-outfits-check.ts` | прогон генератора образов на выдуманной модели: `npx tsx scripts/ai-outfits-check.ts` |
| `seo-audit/audit.py` | SEO-проверка живого сайта или стенда |
| `goo2-roadmap/build.mjs` | собирает страницу роадмапа из `docs/GOO_2_ROADMAP.md` |
| `make-favicon.py`, `normalize_image.py` | Python-помощники: иконки вкладки из вордмарка, выравнивание фото товара |

## `src/`

| Что | Где |
|---|---|
| Страницы сайта | `src/app/`: `browse`, `product`, `outfits`, `outfit`, `look`, `builder`, `cart`, `saved`, `profile`, `plans`, `subscribe`, `blog`, `brands`, `c` (категории), `login`, `register`, `report`, `sitemap-page`; статичные `about`, `contacts`, `terms`, `privacy`, `refund`, `cookie` |
| Админка | `src/app/goo-studio/` |
| API сайта и админки | `src/app/api/` |
| Обработка каждого запроса до страницы | `src/proxy.ts` |
| Компоненты интерфейса по разделам | `src/components/` |
| Чтение товаров, образов и статей из базы | `src/lib/data/`, главный файл `db.ts` |
| Серверная логика: оплата, AI, парсер, здоровье сервисов, «Needs attention» | `src/lib/server/` |
| Языки (английский и украинский, только в браузере) | `src/lib/i18n/` |
| События аналитики | `src/lib/analytics/` |
| SEO-разметка товаров и компании | `src/lib/seo.ts` |
| Планы и лимиты | `src/lib/plans.ts`, `src/lib/outfit-limits.ts` |

## Где что искать

- Медленный экран: запросы к базе в `src/lib/data/` и `src/app/api/`.
- Не уходит почта: ключ `RESEND_API_KEY` в Coolify, проверка в `src/lib/server/system-health.ts`.
- Новая колонка товара: `OPTIONAL_COLUMNS` в `src/lib/data/db.ts`, строка в `src/lib/server/schema-check.ts`.
- Как связаны файлы: `graphify query "вопрос"`.
