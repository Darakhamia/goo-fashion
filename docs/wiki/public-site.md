<!-- wiki:code src/app/page.tsx src/app/layout.tsx src/app/not-found.tsx src/app/error.tsx src/app/sitemap.ts src/app/sitemap-index.xml/ src/app/manifest.ts src/app/opengraph-image.tsx src/app/brands/ src/app/c/ src/app/cart/ src/app/about/ src/app/contacts/ src/app/privacy/ src/app/terms/ src/app/refund/ src/app/cookie/ src/app/report/ src/app/sitemap-page/ src/app/api/report-bug/ src/app/api/upload/ src/app/api/health/ src/lib/landing-paths.ts src/lib/server/landing.ts src/lib/server/sitemap-products.ts src/lib/server/sitemap-sections.ts src/lib/server/outfit-landing.ts src/lib/legal-entity.ts src/lib/cart-item.ts src/lib/image.ts src/components/cart/ src/components/internal/BugReportButton.tsx src/components/layout/ConditionalSiteLayout.tsx -->
# Публичный сайт
Сверено с кодом: 2026-12-07, коммит fb751bb

Карта страниц, которые видит посетитель, и того, что у них общее. Заголовки и описания товара и каталога для Google — в [seo.md](seo.md). Журнал — [journal.md](journal.md), образы и билдер — [looks-ai.md](looks-ai.md), вход и профиль — [auth-users.md](auth-users.md), планы и оплата — [billing.md](billing.md).

## Как работает

**Общая рамка.** `src/app/layout.tsx` оборачивает каждую страницу: шрифты, Clerk (вход), тема, язык, лайки, корзина, валюта. Шапку, подвал и нижнее меню на телефоне ставит `ConditionalSiteLayout`. Там же общее окно AI-стилиста; каталог для него больше не скачивается (G2-56, [looks-ai.md](looks-ai.md)). В админке `goo-studio` и на страницах входа их нет. Там же подключены счётчики посещений ([analytics.md](analytics.md)), баннер cookie и кнопка «Bug».

**Карта страниц.**

| Адрес | Что это | Как обновляется |
|---|---|---|
| `/` | Главная: витрина, примеры образов, стилист | раз в минуту; витрина и стилист из `settings`, ключи `homepage_showcase` и `homepage_stylist` |
| `/browse`, `/product/[id]` | Каталог и товар | см. [seo.md](seo.md), [catalog.md](catalog.md) |
| `/brands`, `/brands/[slug]`, `/brands/[slug]/[subcategory]` | Список брендов, страница бренда, бренд + подкатегория | раз в 5 минут |
| `/c/[category]`, `/c/[category]/[subcategory]` | Группа категорий и подкатегория | раз в 5 минут |
| `/cart` | Корзина | только в браузере, не индексируется |
| `/about`, `/contacts` | О нас, контакты | статичные |
| `/privacy`, `/terms`, `/refund`, `/cookie` | Юридические страницы | статичные |
| `/sitemap-page` | Карта сайта для людей | раз в час |
| `/report` | Форма бага для команды | не индексируется |
| 404, ошибка | `not-found.tsx`, `error.tsx` | — |

**Посадочные страницы** (страницы, куда приводит поиск). Это бренды, категории, подкатегории и образы по стилю (`/outfits/[style]`, сама страница — в [looks-ai.md](looks-ai.md)). Адреса строит `landing-paths.ts`: имя превращается в латиницу через дефис, «Hoodies & Sweatshirts» → `hoodies-and-sweatshirts`. Файл без импортов, поэтому сервер и браузер собирают адреса одинаково.

