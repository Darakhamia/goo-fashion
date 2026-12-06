<!-- wiki:code src/app/goo-studio/layout.tsx src/app/goo-studio/page.tsx src/app/goo-studio/_ui/ src/app/goo-studio/_i18n/ src/app/goo-studio/activity/ src/app/goo-studio/settings/ src/app/goo-studio/users/ src/app/goo-studio/waitlist/ src/app/goo-studio/prompts/ src/components/admin/ src/lib/server/admin-auth.ts src/lib/server/audit.ts src/app/api/admin/audit/ src/app/api/admin/me/ src/app/api/admin/settings/ src/app/api/admin/prompts/ src/app/api/admin/homepage-showcase/ src/app/api/admin/homepage-stylist/ scripts/admin-screens/ scripts/i18n-check.mjs -->
# Админка goo-studio
Сверено с кодом: 2026-12-06, коммит 6f7e36d

## Как работает

Админка живёт по адресу `/goo-studio`. Старый адрес `/admin` молча уводит на главную.

**Как попасть.** Войти на сайт через Clerk аккаунтом админа. Страницы проверяет `src/proxy.ts`, каждый `/api/admin/*` проверяет себя сам через `requireAdmin()` и чужим отвечает 401. Кто такой админ и супер-админ — в [auth-users.md](auth-users.md#как-работает).

**Супер-админ** видит в меню Activity, в меню аккаунта — плашку «Super admin», на дашборде — блок последних действий, на странице товара — историю правок. Остальным эти данные сервер не отдаёт.

**Оболочка.** `layout.tsx` (серверный) задаёт заголовок вкладки «… · GOO Admin». `_ui/AdminShell.tsx` рисует меню слева, шапку и меню аккаунта: тема, язык, «Customize menu», возврат на сайт. Личные настройки админа хранятся в браузере, в `localStorage`: тема (`goo-admin-theme`), язык (`goo-admin-lang`), порядок пунктов (`goo-admin-nav-order`), свёрнутые группы (`goo-admin-nav-collapsed`), открытые подсказки «?» (`goo-admin-help-*`). На другом устройстве всё по умолчанию.

**Тема админки своя**, не зависит от темы сайта. Корень админки получает класс `admin-theme-light` или `admin-theme-dark`, токены лежат в `globals.css`. Маленький скрипт ставит тёмную тему до первой отрисовки, чтобы экран не мигал белым.

**Меню.** Пункты — массив `NAV_ITEMS` в `AdminShell.tsx`, группы — `NAV_CATEGORIES`.

| Группа | Пункт | Адрес | Что там | Страница wiki |
|---|---|---|---|---|
| Overview | Dashboard | `/goo-studio` | что сломано, главные числа, сервисы, свежие события | [admin-health.md](admin-health.md) |
| Catalog | Products | `/goo-studio/products` | товары, карточка товара | [catalog.md](catalog.md) |
| Catalog | Outfits | `/goo-studio/outfits` | образы, очередь образов покупателей, генерация AI | [looks-ai.md](looks-ai.md) |
| Catalog | Brands | `/goo-studio/brands` | бренды и логотипы | [catalog.md](catalog.md) |
| Catalog | Retailers | `/goo-studio/retailers` | «домен → название магазина» | [catalog.md](catalog.md) |
| Catalog | Categories | `/goo-studio/categories` | дерево категорий | [catalog.md](catalog.md) |
| Import | Parser | `/goo-studio/parser` | сбор товаров расширением, приёмник `/parser/collect` | [collect.md](collect.md) |
| Content | Blog | `/goo-studio/blog` | статьи Журнала | [journal.md](journal.md) |
| Content | Prompts | `/goo-studio/prompts` | тексты промптов для AI | ниже |
| Users | Users | `/goo-studio/users` | аккаунты Clerk | [auth-users.md](auth-users.md) |
| Users | Email | `/goo-studio/email` | рассылки | [email.md](email.md) |
| Data | Analytics | `/goo-studio/analytics` | своя аналитика сайта | [analytics.md](analytics.md) |
| Data | Subscriptions | `/goo-studio/subscriptions` | подписки и выручка | [billing.md](billing.md) |
| System | Settings | `/goo-studio/settings` | схема базы, витрины главной, ключ OpenAI, эмбеддинги | ниже |
| System | Activity | `/goo-studio/activity` | журнал действий, только супер-админ | ниже |

Waitlist (`/goo-studio/waitlist`) в меню нет: это архив, см. [auth-users.md](auth-users.md).

Раздела Duplicates (поиск дублей товаров) больше нет: G2-10 удалил его 06.12. Он открывался 128 секунд и всё это время держал сайт (G2-55). Старые записи журнала `products.duplicates_*`, `products.colour_group_split`, `products.colourways_grouped` Activity подписывает как раньше.

**Набор деталей интерфейса.** Общие куски экранов лежат в `src/components/admin/`: страница (`AdminPage`), шапка (`PageHeader`), таблица (`DataTable` — страницы режет браузер или сервер: `paging`, у Products ещё и «Load more» через `paging.onMore`), фильтры, окна, подтверждение (`ConfirmDialog`), боковая панель, полоса сохранения (`SaveBar`), тосты, вкладки, бейджи. Кнопки и поля — строки классов из `_ui/recipes.ts` (`btn("primary")` и т. п.), отдельного компонента-кнопки нет намеренно. Правила вида — [design-system.md](design-system.md).

**Языки админки.** English и русский. Тексты — словари `_i18n/en.ts` (главный) и `_i18n/ru.ts`, у крупных экранов свои файлы в `_i18n/screens/`. Компонент берёт текст через `useT()`, числа и даты — через `useFormat()`. Ключа нет в `ru.ts` — показывается английский. Ключа нет ни в одном словаре (ключ собран из данных, например `act.<действие>`) — `translate()` возвращает сам ключ, а не падает: раньше одно такое значение роняло весь экран (G2-61). Поиск по словарю — `_i18n/translate.ts`, без React, поэтому `i18n:check` проверяет его прямо в Node. `npm run i18n:check` (идёт в CI) сверяет словари и ловит текст, вписанный прямо в разметку переведённых экранов. Языки публичного сайта — отдельная система, см. [i18n.md](i18n.md).

**Журнал действий (Activity).** Любое важное действие админа API записывает через `logAdminAction()` из `src/lib/server/audit.ts` в таблицу `admin_audit_log`: кто, что, над чем, подробности. Список действий — тип `AdminAction`, подписи на экране Activity сверяются с ним при сборке. Запись не блокирует само действие: если не вышло, ошибка только в логе сервера `[audit] could not record …`. Почту админа запись ждёт из Clerk не дольше 2 секунд, иначе пишет без неё, а экран дописывает почту при чтении. Действие, у которого нет подписи (старое или вписанное в базу вручную, как `product.update` на стенде db-speed), Activity и история на странице товара показывают как есть, по имени (история — через `actionLabel()` из `_i18n/translate.ts`). Читает журнал `GET /api/admin/audit` — только супер-админ, по 50 строк, фильтры по админу и действию.

**Settings** — пять разделов, одна кнопка Save на всю страницу:
- **Database schema** — каких таблиц и колонок не хватает и чем закончился последний деплой миграций. «Apply now» — только супер-админ. Подробно — [database-deploy.md](database-deploy.md).
- **Homepage showcase** — что показывают 4 шага «How it works» на главной. Товар выбирается в окне с поиском: сервер отдаёт по 60 товаров, следующие подгружаются при прокрутке (G2-54). Плитки выбранных товаров читаются по id.
- **AI Stylist showcase** — образы, товар и магазины в блоке стилиста на главной.
- **OpenAI API key** — ключ, если его нет в окружении. Ключ из `OPENAI_API_KEY` всегда главнее, здесь его можно только проверить.
- **Embeddings** — сколько товаров имеют вектор для смыслового поиска и догрузка недостающих, см. [looks-ai.md](looks-ai.md).

**Prompts** — `src/app/goo-studio/prompts/`, API `src/app/api/admin/prompts/`. Тексты по умолчанию лежат в `src/lib/server/prompt-defaults.ts`, правка хранится в `settings`. Пустой текст — сброс к умолчанию. Текст без обязательных подстановок (`{{items}}` и т. п.) не сохранится.

## Где лежит

| Что | Где |
|---|---|
| Оболочка, меню | `src/app/goo-studio/layout.tsx`, `src/app/goo-studio/_ui/AdminShell.tsx` |
| Рецепты кнопок и полей | `src/app/goo-studio/_ui/recipes.ts` |
| Личные настройки в браузере | `src/app/goo-studio/_ui/settings.ts` (`useSetting`) |
| Словари | `src/app/goo-studio/_i18n/`, проверка `scripts/i18n-check.mjs` |
| Детали интерфейса | `src/components/admin/` |
| Доступ и роли | `src/lib/server/admin-auth.ts`, `src/app/api/admin/me/` |
| Журнал | `src/lib/server/audit.ts`, `src/app/api/admin/audit/`, экран `activity/` |
| Settings | `src/app/goo-studio/settings/`, API `settings/`, `homepage-showcase/`, `homepage-stylist/` |
| Стенд скриншотов | `scripts/admin-screens/` |

## Таблицы

- `admin_audit_log` — журнал действий админов: `admin_id`, `admin_email`, `action`, `target_id`, `target_type`, `metadata` (JSON), `created_at`. Создаётся `000_baseline.sql`. Старые записи могут нести действия удалённых разделов (`catalogue_check.*`, `import.csv`) — экран их по-прежнему подписывает.
- `settings` — пары «ключ → текст» (миграция `024_settings.sql`). Только сервер читает и пишет. Ключи:
  - `openai_api_key` — ключ OpenAI из Settings, если нет `OPENAI_API_KEY`;
  - `prompt_*` — правки промптов из Prompts: `prompt_blog_system`, `prompt_blog_user`, `prompt_blog_brief`, `prompt_blog_auto`, `prompt_email`, `prompt_image_fidelity`, `prompt_image_mannequin`, `prompt_image_flatlay`, `prompt_image_tryon`, `prompt_ai_outfits_styling`, `prompt_ai_outfits_copy`;
  - `homepage_showcase` — выбор для 4 шагов главной;
  - `homepage_stylist` — блок стилиста на главной;
  - `email_templates` — сохранённые шаблоны писем, см. [email.md](email.md);
  - `parser_site_configs` — рецепты сайтов для сбора, см. [collect.md](collect.md);
  - `parser_ai_settings` — «AI & images» сбора;
  - `catalogue_check` — модель и месячный лимит денег на AI-выбор при сборе. Имя осталось от удалённой проверки AI check;
  - `health_alerts` — когда последний раз писали о сломанном сервисе, см. [admin-health.md](admin-health.md);
  - `migrations_last_run` — итог последнего деплоя миграций, пишет `scripts/migrate.mjs`.

## Как проверить

Стенд скриншотов снимает админку без Clerk, Supabase и ключей. Ответы API берутся из фикстур.

```bash
bash scripts/admin-screens/setup.sh
NODE_PATH=/tmp/goo-admin-screens/pw/node_modules \
  node scripts/admin-screens/shoot.js --only=settings,activity --theme=both --vp=both --lang=ru
```

Подробно — `scripts/admin-screens/README.md`. Стенд работает на временной копии: заглушку Clerk и открытый `proxy.ts` в `src/` не переносить.

## Подводные камни

- `admin_audit_log` нет в `supabase/migrations/`. На новой базе журнал молча не пишется, а Settings → Database schema этого не покажет.
- Флаг `isAdmin` из Users пускает в админку, только если session token Clerk несёт `publicMetadata`. Подробно — [auth-users.md](auth-users.md).
- Настройки админки (тема, язык, порядок меню) у каждого браузера свои.
- Свёрнутое до иконок меню после перезагрузки снова развёрнуто — это не сохраняется.
- Комментарии в `_ui/recipes.ts` и `page.tsx` ссылаются на удалённые документы (`docs/ADMIN_DESIGN.md`, `docs/ADMIN_ROADMAP.md`). Их уберёт G2-05.
