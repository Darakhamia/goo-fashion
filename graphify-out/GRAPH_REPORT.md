# Graph Report - goo-fashion  (2026-12-06)

## Corpus Check
- 568 files · ~679,977 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .ttf 3, (none) 2, .example 1)

## Summary
- 5307 nodes · 13984 edges · 197 communities (188 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 246 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `22d3ed5e`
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
- admin-auth.ts
- model.ts
- AdminOutfitsPage
- parser/page.tsx
- extract.ts
- Badge
- piece-name.ts
- PageHeader
- subscriptions.ts
- Product
- locale-context.tsx
- write-copy.ts
- AdminUsersPage
- normalize.ts
- catalogue-check/store.ts
- compilerOptions
- AnalyticsTracker.tsx
- pageMetadata
- en.ts
- dependencies
- health-alerts.ts
- admin-screens/shoot.js
- csv-import/route.ts
- garments.ts
- runSite
- react
- activity/page.tsx
- catalog-pages.js
- schema-check.ts
- plans.ts
- product-bg-color/route.ts
- catalogue-profile.ts
- label-audit/route.ts
- AdminBlogPage
- plans/page.tsx
- fields.ts
- bg-color.ts
- landing.ts
- btn
- export-images/route.ts
- copy.ts
- AdminProductsPage
- analytics/route.ts
- seo.ts
- useToast
- card-image.ts
- brand-from-name.ts
- embeddings.ts
- ci.yml
- Goo Fashion
- plan-collection.ts
- audit.py
- BuilderPage
- Billing — monobank (Plata by mono)
- db.ts
- JournalFeed.tsx
- 4. Этапы
- email/route.ts
- billing-test/route.ts
- manifest.json
- intent.ts
- 3. Сетка, отступы, контейнеры
- monobank.ts
- ProductClient.tsx
- site.js
- catalogue-check/route.ts
- card-export.ts
- prompt-defaults.ts
- clerk-stub.tsx
- blog/[slug]/page.tsx
- lib/types.ts
- AI в GOO: архитектура
- getOpenAIKey
- import-product.ts
- 3. Разделы
- Goo Studio — руководство по админке
- postcss.config.mjs
- background.js
- data-content.js
- outfit/[id]/page.tsx
- ops.js
- run.ts
- gender.ts
- field-mining/route.ts
- restyle/route.ts
- product-images.ts
- browse/page.tsx
- recategorize/route.ts
- settings/page.tsx
- catalogue-check/page.tsx
- fx.ts
- snapshot.js
- categories/route.ts
- parser/types.ts
- normalizeStyleKeywords
- cookie/page.tsx
- app/sitemap.ts
- sampleBackgroundColor
- api/products/[id]/route.ts
- build.mjs
- AIStylistShowcase.tsx
- HeroSection.tsx
- share/route.ts
- Claude Code Instructions
- LikesProvider
- i18n-check.mjs
- migrate.mjs
- supabase.ts
- runPage
- templates/route.ts
- isAlreadyMirrored
- fetchForSampling
- Миграция GOO Fashion на отдельный сервер — рабочая версия runbook
- collect/route.ts
- catalogue-labels.ts
- duplicates/route.ts
- AuthForm.tsx
- AdminCategoriesPage
- import/page.tsx
- ai.ts
- Project Manager
- outfit-landing.ts
- zip.ts
- rate-limit.ts
- app/layout.tsx
- Здоровье сервисов и «Needs attention»
- 5. Компоненты — канонические рецепты
- HomeFullPageScroll.tsx
- SeenStore
- requireAdmin
- look/[id]/page.tsx
- .claude/CLAUDE.md
- app/page.tsx
- 12. Мобильная версия сайта (вариант Б)
- 7. Движение и анимация
- retailers/page.tsx
- _view.tsx
- Executor chats
- Поиск Google: отчёт за 3 месяца — 5 сентября – 4 декабря 2026
- popup.js
- Goo Collect — расширение Chrome
- scripts
- Changing managers
- walkListing
- replicate-ai.ts
- migration-smoke.sh
- Universal Product Parser
- Roadmap
- site-screens/setup.sh
- Checks
- 0002. Почта остаётся на Resend
- variant-group.ts
- looks/image/route.ts
- Дизайн-система Goo Fashion
- request.ts
- billing-alerts.ts
- Mockups and the design system
- Documentation
- report/page.tsx
- Skeleton for a new project
- 0001. GOO 2.0 — единственный план
- logBillingEvent
- Ревью GOO с командой — 5 декабря 2026
- BrowseClient.tsx
- 0004. Работа идёт через менеджера
- profile/page.tsx
- 3.2 Что происходит при запросе `POST /api/stylist/chat`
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
1. `next` - 204 edges
2. `requireAdmin()` - 167 edges
3. `react` - 144 edges
4. `useT()` - 120 edges
5. `logAdminAction()` - 82 edges
6. `supabase` - 81 edges
7. `btn()` - 75 edges
8. `isSupabaseConfigured` - 64 edges
9. `useFormat()` - 59 edges
10. `AdminOutfitsPage()` - 58 edges

## Surprising Connections (you probably didn't know these)
- `Где лежит` --references--> `sendAdminAlert()`  [INFERRED]
  docs/wiki/admin-health.md → src/lib/server/billing-alerts.ts
- `G2-02 · «Needs attention» показывает настоящие поломки` --references--> `summarizeBilling()`  [INFERRED]
  docs/GOO_2_ROADMAP.md → src/lib/server/billing-health.ts
- `Как работает` --references--> `summarizeBilling()`  [INFERRED]
  docs/wiki/admin-health.md → src/lib/server/billing-health.ts
- `1. Поиск Google (Search Console, последние 28 дней)` --references--> `Product`  [INFERRED]
  docs/TEAM_REVIEW_2026-12-05.md → src/lib/types.ts
- `3.1 Где живёт в интерфейсе` --references--> `useStylist()`  [INFERRED]
  AI_ARCHITECTURE.md → src/lib/context/stylist-context.tsx

## Import Cycles
- None detected.

## Communities (197 total, 9 thin omitted)

### Community 0 - "Navigation.tsx"
Cohesion: 0.11
Nodes (36): 12.13 Заметки, CartPage(), allowPopupsHint(), BagCheckout(), BagEmpty(), BagRow(), CartRow(), CartRowProps (+28 more)

### Community 1 - "chat/route.ts"
Cohesion: 0.11
Nodes (33): BrowseContext, buildBrowseContext(), buildFocusContext(), buildShopperBlock(), CATEGORY_HINTS, CATEGORY_STEMS, CORE_LOOK_CATEGORIES, detectCategories() (+25 more)

### Community 2 - "mono-subscriptions.ts"
Cohesion: 0.14
Nodes (33): dynamic, POST(), sendBillingAlert(), db(), endRenewal(), errMsg(), expireLapsedBankPlans(), FAILED_CHARGE (+25 more)

### Community 3 - "package.json"
Cohesion: 0.10
Nodes (25): eslintConfig, devDependencies, eslint@^9, eslint-config-next@16.1.6, tailwindcss@^4, @tailwindcss/postcss@^4, @types/node@^20, @types/react@^19 (+17 more)

### Community 4 - "MyLooksPanel.tsx"
Cohesion: 0.06
Nodes (54): framer-motion, downloadPhoto(), generateOutfit(), persistLook(), SavedInner(), SavedOutfitCard(), SavedPage(), View (+46 more)

### Community 5 - "products/[id]/page.tsx"
Cohesion: 0.04
Nodes (56): AdminEmailPage(), handleSend(), sendEmail(), Availability, AVAILABILITY_LABEL, AVAILABILITY_OPTIONS, categoryPath(), DEFAULT_COLOR_GROUPS (+48 more)

### Community 6 - "retailer-domains.ts"
Cohesion: 0.11
Nodes (36): storesOf(), dynamic, POST(), StoredRetailer, DELETE(), discoverDomains(), ruleFor(), DiscoveredDomain (+28 more)

### Community 7 - "quality-import.js"
Cohesion: 0.06
Nodes (39): applied, AUDIT, auditOpen, auditSuspects, AW_ID, buildCsv(), byName(), card() (+31 more)

### Community 8 - "gallery.ts"
Cohesion: 0.15
Nodes (27): CLOUDINARY_DOMAINS, CloudinaryPhoto, cloudinaryPhoto(), collectCandidates(), commonPrefixLength(), dedupePhotos(), describesMany(), DESCRIBING_WORDS (+19 more)

### Community 9 - "useT"
Cohesion: 0.06
Nodes (67): BrowserPie(), CountriesChart(), COUNTRY_NAMES, countryFlag(), countryLabel(), DEVICE_LABEL, DevicePie(), EventsBarChart() (+59 more)

### Community 10 - "product-fields.ts"
Cohesion: 0.05
Nodes (49): How it is wired, chooseColour(), COLOUR_ORIGINS, ColourCandidate, isNotAColour(), key(), namesColour(), STATING (+41 more)

### Community 11 - "admin-auth.ts"
Cohesion: 0.10
Nodes (37): @clerk/nextjs, GET(), GET(), HistoryRow, CATALOGUE_ACTIONS, CatalogueRead, Count, countOf() (+29 more)

### Community 12 - "model.ts"
Cohesion: 0.14
Nodes (20): base, catalogue, expect(), fakeModel(), G(), groups, id(), main() (+12 more)

### Community 13 - "AdminOutfitsPage"
Cohesion: 0.11
Nodes (17): AdminOutfitsPage(), closeModal(), deselect(), handleBulkDelete(), handleDelete(), handleSave(), handleToggleFeatured(), openEditModal() (+9 more)

### Community 14 - "parser/page.tsx"
Cohesion: 0.08
Nodes (24): T, AiTab(), CATEGORIES, EXAMPLE, Field(), GENDERS, ParserPage(), RecipesTab() (+16 more)

### Community 15 - "extract.ts"
Cohesion: 0.06
Nodes (66): allMeta(), applyRule(), asString(), brandName(), breadcrumbsFromJsonLd(), codesFromNode(), read(), COLOR_MARKUP (+58 more)

### Community 16 - "Badge"
Cohesion: 0.07
Nodes (42): AdminDashboardPage(), growth(), notes(), ATTENTION_ACTION, AttentionItem, AttentionKey, attentionRow(), Count (+34 more)

### Community 17 - "piece-name.ts"
Cohesion: 0.07
Nodes (52): BuyRowData, brandsAgree(), brandsFit(), addsNothing(), BRAND_LINES, categoriesAgree(), ColourRelation, colourRelation() (+44 more)

### Community 18 - "PageHeader"
Cohesion: 0.12
Nodes (19): CollectPage(), chooseMode(), onMessage(), detailLine(), ExtMessage, fill(), LinkSearch, LITERAL (+11 more)

### Community 19 - "subscriptions.ts"
Cohesion: 0.18
Nodes (25): dynamic, GET(), maxDuration, BILLING_CCY, periodAmountMinor(), periodEnd(), chargeWallet(), listWalletCards() (+17 more)

### Community 20 - "Product"
Cohesion: 0.09
Nodes (32): ChatSession, BrowseInitial, Props, applyGesture(), BrowseContext, buildLookUrl(), CATEGORY_TO_SLOT, ChatMessage (+24 more)

### Community 21 - "locale-context.tsx"
Cohesion: 0.11
Nodes (27): DICT, DICT, EASE, Props, LanguageSwitch(), OPTIONS, DICT, Footer() (+19 more)

### Community 22 - "write-copy.ts"
Cohesion: 0.11
Nodes (35): brandKey(), buildCandidates(), Candidate, CandidatePool, GenerationBrief, NEUTRAL_NAMES, shuffled(), SLOT_SHOWN (+27 more)

### Community 23 - "AdminUsersPage"
Cohesion: 0.11
Nodes (32): AdminUsersPage(), banOne(), bulkBan(), bulkDelete(), bulkSetPlan(), handleDelete(), patchUser(), refresh() (+24 more)

### Community 24 - "normalize.ts"
Cohesion: 0.12
Nodes (34): handleFile(), isBuiltInBucket(), baseKeyOf(), boostAwinkImageUrl(), buildImportGroups(), collectImages(), colorKeyOf(), groupUrls() (+26 more)

### Community 25 - "catalogue-check/store.ts"
Cohesion: 0.07
Nodes (61): GET(), getAllColorGroups(), estimateCostUsd(), isCheckModel(), fingerprint(), needsCheck(), rowAfter(), addToRun() (+53 more)

### Community 26 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 27 - "AnalyticsTracker.tsx"
Cohesion: 0.28
Nodes (13): AnalyticsTracker(), Metric, reportVital(), beacon(), detectBrowser(), detectDevice(), detectOS(), getCountryCode() (+5 more)

### Community 28 - "pageMetadata"
Cohesion: 0.06
Nodes (39): metadata, BrandPage(), generateMetadata(), load, Props, revalidate, BrandSubcategoryPage(), generateMetadata() (+31 more)

### Community 29 - "en.ts"
Cohesion: 0.06
Nodes (40): en, Key, Message, ru, activityEn, activityRu, analyticsEn, analyticsRu (+32 more)

### Community 30 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, @clerk/nextjs@^6.39.0, framer-motion@^12.38.0, next@16.1.6, openai@^6.25.0, posthog-js@^1.384.1, react@19.2.3, react-dom@19.2.3 (+19 more)

### Community 31 - "health-alerts.ts"
Cohesion: 0.09
Nodes (37): CRON_FIX, AttentionInput, AttentionItem, AttentionKey, buildAttention(), SERVICE_ENV, SERVICE_HREF, serviceFix() (+29 more)

### Community 32 - "admin-screens/shoot.js"
Cohesion: 0.06
Nodes (25): all, args, AXE_RULES, BASE_PAGES, { chromium }, FIX, fs, list (+17 more)

### Community 33 - "csv-import/route.ts"
Cohesion: 0.12
Nodes (29): importGroup(), isHttpUrl(), knownLinks(), LinkAnswer, LinkRow, maxDuration, Outcome, POST() (+21 more)

### Community 34 - "garments.ts"
Cohesion: 0.11
Nodes (24): ProductFormState, matchSubcategoryLabel(), hasWord(), wordForms(), CSVMappedRow, labelFor(), CompiledTerm, GARMENT_TYPES (+16 more)

### Community 35 - "runSite"
Cohesion: 0.18
Nodes (15): applyPick(), cancelPick(), commonLocale(), endSite(), hostOf(), keepSite(), lastRun(), limitNote() (+7 more)

### Community 36 - "react"
Cohesion: 0.04
Nodes (115): 9. goo-studio (админка), Глубина и цвет (Р15, Р16), Мобильная версия админки, Оболочка (Р17, GS4-2), Общие компоненты и рецепты (GS4-3), Правила для нового элемента в админке, Статусы, баннеры и тосты — как в коде сейчас, Тема админки (+107 more)

### Community 37 - "activity/page.tsx"
Cohesion: 0.15
Nodes (18): ACTION_TONE, actionLabel(), ACTIONS, actKey(), AdminActivityPage(), AdminOption, AuditEntry, dayOf() (+10 more)

### Community 38 - "catalog-pages.js"
Cohesion: 0.06
Nodes (36): brands, IMG(), now, AI_PIECES, AI_RUN, aiOutfits, brandNames, brands (+28 more)

### Community 39 - "schema-check.ts"
Cohesion: 0.15
Nodes (15): dynamic, GET(), OPTIONAL_COLUMNS, byRunOrder(), Check, CHECKS, checkSchema(), DeployMigrations (+7 more)

### Community 40 - "plans.ts"
Cohesion: 0.15
Nodes (18): GET(), BillingStatus, AuthUser, BILLING_CCY_SYMBOL, coercePlan(), DEFAULT_PLAN, Feature, FEATURE_LABELS (+10 more)

### Community 41 - "product-bg-color/route.ts"
Cohesion: 0.14
Nodes (17): asMissingColumn(), dynamic, Failed, GET(), Job, maxDuration, Measured, NotMigrated (+9 more)

### Community 42 - "catalogue-profile.ts"
Cohesion: 0.09
Nodes (30): brandOnlyStyles(), storeOnlyStyles(), add(), BRAND_GENDER_MIN, BRAND_MIN_PIECES, BRAND_STYLE_SHARE, brandKey(), buildCatalogueProfile() (+22 more)

### Community 43 - "label-audit/route.ts"
Cohesion: 0.12
Nodes (30): claimKey(), dynamic, GET(), loadDismissed(), ruleEvidence(), Suspect, dynamic, model() (+22 more)

### Community 44 - "AdminBlogPage"
Cohesion: 0.19
Nodes (13): AdminBlogPage(), closeModal(), handleAiGenerate(), handleBodyChange(), handleDelete(), handleSave(), handleTitleChange(), openEditModal() (+5 more)

### Community 45 - "plans/page.tsx"
Cohesion: 0.17
Nodes (15): Cell, Check(), ComparisonRow, Cross(), DICT, FaqItem(), PaidPlan, PlanPrice (+7 more)

### Community 46 - "fields.ts"
Cohesion: 0.10
Nodes (34): 8.1 AI-проверка каталога: `src/lib/server/catalogue-check/`, POST(), CHECK_COLUMNS, CheckRow, compact(), Confidence, first(), FixField (+26 more)

### Community 47 - "bg-color.ts"
Cohesion: 0.08
Nodes (22): AGREEMENT_MAX, BgColorResult, CornerSample, DECODE_MAX_SIDE, DecodedImage, FLATNESS_MAX, GARMENT_DECODE_SIDE, GARMENT_MIN_DISTANCE (+14 more)

### Community 48 - "landing.ts"
Cohesion: 0.17
Nodes (34): ProductDetailPage(), groupForProduct(), resolveSubcategory(), subcategoriesForCategory(), subcategoryForCategory(), BRAND_LINES, brandPath(), brandSubcategoryPath() (+26 more)

### Community 49 - "btn"
Cohesion: 0.09
Nodes (40): Card, Colourway, ColourwayCard(), DuplicatesPage(), cardLine(), dismiss(), line(), dismissColours() (+32 more)

### Community 50 - "export-images/route.ts"
Cohesion: 0.20
Nodes (18): RFC-5987, attachment(), buildStamp(), dynamic, ExportBody, Kind, maxDuration, outfitJobs() (+10 more)

### Community 51 - "copy.ts"
Cohesion: 0.11
Nodes (28): words(), clean(), LookCopyInput, suggestLookDescription(), containsMoney(), seasonsPhrase(), isGenericName(), checkCopy() (+20 more)

### Community 52 - "AdminProductsPage"
Cohesion: 0.08
Nodes (23): AdminProductsPage(), applyBulkEdit(), fetchProducts(), handleDelete(), handleGroupSave(), handleRecategorize(), handleResetStyles(), handleSampleBackdrops() (+15 more)

### Community 53 - "analytics/route.ts"
Cohesion: 0.15
Nodes (18): bucketCount(), bucketKey(), bucketSize(), EventRow, GET(), newestFirst(), NOT_YET_SENT, orValue() (+10 more)

### Community 54 - "seo.ts"
Cohesion: 0.08
Nodes (35): generateMetadata(), loadProduct, Props, revalidate, applyFormat(), CurrencyProvider(), CurrencyInfo, currencyInfo() (+27 more)

### Community 55 - "useToast"
Cohesion: 0.17
Nodes (14): filenameFrom(), Kind, Notify, saveCards(), Saved, useDownloadCards(), useNotify(), DOT (+6 more)

### Community 56 - "card-image.ts"
Cohesion: 0.14
Nodes (23): baselineIn(), boxColor(), CARD_EXTENSION, cardHeight(), clamp(), ensureFonts(), escapeXml(), fitOf() (+15 more)

### Community 57 - "brand-from-name.ts"
Cohesion: 0.23
Nodes (13): BrandDecision, brandInName(), brandSearchWord(), brandVocabulary(), compact(), decideBrand(), MAKER_OF, makerKey() (+5 more)

### Community 58 - "embeddings.ts"
Cohesion: 0.19
Nodes (12): 3.1 Где живёт в интерфейсе, 3.3 Поиск по каталогу, 3.4 Защита от инъекций в промпт, 3.5 Лимиты, 3.6 Семантический поиск и эмбеддинги, 3.7 Как поменять модель чата, 3. AI-стилист, EMBEDDING_DIMS (+4 more)

### Community 59 - "ci.yml"
Cohesion: 0.05
Nodes (44): name, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, env (+36 more)

### Community 60 - "Goo Fashion"
Cohesion: 0.25
Nodes (7): Goo Fashion, Деплой, Документация, Как поднять локально, Команды, Стек, Структура

### Community 61 - "plan-collection.ts"
Cohesion: 0.17
Nodes (23): CatalogueIndex, extractProductLinks(), isNonProductPath(), looksLikeProductCode(), looksLikeProductPath(), looksLikeProductSlug(), canonical(), childrenFromIndex() (+15 more)

### Community 62 - "audit.py"
Cohesion: 0.06
Nodes (15): load_font_bytes(), main(), render(), _detect_bbox(), normalize(), Result, analyze(), fetch() (+7 more)

### Community 63 - "BuilderPage"
Cohesion: 0.08
Nodes (15): BuilderPage(), confirmSave(), filterByCategory(), handleMobileSave(), saveOutfit(), SlotIcon(), useRevealMore(), LookDrawing() (+7 more)

### Community 64 - "Billing — monobank (Plata by mono)"
Cohesion: 0.09
Nodes (23): 1. monobank business cabinet, 2. Database, 3. Env vars in Coolify (see `.env.example`), 4. Scheduled Tasks in Coolify, 5. Check, Admin actions that touch billing, Alerts, Billing — monobank (Plata by mono) (+15 more)

### Community 65 - "db.ts"
Cohesion: 0.05
Nodes (71): Запуск, Имена, Как устроено, Ограничения, Стенд снимков публичного сайта, GET(), blogPosts, asExtraStores() (+63 more)

### Community 66 - "JournalFeed.tsx"
Cohesion: 0.24
Nodes (9): chipCls(), formatDate(), JournalFeed(), noopSubscribe(), noUrlFilter(), Props, readUrlFilter(), yearOf() (+1 more)

### Community 67 - "4. Этапы"
Cohesion: 0.15
Nodes (13): 4. Этапы, План отката, Этап 0 — стабилизация старого сервера (делать первым), Этап 10 — уборка старого сервера, Этап 1 — инвентаризация **[нужен доступ к серверу]**, Этап 2 — заказ сервера, Этап 3 — приватная сеть, Этап 4 — базовая настройка нового сервера (+5 more)

### Community 68 - "email/route.ts"
Cohesion: 0.24
Nodes (16): GET(), listAllUsers(), maxDuration, planOf(), POST(), resolveRecipients(), sleep(), buildHtml() (+8 more)

### Community 69 - "billing-test/route.ts"
Cohesion: 0.19
Nodes (17): describe(), GET(), PaidPlanId, POST(), realPlanRunning(), POST(), PAID_PLAN_IDS, planPriceMinor() (+9 more)

### Community 70 - "manifest.json"
Cohesion: 0.08
Nodes (25): action, default_icon, default_popup, default_title, background, service_worker, type, content_scripts (+17 more)

### Community 71 - "intent.ts"
Cohesion: 0.16
Nodes (17): CURRENCY_MARKERS, currencyOf(), englishTerm(), EUROPEAN_GARMENTS, europeanGarmentWords(), hasStem(), hasWord(), MEN_STEMS (+9 more)

### Community 72 - "3. Сетка, отступы, контейнеры"
Cohesion: 0.25
Nodes (8): 3. Сетка, отступы, контейнеры, `.home-section` — экран главной, Safe area, Z-index, Брейкпоинты, Вертикальный ритм, Контейнер страницы, Сетки карточек

### Community 73 - "monobank.ts"
Cohesion: 0.10
Nodes (17): signature, POST(), API_BASE, ChargeWalletParams, ChargeWalletResult, CreateInvoiceParams, CreateInvoiceResult, CreateSubscriptionParams (+9 more)

### Community 74 - "ProductClient.tsx"
Cohesion: 0.06
Nodes (44): shopTheLook(), CatalogCardImages(), handleAddToBag(), OutfitLikeButton(), CroppedImage(), ProductCard(), handleAddToCart(), ProductCardProps (+36 more)

### Community 75 - "site.js"
Cohesion: 0.15
Nodes (26): chooseCategories(), localeOf(), categoryAddress(), categoryCandidates(), categoryName(), cleanLabel(), cleanTrail(), folderName() (+18 more)

### Community 76 - "catalogue-check/route.ts"
Cohesion: 0.27
Nodes (10): dynamic, GET(), maxDuration, message(), POST(), SCOPES, checkPendingProducts(), decideFixes() (+2 more)

### Community 77 - "card-export.ts"
Cohesion: 0.13
Nodes (20): Selection, applyCrop(), CardJob, CardResult, createHostGate(), formatBytes(), hostOf(), isOwnHost() (+12 more)

### Community 78 - "prompt-defaults.ts"
Cohesion: 0.10
Nodes (24): 6. Генерация постов блога: `/api/admin/generate-post`, POST(), fetchPageText(), isAllowedExternalUrl(), POST(), BLOG_CATEGORIES, BLOG_CATEGORY_NAMES, BlogCategory (+16 more)

### Community 79 - "clerk-stub.tsx"
Cohesion: 0.14
Nodes (3): useAuth(), useClerk(), user

### Community 80 - "blog/[slug]/page.tsx"
Cohesion: 0.12
Nodes (24): BlogPostPage(), formatDate(), generateMetadata(), Props, revalidate, ReadingProgress(), noHref(), noopSubscribe() (+16 more)

### Community 81 - "lib/types.ts"
Cohesion: 0.09
Nodes (32): suggestCopy(), CatalogItem, CATEGORY_ICONS, MOBILE_CHIPS, SlotId, SLOTS, STANDARD_COLORS, OutfitFormState (+24 more)

### Community 82 - "AI в GOO: архитектура"
Cohesion: 0.18
Nodes (11): 10. Известные расхождения, 11. Таблицы и хранилища, 1. Карта AI-функций, 2. Ключи и переменные окружения, 7. AI-письма: `/api/admin/email/ai-write`, 9. Баг-репорт: `/api/report-bug`, AI в GOO: архитектура, Ключ OpenAI: `getOpenAIKey()` (+3 more)

### Community 83 - "getOpenAIKey"
Cohesion: 0.15
Nodes (17): openai, POST(), POST(), POST(), POST(), escapeHtml(), POST(), StructuredResult (+9 more)

### Community 84 - "import-product.ts"
Cohesion: 0.07
Nodes (57): round2(), toUsd(), inUsd(), buildCatalogueIndex(), CataloguePiece, GENERIC_SEGMENTS, isCode(), LinksOnlyOrder (+49 more)

### Community 85 - "3. Разделы"
Cohesion: 0.09
Nodes (23): 3. Разделы, Activity — `/goo-studio/activity` (только супер-админ), AI check — `/goo-studio/catalogue-check`, Analytics — `/goo-studio/analytics`, Audit — `/goo-studio/audit`, Blog — `/goo-studio/blog`, Brands — `/goo-studio/brands`, Categories — `/goo-studio/categories` (+15 more)

### Community 86 - "Goo Studio — руководство по админке"
Cohesion: 0.11
Nodes (19): 1. Доступ, 2. Оболочка: меню, тема, телефон, 4. Журнал действий (Activity), 5.1. Добавить товары из магазина, 5.2. Разобрать дубли, 5.3. Поправить категории, 5.4. Сделать рассылку, 5.5. Проверить здоровье биллинга и cron (+11 more)

### Community 88 - "background.js"
Cohesion: 0.11
Nodes (23): answers(), askPage(), COLLECT_URLS, mainFrameError, mainFrameStatus, PICK_MARKS, reconnect(), REFUSAL_STATUSES (+15 more)

### Community 89 - "data-content.js"
Cohesion: 0.08
Nodes (24): analytics(), BLOG, CUSTOM, DAILY, dayKey(), fs, HOUR_W, hourKey() (+16 more)

### Community 90 - "outfit/[id]/page.tsx"
Cohesion: 0.09
Nodes (39): generateMetadata(), loadOutfit, OutfitDetailPage(), Props, revalidate, OutfitActions(), handleAddToBag(), OutfitActionsProps (+31 more)

### Community 91 - "ops.js"
Cohesion: 0.08
Nodes (25): ADMINS, avatar(), billingTest, billingTestRunning, customers, emailStatus, ENTRIES, iso() (+17 more)

### Community 92 - "run.ts"
Cohesion: 0.07
Nodes (47): formOptions(), GET(), POST(), POST(), legacySeason(), poolProblem(), randomSource(), CopyNote (+39 more)

### Community 93 - "gender.ts"
Cohesion: 0.12
Nodes (22): pageStatesGender(), isPathAllowed(), isUrlAllowed(), longestMatch(), patternToRegex(), RobotsRules, COMPILED, compileWordTerm() (+14 more)

### Community 94 - "field-mining/route.ts"
Cohesion: 0.12
Nodes (32): dynamic, GET(), brandFoldOf(), chainGender(), combinedStyles(), dictionaryGroup(), foldOf(), importerRead() (+24 more)

### Community 95 - "restyle/route.ts"
Cohesion: 0.22
Nodes (16): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, OutfitRow, POST() (+8 more)

### Community 96 - "product-images.ts"
Cohesion: 0.15
Nodes (22): Security, POST(), isFetchableUrl(), isOwnStoragePublicUrl(), assertPublicUrl(), ipv4Value(), ipv6Groups(), isBlockedDirectHost() (+14 more)

### Community 97 - "browse/page.tsx"
Cohesion: 0.20
Nodes (15): BrowsePage(), canonicalFor(), firstScreen(), generateMetadata(), PIECE_FILTERS, Props, readCatalog, singleValues() (+7 more)

### Community 98 - "recategorize/route.ts"
Cohesion: 0.18
Nodes (16): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, parseScope(), POST() (+8 more)

### Community 99 - "settings/page.tsx"
Cohesion: 0.04
Nodes (67): AdminAuditPage(), apply(), applyAll(), applyOne(), claimBody(), dismiss(), restore(), APPLIABLE (+59 more)

### Community 100 - "catalogue-check/page.tsx"
Cohesion: 0.05
Nodes (57): BrandNote, CatalogueCheckPage(), decide(), fieldList(), post(), run(), saveSettings(), undoRun() (+49 more)

### Community 101 - "fx.ts"
Cohesion: 0.25
Nodes (11): CODES, GET(), pick(), cheapestOffer(), Converted, fallback(), FALLBACK_RATES, fetchRates() (+3 more)

### Community 102 - "snapshot.js"
Cohesion: 0.13
Nodes (21): absolute(), balancedObject(), collectBrandText(), collectBreadcrumbs(), collectColorCandidates(), collectDescription(), collectImages(), collectSpecs() (+13 more)

### Community 103 - "categories/route.ts"
Cohesion: 0.16
Nodes (25): Claim, DELETE(), dynamic, POST(), readClaim(), tableMissing(), cleanLabel(), DELETE() (+17 more)

### Community 104 - "parser/types.ts"
Cohesion: 0.09
Nodes (38): 8. AI в парсере, 4. AI fallback — stores with no structured data, Storage & schema, ConfigState, aiExtract(), AiExtractResult, AiFields, asStringArray() (+30 more)

### Community 105 - "normalizeStyleKeywords"
Cohesion: 0.14
Nodes (24): POST(), pick(), POST(), GET(), POST(), handleApproveLook(), openSubmission(), commitDetails() (+16 more)

### Community 106 - "cookie/page.tsx"
Cohesion: 0.05
Nodes (43): ContactsContent(), DICT, Row(), ContactsPage(), metadata, CookieDoc(), CookiePage(), metadata (+35 more)

### Community 107 - "app/sitemap.ts"
Cohesion: 0.13
Nodes (22): BlogPage(), metadata, revalidate, BrandsPage(), letterOf(), metadata, revalidate, latest() (+14 more)

### Community 108 - "sampleBackgroundColor"
Cohesion: 0.22
Nodes (9): agreedBackground(), baseColourOfPixel(), decodeForSampling(), garmentColoursFromRaw(), patchStats(), sampleBackgroundColor(), sampleCornersFromRaw(), sampleGarmentColours() (+1 more)

### Community 109 - "api/products/[id]/route.ts"
Cohesion: 0.15
Nodes (23): BulkBody, dynamic, GENDERS, PATCH(), Row, uniqueNumbers(), uniqueStrings(), DELETE() (+15 more)

### Community 110 - "build.mjs"
Cohesion: 0.08
Nodes (28): cards, chip(), cols, days, detail, esc(), FIELDS, gantt (+20 more)

### Community 111 - "AIStylistShowcase.tsx"
Cohesion: 0.12
Nodes (26): AboutPage(), AIStylistShowcaseProps, BuyRow(), ChatPreview(), DICT, FeaturedProduct(), FEATURES, Intro() (+18 more)

### Community 112 - "HeroSection.tsx"
Cohesion: 0.26
Nodes (9): DICT, HeroSection(), EtherealShadow(), EtherealShadowProps, CrossfadeText(), GooeyText(), GooeyTextProps, joinClasses() (+1 more)

### Community 113 - "share/route.ts"
Cohesion: 0.18
Nodes (18): asHttpUrl(), asTrimmedString(), dropUntrustedPiecePhotos(), isMissingColumnError(), mintLookId(), POST(), insertSnapshot(), RawPiece (+10 more)

### Community 114 - "Claude Code Instructions"
Cohesion: 0.18
Nodes (10): Claude Code Instructions, graphify, Ветки и PR (Давид 06.12), Дизайн — читать перед любой правкой UI, Макеты — команда смотрит и голосует (Давид 06.12), Менеджер и исполнители (Давид 06.12), Миграции базы — применяются сами при деплое, Новая документация — `docs/wiki/` (Давид 06.12) (+2 more)

### Community 115 - "LikesProvider"
Cohesion: 0.39
Nodes (7): keysFrom(), LikesProvider(), forgetSeen(), initSeen(), seenStorageKey(), toggleOutfitLike(), toggleProductLike()

### Community 116 - "i18n-check.mjs"
Cohesion: 0.12
Nodes (14): args, dictKeys(), en, extra, files, I18N, missing, require (+6 more)

### Community 117 - "migrate.mjs"
Cohesion: 0.19
Nodes (11): BASE, DIR, finish(), log(), main(), reason(), recordRun(), rest() (+3 more)

### Community 118 - "supabase.ts"
Cohesion: 0.06
Nodes (39): buildEmbedText(), GET(), POST(), ProductRow, dynamic, GENDERS, EventRow, GET() (+31 more)

### Community 119 - "runPage"
Cohesion: 0.23
Nodes (20): awaitPick(), begin(), collect(), failedUnseen(), failureCap(), fetchText(), finish(), halt() (+12 more)

### Community 120 - "templates/route.ts"
Cohesion: 0.52
Nodes (6): DELETE(), EmailTemplate, GET(), loadTemplates(), POST(), saveTemplates()

### Community 121 - "isAlreadyMirrored"
Cohesion: 0.60
Nodes (5): pooledByHost(), sweep(), urlToSample(), isAlreadyMirrored(), worker()

### Community 122 - "fetchForSampling"
Cohesion: 0.67
Nodes (3): fetchForSampling(), isPermanentFailure(), thumbnailUrl()

### Community 123 - "Миграция GOO Fashion на отдельный сервер — рабочая версия runbook"
Cohesion: 0.21
Nodes (6): 2. Найденное попутно, к миграции не относится, 3. Пересчёт: какой сервер нужен, 5. Что делает David руками, 6. Решения за CEO, 7. Итоговый чеклист, Миграция GOO Fashion на отдельный сервер — рабочая версия runbook

### Community 124 - "collect/route.ts"
Cohesion: 0.07
Nodes (51): Unsaved columns — `droppedColumnsWarning`, aiModel(), chooseCategories(), choosePieces(), failed(), maxDuration, NoChoice, POST() (+43 more)

### Community 125 - "catalogue-labels.ts"
Cohesion: 0.26
Nodes (9): brandTokens(), colourNoise(), GENDER_NOISE, makeKeyBuilders(), garmentNoise(), genderNoise(), SIZE_NOISE, words() (+1 more)

### Community 127 - "duplicates/route.ts"
Cohesion: 0.07
Nodes (44): COLUMN_SETS, dismiss(), add(), DISMISS_FIELDS, DismissKind, dynamic, GET(), group() (+36 more)

### Community 128 - "AuthForm.tsx"
Cohesion: 0.12
Nodes (19): 8. Тёмная тема, Правило, LoginPage(), metadata, metadata, RegisterPage(), AuthForm(), ELEMENTS (+11 more)

### Community 129 - "AdminCategoriesPage"
Cohesion: 0.17
Nodes (18): AdminCategoriesPage(), addGroup(), addSub(), deleteGroup(), deleteSub(), groupItems(), moveSub(), patch() (+10 more)

### Community 132 - "import/page.tsx"
Cohesion: 0.09
Nodes (22): capitalize(), CATEGORIES, CSVImportPage(), applyMerchantFilter(), checkCatalogue(), fade(), imageCount(), issueText() (+14 more)

### Community 133 - "ai.ts"
Cohesion: 0.11
Nodes (23): TreeResponse, CategoryGroup, BRAND_SCHEMA, BRAND_SYSTEM_PROMPT, BrandCallResult, BrandEntry, BrandMerge, checkProductsWithModel() (+15 more)

### Community 135 - "Project Manager"
Cohesion: 0.11
Nodes (17): 1. Listen and clarify, 2. Suggest improvements right away, 3. Roadmap and tasks, 4. A mockup and a description for every new feature, 5. After the "yes" — the work, Checks are your job, not the owner's, Design system, Discussion chats (+9 more)

### Community 136 - "outfit-landing.ts"
Cohesion: 0.23
Nodes (13): generateMetadata(), load, OutfitStylePage(), Props, revalidate, clipText(), LANDING_MIN_PRODUCTS, allOutfitLandings() (+5 more)

### Community 137 - "zip.ts"
Cohesion: 0.23
Nodes (12): centralHeader(), crc32(), CRC_TABLE, dosDateTime(), endOfCentralDirectory(), EntryMeta, localHeader(), MAX_ZIP_BYTES (+4 more)

### Community 138 - "rate-limit.ts"
Cohesion: 0.29
Nodes (10): 4.1 AI-образы: `src/lib/server/ai-outfits/`, 4. Генерация изображения образа: `/api/generate-outfit`, checkAnonDailyLimit(), checkNamedRateLimit(), checkRateLimit(), clientIp(), namedLimiters, NamedRateLimit (+2 more)

### Community 140 - "app/layout.tsx"
Cohesion: 0.09
Nodes (29): interTight, metadata, poppins, RootLayout(), viewport, PostHogTracker(), CookieConsentBanner(), choose() (+21 more)

### Community 142 - "Здоровье сервисов и «Needs attention»"
Cohesion: 0.09
Nodes (18): Где лежит, Здоровье сервисов и «Needs attention», Как проверить, Как работает, Переменные окружения, Плановые задачи, Подводные камни, Таблицы (+10 more)

### Community 144 - "5. Компоненты — канонические рецепты"
Cohesion: 0.15
Nodes (13): 5.10 Пустое состояние, 5.11 Бейдж, 5.12 Чего канонического рецепта НЕТ, 5.1 Карточка товара — `ProductCard`, 5.2 Карточка образа — `OutfitCard`, 5.3 Кнопки, 5.4 Поле ввода, 5.5 Модалка (+5 more)

### Community 145 - "HomeFullPageScroll.tsx"
Cohesion: 0.46
Nodes (7): classifyWheel(), easeInOutCubic(), HomeFullPageScroll(), isModalOpen(), isTypingTarget(), navHeight(), visibleSections()

### Community 147 - "requireAdmin"
Cohesion: 0.07
Nodes (55): AuditRow, GET(), DELETE(), POST(), slug(), GET(), POST(), STEPS (+47 more)

### Community 148 - "look/[id]/page.tsx"
Cohesion: 0.10
Nodes (30): dynamic, generateMetadata(), lookHeading(), Props, ResolvedLook, resolveLook(), SharedLookPage(), SLOT_PRIORITY (+22 more)

### Community 150 - "app/page.tsx"
Cohesion: 0.09
Nodes (35): getData(), HomePage(), Kicker(), metadata, revalidate, SectionH2(), AIStylistShowcase(), FeaturedProductShowcase() (+27 more)

### Community 151 - "12. Мобильная версия сайта (вариант Б)"
Cohesion: 0.14
Nodes (14): 12.10 Чип и сегментированный контрол, 12.11 Строки и группы, 12.12 Пустое состояние и ошибка, 12.14 Остальные элементы, 12.1 Правила, 12.2 Глубина и токены, 12.3 Шапка-капсула, 12.4 Нижнее меню-капсула (+6 more)

### Community 153 - "7. Движение и анимация"
Cohesion: 0.22
Nodes (9): 7. Движение и анимация, Framer-motion: появление карточек, prefers-reduced-motion и другие системные настройки, Длительности, Классы `.animate-*` из `globals.css`, Кнопка «в понравившееся» по наведению, Кривые: токены в CSS, старый канон в JS, Оверлеи: `.ov-*` и `useOverlayPresence` (+1 more)

### Community 154 - "retailers/page.tsx"
Cohesion: 0.06
Nodes (42): AdminBrandsPage(), failure(), handleAdd(), handleDelete(), handleLogoRemove(), handleLogoUpload(), pickLogo(), rowItems() (+34 more)

### Community 155 - "_view.tsx"
Cohesion: 0.22
Nodes (7): Layout(), metadata, ListView, ListViewContext, ListViewMemory(), Memory, SortColumn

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
Cohesion: 0.25
Nodes (8): Goo Collect — расширение Chrome, Если что-то пошло не так, Как собрать весь магазин, Как собрать магазин, Настройки в popup, Почему так медленно, Установка (один раз), Что расширение может и чего не может

### Community 160 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, i18n:check, lint, migrate, start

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
Nodes (17): 1. Collecting with the browser extension, 2. Universal extractor, 3. Normalizer, 5. Photos live on our storage, Colour, Files, Gallery harvesting, Pace and stopping (+9 more)

### Community 169 - "Roadmap"
Cohesion: 0.29
Nodes (6): A task, Roadmap, Rules, Statuses, The owner's page, The "Waiting on the owner" card

### Community 170 - "site-screens/setup.sh"
Cohesion: 0.40
Nodes (4): ADMIN_SCREENS_DIR, ADMIN_SCREENS_PORT, NEXT_PUBLIC_POSTHOG_KEY, setup.sh script

### Community 172 - "Checks"
Cohesion: 0.33
Nodes (5): Checks, How to check, The live product, What to check, What to suggest setting up

### Community 173 - "0002. Почта остаётся на Resend"
Cohesion: 0.33
Nodes (5): 0002. Почта остаётся на Resend, Варианты, Контекст, Последствия, Решение

### Community 174 - "variant-group.ts"
Cohesion: 0.18
Nodes (14): 6. Importing, After the import: the AI check, CSV import (`/goo-studio/import`), Re-import: `replace` vs `refresh`, What an import writes — `importParsedProduct`, joinColourGroup(), Row, toCard() (+6 more)

### Community 175 - "looks/image/route.ts"
Cohesion: 0.43
Nodes (6): allowedHosts(), dynamic, filenameFor(), GET(), isAllowed(), runtime

### Community 176 - "Дизайн-система Goo Fashion"
Cohesion: 0.12
Nodes (15): 10. Чеклист для нового элемента, 1. Токены — единственный источник цвета, 2. Типографика, 4. Радиусы, границы, поверхности, 6. Кнопки: особый случай, Базовый текст, Дизайн-система Goo Fashion, Жёсткое правило цвета (+7 more)

### Community 178 - "request.ts"
Cohesion: 0.17
Nodes (12): StylistIntent, augmentQuery(), CandidateParams, candidateParams(), ftsText(), LOOK_CATEGORIES, LOOK_INTENT_STEMS, OCCASION_STEMS (+4 more)

### Community 179 - "billing-alerts.ts"
Cohesion: 0.36
Nodes (6): AlertChannel, alertRecipients(), BILLING, esc(), render(), sendAdminAlert()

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

### Community 186 - "logBillingEvent"
Cohesion: 0.20
Nodes (14): POST(), dynamic, GET(), maxDuration, GET(), POST(), applyInvoicePaid(), reconcilePendingInvoices() (+6 more)

### Community 187 - "Ревью GOO с командой — 5 декабря 2026"
Cohesion: 0.14
Nodes (13): 10. Техдокументация, 11. Партнёрские ссылки, 1. Поиск Google (Search Console, последние 28 дней), 2. Каталог: как вещи попадают на сайт, 3. Пользователи и воронка, 4. Рассылка (Давид обсудил с Веней), 5. Статьи и контент, 6. Интерфейс (+5 more)

### Community 188 - "BrowseClient.tsx"
Cohesion: 0.06
Nodes (61): ActiveChip(), BrowseClient(), CatalogEmpty(), Catalogue(), clearAll(), end(), hold(), release() (+53 more)

### Community 189 - "0004. Работа идёт через менеджера"
Cohesion: 0.40
Nodes (4): 0004. Работа идёт через менеджера, Контекст, Последствия, Решение

### Community 190 - "profile/page.tsx"
Cohesion: 0.06
Nodes (31): AccountTab(), ALL_FEATURES, BODY_TYPES, BodyType, BUDGET_OPTIONS, COLOR_PALETTE, formatDate(), LANGUAGE_LABEL (+23 more)

### Community 191 - "3.2 Что происходит при запросе `POST /api/stylist/chat`"
Cohesion: 0.25
Nodes (7): 3.2 Что происходит при запросе `POST /api/stylist/chat`, 5. Промпты в админке: `/goo-studio/prompts`, buildPersonalizationBlock(), buildSystemPrompt(), detectLanguage(), extractJsonBlock(), recoverSuggestions()

### Community 193 - "bridge.js"
Cohesion: 0.70
Nodes (4): ask(), onWorkerMessage(), retire(), tell()

### Community 194 - "0003. Статьи первые 2 месяца проверяет человек"
Cohesion: 0.50
Nodes (3): 0003. Статьи первые 2 месяца проверяет человек, Последствия, Решение

### Community 195 - "1. Что выяснилось до начала работ"
Cohesion: 0.20
Nodes (10): 1.1. Сайт действительно живёт на старом сервере, не на Vercel **[проверено]**, 1.2. GOO Fashion работает на self-hosted Supabase — он переезжает вместе с ним **[проверено]**, 1.3. У приложения нет собственной базы **[проверено]**, 1.4. Приложению не нужен persistent volume **[проверено]**, 1.5. Что именно приложение берёт от Supabase **[проверено]**, 1.6. Ссылки на картинки хранятся в базе абсолютными — домен менять нельзя **[проверено]**, 1.7. Объём данных **[проверено, кроме размера тома]**, 1.8. Остальное окружение — внешние сервисы, переносить нечего **[проверено]** (+2 more)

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
Cohesion: 0.02
Nodes (34): nextConfig, next, POST(), dynamic, runtime, metadata, metadata, metadata (+26 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1885 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Navigation.tsx`, `chat/route.ts`, `mono-subscriptions.ts`, `package.json`, `import/page.tsx`, `products/[id]/page.tsx`, `retailer-domains.ts`, `AuthForm.tsx`, `outfit-landing.ts`, `useT`, `MyLooksPanel.tsx`, `admin-auth.ts`, `app/layout.tsx`, `parser/page.tsx`, `Badge`, `PageHeader`, `requireAdmin`, `subscriptions.ts`, `locale-context.tsx`, `look/[id]/page.tsx`, `app/page.tsx`, `Product`, `catalogue-check/store.ts`, `_view.tsx`, `pageMetadata`, `AnalyticsTracker.tsx`, `dependencies`, `csv-import/route.ts`, `react`, `schema-check.ts`, `plans.ts`, `product-bg-color/route.ts`, `label-audit/route.ts`, `plans/page.tsx`, `looks/image/route.ts`, `btn`, `export-images/route.ts`, `analytics/route.ts`, `seo.ts`, `report/page.tsx`, `logBillingEvent`, `profile/page.tsx`, `db.ts`, `JournalFeed.tsx`, `email/route.ts`, `billing-test/route.ts`, `monobank.ts`, `ProductClient.tsx`, `catalogue-check/route.ts`, `prompt-defaults.ts`, `blog/[slug]/page.tsx`, `lib/types.ts`, `getOpenAIKey`, `outfit/[id]/page.tsx`, `run.ts`, `field-mining/route.ts`, `restyle/route.ts`, `browse/page.tsx`, `recategorize/route.ts`, `settings/page.tsx`, `catalogue-check/page.tsx`, `fx.ts`, `categories/route.ts`, `normalizeStyleKeywords`, `cookie/page.tsx`, `app/sitemap.ts`, `api/products/[id]/route.ts`, `AIStylistShowcase.tsx`, `HeroSection.tsx`, `share/route.ts`, `supabase.ts`, `templates/route.ts`, `isAlreadyMirrored`, `collect/route.ts`, `duplicates/route.ts`?**
  _High betweenness centrality (0.242) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `requireAdmin()` (e.g. with `3.2 Что происходит при запросе `POST /api/stylist/chat`` and `Переменные`) actually correct?**
  _`requireAdmin()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Navigation.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10629251700680271 - nodes in this community are weakly interconnected._
- **Why does `1. Collecting with the browser extension` connect `Universal Product Parser` to `product-fields.ts`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `logAdminAction()` (e.g. with `4. Журнал действий (Activity)` and `6. Для разработчика`) actually correct?**
  _`logAdminAction()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `chat/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10873440285204991 - nodes in this community are weakly interconnected._