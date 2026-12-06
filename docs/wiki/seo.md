<!-- wiki:code src/lib/seo.ts src/lib/server/fx.ts src/app/product/[id]/page.tsx src/app/browse/page.tsx src/app/robots.ts src/app/page.tsx -->
# Публичный сайт и SEO: товар и каталог в выдаче
Сверено с кодом: 2026-12-06, коммит 333a21d

Страница описывает, что Google видит у товара, у каталога и у главной. Остальное про SEO пока в `README.md`.

## Как работает

**Заголовок товара** (`productTitle`). Название, бренд, цена и число магазинов:
`Loose Tapered Pant — Gramicci — from $120 at 3 stores`.

- Бренд не повторяется, если он уже есть в названии.
- Если всё вместе длиннее 60 знаков, цена встаёт перед брендом. Тогда Google обрежет бренд, а не цену.
- Один магазин: `$95 at 1 store`. Магазинов нет: `from $110`.
- Хвост `| GOO Fashion` добавляется, только если влезает в 60 знаков (`fittedTitle`).

**Описание товара** (`productMetaDescription`). Начинается с цены и числа магазинов: `From $120 at 3 stores. …`. Дальше идёт текст самого товара. Если текста нет или это дежурная фраза магазина, строка собирается из названия, бренда и цвета.

**Цена** в заголовке и описании та же, что напечатана на странице: самая низкая среди магазинов, в долларах (`cheapestOffer`, `displayedPriceLabel`). Число магазинов тоже как на странице: все магазины товара.

**Каталог `/browse`** (`indexingFor`).

| Адрес | Что отдаёт |
|---|---|
| `/browse`, `/browse?view=pieces` | canonical на `/browse` |
| `/browse?view=outfits` | canonical на себя: это отдельная страница, лента образов |
| любой другой параметр: фильтр, поиск, цвет, метка рекламы | `noindex, follow`, без canonical |

`noindex, follow` значит: в индекс не брать, по ссылкам ходить.

## Главная и название бренда (G2-44)

**Заголовок главной:** `GOO Fashion — AI Stylist & Outfit Builder`, 41 знак. Название идёт первым, хвост `| GOO Fashion` не добавляется. **Описание:** «One catalog of pieces from many stores, an outfit builder and an AI stylist. Compare prices and buy each piece from the original store.» Оба в `src/app/page.tsx`.

**Разметка компании и сайта** (`organizationJsonLd`, `websiteJsonLd`) стоит только на главной. Название — `GOO`, другие названия (`alternateName`) — `GOO Fashion` и `goo-fashion.com`. По ним Google понимает, что запросы «goo», «goo fashion» и адрес — один сайт. Заголовки страниц по-прежнему кончаются на `| GOO Fashion` (`SITE_NAME`).

**Соцсети** — список `SOCIAL_PROFILES` в `src/lib/seo.ts`, одна ссылка на строку. Разметка компании отдаёт их как `sameAs`: так Google связывает профили с сайтом. Пока список пуст, `sameAs` в разметке нет.

## Товарные карточки Google (Merchant Center)

Проверено по справке Google 2026-12-06 (G2-31). Вывод: **напрямую нельзя.** GOO не продаёт сам, покупка идёт в магазине. Merchant Center такого не пускает:

- страница товара должна иметь свою кнопку «Купить» и лежать на том же сайте, что заявлен в Merchant Center; уводить на другой сайт нельзя ([4752265](https://support.google.com/merchants/answer/4752265?hl=en));
- покупатель должен смочь оформить заказ на сайте ([9158778](https://support.google.com/merchants/answer/9158778?hl=en), [6150244](https://support.google.com/merchants/answer/6150244?hl=en));
- сайты, которые в основном гонят трафик, запрещены ([6149970](https://support.google.com/merchants/answer/6149970?hl=en)).

Единственный путь для подборки — программа CSS (сервис сравнения цен, только Европа и Великобритания). Условия: компания зарегистрирована в стране программы, не меньше 50 магазинов на страну, на странице товара цены минимум двух магазинов на одну вещь, по аккаунту Merchant Center на каждый магазин ([7524491](https://support.google.com/css-center/answer/7524491?hl=en), [13709336](https://support.google.com/css-center/answer/13709336?hl=en)). Сейчас не делаем: нужно решение Давида и отдельная задача.

Разметка товара (`buildOffers` в `src/lib/seo.ts`) от этого не зависит: она нужна для обычной выдачи и остаётся как есть.

## Где лежит

- `src/lib/seo.ts`: все помощники для заголовков, описаний и разметки.
- `src/lib/server/fx.ts`: `cheapestOffer` — самая дешёвая цена среди магазинов. Цены магазинов в разных валютах сравниваются в долларах.
- `src/app/product/[id]/page.tsx`: метаданные товара.
- `src/app/browse/page.tsx`: правила индексации каталога.
- `src/app/robots.ts`: что роботу нельзя даже открывать.

## Как проверить

Открыть исходный код страницы и найти `<title>`, `<meta name="description">`, `<meta name="robots">`, `<link rel="canonical">`:

- товар: в заголовке и описании есть цена и число магазинов;
- `/browse?subcat=Hoodies`: есть `noindex, follow`, нет canonical;
- `/browse`: canonical на себя, `noindex` нет;
- главная: в двух блоках `application/ld+json` название `GOO`, `alternateName` и, когда соцсети вписаны, `sameAs`. Проверка Google: [Rich Results Test](https://search.google.com/test/rich-results) по адресу главной.

## Подводные камни

- Страница товара кешируется на 5 минут. Цена в заголовке обновляется с той же задержкой.
- Фильтры каталога нельзя закрывать в `robots.txt`. Робот тогда не прочитает `noindex`, и адрес останется в индексе.
- Раньше фильтр, у которого есть своя посадочная (`?subcat=Hoodies` и `/c/tops/hoodies`), отдавал canonical на неё. Google этот совет не принял и показывал адрес с фильтром (отчёт `docs/SEARCH_REPORT_2026-12.md`). Поэтому теперь `noindex` (G2-47).
- У очень длинного названия цена в заголовке уходит за 60 знаков. На компьютере Google может её обрезать, на телефоне заголовок в две строки. В описании цена всегда в начале.
