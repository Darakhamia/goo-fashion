# Graph Report - goo-fashion  (2026-12-06)

## Corpus Check
- 549 files · ~662,050 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .ttf 3, (none) 2, .example 1)

## Summary
- 5156 nodes · 13809 edges · 189 communities (174 shown, 15 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 243 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ddcf5a43`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Navigation.tsx
- chat/route.ts
- mono-subscriptions.ts
- package.json
- builder/page.tsx
- products/[id]/page.tsx
- csv-import/route.ts
- quality-import.js
- gallery.ts
- useT
- product-fields.ts
- admin-auth.ts
- model.ts
- outfits/page.tsx
- audit/page.tsx
- extract.ts
- Badge
- piece-name.ts
- collect/page.tsx
- subscriptions.ts
- StylistDrawer.tsx
- locale-context.tsx
- Product
- users/page.tsx
- csv-import.ts
- getOpenAIKey
- compilerOptions
- AnalyticsTracker.tsx
- landing.ts
- en.ts
- cookie/page.tsx
- admin/stats/route.ts
- admin-screens/shoot.js
- config/route.ts
- refund/page.tsx
- runSite
- products/page.tsx
- terms/page.tsx
- catalog-pages.js
- ContactsContent.tsx
- plans.ts
- product-bg-color/route.ts
- catalogue-profile.ts
- label-audit/route.ts
- activity/layout.tsx
- plans/page.tsx
- fields.ts
- bg-color.ts
- Goo Studio — руководство по админке
- btn
- export-images/route.ts
- copy.ts
- AdminProductsPage
- analytics/route.ts
- seo.ts
- looksLikeProductPath
- card-image.ts
- cookie/page.tsx
- embeddings.ts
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
- billing-test/route.ts
- manifest.json
- intent.ts
- 3. Сетка, отступы, контейнеры
- monobank.ts
- lib/types.ts
- site.js
- isAlreadyMirrored
- card-export.ts
- prompt-defaults.ts
- clerk-stub.tsx
- dependencies
- system-health.ts
- extractProduct
- write-copy.ts
- import-product.ts
- 3. Разделы
- 5. Типовые сценарии
- postcss.config.mjs
- background.js
- data-content.js
- outfit/[id]/page.tsx
- ops.js
- ai-outfits/store.ts
- garments.ts
- field-mining/route.ts
- restyle/route.ts
- fetch.ts
- browse/page.tsx
- recategorize/route.ts
- react
- catalogue-check/page.tsx
- fx.ts
- snapshot.js
- logAdminAction
- parser/types.ts
- normalizeStyleKeywords
- privacy/page.tsx
- catalogue-check/store.ts
- health/route.ts
- duplicates/route.ts
- goo2-roadmap/build.mjs
- ConditionalSiteLayout.tsx
- HeroSection.tsx
- share/route.ts
- Claude Code Instructions
- proxy.ts
- i18n-check.mjs
- migrate.mjs
- product-images.ts
- runPage
- category-tree.ts
- analytics/layout.tsx
- blog/layout.tsx
- rule-choice.ts
- catalogue-labels.ts
- AIStylistShowcase.tsx
- duplicates.ts
- AuthForm.tsx
- categories/page.tsx
- categories/layout.tsx
- parser/layout.tsx
- import/page.tsx
- ai.ts
- schema-check.ts
- zip.ts
- rate-limit.ts
- shopify.ts
- app/layout.tsx
- email/page.tsx
- 5. Компоненты — канонические рецепты
- HomeFullPageScroll.tsx
- SeenStore
- requireAdmin
- .claude/CLAUDE.md
- HowItWorksSection.tsx
- 12. Мобильная версия сайта (вариант Б)
- 7. Движение и анимация
- retailers/page.tsx
- popup.js
- Goo Collect — расширение Chrome
- scripts
- Setup checklist
- walkListing
- replicate-ai.ts
- migration-smoke.sh
- Universal Product Parser
- site-screens/setup.sh
- variant-group.ts
- looks/image/route.ts
- Дизайн-система Goo Fashion
- request.ts
- collect/route.ts
- products/page.tsx
- report/page.tsx
- logBillingEvent
- Ревью GOO с командой — 5 декабря 2026
- BrowseClient.tsx
- profile/page.tsx
- AI в GOO: архитектура
- opengraph-image.tsx
- bridge.js
- 1. Что выяснилось до начала работ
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
- loadContext

## God Nodes (most connected - your core abstractions)
1. `next` - 204 edges
2. `requireAdmin()` - 167 edges
3. `react` - 144 edges
4. `useT()` - 120 edges
5. `logAdminAction()` - 82 edges
6. `supabase` - 80 edges
7. `btn()` - 75 edges
8. `isSupabaseConfigured` - 64 edges
9. `useFormat()` - 59 edges
10. `AdminOutfitsPage()` - 58 edges

## Surprising Connections (you probably didn't know these)
- `Структура` --references--> `useDict()`  [INFERRED]
  README.md → src/lib/context/locale-context.tsx
- `1. Поиск Google (Search Console, последние 28 дней)` --references--> `Product`  [INFERRED]
  docs/TEAM_REVIEW_2026-12-05.md → src/lib/types.ts
- `Storage & schema` --references--> `ParserAiSettings`  [INFERRED]
  PARSER.md → src/lib/server/parser/types.ts
- `10. Чеклист для нового элемента` --references--> `useOverlayPresence()`  [INFERRED]
  DESIGN_SYSTEM.md → src/lib/hooks/useOverlayPresence.ts
- `3.4 Защита от инъекций в промпт` --references--> `sanitizeForPrompt()`  [INFERRED]
  AI_ARCHITECTURE.md → src/app/api/stylist/chat/route.ts

## Import Cycles
- None detected.

## Communities (189 total, 15 thin omitted)

### Community 0 - "Navigation.tsx"
Cohesion: 0.13
Nodes (29): 12.13 Заметки, CartPage(), allowPopupsHint(), BagCheckout(), BagEmpty(), BagRow(), CartRow(), CartRowProps (+21 more)

### Community 1 - "chat/route.ts"
Cohesion: 0.11
Nodes (33): BrowseContext, buildBrowseContext(), buildFocusContext(), buildShopperBlock(), CATEGORY_HINTS, CATEGORY_STEMS, CORE_LOOK_CATEGORIES, detectCategories() (+25 more)

### Community 2 - "mono-subscriptions.ts"
Cohesion: 0.11
Nodes (36): dynamic, GET(), maxDuration, dynamic, POST(), POST(), GET(), coercePlan() (+28 more)

### Community 3 - "package.json"
Cohesion: 0.10
Nodes (25): eslintConfig, devDependencies, eslint@^9, eslint-config-next@16.1.6, tailwindcss@^4, @tailwindcss/postcss@^4, @types/node@^20, @types/react@^19 (+17 more)

### Community 4 - "builder/page.tsx"
Cohesion: 0.04
Nodes (72): Оверлеи: `.ov-*` и `useOverlayPresence`, framer-motion, BuilderPage(), confirmSave(), downloadPhoto(), generateOutfit(), handleMobileSave(), persistLook() (+64 more)

### Community 5 - "products/[id]/page.tsx"
Cohesion: 0.04
Nodes (59): Availability, AVAILABILITY_LABEL, AVAILABILITY_OPTIONS, categoryPath(), DEFAULT_COLOR_GROUPS, defaultForm, deriveColors(), emptyRetailer() (+51 more)

### Community 6 - "csv-import/route.ts"
Cohesion: 0.11
Nodes (36): dynamic, POST(), StoredRetailer, DELETE(), discoverDomains(), ruleFor(), DiscoveredDomain, dynamic (+28 more)

### Community 7 - "quality-import.js"
Cohesion: 0.06
Nodes (39): applied, AUDIT, auditOpen, auditSuspects, AW_ID, buildCsv(), byName(), card() (+31 more)

### Community 8 - "gallery.ts"
Cohesion: 0.15
Nodes (27): CLOUDINARY_DOMAINS, CloudinaryPhoto, cloudinaryPhoto(), collectCandidates(), commonPrefixLength(), dedupePhotos(), describesMany(), DESCRIBING_WORDS (+19 more)

### Community 9 - "useT"
Cohesion: 0.06
Nodes (65): BrowserPie(), CountriesChart(), COUNTRY_NAMES, countryFlag(), countryLabel(), DEVICE_LABEL, DevicePie(), EventsBarChart() (+57 more)

### Community 10 - "product-fields.ts"
Cohesion: 0.06
Nodes (52): chooseColour(), COLOUR_ORIGINS, ColourCandidate, isNotAColour(), key(), namesColour(), STATING, withoutSizes() (+44 more)

### Community 11 - "admin-auth.ts"
Cohesion: 0.11
Nodes (27): AuditRow, GET(), GET(), dynamic, maxDuration, POST(), runMigrations(), GET() (+19 more)

### Community 12 - "model.ts"
Cohesion: 0.15
Nodes (19): base, catalogue, expect(), fakeModel(), G(), groups, id(), main() (+11 more)

### Community 13 - "outfits/page.tsx"
Cohesion: 0.04
Nodes (65): 9. goo-studio (админка), Глубина и цвет (Р15, Р16), Мобильная версия админки, Оболочка (Р17, GS4-2), Правила для нового элемента в админке, Статусы, баннеры и тосты — как в коде сейчас, Тема админки, Типографика: один уровень капса (Р4) (+57 more)

### Community 14 - "audit/page.tsx"
Cohesion: 0.19
Nodes (18): AdminAuditPage(), apply(), applyAll(), applyOne(), claimBody(), dismiss(), restore(), APPLIABLE (+10 more)

### Community 15 - "extract.ts"
Cohesion: 0.09
Nodes (50): asString(), brandName(), breadcrumbsFromJsonLd(), codesFromNode(), read(), COLOR_MARKUP, colorFromNode(), dedupeRaw() (+42 more)

### Community 16 - "Badge"
Cohesion: 0.05
Nodes (53): AdminDashboardPage(), growth(), notes(), ATTENTION_ACTION, AttentionItem, AttentionKey, attentionRow(), Count (+45 more)

### Community 17 - "piece-name.ts"
Cohesion: 0.09
Nodes (42): buildCatalogueIndex(), CataloguePiece, GENERIC_SEGMENTS, isCode(), LinksOnlyOrder, orderForLinksOnly(), Piece, readPage() (+34 more)

### Community 18 - "collect/page.tsx"
Cohesion: 0.13
Nodes (19): T, CollectPage(), chooseMode(), onMessage(), detailLine(), ExtMessage, fill(), LinkSearch (+11 more)

### Community 19 - "subscriptions.ts"
Cohesion: 0.19
Nodes (24): dynamic, GET(), maxDuration, BILLING_CCY, periodAmountMinor(), periodEnd(), chargeWallet(), activateSubscription() (+16 more)

### Community 20 - "StylistDrawer.tsx"
Cohesion: 0.11
Nodes (27): ChatSession, applyGesture(), BrowseContext, buildLookUrl(), CATEGORY_TO_SLOT, ChatMessage, clampRect(), cleanReplyText() (+19 more)

### Community 21 - "locale-context.tsx"
Cohesion: 0.12
Nodes (25): AboutPage(), DICT, LanguageSwitch(), OPTIONS, DICT, Footer(), FooterLink, footerLinks() (+17 more)

### Community 22 - "Product"
Cohesion: 0.07
Nodes (60): OutfitFormState, ProductFormState, LookDetails, brandKey(), buildCandidates(), Candidate, CandidatePool, GenerationBrief (+52 more)

### Community 23 - "users/page.tsx"
Cohesion: 0.09
Nodes (43): AdminUsersPage(), banOne(), bulkBan(), bulkDelete(), bulkSetPlan(), handleDelete(), patchUser(), refresh() (+35 more)

### Community 24 - "csv-import.ts"
Cohesion: 0.17
Nodes (20): handleFile(), baseKeyOf(), boostAwinkImageUrl(), buildImportGroups(), collectImages(), colorKeyOf(), CSVImportGroup, IMPORT_BATCH_GROUPS (+12 more)

### Community 25 - "getOpenAIKey"
Cohesion: 0.12
Nodes (34): dynamic, GET(), maxDuration, message(), POST(), SCOPES, estimateCostUsd(), fingerprint() (+26 more)

### Community 26 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 27 - "AnalyticsTracker.tsx"
Cohesion: 0.25
Nodes (14): AnalyticsTracker(), Metric, reportVital(), beacon(), detectBrowser(), detectDevice(), detectOS(), getCountryCode() (+6 more)

### Community 28 - "landing.ts"
Cohesion: 0.05
Nodes (83): metadata, BrandsPage(), letterOf(), metadata, revalidate, BrandPage(), generateMetadata(), load (+75 more)

### Community 29 - "en.ts"
Cohesion: 0.06
Nodes (40): en, Key, Message, ru, activityEn, activityRu, analyticsEn, analyticsRu (+32 more)

### Community 30 - "cookie/page.tsx"
Cohesion: 0.16
Nodes (9): CookieDoc(), CookiePage(), metadata, SECTIONS, STRINGS_EN, CookieStrings, SECTIONS_UK, STRINGS_UK (+1 more)

### Community 31 - "admin/stats/route.ts"
Cohesion: 0.10
Nodes (29): CATALOGUE_ACTIONS, CatalogueRead, Count, countOf(), CustomersRead, dynamic, GET(), growth() (+21 more)

### Community 32 - "admin-screens/shoot.js"
Cohesion: 0.06
Nodes (25): all, args, AXE_RULES, BASE_PAGES, { chromium }, FIX, fs, list (+17 more)

### Community 33 - "config/route.ts"
Cohesion: 0.24
Nodes (14): buildState(), GET(), POST(), sanitizeAiSettings(), sanitizeSiteConfigs(), DEFAULT_SITE_CONFIGS, getSiteConfigs(), readSetting() (+6 more)

### Community 34 - "refund/page.tsx"
Cohesion: 0.19
Nodes (8): metadata, RefundDoc(), RefundPage(), SECTIONS, STRINGS_EN, RefundStrings, SECTIONS_UK, STRINGS_UK

### Community 35 - "runSite"
Cohesion: 0.18
Nodes (15): applyPick(), cancelPick(), commonLocale(), endSite(), hostOf(), keepSite(), lastRun(), limitNote() (+7 more)

### Community 36 - "products/page.tsx"
Cohesion: 0.04
Nodes (63): Общие компоненты и рецепты (GS4-3), ACTION_TONE, actionLabel(), ACTIONS, actKey(), AdminActivityPage(), AdminOption, AuditEntry (+55 more)

### Community 37 - "terms/page.tsx"
Cohesion: 0.21
Nodes (9): metadata, SECTIONS, STRINGS_EN, TermsDoc(), TermsPage(), SECTIONS_UK, STRINGS_UK, TermsStrings (+1 more)

### Community 38 - "catalog-pages.js"
Cohesion: 0.06
Nodes (36): brands, IMG(), now, AI_PIECES, AI_RUN, aiOutfits, brandNames, brands (+28 more)

### Community 39 - "ContactsContent.tsx"
Cohesion: 0.24
Nodes (10): ContactsContent(), DICT, Row(), ContactsPage(), metadata, OPERATOR, OPERATOR_EMAIL, OPERATOR_IBAN (+2 more)

### Community 40 - "plans.ts"
Cohesion: 0.10
Nodes (28): POST(), Check(), DICT, PaidPlan, Price, SubscribeInner(), SubscribePage(), Props (+20 more)

### Community 41 - "product-bg-color/route.ts"
Cohesion: 0.14
Nodes (17): asMissingColumn(), dynamic, Failed, GET(), Job, maxDuration, Measured, NotMigrated (+9 more)

### Community 42 - "catalogue-profile.ts"
Cohesion: 0.09
Nodes (31): brandOnlyStyles(), storeOnlyStyles(), add(), BRAND_GENDER_MIN, BRAND_MIN_PIECES, BRAND_STYLE_SHARE, brandKey(), buildCatalogueProfile() (+23 more)

### Community 43 - "label-audit/route.ts"
Cohesion: 0.14
Nodes (23): claimKey(), dynamic, GET(), loadDismissed(), ruleEvidence(), Suspect, LabelledProduct, DraftProduct (+15 more)

### Community 44 - "activity/layout.tsx"
Cohesion: 0.12
Nodes (4): metadata, metadata, metadata, metadata

### Community 45 - "plans/page.tsx"
Cohesion: 0.19
Nodes (13): Cell, Check(), ComparisonRow, Cross(), DICT, FaqItem(), PaidPlan, PlanPrice (+5 more)

### Community 46 - "fields.ts"
Cohesion: 0.12
Nodes (24): 8.1 AI-проверка каталога: `src/lib/server/catalogue-check/`, CHECK_COLUMNS, CheckRow, compact(), Confidence, first(), FixField, GENDERS (+16 more)

### Community 47 - "bg-color.ts"
Cohesion: 0.07
Nodes (34): agreedBackground(), AGREEMENT_MAX, baseColourOfPixel(), BgColorResult, CornerSample, DECODE_MAX_SIDE, DecodedImage, decodeForSampling() (+26 more)

### Community 48 - "Goo Studio — руководство по админке"
Cohesion: 0.17
Nodes (13): 1. Доступ, 2. Оболочка: меню, тема, телефон, 4. Журнал действий (Activity), 6. Для разработчика, `GET /api/admin/me`, Goo Studio — руководство по админке, Коротко, Кто может войти (+5 more)

### Community 49 - "btn"
Cohesion: 0.11
Nodes (33): Card, Colourway, ColourwayCard(), DuplicatesPage(), cardLine(), dismiss(), line(), dismissColours() (+25 more)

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
Cohesion: 0.05
Nodes (59): BlogPostPage(), formatDate(), generateMetadata(), Props, revalidate, generateMetadata(), loadProduct, ProductDetailPage() (+51 more)

### Community 55 - "looksLikeProductPath"
Cohesion: 0.29
Nodes (9): endsInStyleCode(), isStyleCode(), looksLikeProductCode(), looksLikeProductPath(), looksLikeProductSlug(), botCheckIn(), describesProduct(), notAProductPage() (+1 more)

### Community 56 - "card-image.ts"
Cohesion: 0.15
Nodes (22): baselineIn(), boxColor(), cardHeight(), clamp(), ensureFonts(), escapeXml(), fitOf(), fitText() (+14 more)

### Community 57 - "cookie/page.tsx"
Cohesion: 0.18
Nodes (14): PostHogTracker(), CookieConsentBanner(), choose(), DICT, POSTHOG_ENABLED, CookieSettings(), select(), DICT (+6 more)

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
Nodes (23): CatalogueIndex, isNonProductPath(), canonical(), childrenFromIndex(), CollectionPlan, CollectionPlanInput, FetchedSitemap, hostOf() (+15 more)

### Community 62 - "audit.py"
Cohesion: 0.06
Nodes (15): load_font_bytes(), main(), render(), _detect_bbox(), normalize(), Result, analyze(), fetch() (+7 more)

### Community 63 - "look/[id]/page.tsx"
Cohesion: 0.11
Nodes (23): dynamic, generateMetadata(), lookHeading(), Props, ResolvedLook, resolveLook(), SharedLookPage(), SLOT_PRIORITY (+15 more)

### Community 64 - "Billing — monobank (Plata by mono)"
Cohesion: 0.12
Nodes (17): Admin actions that touch billing, Alerts, Billing — monobank (Plata by mono), `billing-renew` — daily, `billing-sync` — hourly, Changing a plan (`/goo-studio/users`), Deleting a user (`/goo-studio/users`), Files (+9 more)

### Community 65 - "db.ts"
Cohesion: 0.05
Nodes (68): Запуск, Имена, Как устроено, Ограничения, Стенд снимков публичного сайта, GET(), blogPosts, asExtraStores() (+60 more)

### Community 66 - "JournalFeed.tsx"
Cohesion: 0.18
Nodes (12): BlogPage(), metadata, revalidate, chipCls(), formatDate(), JournalFeed(), noopSubscribe(), noUrlFilter() (+4 more)

### Community 67 - "4. Этапы"
Cohesion: 0.15
Nodes (13): 4. Этапы, План отката, Этап 0 — стабилизация старого сервера (делать первым), Этап 10 — уборка старого сервера, Этап 1 — инвентаризация **[нужен доступ к серверу]**, Этап 2 — заказ сервера, Этап 3 — приватная сеть, Этап 4 — базовая настройка нового сервера (+5 more)

### Community 68 - "email/route.ts"
Cohesion: 0.42
Nodes (8): GET(), listAllUsers(), maxDuration, planOf(), POST(), resolveRecipients(), sleep(), buildPlainText()

### Community 69 - "billing-test/route.ts"
Cohesion: 0.17
Nodes (17): describe(), GET(), PaidPlanId, POST(), realPlanRunning(), POST(), planPriceMinor(), SITE_URL (+9 more)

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
Cohesion: 0.09
Nodes (20): signature, API_BASE, call(), ChargeWalletParams, ChargeWalletResult, CreateInvoiceParams, CreateInvoiceResult, createSubscription() (+12 more)

### Community 74 - "lib/types.ts"
Cohesion: 0.06
Nodes (52): BrowseInitial, shopTheLook(), CatalogCardImages(), SavedInner(), SavedOutfitCard(), handleAddToBag(), SavedPage(), View (+44 more)

### Community 75 - "site.js"
Cohesion: 0.15
Nodes (26): chooseCategories(), localeOf(), categoryAddress(), categoryCandidates(), categoryName(), cleanLabel(), cleanTrail(), folderName() (+18 more)

### Community 76 - "isAlreadyMirrored"
Cohesion: 0.38
Nodes (6): pooledByHost(), sweep(), urlToSample(), isAlreadyMirrored(), mirrorProductImages(), worker()

### Community 77 - "card-export.ts"
Cohesion: 0.12
Nodes (21): Selection, applyCrop(), CardJob, CardResult, createHostGate(), formatBytes(), hostOf(), isOwnHost() (+13 more)

### Community 78 - "prompt-defaults.ts"
Cohesion: 0.08
Nodes (35): openai, POST(), fetchPageText(), POST(), BLOG_CATEGORIES, BLOG_CATEGORY_NAMES, BlogCategory, BlogCategoryGroup (+27 more)

### Community 79 - "clerk-stub.tsx"
Cohesion: 0.14
Nodes (3): useAuth(), useClerk(), user

### Community 80 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, @clerk/nextjs@^6.39.0, framer-motion@^12.38.0, next@16.1.6, openai@^6.25.0, posthog-js@^1.384.1, react@19.2.3, react-dom@19.2.3 (+19 more)

### Community 81 - "system-health.ts"
Cohesion: 0.15
Nodes (19): CRON_FIX, AttentionInput, AttentionItem, AttentionKey, pingMonobank(), bearerProbe(), CRON_STALE_HOURS, cronCheck() (+11 more)

### Community 82 - "extractProduct"
Cohesion: 0.11
Nodes (21): allMeta(), applyRule(), colorFromHtml(), decodeEntities(), extractProduct(), ownPhoto(), ruleVal(), fromHeading() (+13 more)

### Community 83 - "write-copy.ts"
Cohesion: 0.18
Nodes (14): POST(), POST(), getProductsByIds(), genderOfPieces(), CheckedCopy, loadPendingLook(), PendingRow, redrawPendingLook() (+6 more)

### Community 84 - "import-product.ts"
Cohesion: 0.07
Nodes (55): mergeCardsPatch(), positive(), brandKey(), CATEGORIES, colorGroupIdsFor(), COLUMN_MIGRATION, escapeLike(), FILL_ONLY_COLUMNS (+47 more)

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
Cohesion: 0.05
Nodes (68): generateMetadata(), loadOutfit, OutfitDetailPage(), Props, revalidate, OutfitStylePage(), DICT, EASE (+60 more)

### Community 91 - "ops.js"
Cohesion: 0.08
Nodes (25): ADMINS, avatar(), billingTest, billingTestRunning, customers, emailStatus, ENTRIES, iso() (+17 more)

### Community 92 - "ai-outfits/store.ts"
Cohesion: 0.17
Nodes (20): formOptions(), GET(), POST(), GET(), getAllColorGroups(), readAllProducts(), legacySeason(), MAX_OUTFITS (+12 more)

### Community 93 - "garments.ts"
Cohesion: 0.06
Nodes (54): matchSubcategoryLabel(), hasWord(), wordForms(), CSVMappedRow, absoluteUrl(), hostOf(), normalizeCurrency(), normalizeExtract() (+46 more)

### Community 94 - "field-mining/route.ts"
Cohesion: 0.10
Nodes (35): dynamic, GET(), brandFoldOf(), chainGender(), combinedStyles(), dictionaryGroup(), foldOf(), importerRead() (+27 more)

### Community 95 - "restyle/route.ts"
Cohesion: 0.22
Nodes (16): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, OutfitRow, POST() (+8 more)

### Community 96 - "fetch.ts"
Cohesion: 0.31
Nodes (10): Security, isFetchableUrl(), assertPublicUrl(), ipv4Value(), ipv6Groups(), isBlockedDirectHost(), isBlockedIPv4(), isBlockedIPv6() (+2 more)

### Community 97 - "browse/page.tsx"
Cohesion: 0.09
Nodes (40): BrowsePage(), firstScreen(), generateMetadata(), PIECE_FILTERS, Props, readCatalog, singleValues(), generateMetadata() (+32 more)

### Community 98 - "recategorize/route.ts"
Cohesion: 0.18
Nodes (16): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, parseScope(), POST() (+8 more)

### Community 99 - "react"
Cohesion: 0.03
Nodes (78): react, SectionHeader(), AiTab(), CATEGORIES, EXAMPLE, Field(), GENDERS, Header() (+70 more)

### Community 100 - "catalogue-check/page.tsx"
Cohesion: 0.04
Nodes (69): BrandNote, CatalogueCheckPage(), decide(), fieldList(), post(), run(), saveSettings(), undoRun() (+61 more)

### Community 101 - "fx.ts"
Cohesion: 0.20
Nodes (15): 2. Universal extractor, Gallery harvesting, CODES, GET(), pick(), Converted, fallback(), FALLBACK_RATES (+7 more)

### Community 102 - "snapshot.js"
Cohesion: 0.13
Nodes (21): absolute(), balancedObject(), collectBrandText(), collectBreadcrumbs(), collectColorCandidates(), collectDescription(), collectImages(), collectSpecs() (+13 more)

### Community 103 - "logAdminAction"
Cohesion: 0.18
Nodes (23): Claim, DELETE(), dynamic, POST(), readClaim(), tableMissing(), cleanLabel(), DELETE() (+15 more)

### Community 104 - "parser/types.ts"
Cohesion: 0.13
Nodes (26): 8. AI в парсере, 4. AI fallback — stores with no structured data, ConfigState, aiExtract(), AiExtractResult, AiFields, asStringArray(), asTrimmedString() (+18 more)

### Community 105 - "normalizeStyleKeywords"
Cohesion: 0.09
Nodes (32): POST(), pick(), POST(), GET(), POST(), filtersFromParams(), handleApproveLook(), openSubmission() (+24 more)

### Community 106 - "privacy/page.tsx"
Cohesion: 0.14
Nodes (8): metadata, PrivacyDoc(), PrivacyPage(), SECTIONS, STRINGS_EN, PrivacyStrings, SECTIONS_UK, STRINGS_UK

### Community 107 - "catalogue-check/store.ts"
Cohesion: 0.07
Nodes (33): isCheckModel(), afterKey(), autoRunId(), BatchOutcome, CAPPED, checkCollectedProducts(), checkColumns, CheckMode (+25 more)

### Community 109 - "duplicates/route.ts"
Cohesion: 0.08
Nodes (40): COLUMN_SETS, dismiss(), add(), DISMISS_FIELDS, DismissKind, dynamic, GET(), group() (+32 more)

### Community 110 - "goo2-roadmap/build.mjs"
Cohesion: 0.09
Nodes (28): arg, cards, chip(), cols, days, detail, esc(), FIELDS (+20 more)

### Community 111 - "ConditionalSiteLayout.tsx"
Cohesion: 0.46
Nodes (7): ConditionalSiteLayout(), ConditionalSiteLayoutProps, SiteLayout(), StylistDrawer, hasBuyBar(), MobileBottomNav(), StylistProvider()

### Community 112 - "HeroSection.tsx"
Cohesion: 0.26
Nodes (9): DICT, HeroSection(), EtherealShadow(), EtherealShadowProps, CrossfadeText(), GooeyText(), GooeyTextProps, joinClasses() (+1 more)

### Community 113 - "share/route.ts"
Cohesion: 0.18
Nodes (18): asHttpUrl(), asTrimmedString(), dropUntrustedPiecePhotos(), isMissingColumnError(), mintLookId(), POST(), insertSnapshot(), RawPiece (+10 more)

### Community 114 - "Claude Code Instructions"
Cohesion: 0.25
Nodes (7): Branch Policy, Claude Code Instructions, graphify, Дизайн — читать перед любой правкой UI, Документация, Миграции базы — применяются сами при деплое, Текущий план — GOO 2.0 (решение CEO 2026-12-06)

### Community 115 - "proxy.ts"
Cohesion: 0.60
Nodes (4): clerk, config, isProtectedRoute, proxy()

### Community 116 - "i18n-check.mjs"
Cohesion: 0.12
Nodes (14): args, dictKeys(), en, extra, files, I18N, missing, require (+6 more)

### Community 117 - "migrate.mjs"
Cohesion: 0.19
Nodes (11): BASE, DIR, finish(), log(), main(), reason(), recordRun(), rest() (+3 more)

### Community 118 - "product-images.ts"
Cohesion: 0.27
Nodes (11): POST(), MAX_PRODUCT_IMAGES, assertFetchable(), ensureProductImagesBucket(), extFor(), fetchImageBuffer(), isOwnStorageOrigin(), mirrorImageUrl() (+3 more)

### Community 119 - "runPage"
Cohesion: 0.23
Nodes (20): awaitPick(), begin(), collect(), failedUnseen(), failureCap(), fetchText(), finish(), halt() (+12 more)

### Community 120 - "category-tree.ts"
Cohesion: 0.11
Nodes (25): dynamic, GENDERS, POST(), dynamic, model(), POST(), GET(), BulkBody (+17 more)

### Community 124 - "rule-choice.ts"
Cohesion: 0.10
Nodes (35): aiModel(), chooseCategories(), choosePieces(), failed(), spent(), storeOf(), addUsage(), CHECK_MODELS (+27 more)

### Community 125 - "catalogue-labels.ts"
Cohesion: 0.23
Nodes (11): brandTokens(), colourNoise(), GENDER_NOISE, loadLabelledProducts(), makeKeyBuilders(), garmentNoise(), genderNoise(), parseEmbedding() (+3 more)

### Community 126 - "AIStylistShowcase.tsx"
Cohesion: 0.09
Nodes (34): getData(), HomePage(), Kicker(), metadata, revalidate, SectionH2(), AIStylistShowcase(), AIStylistShowcaseProps (+26 more)

### Community 127 - "duplicates.ts"
Cohesion: 0.10
Nodes (36): hostOf(), loadBrandEntries(), CatalogueRow, ColourwayProposal, ColourwayRow, DbRow, DuplicateGroup, DuplicateReason (+28 more)

### Community 128 - "AuthForm.tsx"
Cohesion: 0.12
Nodes (19): 8. Тёмная тема, Правило, LoginPage(), metadata, metadata, RegisterPage(), AuthForm(), ELEMENTS (+11 more)

### Community 129 - "categories/page.tsx"
Cohesion: 0.21
Nodes (15): AdminCategoriesPage(), addGroup(), addSub(), deleteGroup(), deleteSub(), groupItems(), moveSub(), patch() (+7 more)

### Community 132 - "import/page.tsx"
Cohesion: 0.09
Nodes (21): capitalize(), CATEGORIES, CSVImportPage(), applyMerchantFilter(), checkCatalogue(), fade(), imageCount(), issueText() (+13 more)

### Community 133 - "ai.ts"
Cohesion: 0.10
Nodes (24): TreeResponse, CategoryGroup, BRAND_SCHEMA, BRAND_SYSTEM_PROMPT, BrandCallResult, BrandEntry, BrandMerge, checkProductsWithModel() (+16 more)

### Community 135 - "schema-check.ts"
Cohesion: 0.15
Nodes (15): dynamic, GET(), OPTIONAL_COLUMNS, byRunOrder(), Check, CHECKS, checkSchema(), DeployMigrations (+7 more)

### Community 137 - "zip.ts"
Cohesion: 0.23
Nodes (12): centralHeader(), crc32(), CRC_TABLE, dosDateTime(), endOfCentralDirectory(), EntryMeta, localHeader(), MAX_ZIP_BYTES (+4 more)

### Community 138 - "rate-limit.ts"
Cohesion: 0.27
Nodes (11): escapeHtml(), POST(), StructuredResult, checkAnonDailyLimit(), checkNamedRateLimit(), checkRateLimit(), clientIp(), namedLimiters (+3 more)

### Community 139 - "shopify.ts"
Cohesion: 0.26
Nodes (11): isObj(), isShopifyProduct(), mergeShopifyIntoRaw(), optionValues(), priceRange(), rawFromShopifyProduct(), ShopifyImage, ShopifyOption (+3 more)

### Community 140 - "app/layout.tsx"
Cohesion: 0.10
Nodes (23): interTight, metadata, poppins, RootLayout(), viewport, BugButtonInner(), BugReportButton(), readStoredFlag() (+15 more)

### Community 143 - "email/page.tsx"
Cohesion: 0.12
Nodes (18): AdminEmailPage(), handleSend(), sendEmail(), Audience, AUDIENCE_OPTIONS, FORMAT_HELP, Msg, SendResult (+10 more)

### Community 144 - "5. Компоненты — канонические рецепты"
Cohesion: 0.15
Nodes (13): 5.10 Пустое состояние, 5.11 Бейдж, 5.12 Чего канонического рецепта НЕТ, 5.1 Карточка товара — `ProductCard`, 5.2 Карточка образа — `OutfitCard`, 5.3 Кнопки, 5.4 Поле ввода, 5.5 Модалка (+5 more)

### Community 145 - "HomeFullPageScroll.tsx"
Cohesion: 0.46
Nodes (7): classifyWheel(), easeInOutCubic(), HomeFullPageScroll(), isModalOpen(), isTypingTarget(), navHeight(), visibleSections()

### Community 147 - "requireAdmin"
Cohesion: 0.06
Nodes (59): DELETE(), POST(), slug(), DELETE(), EmailTemplate, GET(), loadTemplates(), POST() (+51 more)

### Community 150 - "HowItWorksSection.tsx"
Cohesion: 0.17
Nodes (18): BuildScene(), buildSteps(), CartMark(), ChooseScene(), HandCursor(), HeartButton(), HowItWorksSection(), PCard() (+10 more)

### Community 151 - "12. Мобильная версия сайта (вариант Б)"
Cohesion: 0.14
Nodes (14): 12.10 Чип и сегментированный контрол, 12.11 Строки и группы, 12.12 Пустое состояние и ошибка, 12.14 Остальные элементы, 12.1 Правила, 12.2 Глубина и токены, 12.3 Шапка-капсула, 12.4 Нижнее меню-капсула (+6 more)

### Community 153 - "7. Движение и анимация"
Cohesion: 0.25
Nodes (8): 7. Движение и анимация, Framer-motion: появление карточек, prefers-reduced-motion и другие системные настройки, Длительности, Классы `.animate-*` из `globals.css`, Кнопка «в понравившееся» по наведению, Кривые: токены в CSS, старый канон в JS, Отклик на нажатие

### Community 154 - "retailers/page.tsx"
Cohesion: 0.14
Nodes (18): DiscoveredDomain, domainKey(), EMPTY_DRAFT, Favicon(), FaviconTile(), GENDER_OPTIONS, GENDER_SHORT, OfficialBadge() (+10 more)

### Community 158 - "popup.js"
Cohesion: 0.09
Nodes (51): buildTree(), CHEVRON, drawTree(), el, ensureCollectTab(), finishRender(), FOLDER_OPEN, FOLDER_SHUT (+43 more)

### Community 159 - "Goo Collect — расширение Chrome"
Cohesion: 0.25
Nodes (8): Goo Collect — расширение Chrome, Если что-то пошло не так, Как собрать весь магазин, Как собрать магазин, Настройки в popup, Почему так медленно, Установка (один раз), Что расширение может и чего не может

### Community 160 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, i18n:check, lint, migrate, start

### Community 162 - "Setup checklist"
Cohesion: 0.33
Nodes (6): 1. monobank business cabinet, 2. Database, 3. Env vars in Coolify (see `.env.example`), 4. Scheduled Tasks in Coolify, 5. Check, Setup checklist

### Community 164 - "walkListing"
Cohesion: 0.17
Nodes (15): pagePath(), politePause(), walkListing(), attr(), listingStep(), longestMatch(), PAGE_KEYS, patternToRegex() (+7 more)

### Community 165 - "replicate-ai.ts"
Cohesion: 0.19
Nodes (10): 3.2 Что происходит при запросе `POST /api/stylist/chat`, detectLanguage(), extractJsonBlock(), recoverSuggestions(), chatCompletion(), ChatTurn, client(), flattenPrompt() (+2 more)

### Community 167 - "migration-smoke.sh"
Cohesion: 0.54
Nodes (7): bad(), c(), code_of(), host_of(), info(), pass(), migration-smoke.sh script

### Community 168 - "Universal Product Parser"
Cohesion: 0.12
Nodes (17): 1. Collecting with the browser extension, 3. Normalizer, 5. Photos live on our storage, Colour, Files, How it is wired, Pace and stopping, Shopify JSON (+9 more)

### Community 170 - "site-screens/setup.sh"
Cohesion: 0.40
Nodes (4): ADMIN_SCREENS_DIR, ADMIN_SCREENS_PORT, NEXT_PUBLIC_POSTHOG_KEY, setup.sh script

### Community 174 - "variant-group.ts"
Cohesion: 0.15
Nodes (18): 6. Importing, After the import: the AI check, CSV import (`/goo-studio/import`), Re-import: `replace` vs `refresh`, What an import writes — `importParsedProduct`, joinColourGroup(), Row, toCard() (+10 more)

### Community 175 - "looks/image/route.ts"
Cohesion: 0.43
Nodes (6): allowedHosts(), dynamic, filenameFor(), GET(), isAllowed(), runtime

### Community 176 - "Дизайн-система Goo Fashion"
Cohesion: 0.13
Nodes (15): 10. Чеклист для нового элемента, 1. Токены — единственный источник цвета, 2. Типографика, 4. Радиусы, границы, поверхности, 6. Кнопки: особый случай, Базовый текст, Дизайн-система Goo Fashion, Жёсткое правило цвета (+7 more)

### Community 178 - "request.ts"
Cohesion: 0.17
Nodes (12): StylistIntent, augmentQuery(), CandidateParams, candidateParams(), ftsText(), LOOK_CATEGORIES, LOOK_INTENT_STEMS, OCCASION_STEMS (+4 more)

### Community 179 - "collect/route.ts"
Cohesion: 0.15
Nodes (22): Unsaved columns — `droppedColumnsWarning`, importGroup(), isHttpUrl(), knownLinks(), LinkAnswer, LinkRow, maxDuration, Outcome (+14 more)

### Community 180 - "products/page.tsx"
Cohesion: 0.06
Nodes (47): react-dom, Brand, initials(), LoadError, LogoTile(), BucketPicker(), Counts, CustomBucketNote() (+39 more)

### Community 183 - "report/page.tsx"
Cohesion: 0.12
Nodes (13): 11. Найденные расхождения, High, Low, Medium, Новые расхождения (сверка 2026-09-26), PRIORITIES, PRIORITY_BADGE, REPORTERS (+5 more)

### Community 186 - "logBillingEvent"
Cohesion: 0.20
Nodes (14): POST(), GET(), POST(), alertRecipients(), esc(), render(), sendBillingAlert(), applyInvoicePaid() (+6 more)

### Community 187 - "Ревью GOO с командой — 5 декабря 2026"
Cohesion: 0.14
Nodes (13): 10. Техдокументация, 11. Партнёрские ссылки, 1. Поиск Google (Search Console, последние 28 дней), 2. Каталог: как вещи попадают на сайт, 3. Пользователи и воронка, 4. Рассылка (Давид обсудил с Веней), 5. Статьи и контент, 6. Интерфейс (+5 more)

### Community 188 - "BrowseClient.tsx"
Cohesion: 0.08
Nodes (46): ActiveChip(), BrowseClient(), CatalogEmpty(), Catalogue(), clearAll(), end(), hold(), release() (+38 more)

### Community 190 - "profile/page.tsx"
Cohesion: 0.07
Nodes (26): AccountTab(), ALL_FEATURES, BillingStatus, BODY_TYPES, BodyType, BUDGET_OPTIONS, COLOR_PALETTE, formatDate() (+18 more)

### Community 191 - "AI в GOO: архитектура"
Cohesion: 0.12
Nodes (18): 10. Известные расхождения, 11. Таблицы и хранилища, 1. Карта AI-функций, 2. Ключи и переменные окружения, 4.1 AI-образы: `src/lib/server/ai-outfits/`, 4. Генерация изображения образа: `/api/generate-outfit`, 5. Промпты в админке: `/goo-studio/prompts`, 6. Генерация постов блога: `/api/admin/generate-post` (+10 more)

### Community 192 - "opengraph-image.tsx"
Cohesion: 0.33
Nodes (4): alt, contentType, runtime, size

### Community 193 - "bridge.js"
Cohesion: 0.70
Nodes (4): ask(), onWorkerMessage(), retire(), tell()

### Community 195 - "1. Что выяснилось до начала работ"
Cohesion: 0.12
Nodes (16): 1.1. Сайт действительно живёт на старом сервере, не на Vercel **[проверено]**, 1.2. GOO Fashion работает на self-hosted Supabase — он переезжает вместе с ним **[проверено]**, 1.3. У приложения нет собственной базы **[проверено]**, 1.4. Приложению не нужен persistent volume **[проверено]**, 1.5. Что именно приложение берёт от Supabase **[проверено]**, 1.6. Ссылки на картинки хранятся в базе абсолютными — домен менять нельзя **[проверено]**, 1.7. Объём данных **[проверено, кроме размера тома]**, 1.8. Остальное окружение — внешние сервисы, переносить нечего **[проверено]** (+8 more)

### Community 197 - "Этап 1. Уборка и фундамент"
Cohesion: 0.17
Nodes (12): G2-05 · Техдокументация: уборка, G2-06 · Техдокументация: новые страницы, G2-07 · Админка: удалить Quality audit, AI check и старые парсеры, G2-08 · Админка: Prompts в Settings, Brands встроить, Settings почистить, G2-09 · Админка: подписки в Users, раздел «Финансы», G2-10 · Duplicates: пользуются или удалить, G2-11 · Категории: подсветить товары без подкатегории, G2-12 · Удалить старые статьи (+4 more)

### Community 200 - "Этап 3. Рост трафика"
Cohesion: 0.18
Nodes (11): G2-16 · Отчёт по странам и запросам, G2-27 · Отдельные страницы под каждую функцию, G2-28 · Журнал: новый дизайн, G2-29 · Статьи на автомате, минимум 5 в месяц, G2-30 · Автопостинг статей в соцсети, G2-31 · Товарные карточки Google вверху выдачи, G2-32 · Языки: отдельные адреса и выбор по IP, G2-33 · Персональные письма «ты смотрел — посмотри ещё» (+3 more)

### Community 202 - "Стенд скриншотов админки"
Cohesion: 0.33
Nodes (5): Добавить страницу или состояние, Запуск, Имена страниц, Как устроено, Стенд скриншотов админки

### Community 203 - "next"
Cohesion: 0.04
Nodes (35): nextConfig, @clerk/nextjs, next, buildEmbedText(), GET(), POST(), ProductRow, FILE_EXT (+27 more)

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
Cohesion: 0.33
Nodes (5): Ждёт решения Давида, Как работаем, Календарь, Предложения менеджера, Роадмап GOO 2.0 — большое обновление

### Community 222 - "Этап 0. Срочно — чиним сломанное"
Cohesion: 0.40
Nodes (5): G2-01 · Почта снова уходит: новый ключ Resend, G2-02 · «Needs attention» показывает настоящие поломки, G2-03 · Почему тормозит и падает база, G2-04 · Товары на русском при английском сайте, Этап 0. Срочно — чиним сломанное

### Community 231 - "loadContext"
Cohesion: 0.67
Nodes (4): loadContext(), better(), rank(), isNotABrand()

## Knowledge Gaps
- **4 isolated node(s):** `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY`, `RFC-5987`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1775 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Navigation.tsx`, `chat/route.ts`, `mono-subscriptions.ts`, `package.json`, `builder/page.tsx`, `products/[id]/page.tsx`, `csv-import/route.ts`, `useT`, `admin-auth.ts`, `outfits/page.tsx`, `audit/page.tsx`, `Badge`, `collect/page.tsx`, `subscriptions.ts`, `StylistDrawer.tsx`, `locale-context.tsx`, `getOpenAIKey`, `AnalyticsTracker.tsx`, `landing.ts`, `cookie/page.tsx`, `admin/stats/route.ts`, `config/route.ts`, `refund/page.tsx`, `terms/page.tsx`, `ContactsContent.tsx`, `plans.ts`, `product-bg-color/route.ts`, `label-audit/route.ts`, `activity/layout.tsx`, `plans/page.tsx`, `btn`, `export-images/route.ts`, `analytics/route.ts`, `seo.ts`, `cookie/page.tsx`, `look/[id]/page.tsx`, `db.ts`, `JournalFeed.tsx`, `email/route.ts`, `billing-test/route.ts`, `lib/types.ts`, `isAlreadyMirrored`, `prompt-defaults.ts`, `dependencies`, `write-copy.ts`, `outfit/[id]/page.tsx`, `ai-outfits/store.ts`, `field-mining/route.ts`, `restyle/route.ts`, `browse/page.tsx`, `recategorize/route.ts`, `react`, `catalogue-check/page.tsx`, `fx.ts`, `logAdminAction`, `normalizeStyleKeywords`, `privacy/page.tsx`, `health/route.ts`, `duplicates/route.ts`, `ConditionalSiteLayout.tsx`, `HeroSection.tsx`, `share/route.ts`, `proxy.ts`, `category-tree.ts`, `analytics/layout.tsx`, `blog/layout.tsx`, `AIStylistShowcase.tsx`, `AuthForm.tsx`, `categories/layout.tsx`, `parser/layout.tsx`, `import/page.tsx`, `schema-check.ts`, `rate-limit.ts`, `app/layout.tsx`, `requireAdmin`, `HowItWorksSection.tsx`, `looks/image/route.ts`, `collect/route.ts`, `products/page.tsx`, `report/page.tsx`, `logBillingEvent`, `profile/page.tsx`, `opengraph-image.tsx`?**
  _High betweenness centrality (0.228) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `requireAdmin()` (e.g. with `3.2 Что происходит при запросе `POST /api/stylist/chat`` and `Переменные`) actually correct?**
  _`requireAdmin()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Navigation.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12955465587044535 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Navigation.tsx`, `AuthForm.tsx`, `categories/layout.tsx`, `package.json`, `builder/page.tsx`, `import/page.tsx`, `parser/layout.tsx`, `products/[id]/page.tsx`, `useT`, `app/layout.tsx`, `outfits/page.tsx`, `audit/page.tsx`, `email/page.tsx`, `Badge`, `HomeFullPageScroll.tsx`, `collect/page.tsx`, `StylistDrawer.tsx`, `locale-context.tsx`, `HowItWorksSection.tsx`, `users/page.tsx`, `retailers/page.tsx`, `AnalyticsTracker.tsx`, `landing.ts`, `cookie/page.tsx`, `products/page.tsx`, `plans.ts`, `activity/layout.tsx`, `plans/page.tsx`, `btn`, `products/page.tsx`, `seo.ts`, `report/page.tsx`, `cookie/page.tsx`, `BrowseClient.tsx`, `profile/page.tsx`, `look/[id]/page.tsx`, `JournalFeed.tsx`, `lib/types.ts`, `next`, `clerk-stub.tsx`, `dependencies`, `outfit/[id]/page.tsx`, `browse/page.tsx`, `catalogue-check/page.tsx`, `ConditionalSiteLayout.tsx`, `HeroSection.tsx`, `analytics/layout.tsx`, `blog/layout.tsx`, `AIStylistShowcase.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `logAdminAction()` (e.g. with `4. Журнал действий (Activity)` and `6. Для разработчика`) actually correct?**
  _`logAdminAction()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `chat/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10873440285204991 - nodes in this community are weakly interconnected._