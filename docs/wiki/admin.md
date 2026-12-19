<!-- wiki:code src/app/goo-studio/layout.tsx src/app/goo-studio/page.tsx src/app/goo-studio/_ui/ src/app/goo-studio/_i18n/ src/app/goo-studio/activity/ src/app/goo-studio/settings/ src/app/goo-studio/users/ src/app/goo-studio/waitlist/ src/app/goo-studio/prompts/ src/components/admin/ src/lib/server/admin-auth.ts src/lib/server/audit.ts src/app/api/admin/audit/ src/app/api/admin/me/ src/app/api/admin/settings/ src/app/api/admin/prompts/ src/app/api/admin/homepage-look/ scripts/admin-screens/ scripts/i18n-check.mjs -->
# Админка goo-studio
Сверено с кодом: 2026-12-09, G2-79

## Как работает

Админка живёт по адресу `/goo-studio`. Старый адрес `/admin` молча уводит на главную.

**Как попасть.** Войти на сайт через Clerk аккаунтом админа. Страницы проверяет `src/proxy.ts`, каждый `/api/admin/*` проверяет себя сам через `requireAdmin()` и чужим отвечает 401. Гость на `/goo-studio/...` уходит на `/login?redirect_url=%2Fgoo-studio` — путь, без домена, и после входа возвращается в студию. Раньше туда шёл полный `req.url` с внутренним адресом сервера `https://0.0.0.0:3000` (G2-179). Кто такой админ и супер-админ — в [auth-users.md](auth-users.md#как-работает).

Ссылок на админку с сайта нет, адрес вводят вручную. `robots.txt` закрывает `/goo-studio/` от поисковиков, своя аналитика сайта эту зону не пишет ([analytics.md](analytics.md)).

**Без Supabase** админка открывается, но писать некуда: кнопки неактивны с подсказкой «Needs the database (Supabase)», а API отвечает 503 «Database not configured».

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
| System | Settings | `/goo-studio/settings` | схема базы, образ на главной, ключ OpenAI, эмбеддинги | ниже |
| System | Activity | `/goo-studio/activity` | журнал действий, только супер-админ | ниже |

Waitlist (`/goo-studio/waitlist`) в меню нет: это архив, см. [auth-users.md](auth-users.md).

Раздела Duplicates (поиск дублей товаров) больше нет: G2-10 удалил его 06.12. Он открывался 128 секунд и всё это время держал сайт (G2-55). Старые записи журнала `products.duplicates_*`, `products.colour_group_split`, `products.colourways_grouped` Activity подписывает как раньше.

**Набор деталей интерфейса.** Общие куски экранов лежат в `src/components/admin/`: страница (`AdminPage`), шапка (`PageHeader`), таблица (`DataTable` — страницы режет браузер или сервер: `paging`, у Products ещё и «Load more» через `paging.onMore`), фильтры, окна, подтверждение (`ConfirmDialog`), боковая панель, полоса сохранения (`SaveBar`), тосты, вкладки, бейджи. Кнопки и поля — строки классов из `_ui/recipes.ts` (`btn("primary")` и т. п.), отдельного компонента-кнопки нет намеренно. Правила вида — [design-system.md](design-system.md).

**Общие правила экранов.** Так ведут себя все разделы, потому что собраны из одних деталей:
- Удаление, откат и массовая правка спрашивают в окне `ConfirmDialog`. В заголовке — что произойдёт, на кнопке — само действие («Delete brand»). У необратимого кнопка красная и фокус сразу на Cancel. Escape или щелчок мимо окна — отказ.
- Итог действия — тост справа внизу: успех висит 5 секунд, ошибка 8. Пока на тосте курсор или фокус, он не исчезает.
- Пояснение «как это работает» спрятано за «?» у заголовка. Открытое пояснение браузер помнит.
- Экран с полосой сохранения (`SaveBar`: Settings, Parser, товар) не даст закрыть или перезагрузить вкладку с несохранёнными правками без вопроса.
- Что сломано и как чинить — строкой «Needs attention» с кнопкой «How to fix», см. [admin-health.md](admin-health.md). Пока не заданы ключи Upstash, там висит жёлтая строка «Rate limits are off» (G2-50). Если сайт больше часа отстаёт от master, вторая строка — красная «The site is built from an old commit» (G2-75); в фикстуре стенда (`fixtures/ops.js`) она есть, чтобы её было видно на снимке дашборда. Цветов статуса три: красный, янтарный, зелёный.
- Долгие операции, которые идут пачками из браузера (векторы в Settings → Embeddings, замер фона фото в Products), работают, пока открыта вкладка. Закрыли — работа встаёт после текущей пачки. Генерация образов AI идёт на сервере, вкладку можно закрыть.

**Телефон** (экран уже 768 px). Меню прячется в выезжающую панель шириной 280 px: открывает её гамбургер, закрывает пункт, крестик, фон, Esc или смена страницы. Таблицы, которым задан вид карточки, становятся списком карточек: фото, название, строка под ним и «…». Строку для массовых действий выбирают касанием фото. Главное действие раздела — широкая кнопка внизу экрана, остальные кнопки шапки уходят в «…». Фильтры открываются листом снизу кнопкой «Filters». В Customize menu пункты двигают стрелками: перетаскивание работает только мышью.

**Языки админки.** English и русский. Тексты — словари `_i18n/en.ts` (главный) и `_i18n/ru.ts`, у крупных экранов свои файлы в `_i18n/screens/`. Компонент берёт текст через `useT()`, числа и даты — через `useFormat()`. Ключа нет в `ru.ts` — показывается английский. Ключа нет ни в одном словаре (ключ собран из данных, например `act.<действие>`) — `translate()` возвращает сам ключ, а не падает: раньше одно такое значение роняло весь экран (G2-61). Поиск по словарю — `_i18n/translate.ts`, без React, поэтому `i18n:check` проверяет его прямо в Node. `npm run i18n:check` (идёт в CI) сверяет словари и ловит текст, вписанный прямо в разметку переведённых экранов. Языки публичного сайта — отдельная система, см. [i18n.md](i18n.md).

**Журнал действий (Activity).** Любое важное действие админа API записывает через `logAdminAction()` из `src/lib/server/audit.ts` в таблицу `admin_audit_log`: кто, что, над чем, подробности. Список действий — тип `AdminAction`, подписи на экране Activity сверяются с ним при сборке. Запись не блокирует само действие: если не вышло, ошибка только в логе сервера `[audit] could not record …`. Почту админа запись ждёт из Clerk не дольше 2 секунд, иначе пишет без неё, а экран дописывает почту при чтении. Действие, у которого нет подписи (старое или вписанное в базу вручную, как `product.update` на стенде db-speed), Activity и история на странице товара показывают как есть, по имени (история — через `actionLabel()` из `_i18n/translate.ts`). Читает журнал `GET /api/admin/audit` — только супер-админ, по 50 строк, фильтры по админу и действию.

Экран Activity группирует записи по дням: что сделано, над чем, кто, время. Дальше — «Load more». Фильтр по админу — кнопки, если админов до четырёх, иначе меню с поиском. Цвет строки задан у каждого действия в `ACTION_TONE`: удаление, бан, удаление ключа — красный; выдача прав — зелёный; смена тарифа, снятие прав, новый ключ, применение миграций — янтарный. Обычный админ, открывший адрес, видит «только для супер-админа».

Что пишется сейчас:
- пользователи: `user.name_updated`, `user.plan_changed` (было → стало), `user.admin_granted` / `user.admin_revoked`, `user.banned` / `user.unbanned`, `user.deleted`, `stylist_usage.reset`;
- Settings и Prompts: `settings.api_key_updated` / `settings.api_key_deleted`, `settings.homepage_look_updated` (до G2-79 — `settings.homepage_showcase_updated` и `settings.homepage_stylist_updated`, старые записи экран по-прежнему подписывает), `settings.prompt_updated` / `settings.prompt_reset`, `settings.migrations_applied` (код выхода и конец вывода);
- каталог: `products.created`, `products.updated` (правка, кадр, группы цветов), `products.deleted` (массовое удаление — запись на каждый товар), `products.bulk_edited`, `products.recategorized`, `products.styles_reset`, `products.bg_color_sampled`, `products.translated` и отмены `*_undone`; Duplicates — `products.duplicates_merged`, `products.duplicates_dismissed`, `products.colour_group_split`, `products.colourways_grouped`, `products.colourways_dismissed`; `categories.updated`, `brands.*`, `retailer_domain.*`;
- сбор: `parser.config_updated`, `parser.collect_ingest` (запись на каждый товар);
- образы: `outfits.updated` (и переключатель Homepage), `outfits.deleted`, `looks.approved`, `looks.rejected`, `looks.ai_generated`;
- `blog.created` / `blog.updated` / `blog.deleted`, `email.sent` (только настоящая рассылка), `waitlist.deleted`.

Только в старых записях, код их больше не пишет: `parser.product_imported`, `parser.crawl_batch`, `products.bulk_deleted`, `products.label_*`, `catalogue_check.*`, `outfits.created`, `looks.published`, `import.csv`.

Не пишется: тестовое письмо, шаблоны писем, AI-тексты (черновик статьи, письмо, переписать образ), загрузка фото товара и обложки, выгрузка карточек, проверка ключа OpenAI, догрузка векторов, просмотры.

**Журнал хранит данные для отмены.** Fix categories, Reset styles и замер фона пишут в `admin_audit_log` сами, вместе со списком изменений, а их кнопки Undo читают последнюю такую запись. Не записалась строка журнала — прогон отменить нельзя, тост пишет «NOT recorded». Перевод на английский тоже кладёт в запись старые тексты, но кнопки отмены у него нет ([product-language.md](product-language.md)). История правок на странице товара тоже читается из журнала.

**Settings** — четыре раздела, одна кнопка Save на всю страницу:
- **Database schema** — каких таблиц и колонок не хватает и чем закончился последний деплой миграций. «Apply now» — только супер-админ. Подробно — [database-deploy.md](database-deploy.md).
- **Homepage look** (G2-79) — какой образ стоит на первом экране главной. «Choose a look» открывает окно с поиском по названию и стилю среди опубликованных образов (`/api/outfits`). Выбранный показан превью: картинка, название, стили, вещи. «Reset» — выбора нет, и главная, как раньше, берёт образ дня: каждый день следующий из отмеченных «On homepage» в Outfits. Пока текущий выбор не загрузился, сохранять нельзя. Save пишет id образа в `settings` (`/api/admin/homepage-look`, сервер проверяет, что образ опубликован) и сбрасывает кэш `/` — главная показывает образ сразу. В журнал — `settings.homepage_look_updated`.
- **OpenAI API key** — ключ, если его нет в окружении. Ключ из `OPENAI_API_KEY` всегда главнее, здесь его можно только проверить. Сервер принимает только ключ, который начинается с `sk-`, а в браузер отдаёт его скрытым, с источником (`env` или `database`). «Test» зовёт `models.list` — это бесплатно (`/api/admin/settings/test`). Сохранение и удаление пишутся в журнал: `settings.api_key_updated`, `settings.api_key_deleted`. Где ключ нужен — [looks-ai.md](looks-ai.md).
- **Embeddings** — сколько товаров имеют вектор для смыслового поиска и догрузка недостающих, см. [looks-ai.md](looks-ai.md).

**Prompts** — `src/app/goo-studio/prompts/`, API `src/app/api/admin/prompts/`. Тексты по умолчанию лежат в `src/lib/server/prompt-defaults.ts`, правка хранится в `settings`. Пустой текст — сброс к умолчанию. Текст без обязательных подстановок (`{{items}}` и т. п.) не сохранится.

## Типовые сценарии

**После сбора товаров.** Сам сбор — [collect.md](collect.md). Потом:
1. Duplicates → Re-scan: разобрать дубли и цвета одной модели.
2. Retailers → «Domains without a rule»: завести правило новому магазину, при нужде «Apply to existing».
3. Products → фильтр Missing (подкатегория, пол, цвет, не на английском, цена на проверку): поправить разметку и цены ([price-sync.md](price-sync.md)).
4. Settings → Embeddings: досчитать векторы новым товарам, иначе стилист не найдёт их по смыслу.
5. Помнить: повторный сбор той же страницы перезаписывает ручные правки, кроме стиля и пола.

**Разобрать дубли.** Duplicates → Re-scan. В группе проверить по фото и магазинам, что это одна вещь. «Keep this one» — какая карточка остаётся (по умолчанию — с официального магазина), галочки — какие влить. Merge удаляет остальные карточки, отмены нет. Ложную группу — «Not the same item», больше её не предложат.

**Поправить категории.** Структура (новая подкатегория, размеры, переименование) — экран Categories, правка сразу переносится на товары. Массово — Products → Missing: No subcategory → выделить → Edit fields → подкатегория, или Fix categories: сначала покажет план, потом разложит; «Undo» откатит последний прогон.

**Сделать рассылку.** Email: зелёный статус Resend вверху → аудитория (адреса из Waitlist — «Copy all» и в свой список) → тема и текст → предпросмотр → «Send test to me» → «Send to N» и «Confirm send». Вкладку не закрывать до итога. Подробно и подводные камни — [email.md](email.md).

**Дать человеку доступ в админку.** Надёжно — вписать его Clerk ID в `ADMIN_USER_IDS` в Coolify и передеплоить. Переключатель Admin в Users (только супер-админ) сработает, только если session token Clerk несёт `publicMetadata`, см. [auth-users.md](auth-users.md). Права не подхватились — пусть человек выйдет и войдёт снова.

**Проверить оплату и cron.** Дашборд: monobank и cron не красные. Subscriptions: нет красной полосы про cron, «Renewal cron» моложе 36 часов. Не дёргать `/api/billing/cron/renew` руками «для проверки»: это настоящее списание со всех, у кого подошёл срок. Подробно — [billing.md](billing.md).

**Новый раздел админки.**
1. Пункт в `NAV_ITEMS` с группой `category`; `superAdminOnly: true`, если раздел только для супер-админа.
2. Вложенная страница без своего пункта — запись в `SUBPAGE_TITLES`, чтобы была хлебная крошка.
3. Каждый API — `requireAdmin()` или `requireSuperAdmin()` первой строкой.
4. Тексты — в `_i18n/en.ts` и `ru.ts`, `npm run i18n:check` должен пройти.

**Новое действие в журнале.**
1. Строка в типе `AdminAction` (`src/lib/server/audit.ts`).
2. Цвет в `ACTION_TONE` (`activity/page.tsx`) и подпись `act.<действие>` в словарях. Без них сборка не пройдёт.
3. `logAdminAction()` — после успешной записи, не до неё.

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
| Settings | `src/app/goo-studio/settings/`, API `settings/`, `homepage-look/` |
| Стенд скриншотов | `scripts/admin-screens/` |

## Таблицы

- `admin_audit_log` — журнал действий админов: `admin_id`, `admin_email`, `action`, `target_id`, `target_type`, `metadata` (JSON), `created_at`. Создаётся `000_baseline.sql`. Старые записи могут нести действия удалённых разделов (`catalogue_check.*`, `import.csv`) — экран их по-прежнему подписывает.
- `settings` — пары «ключ → текст» (миграция `024_settings.sql`). Только сервер читает и пишет. Ключи:
  - `openai_api_key` — ключ OpenAI из Settings, если нет `OPENAI_API_KEY`;
  - `prompt_*` — правки промптов из Prompts: `prompt_blog_system`, `prompt_blog_user`, `prompt_blog_brief`, `prompt_blog_auto`, `prompt_email`, `prompt_image_fidelity`, `prompt_image_mannequin`, `prompt_image_flatlay`, `prompt_image_tryon`, `prompt_ai_outfits_styling`, `prompt_ai_outfits_copy`;
  - `homepage_look` — id образа для первого экрана главной; пусто — образ дня (G2-79);
  - `homepage_showcase`, `homepage_stylist` — старые витрины главной. С G2-18/G2-79 их никто не читает и не показывает, строки в базе оставлены;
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

Подробно — `scripts/admin-screens/README.md`. Стенд работает на временной копии: заглушку Clerk и открытый `proxy.ts` в `src/` не переносить. Заглушка (`clerk-stub.tsx`) — вошедший супер-админ; с кукой `harness-guest=1` в браузере она отвечает как гость (G2-117: шапка гостя в `scripts/header-check.mjs`).

## Подводные камни

- `admin_audit_log` создаёт `000_baseline.sql`, но Settings → Database schema эту таблицу не проверяет. Если её нет, журнал молча не пишется, а Undo у Fix categories, Reset styles и замера фона не работает.
- PostHog грузится в общем корневом макете, но в `/goo-studio` не шлёт ничего (G2-64): `PostHogTracker` его здесь не запускает, а запущенный на сайте — глушит. Новый путь админки вне `/goo-studio` этой защиты не получит.
- Часть кнопок админки ходит не в `/api/admin/*`, а в общие адреса: `/api/products`, `/api/outfits`, `/api/blog`, `/api/brands`, `/api/categories`, `/api/looks/*`. Запись в них тоже закрыта `requireAdmin()`. Новый такой адрес должен проверять админа сам.
- Флаг `isAdmin` из Users пускает в админку, только если session token Clerk несёт `publicMetadata`. Подробно — [auth-users.md](auth-users.md).
- Настройки админки (тема, язык, порядок меню) у каждого браузера свои.
- Свёрнутое до иконок меню после перезагрузки снова развёрнуто — это не сохраняется.
