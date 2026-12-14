<!-- wiki:code src/lib/taxonomy/garments.ts src/lib/taxonomy/not-catalogue.ts src/lib/server/parser/normalize.ts src/lib/server/product-fields.ts scripts/category-check/ -->
# Вещи не в своих категориях (G2-113)
Сверено с кодом: 2026-12-13 (G2-150, G2-125, G2-123). Каталог прода на 11.12.2026: 14 315 карточек (публичный `GET /api/products`, цвета свёрнуты).

## Где вещь получает категорию

Только при сборе, в `normalizeExtract` (`src/lib/server/parser/normalize.ts`). Порядок:
1. категория из рецепта сайта (экран Parser), если задана;
2. название — `matchCategory`: сначала словарь вещей (`src/lib/taxonomy/garments.ts`), потом таблица правил (`product-fields.ts`);
   Название до этого чистит `tidyProductName` (`product-fields.ts`): хвосты магазина «| Burberry® Official», «- HellStar Clothing» и «- Size XL» срезаются при импорте (G2-123, [catalog.md](catalog.md)).
3. подкатегория дерева по названию, по полю «тип» страницы, по хлебным крошкам;
4. слова крошек, адрес страницы;
5. **ничего не нашлось — `accessories`.**

AI категорию не ставит. После сбора её меняют только руками (редактор товара, Categories, Fix categories).

Словарь читает название «по главному слову»: в английском — по последнему слову-вещи («Pullover Hoodie» — худи).

## Почему ошиблись примеры из прохода 11.12

| Вещь | Где лежит | Причина |
|---|---|---|
| Карандаши Caran d'Ache, пудра Burberry, бельё Scuffers, полотенце adidas | Accessories | В дереве нет места для косметики, канцелярии, дома и белья. Название не назвало ни одной вещи — сработал запасной `accessories` (шаг 5). |
| Термокофты Stüssy и GV Gallery | Accessories | Слова «thermal» не было в словаре — тот же шаг 5. |
| Худи Hellstar «Black Hellstar Hoodie \| Biker Graphic» | Outerwear | Главным словом взято последнее — «Biker» из подписи после черты, а «biker» в словаре — косуха. |
| «Adidas Longridge SPZL» | Outerwear | **Ошибки нет.** Это парка: магазин зовёт её «Longridge SPZL Parka», крошки — «Coats, Jackets & Vests». Слово «Parka» срезалось из названия. |
| Платья TOM FORD, ETRO, Ottolinger, Maria Lucia Hohan в «Bottoms» конструктора | Dresses | **Категория верная.** Чип «Bottoms» конструктора показывает весь слот «низ», а в нём нарочно и платья, и комбинезоны (`SLOTS` в `src/app/builder/page.tsx`). Это решение конструктора, не категория. Если платья там не нужны — отдельная задача на конструктор. В Bottoms по категории лежит только одна «Denim Minidress» (Acne Studios) — её ловит новое правило. |

Попутно нашлись ещё три похожие причины: прозвище в кавычках («Air Jordan 6 Retro 'Cap and Gown'» → платье, «Air Max 1 'Steve Harrington'» → куртка), цвет после «in» у Burberry («Puffer Jacket in Black watch check» → часы) и слитные слова «Minidress», «Bumbag», «Totebag», «Sport Bra».

## Что исправлено для новых вещей