- Содержимое собирает `src/lib/server/landing.ts`. Страница бренда появляется, как только у бренда есть товар.
- Весь каталог для этого не читается (G2-57, миграция `042`). База отдаёт «грани»: сколько товаров у каждого сочетания бренд × категория × подкатегория (`goo_landing_facets`). Из них код по тем же правилам, что раньше (адреса, линии брендов, дерево категорий), считает все числа, список страниц для `/brands` и `sitemap.xml` и ссылки внизу страницы. Сама страница просит у базы только свои товары и цифры для текста вверху (`goo_landing_page`): у бренда — все товары, у категории — 96 новых. Без `042` всё считается из всего каталога, как раньше.
- Меньше 6 товаров — страница открывается, но закрыта от Google (`noindex`) и не идёт в `sitemap.xml`. На странице категории — не больше 96 товаров.
- Линия бренда входит в страницу родителя: товары «adidas Originals» видны и на странице adidas (Давид, 2026-10-11). Список таких линий — `BRAND_LINES`.
- Образы по стилю собирает `outfit-landing.ts` по тем же правилам.

**Метаданные.** Корень задаёт адрес сайта, шаблон заголовка «… | GOO Fashion», тип карточки для соцсетей и коды подтверждения для Google и Bing. Свой canonical, заголовок и описание каждая страница задаёт сама через `pageMetadata` из `src/lib/seo.ts`.

- `/sitemap.xml` — оглавление из четырёх файлов (G2-70): `/sitemap/products.xml` — товары с фото, `/sitemap/brands.xml` — бренды и категории с 6+ товарами, `/sitemap/outfits.xml` — образы и подборки образов по стилю, `/sitemap/pages.xml` — главные страницы и статьи. Так Search Console показывает по каждому файлу, сколько его адресов в индексе. Что в каком файле — `sitemap-sections.ts`, файлы отдаёт `sitemap.ts`, оглавление — `sitemap-index.xml/route.ts`. Адрес `/sitemap.xml` ведёт на оглавление через rewrite (подмена адреса на сервере) в `next.config.ts`: маршрут с именем `sitemap.xml` Next не пускает рядом с частями sitemap. Все пять ответов собираются из одного чтения базы (держится минуту). Товары для обеих карт сайта читает `sitemap-products.ts` одним запросом: id, название, бренд, дата, до 5 фото (`goo_sitemap_products`). Дата `lastmod` — только настоящая дата правки. Даты юридических страниц вписаны руками в `LEGAL_UPDATED`. Обновляется раз в час. Каждое чтение базы ограничено по времени, чтобы сборка не зависла.
- `manifest.ts` — `/manifest.webmanifest`: имя и иконка, когда сайт добавляют на экран телефона.
- `opengraph-image.tsx` — общая картинка для ссылок в соцсетях. Товары и статьи ставят свои фото.

**Юридические данные.** Имя ФОП, город, РНОКПП, IBAN и почта лежат в одном месте — `legal-entity.ts`, на английском и украинском. Их читают `/contacts` и все четыре юридические страницы. Улицу на сайт не выводим, только город (Давид, 2026-10-14). Английский текст страницы — в `page.tsx`, украинский — в `uk.tsx` рядом. Как выбирается язык — [i18n.md](i18n.md).

**Корзина.** Хранится только в браузере (`localStorage`, ключ `goo-cart`). На сервер не уходит. Своей оплаты нет: каждая вещь покупается в своём магазине. `cart-item.ts` кладёт в корзину все магазины товара, официальный первым, потом по цене. Кнопка «Open all» открывает по вкладке на вещь: первый магазин, а если магазинов нет — страницу товара на GOO. Браузер с блокировкой всплывающих окон пускает одну вкладку на клик. Тогда корзина пишет, как разрешить окна в этом браузере, и показывает остальные вещи обычными ссылками.

**Картинки** (`image.ts`). Через оптимизатор Next (`/_next/image`) идут только наши хосты: Supabase и Replicate. Фото магазинов (Farfetch и другие) отдаются браузеру напрямую: их CDN отвечает 429 на запросы с сервера. Список хостов надо держать вместе с `images.remotePatterns` в `next.config.ts`, иначе картинка получит 400. `upscaleImageUrl` пробует запросить фото крупнее, меняя размер в адресе. Подписанные адреса не трогает.

