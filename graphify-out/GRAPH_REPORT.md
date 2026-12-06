# Graph Report - goo-fashion  (2026-12-06)

## Corpus Check
- 546 files · ~632,932 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .ttf 3, (none) 2, .example 1)

## Summary
- 4951 nodes · 12839 edges · 202 communities (186 shown, 16 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 227 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3c9121bb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Navigation.tsx
- chat/route.ts
- mono-subscriptions.ts
- package.json
- MyLooksPanel.tsx
- products/[id]/page.tsx
- retailer-domains.ts
- quality-import.js
- gallery.ts
- useT
- product-fields.ts
- schema-check.ts
- prompt-defaults.ts
- outfits/page.tsx
- audit.ts
- extract.ts
- btn
- piece-name.ts
- react
- subscriptions.ts
- StylistDrawer.tsx
- locale-context.tsx
- Product
- users/page.tsx
- dependencies
- AI в GOO: архитектура
- compilerOptions
- AnalyticsTracker.tsx
- pageMetadata
- en.ts
- cookie/page.tsx
- admin/stats/route.ts
- site-screens/shoot.js
- system-health.ts
- admin-screens/shoot.js
- runSite
- activity/page.tsx
- brand-from-name.ts
- catalog-pages.js
- gender.ts
- plans.ts
- product-bg-color/route.ts
- catalogue-profile.ts
- field-suggestions.ts
- activity/layout.tsx
- plans/page.tsx
- brands/layout.tsx
- bg-color.ts
- landing.ts
- duplicates/page.tsx
- export-images/route.ts
- copy.ts
- AdminProductsPage
- analytics/route.ts
- seo.ts
- same-item.ts
- card-image.ts
- CookieConsentBanner.tsx
- users/[id]/route.ts
- ci.yml
- Goo Fashion
- plan-collection.ts
- audit.py
- look/[id]/page.tsx
- Billing — monobank (Plata by mono)
- db.ts
- JournalFeed.tsx
- 4. Этапы
- email/route.ts
- IMG
- manifest.json
- intent.ts
- 3. Сетка, отступы, контейнеры
- ref_node_crypto
- builder/page.tsx
- site.js
- LandingView.tsx
- card-export.ts
- outfit-image.ts
- clerk-stub.tsx
- product/[id]/page.tsx
- lib/types.ts
- shopify.ts
- getOpenAIKey
- import-product.ts
- 3. Разделы
- 5. Типовые сценарии
- postcss.config.mjs
- background.js
- data-content.js
- outfit/[id]/page.tsx
- ops.js
- ai-outfits/store.ts
- normalize.ts
- templates/route.ts
- restyle/route.ts
- fetch.ts
- browse/page.tsx
- recategorize/route.ts
- settings/page.tsx
- AdminShell.tsx
- fx.ts
- snapshot.js
- categories/route.ts
- parser/types.ts
- approve/route.ts
- privacy/page.tsx
- app/sitemap.ts
- health/route.ts
- duplicates/route.ts
- build.mjs
- ConditionalSiteLayout.tsx
- HeroSection.tsx
- share/route.ts
- Claude Code Instructions
- proxy.ts
- i18n-check.mjs
- migrate.mjs
- product-images.ts
- runPage
- Setup checklist
- eslint.config.mjs
- blog/layout.tsx
- brand-styles.ts
- collect/route.ts
- catalogue-labels.ts
- AIStylistShowcase.tsx
- duplicates.ts
- AuthForm.tsx
- categories/page.tsx
- collect/layout.tsx
- settings/layout.tsx
- subscriptions/layout.tsx
- Project Manager
- outfit-landing.ts
- zip.ts
- rate-limit.ts
- app/layout.tsx
- catalogue-match.ts
- Сбор товаров: расширение и парсер
- 5. Компоненты — канонические рецепты
- HomeFullPageScroll.tsx
- SeenStore
- requireAdmin
- currency-context.tsx
- .claude/CLAUDE.md
- HowItWorksSection.tsx
- 12. Мобильная версия сайта (вариант Б)
- migrations
- 7. Движение и анимация
- goo-studio/blog/page.tsx
- Executor chats
- Поиск Google: отчёт за 3 месяца — 5 сентября – 4 декабря 2026
- popup.js
- Goo Collect — расширение Chrome
- scripts
- steps
- Changing managers
- walkListing
- replicate-ai.ts
- migration-smoke.sh
- Universal Product Parser
- Roadmap
- site-screens/setup.sh
- postgres
- Checks
- 0002. Почта остаётся на Resend
- variant-group.ts
- looks/image/route.ts
- Дизайн-система Goo Fashion
- Стенд снимков публичного сайта
- Mockups and the design system
- Documentation
- report/page.tsx
- Skeleton for a new project
- 0001. GOO 2.0 — единственный план
- monobank.ts
- Ревью GOO с командой — 5 декабря 2026
- BrowseClient.tsx
- 0004. Работа идёт через менеджера
- profile/page.tsx
- embeddings.ts
- opengraph-image.tsx
- bridge.js
- 0003. Статьи первые 2 месяца проверяет человек
- 1. Что выяснилось до начала работ
- Состояние менеджеров
- Этап 1. Уборка и фундамент
- fonts/README.md
- Этап 3. Рост трафика
- Стенд скриншотов админки
- next
- sleep
- Этап 2. Новый вид и путь посетителя
- Этап 4. AI и каталог
- admin-screens/setup.sh
- Роадмап GOO 2.0 — большое обновление
- Этап 0. Срочно — чиним сломанное
- Selection
- ToastApi

## God Nodes (most connected - your core abstractions)
1. `next` - 191 edges
2. `requireAdmin()` - 152 edges
3. `react` - 138 edges
4. `useT()` - 112 edges
5. `logAdminAction()` - 75 edges
6. `supabase` - 75 edges
7. `btn()` - 68 edges
8. `AdminOutfitsPage()` - 58 edges
9. `isSupabaseConfigured` - 58 edges
10. `AdminProductsPage()` - 53 edges

## Surprising Connections (you probably didn't know these)
- `CSV import (`/goo-studio/import`)` --references--> `importParsedProduct()`  [INFERRED]
  PARSER.md → src/lib/server/parser/import-product.ts
- `Storage & schema` --references--> `ParserAiSettings`  [INFERRED]
  PARSER.md → src/lib/server/parser/types.ts
- `Языки (GS4-8)` --references--> `useT()`  [INFERRED]
  DESIGN_SYSTEM.md → src/app/goo-studio/_i18n/index.ts
- `Новые расхождения (сверка 2026-09-26)` --references--> `useToast()`  [INFERRED]
  DESIGN_SYSTEM.md → src/components/admin/Toast.tsx
- `Which anchors count as products` --references--> `extractProductLinks()`  [INFERRED]
  PARSER.md → src/lib/server/parser/extract.ts

## Import Cycles
- None detected.

## Communities (202 total, 16 thin omitted)

### Community 0 - "Navigation.tsx"
Cohesion: 0.12
Nodes (33): 12.13 Заметки, CartPage(), allowPopupsHint(), BagCheckout(), BagEmpty(), BagRow(), CartRow(), CartRowProps (+25 more)

### Community 1 - "chat/route.ts"
Cohesion: 0.07
Nodes (54): 10. Известные расхождения, 3.2 Что происходит при запросе `POST /api/stylist/chat`, 5. Промпты в админке: `/goo-studio/prompts`, BrowseContext, buildBrowseContext(), buildCatalogBlock(), buildFocusContext(), buildOutfitContext() (+46 more)

### Community 2 - "mono-subscriptions.ts"
Cohesion: 0.11
Nodes (38): dynamic, POST(), GET(), coercePlan(), alertRecipients(), esc(), render(), sendBillingAlert() (+30 more)

### Community 3 - "package.json"
Cohesion: 0.13
Nodes (20): devDependencies, tailwindcss@^4, @tailwindcss/postcss@^4, @types/node@^20, @types/react@^19, @types/react-dom@^19, @types/sanitize-html@^2.16.1, typescript@^5 (+12 more)

### Community 4 - "MyLooksPanel.tsx"
Cohesion: 0.06
Nodes (62): Оверлеи: `.ov-*` и `useOverlayPresence`, GET(), confirmSave(), generateOutfit(), persistLook(), handleApproveLook(), openSubmission(), SavedInner() (+54 more)

### Community 5 - "products/[id]/page.tsx"
Cohesion: 0.04
Nodes (65): Availability, AVAILABILITY_LABEL, AVAILABILITY_OPTIONS, categoryPath(), DEFAULT_COLOR_GROUPS, defaultForm, deriveColors(), emptyRetailer() (+57 more)

### Community 6 - "retailer-domains.ts"
Cohesion: 0.11
Nodes (35): dynamic, POST(), StoredRetailer, DELETE(), discoverDomains(), ruleFor(), DiscoveredDomain, dynamic (+27 more)

### Community 7 - "quality-import.js"
Cohesion: 0.17
Nodes (16): byName(), card(), COLLECT_ITEMS, collectUrl(), colourways, cw(), DUPES, dupGroup (+8 more)

### Community 8 - "gallery.ts"
Cohesion: 0.15
Nodes (27): CLOUDINARY_DOMAINS, CloudinaryPhoto, cloudinaryPhoto(), collectCandidates(), commonPrefixLength(), dedupePhotos(), describesMany(), DESCRIBING_WORDS (+19 more)

### Community 9 - "useT"
Cohesion: 0.06
Nodes (55): CountriesChart(), EventsBarChart(), FunnelChart(), AdminAnalyticsPage(), ms(), BrowserPie, ChartPanel(), CountriesChart (+47 more)

### Community 10 - "product-fields.ts"
Cohesion: 0.05
Nodes (54): How it is wired, chooseColour(), COLOUR_ORIGINS, ColourCandidate, isNotAColour(), key(), namesColour(), STATING (+46 more)

### Community 11 - "schema-check.ts"
Cohesion: 0.16
Nodes (14): GET(), OPTIONAL_COLUMNS, byRunOrder(), Check, CHECKS, checkSchema(), DeployMigrations, MigrationRun (+6 more)

### Community 12 - "prompt-defaults.ts"
Cohesion: 0.13
Nodes (19): 6. Генерация постов блога: `/api/admin/generate-post`, POST(), fetchPageText(), isAllowedExternalUrl(), POST(), handleTitleChange(), slugify(), getPrompt() (+11 more)

### Community 13 - "outfits/page.tsx"
Cohesion: 0.04
Nodes (64): 9. goo-studio (админка), Глубина и цвет (Р15, Р16), Мобильная версия админки, Оболочка (Р17, GS4-2), Правила для нового элемента в админке, Статусы, баннеры и тосты — как в коде сейчас, Тема админки, Типографика: один уровень капса (Р4) (+56 more)

### Community 14 - "audit.ts"
Cohesion: 0.11
Nodes (21): 1. Доступ, 2. Оболочка: меню, тема, телефон, 4. Журнал действий (Activity), 6. Для разработчика, `GET /api/admin/me`, Goo Studio — руководство по админке, Коротко, Кто может войти (+13 more)

### Community 15 - "extract.ts"
Cohesion: 0.06
Nodes (65): allMeta(), applyRule(), asString(), brandName(), breadcrumbsFromJsonLd(), codesFromNode(), read(), COLOR_MARKUP (+57 more)

### Community 16 - "btn"
Cohesion: 0.07
Nodes (43): AdminDashboardPage(), growth(), notes(), ATTENTION_ACTION, AttentionItem, AttentionKey, attentionRow(), Count (+35 more)

### Community 17 - "piece-name.ts"
Cohesion: 0.13
Nodes (26): addsNothing(), BRAND_LINES, categoriesAgree(), ColourRelation, differentGarments(), distinctive(), FILLER, foldColour() (+18 more)

### Community 18 - "react"
Cohesion: 0.04
Nodes (62): react, T, CollectPage(), chooseMode(), onMessage(), detailLine(), ExtMessage, fill() (+54 more)

### Community 19 - "subscriptions.ts"
Cohesion: 0.11
Nodes (41): describe(), GET(), PaidPlanId, POST(), realPlanRunning(), POST(), dynamic, GET() (+33 more)

### Community 20 - "StylistDrawer.tsx"
Cohesion: 0.11
Nodes (27): ChatSession, applyGesture(), BrowseContext, buildLookUrl(), CATEGORY_TO_SLOT, ChatMessage, clampRect(), cleanReplyText() (+19 more)

### Community 21 - "locale-context.tsx"
Cohesion: 0.12
Nodes (23): AboutPage(), DICT, LanguageSwitch(), OPTIONS, DICT, Footer(), FooterLink, footerLinks() (+15 more)

### Community 22 - "Product"
Cohesion: 0.05
Nodes (81): base, catalogue, expect(), fakeModel(), G(), groups, id(), main() (+73 more)

### Community 23 - "users/page.tsx"
Cohesion: 0.09
Nodes (42): AdminUsersPage(), banOne(), bulkBan(), bulkDelete(), bulkSetPlan(), handleDelete(), patchUser(), refresh() (+34 more)

### Community 24 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, @clerk/nextjs@^6.39.0, framer-motion@^12.38.0, next@16.1.6, openai@^6.25.0, posthog-js@^1.384.1, react@19.2.3, react-dom@19.2.3 (+15 more)

### Community 25 - "AI в GOO: архитектура"
Cohesion: 0.20
Nodes (10): 11. Таблицы и хранилища, 1. Карта AI-функций, 2. Ключи и переменные окружения, 4.1 AI-образы: `src/lib/server/ai-outfits/`, 4. Генерация изображения образа: `/api/generate-outfit`, 7. AI-письма: `/api/admin/email/ai-write`, 9. Баг-репорт: `/api/report-bug`, AI в GOO: архитектура (+2 more)

### Community 26 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 27 - "AnalyticsTracker.tsx"
Cohesion: 0.24
Nodes (15): AnalyticsTracker(), Metric, reportVital(), beacon(), detectBrowser(), detectDevice(), detectOS(), getCountryCode() (+7 more)

### Community 28 - "pageMetadata"
Cohesion: 0.11
Nodes (30): BrandPage(), generateMetadata(), load, Props, revalidate, BrandSubcategoryPage(), generateMetadata(), load (+22 more)

### Community 29 - "en.ts"
Cohesion: 0.05
Nodes (50): BrowserPie(), COUNTRY_NAMES, countryFlag(), countryLabel(), DEVICE_LABEL, DevicePie(), formatBucket(), FUNNEL_STEP (+42 more)

### Community 30 - "cookie/page.tsx"
Cohesion: 0.06
Nodes (35): ContactsContent(), DICT, Row(), ContactsPage(), metadata, CookieDoc(), CookiePage(), metadata (+27 more)

### Community 31 - "admin/stats/route.ts"
Cohesion: 0.08
Nodes (41): GET(), GET(), CATALOGUE_ACTIONS, CatalogueRead, Count, countOf(), CustomersRead, dynamic (+33 more)

### Community 32 - "site-screens/shoot.js"
Cohesion: 0.10
Nodes (12): all, args, { chromium }, COLORS, fs, list, os, PAGES (+4 more)

### Community 33 - "system-health.ts"
Cohesion: 0.15
Nodes (19): CRON_FIX, AttentionInput, AttentionItem, AttentionKey, pingMonobank(), bearerProbe(), CRON_STALE_HOURS, cronCheck() (+11 more)

### Community 34 - "admin-screens/shoot.js"
Cohesion: 0.11
Nodes (13): all, args, AXE_RULES, BASE_PAGES, { chromium }, FIX, fs, list (+5 more)

### Community 35 - "runSite"
Cohesion: 0.18
Nodes (15): applyPick(), cancelPick(), commonLocale(), endSite(), hostOf(), keepSite(), lastRun(), limitNote() (+7 more)

### Community 36 - "activity/page.tsx"
Cohesion: 0.11
Nodes (23): ACTION_TONE, actionLabel(), ACTIONS, actKey(), AdminActivityPage(), AdminOption, AuditEntry, dayOf() (+15 more)

### Community 37 - "brand-from-name.ts"
Cohesion: 0.21
Nodes (17): BrandDecision, brandInName(), brandSearchWord(), brandVocabulary(), brandWords(), compact(), decideBrand(), foldBrand() (+9 more)

### Community 38 - "catalog-pages.js"
Cohesion: 0.06
Nodes (27): AI_PIECES, AI_RUN, aiOutfits, brandNames, brands, BY_LABEL, categoriesBody, categoriesWithCounts (+19 more)

### Community 39 - "gender.ts"
Cohesion: 0.19
Nodes (12): pageStatesGender(), ADDRESS_MEN, ADDRESS_WOMEN, addressText(), genderFromPage(), GenderSource, MEN, normalize() (+4 more)

### Community 40 - "plans.ts"
Cohesion: 0.09
Nodes (30): BillingStatus, Check(), DICT, PaidPlan, Price, SubscribeInner(), SubscribePage(), Props (+22 more)

### Community 41 - "product-bg-color/route.ts"
Cohesion: 0.13
Nodes (23): asMissingColumn(), dynamic, Failed, GET(), Job, maxDuration, Measured, NotMigrated (+15 more)

### Community 42 - "catalogue-profile.ts"
Cohesion: 0.11
Nodes (24): add(), BRAND_GENDER_MIN, BRAND_MIN_PIECES, BRAND_STYLE_SHARE, brandKey(), buildCatalogueProfile(), CatalogueProfile, dominant() (+16 more)

### Community 43 - "field-suggestions.ts"
Cohesion: 0.15
Nodes (22): dynamic, model(), POST(), LabelledProduct, DraftProduct, FieldSuggestion, isHigh(), mineSuggestionRules() (+14 more)

### Community 45 - "plans/page.tsx"
Cohesion: 0.19
Nodes (13): Cell, Check(), ComparisonRow, Cross(), DICT, FaqItem(), PaidPlan, PlanPrice (+5 more)

### Community 46 - "brands/layout.tsx"
Cohesion: 0.12
Nodes (4): metadata, metadata, metadata, metadata

### Community 47 - "bg-color.ts"
Cohesion: 0.07
Nodes (33): agreedBackground(), AGREEMENT_MAX, baseColourOfPixel(), BgColorResult, CornerSample, DECODE_MAX_SIDE, DecodedImage, decodeForSampling() (+25 more)

### Community 48 - "landing.ts"
Cohesion: 0.21
Nodes (27): resolveSubcategory(), BRAND_LINES, brandPath(), brandSubcategoryPath(), categoryPath(), landingSlug(), outfitStylePath(), parentBrandSlug() (+19 more)

### Community 49 - "duplicates/page.tsx"
Cohesion: 0.12
Nodes (30): Card, Colourway, ColourwayCard(), DuplicatesPage(), cardLine(), dismiss(), line(), dismissColours() (+22 more)

### Community 50 - "export-images/route.ts"
Cohesion: 0.20
Nodes (18): RFC-5987, attachment(), buildStamp(), dynamic, ExportBody, Kind, maxDuration, outfitJobs() (+10 more)

### Community 51 - "copy.ts"
Cohesion: 0.11
Nodes (28): words(), clean(), LookCopyInput, suggestLookDescription(), containsMoney(), seasonsPhrase(), isGenericName(), checkCopy() (+20 more)

### Community 52 - "AdminProductsPage"
Cohesion: 0.11
Nodes (19): AdminProductsPage(), applyBulkEdit(), fetchProducts(), handleDelete(), handleGroupSave(), handleRecategorize(), handleResetStyles(), handleSampleBackdrops() (+11 more)

### Community 53 - "analytics/route.ts"
Cohesion: 0.15
Nodes (18): bucketCount(), bucketKey(), bucketSize(), EventRow, GET(), newestFirst(), NOT_YET_SENT, orValue() (+10 more)

### Community 54 - "seo.ts"
Cohesion: 0.07
Nodes (28): metadata, metadata, metadata, metadata, metadata, currencyInfo(), AVAILABILITY, availabilityUrl() (+20 more)

### Community 55 - "same-item.ts"
Cohesion: 0.13
Nodes (21): BuyRowData, brandsAgree(), fullNameKey(), nameVariant(), wordKey(), codeKey(), colourOf(), ExistingItem (+13 more)

### Community 56 - "card-image.ts"
Cohesion: 0.14
Nodes (23): baselineIn(), boxColor(), CARD_EXTENSION, cardHeight(), clamp(), ensureFonts(), escapeXml(), fitOf() (+15 more)

### Community 57 - "CookieConsentBanner.tsx"
Cohesion: 0.18
Nodes (14): PostHogTracker(), CookieConsentBanner(), choose(), DICT, POSTHOG_ENABLED, CookieSettings(), select(), DICT (+6 more)

### Community 58 - "users/[id]/route.ts"
Cohesion: 0.33
Nodes (8): ClerkError, DELETE(), errMsg(), GET(), PATCH(), POST(), cancelAutoRenew(), logBillingEvent()

### Community 59 - "ci.yml"
Cohesion: 0.11
Nodes (17): name, runs-on, timeout-minutes, concurrency, cancel-in-progress, group, env, NEXT_TELEMETRY_DISABLED (+9 more)

### Community 60 - "Goo Fashion"
Cohesion: 0.25
Nodes (7): Goo Fashion, Деплой, Документация, Как поднять локально, Команды, Стек, Структура

### Community 61 - "plan-collection.ts"
Cohesion: 0.12
Nodes (30): orderForLinksOnly(), extractProductLinks(), looksLikeProductCode(), looksLikeProductPath(), looksLikeProductSlug(), botCheckIn(), describesProduct(), notAProductPage() (+22 more)

### Community 62 - "audit.py"
Cohesion: 0.06
Nodes (15): load_font_bytes(), main(), render(), _detect_bbox(), normalize(), Result, analyze(), fetch() (+7 more)

### Community 63 - "look/[id]/page.tsx"
Cohesion: 0.26
Nodes (12): dynamic, generateMetadata(), loadLook, lookHeading(), Props, ResolvedLook, resolveLook(), SharedLookPage() (+4 more)

### Community 64 - "Billing — monobank (Plata by mono)"
Cohesion: 0.12
Nodes (17): Admin actions that touch billing, Alerts, Billing — monobank (Plata by mono), `billing-renew` — daily, `billing-sync` — hourly, Changing a plan (`/goo-studio/users`), Deleting a user (`/goo-studio/users`), Files (+9 more)

### Community 65 - "db.ts"
Cohesion: 0.04
Nodes (81): GET(), GET(), POST(), currentPost(), DELETE(), PUT(), GET(), POST() (+73 more)

### Community 66 - "JournalFeed.tsx"
Cohesion: 0.14
Nodes (15): chipCls(), formatDate(), JournalFeed(), noopSubscribe(), noUrlFilter(), Props, readUrlFilter(), yearOf() (+7 more)

### Community 67 - "4. Этапы"
Cohesion: 0.15
Nodes (13): 4. Этапы, План отката, Этап 0 — стабилизация старого сервера (делать первым), Этап 10 — уборка старого сервера, Этап 1 — инвентаризация **[нужен доступ к серверу]**, Этап 2 — заказ сервера, Этап 3 — приватная сеть, Этап 4 — базовая настройка нового сервера (+5 more)

### Community 68 - "email/route.ts"
Cohesion: 0.20
Nodes (18): resend@^6.12.2, resend, GET(), listAllUsers(), maxDuration, planOf(), POST(), resolveRecipients() (+10 more)

### Community 69 - "IMG"
Cohesion: 0.24
Nodes (9): brands, IMG(), now, outfits, P(), pendingLooks, products, rows (+1 more)

### Community 70 - "manifest.json"
Cohesion: 0.08
Nodes (25): action, default_icon, default_popup, default_title, background, service_worker, type, content_scripts (+17 more)

### Community 71 - "intent.ts"
Cohesion: 0.14
Nodes (20): parsePrice(), CURRENCY_MARKERS, currencyOf(), englishTerm(), EUROPEAN_GARMENTS, europeanGarmentWords(), hasStem(), hasWord() (+12 more)

### Community 72 - "3. Сетка, отступы, контейнеры"
Cohesion: 0.25
Nodes (8): 3. Сетка, отступы, контейнеры, `.home-section` — экран главной, Safe area, Z-index, Брейкпоинты, Вертикальный ритм, Контейнер страницы, Сетки карточек

### Community 74 - "builder/page.tsx"
Cohesion: 0.04
Nodes (62): framer-motion, BuilderPage(), downloadPhoto(), filterByCategory(), handleMobileSave(), saveOutfit(), shopTheLook(), suggestCopy() (+54 more)

### Community 75 - "site.js"
Cohesion: 0.15
Nodes (26): chooseCategories(), localeOf(), categoryAddress(), categoryCandidates(), categoryName(), cleanLabel(), cleanTrail(), folderName() (+18 more)

### Community 76 - "LandingView.tsx"
Cohesion: 0.47
Nodes (7): Props, ShellProps, Breadcrumbs(), Crumb, Landing, LandingCopy, LandingLink

### Community 77 - "card-export.ts"
Cohesion: 0.10
Nodes (24): sharp@^0.34.5, sharp, Selection, Props, applyCrop(), CardJob, CardResult, createHostGate() (+16 more)

### Community 78 - "outfit-image.ts"
Cohesion: 0.22
Nodes (14): POST(), browserHeaders(), buildImagePrompt(), buildItemsList(), extractUrl(), fetchAsDataUri(), fetchBuffer(), fetchCheckingRedirects() (+6 more)

### Community 79 - "clerk-stub.tsx"
Cohesion: 0.14
Nodes (3): useAuth(), useClerk(), user

### Community 80 - "product/[id]/page.tsx"
Cohesion: 0.09
Nodes (32): BlogPostPage(), formatDate(), generateMetadata(), Props, revalidate, generateMetadata(), loadProduct, ProductDetailPage() (+24 more)

### Community 81 - "lib/types.ts"
Cohesion: 0.11
Nodes (22): OutfitFormState, ProductFormState, GenderPicker(), LookDetails, LookDetailsFields(), SeasonPicker(), SavedLook, genderLabel() (+14 more)

### Community 82 - "shopify.ts"
Cohesion: 0.21
Nodes (13): PageProducts, isObj(), isShopifyProduct(), mergeShopifyIntoRaw(), optionValues(), priceRange(), rawFromShopifyProduct(), ShopifyImage (+5 more)

### Community 83 - "getOpenAIKey"
Cohesion: 0.18
Nodes (14): POST(), POST(), POST(), POST(), POST(), normalizeGender(), MAX_OUTFIT_ITEMS, loadPendingLook() (+6 more)

### Community 84 - "import-product.ts"
Cohesion: 0.10
Nodes (31): isNotABrand(), brandKey(), CATEGORIES, colorGroupIdsFor(), COLUMN_MIGRATION, escapeLike(), FILL_ONLY_COLUMNS, findSameItem() (+23 more)

### Community 85 - "3. Разделы"
Cohesion: 0.09
Nodes (23): 3. Разделы, Activity — `/goo-studio/activity` (только супер-админ), AI check — `/goo-studio/catalogue-check`, Analytics — `/goo-studio/analytics`, Audit — `/goo-studio/audit`, Blog — `/goo-studio/blog`, Brands — `/goo-studio/brands`, Categories — `/goo-studio/categories` (+15 more)

### Community 86 - "5. Типовые сценарии"
Cohesion: 0.33
Nodes (6): 5.1. Добавить товары из магазина, 5.2. Разобрать дубли, 5.3. Поправить категории, 5.4. Сделать рассылку, 5.5. Проверить здоровье биллинга и cron, 5. Типовые сценарии

### Community 88 - "background.js"
Cohesion: 0.11
Nodes (23): answers(), askPage(), COLLECT_URLS, mainFrameError, mainFrameStatus, PICK_MARKS, reconnect(), REFUSAL_STATUSES (+15 more)

### Community 89 - "data-content.js"
Cohesion: 0.08
Nodes (24): analytics(), BLOG, CUSTOM, DAILY, dayKey(), fs, HOUR_W, hourKey() (+16 more)

### Community 90 - "outfit/[id]/page.tsx"
Cohesion: 0.09
Nodes (42): generateMetadata(), loadOutfit, OutfitDetailPage(), Props, revalidate, DICT, EASE, Props (+34 more)

### Community 91 - "ops.js"
Cohesion: 0.08
Nodes (25): ADMINS, avatar(), billingTest, billingTestRunning, customers, emailStatus, ENTRIES, iso() (+17 more)

### Community 92 - "ai-outfits/store.ts"
Cohesion: 0.17
Nodes (20): formOptions(), GET(), POST(), GET(), getAllColorGroups(), readAllProducts(), legacySeason(), MAX_OUTFITS (+12 more)

### Community 93 - "normalize.ts"
Cohesion: 0.08
Nodes (43): matchSubcategoryLabel(), hasWord(), wordForms(), fromMicrodata(), isNonProductPath(), absoluteUrl(), colorFrom(), hostOf() (+35 more)

### Community 94 - "templates/route.ts"
Cohesion: 0.52
Nodes (6): DELETE(), EmailTemplate, GET(), loadTemplates(), POST(), saveTemplates()

### Community 95 - "restyle/route.ts"
Cohesion: 0.21
Nodes (17): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, OutfitRow, POST() (+9 more)

### Community 96 - "fetch.ts"
Cohesion: 0.33
Nodes (9): Security, assertPublicUrl(), ipv4Value(), ipv6Groups(), isBlockedDirectHost(), isBlockedIPv4(), isBlockedIPv6(), isBlockedResolvedHost() (+1 more)

### Community 97 - "browse/page.tsx"
Cohesion: 0.20
Nodes (15): BrowsePage(), canonicalFor(), firstScreen(), generateMetadata(), PIECE_FILTERS, Props, readCatalog, singleValues() (+7 more)

### Community 98 - "recategorize/route.ts"
Cohesion: 0.18
Nodes (16): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, parseScope(), POST() (+8 more)

### Community 99 - "settings/page.tsx"
Cohesion: 0.04
Nodes (57): AdminEmailPage(), handleSend(), sendEmail(), Audience, AUDIENCE_OPTIONS, FORMAT_HELP, Msg, SendResult (+49 more)

### Community 100 - "AdminShell.tsx"
Cohesion: 0.06
Nodes (42): LANGS, setLang(), AdminLayout(), metadata, AdminShell(), categoryOf(), handleDrop(), moveItem() (+34 more)

### Community 101 - "fx.ts"
Cohesion: 0.18
Nodes (16): 2. Universal extractor, Gallery harvesting, CODES, GET(), pick(), Converted, fallback(), FALLBACK_RATES (+8 more)

### Community 102 - "snapshot.js"
Cohesion: 0.13
Nodes (21): absolute(), balancedObject(), collectBrandText(), collectBreadcrumbs(), collectColorCandidates(), collectDescription(), collectImages(), collectSpecs() (+13 more)

### Community 103 - "categories/route.ts"
Cohesion: 0.10
Nodes (37): cleanLabel(), DELETE(), dynamic, GET(), Guard, guard(), moveSubcategory(), nextSortOrder() (+29 more)

### Community 104 - "parser/types.ts"
Cohesion: 0.10
Nodes (38): 8.1 AI-проверка каталога: `src/lib/server/catalogue-check/`, 8. AI в парсере, buildState(), GET(), POST(), sanitizeAiSettings(), sanitizeSiteConfigs(), ConfigState (+30 more)

### Community 105 - "approve/route.ts"
Cohesion: 0.14
Nodes (16): POST(), pick(), POST(), GET(), getProductsByIds(), OPTIONAL_OUTFIT_COLUMNS, seasonColumns(), cents() (+8 more)

### Community 106 - "privacy/page.tsx"
Cohesion: 0.14
Nodes (8): metadata, PrivacyDoc(), PrivacyPage(), SECTIONS, STRINGS_EN, PrivacyStrings, SECTIONS_UK, STRINGS_UK

### Community 107 - "app/sitemap.ts"
Cohesion: 0.13
Nodes (22): BlogPage(), metadata, revalidate, BrandsPage(), letterOf(), metadata, revalidate, latest() (+14 more)

### Community 109 - "duplicates/route.ts"
Cohesion: 0.11
Nodes (20): COLUMN_SETS, add(), DISMISS_FIELDS, DismissKind, dynamic, GET(), loadCatalogue(), loadDismissed() (+12 more)

### Community 110 - "build.mjs"
Cohesion: 0.08
Nodes (28): cards, chip(), cols, days, detail, esc(), FIELDS, gantt (+20 more)

### Community 111 - "ConditionalSiteLayout.tsx"
Cohesion: 0.24
Nodes (11): ConditionalSiteLayout(), ConditionalSiteLayoutProps, SiteLayout(), StylistDrawer, hasBuyBar(), LABELS, MobileBottomNav(), TABS (+3 more)

### Community 112 - "HeroSection.tsx"
Cohesion: 0.26
Nodes (9): DICT, HeroSection(), EtherealShadow(), EtherealShadowProps, CrossfadeText(), GooeyText(), GooeyTextProps, joinClasses() (+1 more)

### Community 113 - "share/route.ts"
Cohesion: 0.30
Nodes (13): asHttpUrl(), asTrimmedString(), dropUntrustedPiecePhotos(), isMissingColumnError(), mintLookId(), POST(), insertSnapshot(), RawPiece (+5 more)

### Community 114 - "Claude Code Instructions"
Cohesion: 0.18
Nodes (10): Claude Code Instructions, graphify, Ветки и PR (Давид 06.12), Дизайн — читать перед любой правкой UI, Макеты — команда смотрит и голосует (Давид 06.12), Менеджер и исполнители (Давид 06.12), Миграции базы — применяются сами при деплое, Новая документация — `docs/wiki/` (Давид 06.12) (+2 more)

### Community 115 - "proxy.ts"
Cohesion: 0.60
Nodes (4): clerk, config, isProtectedRoute, proxy()

### Community 116 - "i18n-check.mjs"
Cohesion: 0.11
Nodes (14): args, dictKeys(), en, extra, files, I18N, missing, require (+6 more)

### Community 117 - "migrate.mjs"
Cohesion: 0.23
Nodes (11): BASE, DIR, finish(), log(), main(), reason(), recordRun(), rest() (+3 more)

### Community 118 - "product-images.ts"
Cohesion: 0.22
Nodes (12): POST(), MAX_PRODUCT_IMAGES, assertFetchable(), ensureProductImagesBucket(), extFor(), fetchImageBuffer(), isOwnStorageOrigin(), mirrorImageUrl() (+4 more)

### Community 119 - "runPage"
Cohesion: 0.23
Nodes (20): awaitPick(), begin(), collect(), failedUnseen(), failureCap(), fetchText(), finish(), halt() (+12 more)

### Community 120 - "Setup checklist"
Cohesion: 0.33
Nodes (6): 1. monobank business cabinet, 2. Database, 3. Env vars in Coolify (see `.env.example`), 4. Scheduled Tasks in Coolify, 5. Check, Setup checklist

### Community 121 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.1.6, eslint, eslint-config-next

### Community 123 - "brand-styles.ts"
Cohesion: 0.47
Nodes (5): BRAND_STYLES, brandStyle(), compact(), ENTRIES, Entry

### Community 124 - "collect/route.ts"
Cohesion: 0.08
Nodes (48): aiModel(), chooseCategories(), choosePieces(), failed(), maxDuration, NoChoice, POST(), spent() (+40 more)

### Community 125 - "catalogue-labels.ts"
Cohesion: 0.23
Nodes (11): brandTokens(), colourNoise(), GENDER_NOISE, loadLabelledProducts(), makeKeyBuilders(), garmentNoise(), genderNoise(), parseEmbedding() (+3 more)

### Community 126 - "AIStylistShowcase.tsx"
Cohesion: 0.12
Nodes (30): getData(), HomePage(), Kicker(), metadata, revalidate, SectionH2(), AIStylistShowcase(), AIStylistShowcaseProps (+22 more)

### Community 127 - "duplicates.ts"
Cohesion: 0.12
Nodes (19): CatalogueRow, ColourwayProposal, ColourwayRow, DbRow, DuplicateGroup, DuplicateReason, findDuplicateGroups(), find() (+11 more)

### Community 128 - "AuthForm.tsx"
Cohesion: 0.21
Nodes (10): LoginPage(), metadata, metadata, RegisterPage(), AuthForm(), ELEMENTS, Palette, PALETTES (+2 more)

### Community 129 - "categories/page.tsx"
Cohesion: 0.10
Nodes (32): AdminCategoriesPage(), addGroup(), addSub(), deleteGroup(), deleteSub(), groupItems(), moveSub(), patch() (+24 more)

### Community 135 - "Project Manager"
Cohesion: 0.11
Nodes (17): 1. Listen and clarify, 2. Suggest improvements right away, 3. Roadmap and tasks, 4. A mockup and a description for every new feature, 5. After the "yes" — the work, Checks are your job, not the owner's, Design system, Discussion chats (+9 more)

### Community 136 - "outfit-landing.ts"
Cohesion: 0.23
Nodes (13): generateMetadata(), load, OutfitStylePage(), Props, revalidate, LANDING_MIN_PRODUCTS, listPhrase(), allOutfitLandings() (+5 more)

### Community 137 - "zip.ts"
Cohesion: 0.23
Nodes (12): centralHeader(), crc32(), CRC_TABLE, dosDateTime(), endOfCentralDirectory(), EntryMeta, localHeader(), MAX_ZIP_BYTES (+4 more)

### Community 138 - "rate-limit.ts"
Cohesion: 0.24
Nodes (12): openai, escapeHtml(), POST(), StructuredResult, checkAnonDailyLimit(), checkNamedRateLimit(), checkRateLimit(), clientIp() (+4 more)

### Community 140 - "app/layout.tsx"
Cohesion: 0.10
Nodes (24): interTight, metadata, poppins, RootLayout(), viewport, BugButtonInner(), BugReportButton(), readStoredFlag() (+16 more)

### Community 141 - "catalogue-match.ts"
Cohesion: 0.15
Nodes (23): buildCatalogueIndex(), CatalogueIndex, CataloguePiece, GENERIC_SEGMENTS, isCode(), LinksOnlyOrder, Piece, readPage() (+15 more)

### Community 142 - "Сбор товаров: расширение и парсер"
Cohesion: 0.10
Nodes (17): Где лежит, Как проверить, Как работает, Переменные окружения, Подводные камни, Сбор товаров: расширение и парсер, Таблицы, Известные проблемы (+9 more)

### Community 144 - "5. Компоненты — канонические рецепты"
Cohesion: 0.15
Nodes (13): 5.10 Пустое состояние, 5.11 Бейдж, 5.12 Чего канонического рецепта НЕТ, 5.1 Карточка товара — `ProductCard`, 5.2 Карточка образа — `OutfitCard`, 5.3 Кнопки, 5.4 Поле ввода, 5.5 Модалка (+5 more)

### Community 145 - "HomeFullPageScroll.tsx"
Cohesion: 0.46
Nodes (7): classifyWheel(), easeInOutCubic(), HomeFullPageScroll(), isModalOpen(), isTypingTarget(), navHeight(), visibleSections()

### Community 147 - "requireAdmin"
Cohesion: 0.07
Nodes (54): DELETE(), POST(), slug(), dismiss(), group(), merge(), POST(), split() (+46 more)

### Community 148 - "currency-context.tsx"
Cohesion: 0.10
Nodes (30): CLAMP_CLASS, ClampedDescription(), ClampedHeading(), ClampLines, Toggle(), ToggleChevron(), useClampToggle(), useMoneyText() (+22 more)

### Community 150 - "HowItWorksSection.tsx"
Cohesion: 0.16
Nodes (20): BuildScene(), buildSteps(), CartMark(), ChooseScene(), HandCursor(), HeartButton(), HowItWorksSection(), PCard() (+12 more)

### Community 151 - "12. Мобильная версия сайта (вариант Б)"
Cohesion: 0.14
Nodes (14): 12.10 Чип и сегментированный контрол, 12.11 Строки и группы, 12.12 Пустое состояние и ошибка, 12.14 Остальные элементы, 12.1 Правила, 12.2 Глубина и токены, 12.3 Шапка-капсула, 12.4 Нижнее меню-капсула (+6 more)

### Community 152 - "migrations"
Cohesion: 0.18
Nodes (11): JWT_SECRET, PGDATABASE, PGHOST, PGPASSWORD, PGUSER, POSTGREST_VERSION, migrations, env (+3 more)

### Community 153 - "7. Движение и анимация"
Cohesion: 0.25
Nodes (8): 7. Движение и анимация, Framer-motion: появление карточек, prefers-reduced-motion и другие системные настройки, Длительности, Классы `.animate-*` из `globals.css`, Кнопка «в понравившееся» по наведению, Кривые: токены в CSS, старый канон в JS, Отклик на нажатие

### Community 154 - "goo-studio/blog/page.tsx"
Cohesion: 0.04
Nodes (87): Общие компоненты и рецепты (GS4-3), react-dom, AdminBlogPage(), closeModal(), handleAiGenerate(), handleBodyChange(), handleDelete(), handleSave() (+79 more)

### Community 156 - "Executor chats"
Cohesion: 0.22
Nodes (8): Acceptance and merging, After merging, Before starting, Executor chats, How to start them, If something goes wrong, The first message to an executor, While they work

### Community 157 - "Поиск Google: отчёт за 3 месяца — 5 сентября – 4 декабря 2026"
Cohesion: 0.22
Nodes (8): Запросы, Какие страницы приносят трафик, Ограничения данных, Поиск Google: отчёт за 3 месяца — 5 сентября – 4 декабря 2026, Рост: устойчивый, плюс сезон, Страны, Цифры, Что делать

### Community 158 - "popup.js"
Cohesion: 0.09
Nodes (51): buildTree(), CHEVRON, drawTree(), el, ensureCollectTab(), finishRender(), FOLDER_OPEN, FOLDER_SHUT (+43 more)

### Community 159 - "Goo Collect — расширение Chrome"
Cohesion: 0.19
Nodes (8): Goo Collect — расширение Chrome, Если что-то пошло не так, Как собрать весь магазин, Как собрать магазин, Настройки в popup, Почему так медленно, Установка (один раз), Что расширение может и чего не может

### Community 160 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, i18n:check, lint, migrate, start

### Community 161 - "steps"
Cohesion: 0.31
Nodes (9): steps, steps, if, name, run, uses, with, cache (+1 more)

### Community 163 - "Changing managers"
Cohesion: 0.29
Nodes (6): At the end of every session, Changing managers, The new manager, The outgoing manager, The prompt for the new chat, When it's time

### Community 164 - "walkListing"
Cohesion: 0.17
Nodes (15): pagePath(), politePause(), walkListing(), attr(), listingStep(), longestMatch(), PAGE_KEYS, patternToRegex() (+7 more)

### Community 165 - "replicate-ai.ts"
Cohesion: 0.36
Nodes (6): chatCompletion(), ChatTurn, client(), flattenPrompt(), LLM_MODEL, normalizeOutput()

### Community 167 - "migration-smoke.sh"
Cohesion: 0.54
Nodes (7): bad(), c(), code_of(), host_of(), info(), pass(), migration-smoke.sh script

### Community 168 - "Universal Product Parser"
Cohesion: 0.12
Nodes (16): 1. Collecting with the browser extension, 3. Normalizer, 4. AI fallback — stores with no structured data, 5. Photos live on our storage, Colour, Files, Pace and stopping, Shopify JSON (+8 more)

### Community 169 - "Roadmap"
Cohesion: 0.29
Nodes (6): A task, Roadmap, Rules, Statuses, The owner's page, The "Waiting on the owner" card

### Community 170 - "site-screens/setup.sh"
Cohesion: 0.40
Nodes (4): ADMIN_SCREENS_DIR, ADMIN_SCREENS_PORT, NEXT_PUBLIC_POSTHOG_KEY, setup.sh script

### Community 171 - "postgres"
Cohesion: 0.29
Nodes (7): POSTGRES_PASSWORD, services, env, image, options, ports, postgres

### Community 172 - "Checks"
Cohesion: 0.33
Nodes (5): Checks, How to check, The live product, What to check, What to suggest setting up

### Community 173 - "0002. Почта остаётся на Resend"
Cohesion: 0.33
Nodes (5): 0002. Почта остаётся на Resend, Варианты, Контекст, Последствия, Решение

### Community 174 - "variant-group.ts"
Cohesion: 0.15
Nodes (19): 6. Importing, After the import: the AI check, CSV import (`/goo-studio/import`), Re-import: `replace` vs `refresh`, Unsaved columns — `droppedColumnsWarning`, What an import writes — `importParsedProduct`, joinColourGroup(), Row (+11 more)

### Community 175 - "looks/image/route.ts"
Cohesion: 0.43
Nodes (6): allowedHosts(), dynamic, filenameFor(), GET(), isAllowed(), runtime

### Community 176 - "Дизайн-система Goo Fashion"
Cohesion: 0.11
Nodes (17): 10. Чеклист для нового элемента, 1. Токены — единственный источник цвета, 2. Типографика, 4. Радиусы, границы, поверхности, 6. Кнопки: особый случай, 8. Тёмная тема, Базовый текст, Дизайн-система Goo Fashion (+9 more)

### Community 177 - "Стенд снимков публичного сайта"
Cohesion: 0.33
Nodes (5): Запуск, Имена, Как устроено, Ограничения, Стенд снимков публичного сайта

### Community 181 - "Mockups and the design system"
Cohesion: 0.40
Nodes (4): A feature mockup, Mockups and the design system, Rules, The design system

### Community 182 - "Documentation"
Cohesion: 0.40
Nodes (4): Documentation, Rules, Suggest to the owner (once), What goes where

### Community 183 - "report/page.tsx"
Cohesion: 0.12
Nodes (13): 11. Найденные расхождения, High, Low, Medium, Новые расхождения (сверка 2026-09-26), PRIORITIES, PRIORITY_BADGE, REPORTERS (+5 more)

### Community 184 - "Skeleton for a new project"
Cohesion: 0.40
Nodes (4): Files, First fill, Skeleton for a new project, What goes into AGENTS.md

### Community 185 - "0001. GOO 2.0 — единственный план"
Cohesion: 0.40
Nodes (4): 0001. GOO 2.0 — единственный план, Контекст, Последствия, Решение

### Community 186 - "monobank.ts"
Cohesion: 0.09
Nodes (28): dynamic, GET(), maxDuration, POST(), POST(), applyInvoicePaid(), reconcilePendingInvoices(), API_BASE (+20 more)

### Community 187 - "Ревью GOO с командой — 5 декабря 2026"
Cohesion: 0.14
Nodes (13): 10. Техдокументация, 11. Партнёрские ссылки, 1. Поиск Google (Search Console, последние 28 дней), 2. Каталог: как вещи попадают на сайт, 3. Пользователи и воронка, 4. Рассылка (Давид обсудил с Веней), 5. Статьи и контент, 6. Интерфейс (+5 more)

### Community 188 - "BrowseClient.tsx"
Cohesion: 0.07
Nodes (51): ActiveChip(), BrowseClient(), CatalogEmpty(), Catalogue(), clearAll(), end(), release(), renderChoiceFilter() (+43 more)

### Community 189 - "0004. Работа идёт через менеджера"
Cohesion: 0.40
Nodes (4): 0004. Работа идёт через менеджера, Контекст, Последствия, Решение

### Community 190 - "profile/page.tsx"
Cohesion: 0.06
Nodes (30): AccountTab(), ALL_FEATURES, BODY_TYPES, BodyType, BUDGET_OPTIONS, COLOR_PALETTE, formatDate(), LANGUAGE_LABEL (+22 more)

### Community 191 - "embeddings.ts"
Cohesion: 0.19
Nodes (12): 3.1 Где живёт в интерфейсе, 3.3 Поиск по каталогу, 3.4 Защита от инъекций в промпт, 3.5 Лимиты, 3.6 Семантический поиск и эмбеддинги, 3.7 Как поменять модель чата, 3. AI-стилист, EMBEDDING_DIMS (+4 more)

### Community 192 - "opengraph-image.tsx"
Cohesion: 0.33
Nodes (4): alt, contentType, runtime, size

### Community 193 - "bridge.js"
Cohesion: 0.70
Nodes (4): ask(), onWorkerMessage(), retire(), tell()

### Community 194 - "0003. Статьи первые 2 месяца проверяет человек"
Cohesion: 0.50
Nodes (3): 0003. Статьи первые 2 месяца проверяет человек, Последствия, Решение

### Community 195 - "1. Что выяснилось до начала работ"
Cohesion: 0.12
Nodes (16): 1.1. Сайт действительно живёт на старом сервере, не на Vercel **[проверено]**, 1.2. GOO Fashion работает на self-hosted Supabase — он переезжает вместе с ним **[проверено]**, 1.3. У приложения нет собственной базы **[проверено]**, 1.4. Приложению не нужен persistent volume **[проверено]**, 1.5. Что именно приложение берёт от Supabase **[проверено]**, 1.6. Ссылки на картинки хранятся в базе абсолютными — домен менять нельзя **[проверено]**, 1.7. Объём данных **[проверено, кроме размера тома]**, 1.8. Остальное окружение — внешние сервисы, переносить нечего **[проверено]** (+8 more)

### Community 196 - "Состояние менеджеров"
Cohesion: 0.50
Nodes (3): Давид, Дамир, Состояние менеджеров

### Community 197 - "Этап 1. Уборка и фундамент"
Cohesion: 0.17
Nodes (12): G2-05 · Старая документация: удалить, G2-06 · Новая документация: страницы всех разделов, G2-07 · Админка: удалить Quality audit, AI check и старые парсеры, G2-08 · Админка: Prompts в Settings, Brands встроить, Settings почистить, G2-09 · Админка: подписки в Users, раздел «Финансы», G2-10 · Duplicates: пользуются или удалить, G2-11 · Категории: подсветить товары без подкатегории, G2-12 · Удалить старые статьи (+4 more)

### Community 200 - "Этап 3. Рост трафика"
Cohesion: 0.12
Nodes (16): G2-16 · Отчёт по странам и запросам, G2-27 · Отдельные страницы под каждую функцию, G2-28 · Журнал: новый дизайн, G2-29 · Статьи на автомате, минимум 5 в месяц, G2-30 · Автопостинг статей в соцсети, G2-31 · Товарные карточки Google вверху выдачи, G2-32 · Языки: отдельные адреса и выбор по IP, G2-33 · Персональные письма «ты смотрел — посмотри ещё» (+8 more)

### Community 202 - "Стенд скриншотов админки"
Cohesion: 0.33
Nodes (5): Добавить страницу или состояние, Запуск, Имена страниц, Как устроено, Стенд скриншотов админки

### Community 203 - "next"
Cohesion: 0.05
Nodes (33): nextConfig, @clerk/nextjs, next, buildEmbedText(), GET(), POST(), ProductRow, STEPS (+25 more)

### Community 204 - "sleep"
Cohesion: 0.52
Nodes (7): readyState(), restFor(), sleep(), snapshotPage(), waitForPage(), walkPiece(), withTimeout()

### Community 205 - "Этап 2. Новый вид и путь посетителя"
Cohesion: 0.18
Nodes (11): G2-17 · Макеты GOO 2.0 одним пакетом, G2-18 · Главная заново, G2-19 · Шапка сайта, G2-20 · Browse: крупные карточки и переключатель вида, G2-21 · Лента образов в том же стиле, G2-22 · Корзина: ревью и простой путь к покупке, G2-23 · Профиль заново, G2-24 · Регистрация и онбординг (+3 more)

### Community 209 - "Этап 4. AI и каталог"
Cohesion: 0.25
Nodes (8): G2-36 · Сбор товаров: решить — скрипты или локальная нейросеть, G2-37 · Сбор товаров: сделать выбранный вариант, G2-38 · Ритейлеры: одна большая загрузка, G2-39 · AI-стилист: индекс каталога, G2-40 · AI-стилист: рекомендации и вид ответов, G2-41 · AI-стилист водит по сайту: прототип, G2-42 · Докупка пакетов генераций и сообщений, Этап 4. AI и каталог

### Community 216 - "Роадмап GOO 2.0 — большое обновление"
Cohesion: 0.29
Nodes (6): Ждёт решения Давида, Как работаем, Календарь, Менеджеры, Предложения менеджера, Роадмап GOO 2.0 — большое обновление

### Community 222 - "Этап 0. Срочно — чиним сломанное"
Cohesion: 0.40
Nodes (5): G2-01 · Почта снова уходит: новый ключ Resend, G2-02 · «Needs attention» показывает настоящие поломки, G2-03 · Почему тормозит и падает база, G2-04 · Товары на русском при английском сайте, Этап 0. Срочно — чиним сломанное

## Knowledge Gaps
- **4 isolated node(s):** `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY`, `RFC-5987`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1770 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Navigation.tsx`, `chat/route.ts`, `mono-subscriptions.ts`, `package.json`, `MyLooksPanel.tsx`, `products/[id]/page.tsx`, `retailer-domains.ts`, `useT`, `prompt-defaults.ts`, `outfits/page.tsx`, `audit.ts`, `btn`, `react`, `subscriptions.ts`, `StylistDrawer.tsx`, `locale-context.tsx`, `dependencies`, `AnalyticsTracker.tsx`, `pageMetadata`, `cookie/page.tsx`, `admin/stats/route.ts`, `plans.ts`, `product-bg-color/route.ts`, `field-suggestions.ts`, `activity/layout.tsx`, `plans/page.tsx`, `brands/layout.tsx`, `duplicates/page.tsx`, `export-images/route.ts`, `analytics/route.ts`, `seo.ts`, `CookieConsentBanner.tsx`, `users/[id]/route.ts`, `look/[id]/page.tsx`, `db.ts`, `JournalFeed.tsx`, `email/route.ts`, `builder/page.tsx`, `LandingView.tsx`, `outfit-image.ts`, `product/[id]/page.tsx`, `getOpenAIKey`, `outfit/[id]/page.tsx`, `ai-outfits/store.ts`, `templates/route.ts`, `restyle/route.ts`, `browse/page.tsx`, `recategorize/route.ts`, `AdminShell.tsx`, `fx.ts`, `categories/route.ts`, `parser/types.ts`, `approve/route.ts`, `privacy/page.tsx`, `app/sitemap.ts`, `health/route.ts`, `duplicates/route.ts`, `ConditionalSiteLayout.tsx`, `HeroSection.tsx`, `share/route.ts`, `proxy.ts`, `blog/layout.tsx`, `collect/route.ts`, `AIStylistShowcase.tsx`, `AuthForm.tsx`, `collect/layout.tsx`, `settings/layout.tsx`, `subscriptions/layout.tsx`, `outfit-landing.ts`, `rate-limit.ts`, `app/layout.tsx`, `requireAdmin`, `HowItWorksSection.tsx`, `goo-studio/blog/page.tsx`, `looks/image/route.ts`, `report/page.tsx`, `monobank.ts`, `profile/page.tsx`, `opengraph-image.tsx`?**
  _High betweenness centrality (0.232) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `requireAdmin()` (e.g. with `3.2 Что происходит при запросе `POST /api/stylist/chat`` and `Переменные`) actually correct?**
  _`requireAdmin()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Navigation.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1202020202020202 - nodes in this community are weakly interconnected._
- **Why does `requireAdmin()` connect `requireAdmin` to `chat/route.ts`, `retailer-domains.ts`, `schema-check.ts`, `prompt-defaults.ts`, `audit.ts`, `AI в GOO: архитектура`, `admin/stats/route.ts`, `product-bg-color/route.ts`, `field-suggestions.ts`, `export-images/route.ts`, `analytics/route.ts`, `users/[id]/route.ts`, `db.ts`, `email/route.ts`, `next`, `getOpenAIKey`, `ai-outfits/store.ts`, `templates/route.ts`, `restyle/route.ts`, `fetch.ts`, `recategorize/route.ts`, `categories/route.ts`, `parser/types.ts`, `approve/route.ts`, `duplicates/route.ts`, `product-images.ts`, `collect/route.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `logAdminAction()` (e.g. with `4. Журнал действий (Activity)` and `6. Для разработчика`) actually correct?**
  _`logAdminAction()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `chat/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06641604010025062 - nodes in this community are weakly interconnected._