- Подпись после черты « | » не решает, если до черты названа своя вещь. Общее слово до черты («Shirt») подпись уточняет: «Hellstar Shirt | Graphic Tee» — футболка.
- Прозвище в кавычках не решает, если без него название что-то называет.
- «in» начинает цвет, как «with» — добавку.
- Мусорное название цвета (без латиницы и кириллицы, название вещи — «SPORTS BOTTLE») `looksLikeColourLabel` больше не принимает (G2-159, [collect.md](collect.md)); на категорию это не влияет.
- Новые слова: thermal, base layer → Tops; minidress, mididress, maxidress → Dresses; bumbag, totebag → Bags; sport bra → Tops; ski suit, лыжный костюм → Jumpsuits (раньше Blazers); clean up (кепки '47) → Hats; adistar, T-Mac → кроссовки.
- «Studs» стало слабым словом (это и серьги, и бутсы); «tie» не считается галстуком в «tie back», «tie front», «tie dye».
- **Не одежда распознаётся, но пока собирается как раньше.** Если вещь легла бы в `accessories`, название не называет ни одной вещи и называет косметику, дом, книгу, канцелярию, фигурку или бельё (`src/lib/taxonomy/not-catalogue.ts`), в строке отчёта сбора пишется «looks like beauty, not clothing — filed under accessories». Пропуск таких страниц выключен (`SKIP_NOT_CATALOGUE = false` в том же файле): скрывать их или дать свою категорию, и считать ли бельё одеждой, решает Давид. После его «да» пропуск включается этой одной строкой — тогда сбор отвечает «skipped» с причиной «not something the catalogue sells (вид)». Рецепт сайта с категорией и крошки, которые дают другую категорию, распознавание отменяют.

Проверка — `npm run category:check` (в CI): все примеры прохода и ловушки («Pillow Slide», «Towelling Polo», «Biker Shorts», «Nike Book 1», «'Cocoa Powder'»). На всём каталоге новые правила меняют ответ у 32 названий, все 32 — в верную сторону.

В том же `category:check` с G2-125 — сверка правила страниц `/c/…` (`answersToSubcategories`, `src/lib/categories.ts`) с фильтром каталога (`inCategory`): на всех группах и подкатегориях встроенного дерева обе стороны должны отобрать одни и те же вещи. Подробнее — [public-site.md](public-site.md). Там же лежит `prod-counts.mjs` — та же сверка на живом сайте по всем страницам `/c/…` (не входит в `category:check`: нужен сайт).

С G2-150 в `category:check` — и украинские названия: каждая метка встроенного дерева и дерева прода на 13.12 должна быть в словаре `src/lib/i18n/catalog-uk.ts`, иначе проверка падает. С `npm run category:check -- --base=https://goo-fashion.com` сверяется и живое дерево (`/api/categories`). Подробнее — [i18n.md](i18n.md).

## Сколько сейчас не на месте

Подсчёт: `node --import ./scripts/category-check/load.mjs scripts/category-check/count.mjs --md=список.md` (читает публичный API прода, базу не меняет).

- **Не в своей группе по собственному названию: 45.** Из них ложных 10 — кроссовки Amiri MA-1 (название совпадает с курткой MA-1), спорных 6 — «Chino Vest», «Blazer Cardigan», «Zip Fleece Mock Neck», «Impact Swimwear» в Shorts, две «Bikini» у Purple Brand (так называется посадка джинсов?). **Явно не на месте — 29**: 10 лыжных костюмов в Blazers, 7 платьев «Minidress» в Tops/Jeans/Knitwear/Accessories, худи и термокофты, 3 спортивных топа, кроссовки в Accessories, кепка '47 в Footwear, куртка Polo в Tops, саронг в Dresses.
- **Не одежда: 82** — бельё 28, дом 28 (полотенца, свечи, вазы, кружки, шахматы, подушки, постер, колонка), косметика 17, книги 4, фигурки 4, канцелярия 1. Почти все в Accessories, несколько в Bags и Tops.
- Правило ловит не всё. Глазами в Accessories видно ещё около 20: книги Assouline без слова «book» в конце, фигурки MightyJaxx, часы-будильник Bape, «Metal Hang Tag», «Aftercare Replacement», четыре костюма Godspeed «Sweatsuit», «топ Mori», «первый слой Joalyn», и **страницы разделов, собранные как вещи**: «Men’s Evening Wear», «Beauty», «Men’s New Arrivals», «Valentine’s Day Gifts for Him», «Men’s Summer 2026 Runway Collection» (Burberry).

Из 45 «не в своей группе» у 38 стоит подкатегория. Fix categories такие вещи не трогает (считает разложенными руками), поэтому сам он их не исправит.

## Предложение (решает Давид)

1. **Не одежда (82 + около 20 найденных глазами).** Совет — скрыть из каталога: сайт про одежду, а пудра и кружки ломают конструктор и стилиста. Чтобы новые не собирались, достаточно включить `SKIP_NOT_CATALOGUE` (см. выше). Вариант Б — своя категория «Home & Beauty» вне конструктора; тогда бельё лучше отдельной категорией «Underwear».
2. **Уже лежащие вещи** — только после «да» Давида: либо миграция `update` по списку id ниже (категория и подкатегория; лишнее — скрыть или удалить), либо руками в редакторе товара. Список ниже — то, что миграция поменяла бы; ложные и спорные строки в неё не входят.
3. **Страницы разделов** («Beauty», «Men’s New Arrivals») — удалить: это не товары. Отдельной задачей стоит научить сбор узнавать такие страницы (`page-guards.ts`).

## Список (прод, 11.12.2026)

### Не в своей группе

| id | Бренд | Название | Сейчас | Должна быть (слово) |
|---|---|---|---|---|
| `169cae4f` | Adidas | Gray adidas Edition Optime Training Medium Support Sport Bra | accessories | tops («sport bra») |
| `55419c2d` | Adidas | adidas Adizero Impact 2.0 'Shades' | accessories | footwear («adizero») |
| `c3de3dd3` | Adidas | Gray adidas Edition Optime Training Low Support Sport Bra | accessories | tops («sport bra») |
| `56eb737e` | ANINE BING | Black Nono Sport Bra | accessories | tops («sport bra») |
| `dab931f5` | Fear of God | Fear of God Essentials x Mr. Porter Exclusive Hoodie 'Garden Glove' | accessories | tops («hoodie») |
| `49e4afa1` | GV Gallery | GV Gallery Raspberry Hills Realtree Camo Thermal 'Camouflage' | accessories | tops («thermal») |
| `c59ef64f` | Joone Joonam | White Saint Etienne Minidress | accessories | dresses («minidress») |
| `c5e8903d` | KNWLS | Black CU Hooded Minidress | accessories | dresses («minidress») |
| `37982624` | Nike | Air Max 95 Big Bubble "Paisley Bandana" | accessories | footwear («air max 95») |
| `9aa8fb64` | Stüssy | Stussy Basic Thermal 'Woodland Camo' | accessories | tops («thermal») |
| `a3bc77e1` | AMERL | лыжный костюм Gia из овчины | blazers | jumpsuits («лыжный костюм») |
| `9d90ef0c` | AMERL | лыжный костюм Saskia с поясом | blazers | jumpsuits («лыжный костюм») |
| `81a7a94a` | Colmar | дутый лыжный костюм Desire | blazers | jumpsuits («лыжный костюм») |
| `53a60fd2` | Cordova | Cordova Ajax Quilted Ski Suit With Belt | blazers | jumpsuits («ski suit») |
| `0eb77ccb` | Fusalp | Fusalp Brodisea Embroidered Ski Suit | blazers | jumpsuits («ski suit») |
| `aeb0a729` | Fusalp | Kivna ski suit | blazers | jumpsuits («ski suit») |
| `92af994a` | Fusalp | лыжный костюм Montanetta | blazers | jumpsuits («лыжный костюм») |
| `47aa5017` | Goldbergh | лыжный костюм Sayaka с капюшоном | blazers | jumpsuits («лыжный костюм») |
| `25f6773b` | Moncler Grenoble | лыжный костюм с искусственным мехом и поясом | blazers | jumpsuits («лыжный костюм») |
| `78ae6325` | Perfect Moment | расклешенный лыжный костюм | blazers | jumpsuits («лыжный костюм») |
| `c29a4d13` | Polo Ralph Lauren | Brushed Wool Blazer Cardigan | blazers | knitwear («cardigan») — спорно |
| `d675d70a` | Burberry | Check Cotton Sarong in Aubergine purple / Burberry® Official | dresses | skirts («sarong») |
| `bbff8dfc` | 47 | Dog Base Runner Icon Clean Up | footwear | accessories («clean up») |
| `861bfbf5` | Amiri | MA-1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `007e9963` | Amiri | MA PATCH MA-1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `c697045e` | Amiri | MA-1 - Alabaster | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `24b92090` | Amiri | MA-1 - WHITE / BLACK-NAPPA | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `20bdea98` | Amiri | MA-1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `79b8f60d` | Amiri | PEARL MA-1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `a4bc5537` | Amiri | CRYSTAL MA 1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `03ed4225` | Amiri | MA-1 - Brown | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `659e26e7` | Amiri | MA-1 - BLACK | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `a77d4e61` | Amiri | METALLIC MA-1 - Black | footwear | outerwear («ma 1») — **ложно**, кроссовки |
| `a7d6a36c` | Acne Studios | Blue Devona Skeleton Denim Minidress | jeans | dresses («minidress») |
| `6c22aedc` | Denim Tears | Denim Tears Peace Wreath Thermal 'Black/White' | jeans | tops («thermal») |
| `a5ec6f99` | Purple Brand | Wide Bikini Bling | jeans | swimwear («bikini») — спорно |
| `900bbb51` | Purple Brand | Slim Straight Bikini Coated | jeans | swimwear («bikini») — спорно |
| `fd7028c9` | Diesel | Tan Wrinkled Boiled Knit Cardigan Minidress | knitwear | dresses («minidress») |
| `938744af` | Hellstar | Black Hellstar Hoodie / Biker Graphic | outerwear | tops («hoodie») |
| `afbf65bb` | Polo Ralph Lauren | Garment-Dyed Stretch Chino Vest | outerwear | bottoms («chino») — спорно |
| `31e276df` | Stüssy | Stussy Zip Fleece Mock Neck 'Black' | outerwear | knitwear («mock neck») — спорно |
| `5de020f0` | COLD CULTURE | IMPACT SWIMWEAR BLUE | shorts | swimwear («swimwear») — спорно |
| `605bddc7` | Cou Cou | Black 'The Cami Slip' Minidress | tops | dresses («minidress») |
| `1edfca9b` | Kiko Kostadinov | Black Koel Tunic Minidress | tops | dresses («minidress») |
| `46f27194` | Polo Ralph Lauren | Polo Ralph Lauren Jacket 'Polo Black' | tops | outerwear («jacket») |

### Не одежда

| id | Бренд | Название | Сейчас | Вид |
|---|---|---|---|---|
| `8a9890f6` | Burberry | Eye Quad – Blush Beige No. 03 | accessories | beauty |
| `41273c6a` | Burberry | Her Parfum 30ml - Women / Burberry® Official | accessories | beauty |
| `e185e0d4` | Burberry | Beyond Wear Setting and Refining Powder – Fair - Women / Burberry® Official | accessories | beauty |
| `9eaccdb2` | Burberry | Beyond Wear Setting and Refining Powder – Deep - Women / Burberry® Official | accessories | beauty |
| `b4be00b4` | Burberry | Burberry Brit Matte Lip Veil – Peony No.620 in Peony 620 - Women | bags | beauty |
| `2b065d5c` | Burberry | Burberry Brit Matte Lip Veil – Russet No.93 in Russet 93 - Women | accessories | beauty |
| `23e72eab` | Burberry | Burberry Eye Quad – Dusty Caramel No. 02 in Dusty Caramel 02 - Women / Burberry® Official | accessories | beauty |
| `f4765039` | Burberry | Burberry Eye Quad – Iconic Honey No.01 in Iconic Honey 01 - Women | accessories | beauty |
| `a2636de6` | Burberry | Beyond Volume Mascara – Intense Black No.01 - Women | accessories | beauty |
| `6167721f` | Burberry | Burberry Brit Matte Lip Veil – Red Brick No.656 in Red Brick 656 - Women | accessories | beauty |
| `ffa15dfd` | Burberry | Beyond Wear Setting and Refining Powder – Medium Deep - Women / Burberry® Official | accessories | beauty |
| `17394e6d` | Burberry | Burberry Brit Matte Lip Veil – British Rose No.601 in British Rose 601 - Women | accessories | beauty |
| `f3a34a54` | Burberry | Burberry Brit Matte Lip Veil – Marmalade No.611 in Marmalade 611 - Women | accessories | beauty |
| `3dfd84d1` | Burberry | Burberry Eye Quad – Midnight No. 04 in Midnight 04 - Women / Burberry® Official | accessories | beauty |
| `5395f95c` | Burberry | Beyond Wear Setting and Refining Powder – Medium - Women / Burberry® Official | accessories | beauty |
| `87358989` | Burberry | Burberry Brit Matte Lip Veil – English Oak No. 652 in English Oak 652 - Women | bags | beauty |
| `332236fd` | Seletti | Seletti Mirror Mirror Gold Frame Lipsticks | accessories | beauty |
| `c172d0e0` | Assouline | Assouline Impossible Collection Art Book | accessories | book |
| `27df4e24` | Assouline | Assouline Nutella Hardcover Book | accessories | book |
| `df986b3f` | Assouline | Assouline Malta Heritage Book | accessories | book |
| `6c58b5e2` | Assouline | Assouline Art Deco Style Book | accessories | book |
| `3e2d4c57` | CHANEL Pre-Owned | CHANEL Pre-Owned Be@rbrick 1000% Figurine (2006) | accessories | collectible |
| `4ec741cb` | Jellycat | Jellycat Bashful Bunny with Aloe Collectible Figurine | accessories | collectible |
| `828bc8e2` | LEBLON DELIENNE | LEBLON DELIENNE Small Sitting Mickey Figurine from Collaboration with Marcel Wanders | bags | collectible |
| `d4b7bc0d` | Supreme | Supreme x The Crow Kubrick Figure 1000% 'Black' | accessories | collectible |
| `230d2b0b` | A Bathing Ape | Ape Head Crystal Dice Weight | accessories | home |
| `26940a9a` | A Bathing Ape | ABC Camo Inflatable Chair M green ABC Camo Inflatable Chair M | accessories | home |
| `600eadca` | A Bathing Ape | Mad Face Ashtray | accessories | home |
| `a76b4d4e` | A Bathing Ape | Enamel Mug | accessories | home |
| `f49ec27e` | A Bathing Ape | ABC Camo Ape Head Cushion green | accessories | home |
| `823ef113` | A Bathing Ape | 1st Camo Jacquard Rug M | accessories | home |
| `df612c7b` | adidas Originals | MOD TRFL Towel | accessories | home |
| `1cedc28a` | Aimé Leon Dore | постер 993 Turbo | accessories | home |
| `373e6053` | Alessi | 9093 kettle | accessories | home |
| `485de432` | Burberry | Fish and Chips Cotton Towel in Iguana green / Burberry® Official | accessories | home |
| `705e0bdc` | Burberry | Check Cotton Towel in Sand beige / Burberry® Official | accessories | home |
| `eec11486` | Burberry | Rose and Violet Blossom Small Candle in Haze lilac | accessories | home |
| `73b3088c` | Burberry | Skinny Check Cotton Towel in Sand beige | accessories | home |
| `65edd927` | ETRO HOME | ETRO HOME Arnica Pegaso Corduroy Cushion | accessories | home |
| `21fa37f0` | Fish Design by Gaetano Pesce | Fish Design by Gaetano Pesce Rock Vase | accessories | home |
| `cf432ee6` | Fornasetti | Fornasetti Vase Forn Among The Clouds | bags | home |
| `4cb9755a` | Fornasetti | wall plate Tema e Variazioni n.410 | accessories | home |
| `5f697447` | GINORI 1735 | GINORI 1735 Il Viaggio di Nettuno Trinket Tray | accessories | home |
| `ed88490b` | Jonathan Adler | набор для игры в нарды Basketweave | accessories | home |
| `3d646292` | Jonathan Adler | коробка для таблеток Prozac | accessories | home |
| `19020a65` | L'Objet | L'Objet Chess Set | accessories | home |
| `cebba529` | Louise Roe | S.R geometric-handle cup and saucer | accessories | home |
| `9a0a9998` | POLSPOTTEN | Grandpa teacups | accessories | home |
| `80497683` | Ralph Lauren Home | шахматы Fowler Chess | accessories | home |
| `181d588b` | Ralph Lauren Home | Ralph Lauren Home Printed Pillow | bags | home |
| `4d23f720` | Ralph Lauren Home | Ralph Lauren Home Wilshire Bear Four-Plate Set | accessories | home |
| `ee1e3c86` | Transparent | Speaker | accessories | home |
| `156d3f24` | TRUDON | TRUDON Isla De Oro Candle | accessories | home |
| `446425b8` | Caran d'Ache | Caran d'Ache Watercolor Pencils Collaboration With Paul Smith | accessories | stationery |
| `d8f48a9a` | Agent Provocateur | Pink Lorna Plunge Underwired Bra | tops | underwear |
| `3e14a1e9` | Agent Provocateur | Pink Lorna Thong | accessories | underwear |
| `8e317dcf` | Agent Provocateur | Blue Lindie Bra | accessories | underwear |
| `a849d4dd` | Agent Provocateur | Black Josephina Thong | accessories | underwear |
| `d29f0347` | Agent Provocateur | Navy Lindie Trixie Thong | accessories | underwear |
| `76d110c6` | Agent Provocateur | Black Josephina Bra | accessories | underwear |
| `f357532f` | Chopova Lowena | Pink FEELINGS Surprised Briefs | accessories | underwear |
| `096d397a` | Chopova Lowena | Gray 'FEELINGS' Heartbreak Briefs | accessories | underwear |
| `a6d5d977` | Chrome Hearts | Chrome Hearts Underwear 'Camo' | accessories | underwear |
| `39e0438b` | COLD CULTURE | GIRLS CLUB THONG PACK WHITE AND GREY | accessories | underwear |
| `83031108` | COLD CULTURE | ESSENTIAL BOXERS PACK BLACK & WHITE | accessories | underwear |
| `00a785f9` | COLD CULTURE | GIRLS CLUB BRA PACK BLACK | accessories | underwear |
| `4a107a32` | COLD CULTURE | GIRLS CLUB THONG PACK BLACK | bags | underwear |
| `f39ff8c5` | COLD CULTURE | LEOPARD THONG 2 PACK LEOPARD | accessories | underwear |
| `3d3e0cbb` | COLD CULTURE | BOXERS WILD PACK CAMO GREEN/LEOPARD | accessories | underwear |
| `2459eb92` | COLD CULTURE | CLASSIC BOXERS PACK BABY BLUE & PINK | accessories | underwear |
| `85fcb9c7` | COLD CULTURE | BASIC BOXERS PACK HEATHER GREY & BLACK | accessories | underwear |
| `be00b683` | COLD CULTURE | BASIC BOXERS PACK WHITE | accessories | underwear |
| `303d5114` | COLD CULTURE | MIDNIGHT BOXERS PACK BLACK CHECKS | accessories | underwear |
| `6257c7eb` | COLD CULTURE | GIRLS CLUB BRA PACK WHITE AND GREY | tops | underwear |
| `cf99fce4` | COLD CULTURE | ICE THONG 2 PACK WHITE AND BLACK | accessories | underwear |
| `0b819bcf` | Diesel | Diesel UFSB Oriba Bra 'Black' | tops | underwear |
| `3019b9fe` | ERES | ERES Serenity Triangle Cup Lace Bra | tops | underwear |
| `f621527c` | PUCCI | Iride-print satin night set | accessories | underwear |
| `e84bd885` | Scuffers | Monogram Grey Underwear Panty | tops | underwear |
| `0e27859d` | Scuffers | Monogram Black & Grey Underwear Pack | accessories | underwear |
| `bc362575` | Scuffers | Sweet White Underwear Panty | bags | underwear |
| `53d8c22e` | Scuffers | Basic White & Pink Shorties | accessories | underwear |
