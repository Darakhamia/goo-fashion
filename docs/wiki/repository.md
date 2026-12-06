# Карта репозитория
Сверено с кодом: 2026-12-06, коммит 333a21d

Сайт goo-fashion.com — приложение Next.js. Данные в Supabase: сайт ходит туда по HTTPS через PostgREST. Вход через Clerk, оплата через monobank, почта через Resend. Сайт работает на Coolify.

## Корень

| Что | Где |
|---|---|
| Код сайта | `src/` |
| Изменения базы, применяются сами при деплое | `supabase/migrations/NNN_*.sql`, запускает `scripts/migrate.mjs` |
| Расширение Chrome для сбора товаров | `extension/` |
| Скрипты: миграции, CI, проверка wiki `scripts/wiki-check.mjs`, снимки экранов, SEO-проверка, страница роадмапа | `scripts/` |
| Проверки на каждый PR: сборка, миграции, wiki | `.github/workflows/ci.yml`, см. [database-deploy.md](database-deploy.md) |
| Роадмап GOO 2.0, единственный план | `docs/GOO_2_ROADMAP.md` |
| Новая техдокументация. CI проверяет её на каждом PR (задача `docs: wiki`) | `docs/wiki/` |
| Правила для Claude | `CLAUDE.md`, скилл менеджера `.claude/skills/project-manager/` |
| Граф кода для поиска | `graphify-out/` |
| Исходная схема базы, деплой её не применяет | `supabase-schema.sql`, `supabase-migration-*.sql` |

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