**Сообщить о баге** (только для команды). Кнопка «Bug» видна после захода на любую страницу с `?internal=true`. Флаг запоминается в браузере. Форма `/report` требует входа. `POST /api/report-bug` отправляет отчёт письмом админам — тем же путём и тем же людям, что оповещения о поломках ([email.md](email.md)). В письме: приоритет, раздел, страница, кто прислал (имя из формы и почта аккаунта), текст; скриншот — вложением. OpenAI не вызывается (решение Давида 06.12, G2-53). Защита от потока писем: не больше 5 отчётов в час на человека и 30 в час на всех, текст до 4000 знаков, скриншот до 3,5 МБ. Лимит считает Upstash, если он настроен, и всегда — память процесса сайта, поэтому работает и без Upstash; после перезапуска сайта счёт начинается заново. Письмо не ушло — форма показывает ошибку, отчёт целиком остаётся в логе сервера строкой `[billing-alert] …`.

**Загрузка картинок** `POST /api/upload` — только для админов: обложка образа из редактора Outfits. Кладёт JPEG, PNG, WebP или AVIF до 10 МБ в публичную корзину Storage `outfit-images`.

**Проверка живости** `GET /api/health` — отвечает 200 без базы и внешних сервисов. Нужна healthcheck Coolify (проверке, что контейнер жив).

## Где лежит

| Что | Файл |
|---|---|
| Общая рамка, метаданные, коды Google/Bing | `src/app/layout.tsx` |
| Шапка/подвал или без них | `src/components/layout/ConditionalSiteLayout.tsx` |
| Адреса посадочных | `src/lib/landing-paths.ts` |
| Сбор посадочных | `src/lib/server/landing.ts`, `src/lib/server/outfit-landing.ts`, миграция `042` |
| Товары для карт сайта | `src/lib/server/sitemap-products.ts` |
| Данные ФОП | `src/lib/legal-entity.ts` |
| Корзина: строка и «Open all» | `src/lib/cart-item.ts`, `src/components/cart/CartPanel.tsx`; хранение — `src/lib/context/cart-context.tsx` |
| Картинки | `src/lib/image.ts` |
| Баг-репорт | `src/app/report/`, `src/app/api/report-bug/route.ts`, `src/components/internal/BugReportButton.tsx` |

## Переменные окружения

- `NEXT_PUBLIC_SITE_URL` — адрес сайта без `/` в конце и без `www`. По нему строятся canonical, `sitemap.xml`, `robots.txt`, Open Graph и адреса возврата и вебхука monobank. Не задан — `https://goo-fashion.com`. Значение вшивается при сборке: после смены нужен новый деплой.
- `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` — коды подтверждения владельца для Search Console и Bing Webmaster. Не нужны, если домен подтверждён записью DNS: это лучше, покрывает и `www`.
- Отчётам о багах своих переменных не нужно: `RESEND_API_KEY` и получатели оповещений (`BILLING_ALERT_EMAIL` или `ADMIN_USER_IDS`) — [email.md](email.md).
- `VERCEL_GIT_COMMIT_SHA` — коммит сборки. Читает только выгрузка карточек в админке (`src/app/api/admin/export-images/route.ts`), в отчёт архива. Баг-репорт его не использует. Coolify его не задаёт, поэтому в отчёте «local (not a deployed build)».

## Таблицы

- `settings`, ключи `homepage_showcase` и `homepage_stylist` — что показывает главная. Правится в админке.

## Как проверить

- `/sitemap.xml` — оглавление из четырёх файлов, каждый `/sitemap/<часть>.xml` открывается и не пустой. `/manifest.webmanifest` открывается. Картинка из тега `og:image` главной открывается.
- Посадочная с 5 товарами: в исходнике `noindex`, в `/sitemap/brands.xml` её нет.
- `curl -I https://goo-fashion.com/api/health` — 200.
- Корзина: три вещи, «Open all» с блокировкой окон — одна вкладка и подсказка; с разрешёнными окнами — три.

## Подводные камни

- Список имён в форме `/report` («David», «Damir»…) вписан в код.
- Новая юридическая правка: поменять дату и на странице, и в `LEGAL_UPDATED` в `src/lib/server/sitemap-sections.ts`.
- Включён ли healthcheck в Coolify на проде — не проверено.
