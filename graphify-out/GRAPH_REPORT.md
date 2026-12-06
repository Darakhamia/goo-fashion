# Graph Report - goo-fashion  (2026-12-06)

## Corpus Check
- 549 files · ~634,813 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .ttf 3, (none) 2, .example 1)

## Summary
- 4966 nodes · 12847 edges · 202 communities (192 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 234 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `17230188`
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
- recipes.ts
- parser/page.tsx
- Toast.tsx
- getOpenAIKey
- extract.ts
- btn
- piece-name.ts
- Gender
- subscriptions.ts
- StylistDrawer.tsx
- locale-context.tsx
- write-copy.ts
- users/page.tsx
- model.ts
- garments.ts
- compilerOptions
- AnalyticsTracker.tsx
- pageMetadata
- en.ts
- collect/page.tsx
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
- admin-screens/shoot.js
- look/[id]/page.tsx
- plans/page.tsx
- subscribe/page.tsx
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
- catalogue-labels.ts
- ci.yml
- Goo Fashion
- plan-collection.ts
- audit.py
- currency-context.tsx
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
- run.ts
- clerk-stub.tsx
- product/[id]/page.tsx
- _view.tsx
- IMG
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
- gender.ts
- field-suggestions.ts
- restyle/route.ts
- fetch.ts
- pageMetadata
- ContactsContent.tsx
- settings/page.tsx
- AdminShell.tsx
- fx.ts
- snapshot.js
- categories/route.ts
- parser/types.ts
- normalizeStyleKeywords
- privacy/page.tsx
- app/sitemap.ts
- health/route.ts
- duplicates/route.ts
- build.mjs
- ConditionalSiteLayout.tsx
- HeroSection.tsx
- share/route.ts
- Claude Code Instructions
- HomeFullPageScroll.tsx
- i18n-check.mjs
- migrate.mjs
- product-images.ts
- runPage
- Setup checklist
- LikesProvider
- opengraph-image.tsx
- CartProvider
- collect/route.ts
- brand-styles.ts
- AIStylistShowcase.tsx
- duplicates.ts
- AuthForm.tsx
- categories/page.tsx
- health/route.ts
- settings/layout.tsx
- BugReportButton.tsx
- normalize.ts
- eslint.config.mjs
- Project Manager
- outfit-landing.ts
- zip.ts
- rate-limit.ts
- proxy.ts
- app/layout.tsx
- catalogue-match.ts
- Сбор товаров: расширение и парсер
- 5. Компоненты — канонические рецепты
- SeenStore
- requireAdmin
- .claude/CLAUDE.md
- HowItWorksSection.tsx
- 12. Мобильная версия сайта (вариант Б)
- migrations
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
- request.ts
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
3. `react` - 137 edges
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
- `Языки (GS4-8)` --references--> `useT()`  [INFERRED]
  DESIGN_SYSTEM.md → src/app/goo-studio/_i18n/index.ts
- `Новые расхождения (сверка 2026-09-26)` --references--> `useToast()`  [INFERRED]
  DESIGN_SYSTEM.md → src/components/admin/Toast.tsx
- `Which anchors count as products` --references--> `extractProductLinks()`  [INFERRED]
  PARSER.md → src/lib/server/parser/extract.ts
- `1. Поиск Google (Search Console, последние 28 дней)` --references--> `Product`  [INFERRED]
  docs/TEAM_REVIEW_2026-12-05.md → src/lib/types.ts

## Import Cycles
- None detected.

## Communities (202 total, 10 thin omitted)

### Community 0 - "Navigation.tsx"
Cohesion: 0.14
Nodes (31): 12.13 Заметки, CartPage(), allowPopupsHint(), BagCheckout(), BagEmpty(), BagRow(), CartRow(), CartRowProps (+23 more)

### Community 1 - "chat/route.ts"
Cohesion: 0.10
Nodes (36): 10. Известные расхождения, BrowseContext, buildBrowseContext(), buildCatalogBlock(), buildFocusContext(), buildOutfitContext(), buildShopperBlock(), CATEGORY_HINTS (+28 more)

### Community 2 - "mono-subscriptions.ts"
Cohesion: 0.12
Nodes (36): dynamic, POST(), alertRecipients(), esc(), render(), sendBillingAlert(), db(), endRenewal() (+28 more)

### Community 3 - "package.json"
Cohesion: 0.13
Nodes (20): devDependencies, tailwindcss@^4, @tailwindcss/postcss@^4, @types/node@^20, @types/react@^19, @types/react-dom@^19, @types/sanitize-html@^2.16.1, typescript@^5 (+12 more)

### Community 4 - "MyLooksPanel.tsx"
Cohesion: 0.06
Nodes (55): framer-motion, generateOutfit(), persistLook(), SavedInner(), SavedOutfitCard(), SavedPage(), View, BagIcon() (+47 more)

### Community 5 - "products/[id]/page.tsx"
Cohesion: 0.06
Nodes (50): Availability, AVAILABILITY_LABEL, AVAILABILITY_OPTIONS, categoryPath(), DEFAULT_COLOR_GROUPS, defaultForm, deriveColors(), emptyRetailer() (+42 more)

### Community 6 - "retailer-domains.ts"
Cohesion: 0.07
Nodes (52): dynamic, POST(), StoredRetailer, DELETE(), discoverDomains(), ruleFor(), DiscoveredDomain, dynamic (+44 more)

### Community 7 - "quality-import.js"
Cohesion: 0.17
Nodes (16): byName(), card(), COLLECT_ITEMS, collectUrl(), colourways, cw(), DUPES, dupGroup (+8 more)

### Community 8 - "gallery.ts"
Cohesion: 0.15
Nodes (27): CLOUDINARY_DOMAINS, CloudinaryPhoto, cloudinaryPhoto(), collectCandidates(), commonPrefixLength(), dedupePhotos(), describesMany(), DESCRIBING_WORDS (+19 more)

### Community 9 - "useT"
Cohesion: 0.06
Nodes (67): BrowserPie(), CountriesChart(), COUNTRY_NAMES, countryFlag(), countryLabel(), DEVICE_LABEL, DevicePie(), EventsBarChart() (+59 more)

### Community 10 - "product-fields.ts"
Cohesion: 0.05
Nodes (51): How it is wired, chooseColour(), COLOUR_ORIGINS, ColourCandidate, isNotAColour(), key(), namesColour(), STATING (+43 more)

### Community 11 - "recipes.ts"
Cohesion: 0.07
Nodes (28): AdminEmailPage(), handleSend(), sendEmail(), Audience, AUDIENCE_OPTIONS, FORMAT_HELP, Msg, SendResult (+20 more)

### Community 12 - "parser/page.tsx"
Cohesion: 0.08
Nodes (23): AiTab(), CATEGORIES, EXAMPLE, Field(), GENDERS, ParserPage(), RecipesTab(), RULE_FIELDS (+15 more)

### Community 13 - "Toast.tsx"
Cohesion: 0.17
Nodes (13): filenameFrom(), Kind, Notify, saveCards(), Saved, useDownloadCards(), useNotify(), DOT (+5 more)

### Community 14 - "getOpenAIKey"
Cohesion: 0.12
Nodes (23): 2. Ключи и переменные окружения, 4.1 AI-образы: `src/lib/server/ai-outfits/`, 4. Генерация изображения образа: `/api/generate-outfit`, Ключ OpenAI: `getOpenAIKey()`, Переменные, POST(), POST(), POST() (+15 more)

### Community 15 - "extract.ts"
Cohesion: 0.06
Nodes (66): allMeta(), applyRule(), asString(), brandName(), breadcrumbsFromJsonLd(), codesFromNode(), read(), COLOR_MARKUP (+58 more)

### Community 16 - "btn"
Cohesion: 0.06
Nodes (44): AdminDashboardPage(), growth(), notes(), ATTENTION_ACTION, AttentionItem, AttentionKey, attentionRow(), Count (+36 more)

### Community 17 - "piece-name.ts"
Cohesion: 0.10
Nodes (39): addsNothing(), BRAND_LINES, categoriesAgree(), codeKind(), colourPhrases(), ColourRelation, colourRelation(), differentGarments() (+31 more)

### Community 18 - "Gender"
Cohesion: 0.10
Nodes (21): suggestCopy(), OutfitFormState, ProductFormState, StylePreferences, GenderPicker(), LookDetails, LookDetailsFields(), suggestCopy() (+13 more)

### Community 19 - "subscriptions.ts"
Cohesion: 0.19
Nodes (24): dynamic, GET(), maxDuration, BILLING_CCY, periodAmountMinor(), periodEnd(), chargeWallet(), listWalletCards() (+16 more)

### Community 20 - "StylistDrawer.tsx"
Cohesion: 0.11
Nodes (29): ChatSession, applyGesture(), BrowseContext, buildLookUrl(), CATEGORY_TO_SLOT, ChatMessage, clampRect(), cleanReplyText() (+21 more)

### Community 21 - "locale-context.tsx"
Cohesion: 0.16
Nodes (15): AboutPage(), DICT, OPTIONS, listeners, LocaleContext, LocaleContextValue, LocaleProvider(), readLocale() (+7 more)

### Community 22 - "write-copy.ts"
Cohesion: 0.10
Nodes (37): brandKey(), buildCandidates(), Candidate, CandidatePool, GenerationBrief, NEUTRAL_NAMES, shuffled(), SLOT_SHOWN (+29 more)

### Community 23 - "users/page.tsx"
Cohesion: 0.09
Nodes (43): Format, AdminUsersPage(), banOne(), bulkBan(), bulkDelete(), bulkSetPlan(), handleDelete(), patchUser() (+35 more)

### Community 24 - "model.ts"
Cohesion: 0.12
Nodes (22): base, catalogue, expect(), fakeModel(), G(), groups, id(), main() (+14 more)

### Community 25 - "garments.ts"
Cohesion: 0.12
Nodes (22): 3. Normalizer, Colour, COMPILED, CompiledTerm, compileWordTerm(), GARMENT_TYPES, garmentLabelIn(), labelOf() (+14 more)

### Community 26 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 27 - "AnalyticsTracker.tsx"
Cohesion: 0.24
Nodes (15): AnalyticsTracker(), Metric, reportVital(), beacon(), detectBrowser(), detectDevice(), detectOS(), getCountryCode() (+7 more)

### Community 28 - "pageMetadata"
Cohesion: 0.10
Nodes (27): BrandPage(), generateMetadata(), load, Props, revalidate, BrandSubcategoryPage(), generateMetadata(), load (+19 more)

### Community 29 - "en.ts"
Cohesion: 0.07
Nodes (34): en, Key, Message, ru, activityEn, activityRu, analyticsEn, analyticsRu (+26 more)

### Community 30 - "collect/page.tsx"
Cohesion: 0.14
Nodes (18): CollectPage(), chooseMode(), onMessage(), detailLine(), ExtMessage, fill(), LinkSearch, LITERAL (+10 more)

### Community 31 - "admin/stats/route.ts"
Cohesion: 0.05
Nodes (59): AuditRow, GET(), GET(), dynamic, maxDuration, POST(), runMigrations(), GET() (+51 more)

### Community 32 - "site-screens/shoot.js"
Cohesion: 0.10
Nodes (12): all, args, { chromium }, COLORS, fs, list, os, PAGES (+4 more)

### Community 33 - "system-health.ts"
Cohesion: 0.24
Nodes (15): buildState(), GET(), POST(), sanitizeAiSettings(), sanitizeSiteConfigs(), DEFAULT_SITE_CONFIGS, getAiSettings(), getSiteConfigs() (+7 more)

### Community 34 - "admin-screens/shoot.js"
Cohesion: 0.09
Nodes (22): dependencies, @clerk/nextjs@^6.39.0, framer-motion@^12.38.0, next@16.1.6, react@19.2.3, react-dom@19.2.3, recharts@^3.8.1, replicate@^1.4.0 (+14 more)

### Community 35 - "runSite"
Cohesion: 0.18
Nodes (15): applyPick(), cancelPick(), commonLocale(), endSite(), hostOf(), keepSite(), lastRun(), limitNote() (+7 more)

### Community 36 - "activity/page.tsx"
Cohesion: 0.03
Nodes (98): Общие компоненты и рецепты (GS4-3), Типографика: один уровень капса (Р4), react-dom, ACTION_TONE, actionLabel(), ACTIONS, actKey(), AdminActivityPage() (+90 more)

### Community 37 - "brand-from-name.ts"
Cohesion: 0.12
Nodes (27): add(), findDuplicateGroups(), find(), link(), primaryStore(), findUngroupedColourways(), keeperRank(), pairKey() (+19 more)

### Community 38 - "catalog-pages.js"
Cohesion: 0.06
Nodes (27): AI_PIECES, AI_RUN, aiOutfits, brandNames, brands, BY_LABEL, categoriesBody, categoriesWithCounts (+19 more)

### Community 39 - "gender.ts"
Cohesion: 0.15
Nodes (19): CRON_FIX, AttentionInput, AttentionItem, AttentionKey, pingMonobank(), bearerProbe(), CRON_STALE_HOURS, cronCheck() (+11 more)

### Community 40 - "plans.ts"
Cohesion: 0.13
Nodes (20): GET(), BillingStatus, AuthUser, BILLING_CCY_SYMBOL, coercePlan(), DEFAULT_PLAN, Feature, FEATURE_LABELS (+12 more)

### Community 41 - "product-bg-color/route.ts"
Cohesion: 0.13
Nodes (23): asMissingColumn(), dynamic, Failed, GET(), Job, maxDuration, Measured, NotMigrated (+15 more)

### Community 42 - "catalogue-profile.ts"
Cohesion: 0.11
Nodes (23): add(), BRAND_GENDER_MIN, BRAND_MIN_PIECES, BRAND_STYLE_SHARE, brandKey(), buildCatalogueProfile(), CatalogueProfile, dominant() (+15 more)

### Community 43 - "admin-screens/shoot.js"
Cohesion: 0.11
Nodes (13): all, args, AXE_RULES, BASE_PAGES, { chromium }, FIX, fs, list (+5 more)

### Community 44 - "look/[id]/page.tsx"
Cohesion: 0.18
Nodes (15): dynamic, generateMetadata(), loadLook, lookHeading(), Props, ResolvedLook, resolveLook(), SharedLookPage() (+7 more)

### Community 45 - "plans/page.tsx"
Cohesion: 0.19
Nodes (13): Cell, Check(), ComparisonRow, Cross(), DICT, FaqItem(), PaidPlan, PlanPrice (+5 more)

### Community 46 - "subscribe/page.tsx"
Cohesion: 0.14
Nodes (12): Check(), DICT, PaidPlan, Price, SubscribeInner(), SubscribePage(), LIFESTYLE_OPTIONS, PRONOUNS_OPTIONS (+4 more)

### Community 47 - "bg-color.ts"
Cohesion: 0.07
Nodes (31): agreedBackground(), AGREEMENT_MAX, baseColourOfPixel(), BgColorResult, CornerSample, DECODE_MAX_SIDE, DecodedImage, fetchForSampling() (+23 more)

### Community 48 - "landing.ts"
Cohesion: 0.16
Nodes (34): ProductClient(), pairHref(), RetailerLogo(), groupForCategory(), groupForProduct(), resolveSubcategory(), BRAND_LINES, brandPath() (+26 more)

### Community 49 - "duplicates/page.tsx"
Cohesion: 0.12
Nodes (31): Card, Colourway, ColourwayCard(), DuplicatesPage(), cardLine(), dismiss(), line(), dismissColours() (+23 more)

### Community 50 - "export-images/route.ts"
Cohesion: 0.20
Nodes (18): RFC-5987, attachment(), buildStamp(), dynamic, ExportBody, Kind, maxDuration, outfitJobs() (+10 more)

### Community 51 - "copy.ts"
Cohesion: 0.11
Nodes (28): words(), clean(), LookCopyInput, suggestLookDescription(), containsMoney(), seasonsPhrase(), isGenericName(), checkCopy() (+20 more)

### Community 52 - "AdminProductsPage"
Cohesion: 0.08
Nodes (25): AdminProductsPage(), applyBulkEdit(), fetchProducts(), handleDelete(), handleGroupSave(), handleRecategorize(), handleResetStyles(), handleSampleBackdrops() (+17 more)

### Community 53 - "analytics/route.ts"
Cohesion: 0.15
Nodes (18): bucketCount(), bucketKey(), bucketSize(), EventRow, GET(), newestFirst(), NOT_YET_SENT, orValue() (+10 more)

### Community 54 - "seo.ts"
Cohesion: 0.09
Nodes (33): Как работает, generateMetadata(), loadProduct, Props, revalidate, currencyInfo(), currencySymbol(), getBrandLogos() (+25 more)

### Community 55 - "same-item.ts"
Cohesion: 0.13
Nodes (21): keepOtherStores(), oursIndex(), listingKey(), sameListing(), sameStore(), storeHost(), urlSpellings(), codeKey() (+13 more)

### Community 56 - "card-image.ts"
Cohesion: 0.12
Nodes (26): sharp@^0.34.5, sharp, decodeForSampling(), baselineIn(), boxColor(), CARD_EXTENSION, cardHeight(), clamp() (+18 more)

### Community 57 - "CookieConsentBanner.tsx"
Cohesion: 0.16
Nodes (16): posthog-js@^1.384.1, posthog-js, PostHogTracker(), CookieConsentBanner(), choose(), DICT, POSTHOG_ENABLED, CookieSettings() (+8 more)

### Community 58 - "catalogue-labels.ts"
Cohesion: 0.21
Nodes (12): brandTokens(), colourNoise(), GENDER_NOISE, LabelledProduct, loadLabelledProducts(), makeKeyBuilders(), garmentNoise(), genderNoise() (+4 more)

### Community 59 - "ci.yml"
Cohesion: 0.11
Nodes (17): name, runs-on, timeout-minutes, concurrency, cancel-in-progress, group, env, NEXT_TELEMETRY_DISABLED (+9 more)

### Community 60 - "Goo Fashion"
Cohesion: 0.25
Nodes (7): Goo Fashion, Деплой, Документация, Как поднять локально, Команды, Стек, Структура

### Community 61 - "plan-collection.ts"
Cohesion: 0.12
Nodes (30): CatalogueIndex, extractProductLinks(), looksLikeProductCode(), looksLikeProductPath(), looksLikeProductSlug(), botCheckIn(), describesProduct(), notAProductPage() (+22 more)

### Community 62 - "audit.py"
Cohesion: 0.06
Nodes (15): load_font_bytes(), main(), render(), _detect_bbox(), normalize(), Result, analyze(), fetch() (+7 more)

### Community 63 - "currency-context.tsx"
Cohesion: 0.13
Nodes (21): applyFormat(), CurrencyContext, CurrencyContextValue, CurrencyProvider(), RateCache, CURRENCIES, CurrencyCode, CurrencyInfo (+13 more)

### Community 64 - "Billing — monobank (Plata by mono)"
Cohesion: 0.12
Nodes (17): Admin actions that touch billing, Alerts, Billing — monobank (Plata by mono), `billing-renew` — daily, `billing-sync` — hourly, Changing a plan (`/goo-studio/users`), Deleting a user (`/goo-studio/users`), Files (+9 more)

### Community 65 - "db.ts"
Cohesion: 0.05
Nodes (76): GET(), POST(), STEPS, GET(), POST(), currentPost(), DELETE(), PUT() (+68 more)

### Community 66 - "JournalFeed.tsx"
Cohesion: 0.14
Nodes (15): chipCls(), formatDate(), JournalFeed(), noopSubscribe(), noUrlFilter(), Props, readUrlFilter(), yearOf() (+7 more)

### Community 67 - "4. Этапы"
Cohesion: 0.15
Nodes (13): 4. Этапы, План отката, Этап 0 — стабилизация старого сервера (делать первым), Этап 10 — уборка старого сервера, Этап 1 — инвентаризация **[нужен доступ к серверу]**, Этап 2 — заказ сервера, Этап 3 — приватная сеть, Этап 4 — базовая настройка нового сервера (+5 more)

### Community 68 - "email/route.ts"
Cohesion: 0.24
Nodes (15): GET(), listAllUsers(), maxDuration, planOf(), POST(), resolveRecipients(), sleep(), buildHtml() (+7 more)

### Community 69 - "IMG"
Cohesion: 0.16
Nodes (19): describe(), GET(), PaidPlanId, POST(), realPlanRunning(), POST(), PAID_PLAN_IDS, planPriceMinor() (+11 more)

### Community 70 - "manifest.json"
Cohesion: 0.08
Nodes (25): action, default_icon, default_popup, default_title, background, service_worker, type, content_scripts (+17 more)

### Community 71 - "intent.ts"
Cohesion: 0.15
Nodes (18): CURRENCY_MARKERS, currencyOf(), englishTerm(), EUROPEAN_GARMENTS, europeanGarmentWords(), hasStem(), hasWord(), MEN_STEMS (+10 more)

### Community 72 - "3. Сетка, отступы, контейнеры"
Cohesion: 0.25
Nodes (8): 3. Сетка, отступы, контейнеры, `.home-section` — экран главной, Safe area, Z-index, Брейкпоинты, Вертикальный ритм, Контейнер страницы, Сетки карточек

### Community 73 - "ref_node_crypto"
Cohesion: 0.10
Nodes (16): signature, POST(), API_BASE, ChargeWalletParams, ChargeWalletResult, CreateInvoiceParams, CreateInvoiceResult, CreateSubscriptionParams (+8 more)

### Community 74 - "builder/page.tsx"
Cohesion: 0.06
Nodes (40): BuilderPage(), confirmSave(), downloadPhoto(), filterByCategory(), handleMobileSave(), saveOutfit(), shopTheLook(), CatalogCardImages() (+32 more)

### Community 75 - "site.js"
Cohesion: 0.15
Nodes (26): chooseCategories(), localeOf(), categoryAddress(), categoryCandidates(), categoryName(), cleanLabel(), cleanTrail(), folderName() (+18 more)

### Community 76 - "LandingView.tsx"
Cohesion: 0.26
Nodes (13): ProductDetailPage(), LandingShell(), Props, ShellProps, JsonLd(), JsonLdProps, Breadcrumbs(), Crumb (+5 more)

### Community 77 - "card-export.ts"
Cohesion: 0.12
Nodes (20): Selection, applyCrop(), CardJob, CardResult, createHostGate(), formatBytes(), hostOf(), isOwnHost() (+12 more)

### Community 78 - "run.ts"
Cohesion: 0.16
Nodes (19): poolProblem(), randomSource(), CopyNote, ModelOutfit, ModelUsage, builderSlots(), familyOfGroup(), AiMeta (+11 more)

### Community 79 - "clerk-stub.tsx"
Cohesion: 0.14
Nodes (3): useAuth(), useClerk(), user

### Community 80 - "product/[id]/page.tsx"
Cohesion: 0.14
Nodes (20): BlogPostPage(), formatDate(), generateMetadata(), Props, revalidate, ReadingProgress(), noHref(), noopSubscribe() (+12 more)

### Community 81 - "_view.tsx"
Cohesion: 0.22
Nodes (7): Layout(), metadata, ListView, ListViewContext, ListViewMemory(), Memory, SortColumn

### Community 82 - "IMG"
Cohesion: 0.24
Nodes (9): brands, IMG(), now, outfits, P(), pendingLooks, products, rows (+1 more)

### Community 83 - "getOpenAIKey"
Cohesion: 0.09
Nodes (31): 6. Генерация постов блога: `/api/admin/generate-post`, openai@^6.25.0, openai, POST(), fetchPageText(), isAllowedExternalUrl(), POST(), POST() (+23 more)

### Community 84 - "import-product.ts"
Cohesion: 0.10
Nodes (34): sampleGarmentColours(), loadCatalogueProfile(), brandKey(), CATEGORIES, colorGroupIdsFor(), COLUMN_MIGRATION, escapeLike(), FILL_ONLY_COLUMNS (+26 more)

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
Nodes (69): BrowseInitial, generateMetadata(), loadOutfit, OutfitDetailPage(), Props, revalidate, DICT, EASE (+61 more)

### Community 91 - "ops.js"
Cohesion: 0.08
Nodes (25): ADMINS, avatar(), billingTest, billingTestRunning, customers, emailStatus, ENTRIES, iso() (+17 more)

### Community 92 - "ai-outfits/store.ts"
Cohesion: 0.18
Nodes (19): formOptions(), GET(), POST(), GET(), getAllColorGroups(), readAllProducts(), legacySeason(), planOutfits() (+11 more)

### Community 93 - "gender.ts"
Cohesion: 0.19
Nodes (12): pageStatesGender(), ADDRESS_MEN, ADDRESS_WOMEN, addressText(), genderFromPage(), GenderSource, MEN, normalize() (+4 more)

### Community 94 - "field-suggestions.ts"
Cohesion: 0.16
Nodes (19): subcategoryToValue(), DraftProduct, FieldSuggestion, isHigh(), mineSuggestionRules(), ruleWhy(), suggestFields(), SuggestionField (+11 more)

### Community 95 - "restyle/route.ts"
Cohesion: 0.21
Nodes (17): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, OutfitRow, POST() (+9 more)

### Community 96 - "fetch.ts"
Cohesion: 0.31
Nodes (10): Security, isFetchableUrl(), assertPublicUrl(), ipv4Value(), ipv6Groups(), isBlockedDirectHost(), isBlockedIPv4(), isBlockedIPv6() (+2 more)

### Community 97 - "pageMetadata"
Cohesion: 0.09
Nodes (19): metadata, BrowsePage(), firstScreen(), generateMetadata(), indexingFor(), PIECE_FILTERS, Props, readCatalog() (+11 more)

### Community 98 - "ContactsContent.tsx"
Cohesion: 0.31
Nodes (7): ContactsContent(), DICT, Row(), ContactsPage(), metadata, OPERATOR_EMAIL, OPERATOR_TAX_ID

### Community 99 - "settings/page.tsx"
Cohesion: 0.05
Nodes (53): T, Vars, Header(), EmbeddingCoverage, EmbeddingsCard(), backfill(), loadCoverage(), AddSlotButton() (+45 more)

### Community 100 - "AdminShell.tsx"
Cohesion: 0.06
Nodes (47): 12.7 Лист снизу, 9. goo-studio (админка), Глубина и цвет (Р15, Р16), Мобильная версия админки, Оболочка (Р17, GS4-2), Правила для нового элемента в админке, Статусы, баннеры и тосты — как в коде сейчас, Тема админки (+39 more)

### Community 101 - "fx.ts"
Cohesion: 0.24
Nodes (13): CODES, GET(), pick(), Converted, fallback(), FALLBACK_RATES, fetchRates(), round2() (+5 more)

### Community 102 - "snapshot.js"
Cohesion: 0.13
Nodes (21): absolute(), balancedObject(), collectBrandText(), collectBreadcrumbs(), collectColorCandidates(), collectDescription(), collectImages(), collectSpecs() (+13 more)

### Community 103 - "categories/route.ts"
Cohesion: 0.15
Nodes (12): 11. Таблицы и хранилища, 1. Карта AI-функций, 3.2 Что происходит при запросе `POST /api/stylist/chat`, 5. Промпты в админке: `/goo-studio/prompts`, 7. AI-письма: `/api/admin/email/ai-write`, 9. Баг-репорт: `/api/report-bug`, AI в GOO: архитектура, buildPersonalizationBlock() (+4 more)

### Community 104 - "parser/types.ts"
Cohesion: 0.08
Nodes (40): 8.1 AI-проверка каталога: `src/lib/server/catalogue-check/`, 8. AI в парсере, 4. AI fallback — stores with no structured data, Storage & schema, ConfigState, aiExtract(), AiExtractResult, AiFields (+32 more)

### Community 105 - "normalizeStyleKeywords"
Cohesion: 0.16
Nodes (17): POST(), pick(), GET(), handleApproveLook(), openSubmission(), commitDetails(), getProductsByIds(), OPTIONAL_OUTFIT_COLUMNS (+9 more)

### Community 106 - "privacy/page.tsx"
Cohesion: 0.05
Nodes (38): CookieDoc(), CookiePage(), metadata, SECTIONS, STRINGS_EN, CookieStrings, SECTIONS_UK, STRINGS_UK (+30 more)

### Community 107 - "app/sitemap.ts"
Cohesion: 0.12
Nodes (23): BlogPage(), metadata, revalidate, BrandsPage(), letterOf(), metadata, revalidate, latest() (+15 more)

### Community 108 - "health/route.ts"
Cohesion: 0.17
Nodes (13): 1. Доступ, 2. Оболочка: меню, тема, телефон, 4. Журнал действий (Activity), 6. Для разработчика, `GET /api/admin/me`, Goo Studio — руководство по админке, Коротко, Кто может войти (+5 more)

### Community 109 - "duplicates/route.ts"
Cohesion: 0.09
Nodes (51): DELETE(), POST(), slug(), COLUMN_SETS, dismiss(), DISMISS_FIELDS, DismissKind, dynamic (+43 more)

### Community 110 - "build.mjs"
Cohesion: 0.08
Nodes (28): cards, chip(), cols, days, detail, esc(), FIELDS, gantt (+20 more)

### Community 111 - "ConditionalSiteLayout.tsx"
Cohesion: 0.15
Nodes (19): LanguageSwitch(), ConditionalSiteLayout(), ConditionalSiteLayoutProps, SiteLayout(), StylistDrawer, DICT, Footer(), FooterLink (+11 more)

### Community 112 - "HeroSection.tsx"
Cohesion: 0.26
Nodes (9): DICT, HeroSection(), EtherealShadow(), EtherealShadowProps, CrossfadeText(), GooeyText(), GooeyTextProps, joinClasses() (+1 more)

### Community 113 - "share/route.ts"
Cohesion: 0.30
Nodes (13): asHttpUrl(), asTrimmedString(), dropUntrustedPiecePhotos(), isMissingColumnError(), mintLookId(), POST(), insertSnapshot(), RawPiece (+5 more)

### Community 114 - "Claude Code Instructions"
Cohesion: 0.18
Nodes (10): Claude Code Instructions, graphify, Ветки и PR (Давид 06.12), Дизайн — читать перед любой правкой UI, Макеты — команда смотрит и голосует (Давид 06.12), Менеджер и исполнители (Давид 06.12), Миграции базы — применяются сами при деплое, Новая документация — `docs/wiki/` (Давид 06.12) (+2 more)

### Community 115 - "HomeFullPageScroll.tsx"
Cohesion: 0.46
Nodes (7): classifyWheel(), easeInOutCubic(), HomeFullPageScroll(), isModalOpen(), isTypingTarget(), navHeight(), visibleSections()

### Community 116 - "i18n-check.mjs"
Cohesion: 0.11
Nodes (14): args, dictKeys(), en, extra, files, I18N, missing, require (+6 more)

### Community 117 - "migrate.mjs"
Cohesion: 0.23
Nodes (11): BASE, DIR, finish(), log(), main(), reason(), recordRun(), rest() (+3 more)

### Community 118 - "product-images.ts"
Cohesion: 0.27
Nodes (11): POST(), MAX_PRODUCT_IMAGES, assertFetchable(), ensureProductImagesBucket(), extFor(), fetchImageBuffer(), isOwnStorageOrigin(), mirrorImageUrl() (+3 more)

### Community 119 - "runPage"
Cohesion: 0.23
Nodes (20): awaitPick(), begin(), collect(), failedUnseen(), failureCap(), fetchText(), finish(), halt() (+12 more)

### Community 120 - "Setup checklist"
Cohesion: 0.12
Nodes (21): dynamic, model(), POST(), GET(), BulkBody, dynamic, GENDERS, PATCH() (+13 more)

### Community 121 - "LikesProvider"
Cohesion: 0.39
Nodes (7): keysFrom(), LikesProvider(), forgetSeen(), initSeen(), seenStorageKey(), toggleOutfitLike(), toggleProductLike()

### Community 122 - "opengraph-image.tsx"
Cohesion: 0.33
Nodes (4): alt, contentType, runtime, size

### Community 123 - "CartProvider"
Cohesion: 0.60
Nodes (6): CartProvider(), addManyToCart(), addToCart(), clearCart(), persist(), removeFromCart()

### Community 124 - "collect/route.ts"
Cohesion: 0.08
Nodes (48): aiModel(), chooseCategories(), choosePieces(), failed(), maxDuration, NoChoice, POST(), spent() (+40 more)

### Community 125 - "brand-styles.ts"
Cohesion: 0.47
Nodes (5): BRAND_STYLES, brandStyle(), compact(), ENTRIES, Entry

### Community 126 - "AIStylistShowcase.tsx"
Cohesion: 0.10
Nodes (33): getData(), HomePage(), Kicker(), metadata, revalidate, SectionH2(), AIStylistShowcase(), AIStylistShowcaseProps (+25 more)

### Community 127 - "duplicates.ts"
Cohesion: 0.14
Nodes (16): CatalogueRow, ColourwayProposal, ColourwayRow, DbRow, DuplicateGroup, DuplicateReason, findMixedColourGroups(), GroupMember (+8 more)

### Community 128 - "AuthForm.tsx"
Cohesion: 0.21
Nodes (10): LoginPage(), metadata, metadata, RegisterPage(), AuthForm(), ELEMENTS, Palette, PALETTES (+2 more)

### Community 129 - "categories/page.tsx"
Cohesion: 0.14
Nodes (23): AdminCategoriesPage(), addGroup(), addSub(), deleteGroup(), deleteSub(), groupItems(), moveSub(), patch() (+15 more)

### Community 131 - "settings/layout.tsx"
Cohesion: 0.33
Nodes (6): 1. monobank business cabinet, 2. Database, 3. Env vars in Coolify (see `.env.example`), 4. Scheduled Tasks in Coolify, 5. Check, Setup checklist

### Community 132 - "BugReportButton.tsx"
Cohesion: 0.70
Nodes (4): BugButtonInner(), BugReportButton(), readStoredFlag(), subscribeNoop()

### Community 133 - "normalize.ts"
Cohesion: 0.06
Nodes (50): Change, chunks(), dynamic, fetchAll(), GET(), maxDuration, parseScope(), POST() (+42 more)

### Community 134 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.1.6, eslint, eslint-config-next

### Community 135 - "Project Manager"
Cohesion: 0.11
Nodes (17): 1. Listen and clarify, 2. Suggest improvements right away, 3. Roadmap and tasks, 4. A mockup and a description for every new feature, 5. After the "yes" — the work, Checks are your job, not the owner's, Design system, Discussion chats (+9 more)

### Community 136 - "outfit-landing.ts"
Cohesion: 0.21
Nodes (15): generateMetadata(), load, OutfitStylePage(), Props, revalidate, outfitStylePath(), LANDING_MIN_PRODUCTS, listPhrase() (+7 more)

### Community 137 - "zip.ts"
Cohesion: 0.23
Nodes (12): centralHeader(), crc32(), CRC_TABLE, dosDateTime(), endOfCentralDirectory(), EntryMeta, localHeader(), MAX_ZIP_BYTES (+4 more)

### Community 138 - "rate-limit.ts"
Cohesion: 0.39
Nodes (7): checkAnonDailyLimit(), checkRateLimit(), clientIp(), namedLimiters, NamedRateLimit, RateLimitResult, runLimit()

### Community 139 - "proxy.ts"
Cohesion: 0.60
Nodes (4): clerk, config, isProtectedRoute, proxy()

### Community 140 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): interTight, metadata, poppins, RootLayout(), viewport, AuthProvider(), getSystemTheme(), Theme (+4 more)

### Community 141 - "catalogue-match.ts"
Cohesion: 0.27
Nodes (10): buildCatalogueIndex(), CataloguePiece, GENERIC_SEGMENTS, isCode(), LinksOnlyOrder, orderForLinksOnly(), Piece, readPage() (+2 more)

### Community 142 - "Сбор товаров: расширение и парсер"
Cohesion: 0.06
Nodes (27): Где лежит, Как проверить, Как работает, Переменные окружения, Подводные камни, Сбор товаров: расширение и парсер, Таблицы, Где лежит (+19 more)

### Community 144 - "5. Компоненты — канонические рецепты"
Cohesion: 0.15
Nodes (13): 5.10 Пустое состояние, 5.11 Бейдж, 5.12 Чего канонического рецепта НЕТ, 5.1 Карточка товара — `ProductCard`, 5.2 Карточка образа — `OutfitCard`, 5.3 Кнопки, 5.4 Поле ввода, 5.5 Модалка (+5 more)

### Community 147 - "requireAdmin"
Cohesion: 0.08
Nodes (39): DELETE(), EmailTemplate, GET(), loadTemplates(), POST(), saveTemplates(), buildEmbedText(), GET() (+31 more)

### Community 150 - "HowItWorksSection.tsx"
Cohesion: 0.17
Nodes (18): BuildScene(), buildSteps(), CartMark(), ChooseScene(), HandCursor(), HeartButton(), HowItWorksSection(), PCard() (+10 more)

### Community 151 - "12. Мобильная версия сайта (вариант Б)"
Cohesion: 0.15
Nodes (13): 12.10 Чип и сегментированный контрол, 12.11 Строки и группы, 12.12 Пустое состояние и ошибка, 12.14 Остальные элементы, 12.1 Правила, 12.2 Глубина и токены, 12.3 Шапка-капсула, 12.4 Нижнее меню-капсула (+5 more)

### Community 152 - "migrations"
Cohesion: 0.18
Nodes (11): JWT_SECRET, PGDATABASE, PGHOST, PGPASSWORD, PGUSER, POSTGREST_VERSION, migrations, env (+3 more)

### Community 154 - "goo-studio/blog/page.tsx"
Cohesion: 0.05
Nodes (63): AdminBlogPage(), closeModal(), handleAiGenerate(), handleBodyChange(), handleDelete(), handleSave(), handleTitleChange(), openEditModal() (+55 more)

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
Cohesion: 0.13
Nodes (15): 1. Collecting with the browser extension, 2. Universal extractor, 5. Photos live on our storage, Files, Gallery harvesting, Pace and stopping, Shopify JSON, Site recipes — "Site recipes" tab (+7 more)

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
Cohesion: 0.16
Nodes (17): 6. Importing, After the import: the AI check, CSV import (`/goo-studio/import`), Re-import: `replace` vs `refresh`, Unsaved columns — `droppedColumnsWarning`, What an import writes — `importParsedProduct`, joinColourGroup(), Row (+9 more)

### Community 175 - "looks/image/route.ts"
Cohesion: 0.43
Nodes (6): allowedHosts(), dynamic, filenameFor(), GET(), isAllowed(), runtime

### Community 176 - "Дизайн-система Goo Fashion"
Cohesion: 0.07
Nodes (26): 10. Чеклист для нового элемента, 1. Токены — единственный источник цвета, 2. Типографика, 4. Радиусы, границы, поверхности, 6. Кнопки: особый случай, 7. Движение и анимация, 8. Тёмная тема, Framer-motion: появление карточек (+18 more)

### Community 177 - "Стенд снимков публичного сайта"
Cohesion: 0.33
Nodes (5): Запуск, Имена, Как устроено, Ограничения, Стенд снимков публичного сайта

### Community 178 - "request.ts"
Cohesion: 0.17
Nodes (12): StylistIntent, augmentQuery(), CandidateParams, candidateParams(), ftsText(), LOOK_CATEGORIES, LOOK_INTENT_STEMS, OCCASION_STEMS (+4 more)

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
Cohesion: 0.18
Nodes (15): POST(), dynamic, GET(), maxDuration, GET(), POST(), applyInvoicePaid(), reconcilePendingInvoices() (+7 more)

### Community 187 - "Ревью GOO с командой — 5 декабря 2026"
Cohesion: 0.14
Nodes (13): 10. Техдокументация, 11. Партнёрские ссылки, 1. Поиск Google (Search Console, последние 28 дней), 2. Каталог: как вещи попадают на сайт, 3. Пользователи и воронка, 4. Рассылка (Давид обсудил с Веней), 5. Статьи и контент, 6. Интерфейс (+5 more)

### Community 188 - "BrowseClient.tsx"
Cohesion: 0.07
Nodes (54): ActiveChip(), BrowseClient(), CatalogEmpty(), Catalogue(), clearAll(), end(), hold(), release() (+46 more)

### Community 189 - "0004. Работа идёт через менеджера"
Cohesion: 0.40
Nodes (4): 0004. Работа идёт через менеджера, Контекст, Последствия, Решение

### Community 190 - "profile/page.tsx"
Cohesion: 0.08
Nodes (24): AccountTab(), ALL_FEATURES, BODY_TYPES, BodyType, BUDGET_OPTIONS, COLOR_PALETTE, formatDate(), LANGUAGE_LABEL (+16 more)

### Community 191 - "embeddings.ts"
Cohesion: 0.20
Nodes (11): 3.1 Где живёт в интерфейсе, 3.3 Поиск по каталогу, 3.4 Защита от инъекций в промпт, 3.5 Лимиты, 3.6 Семантический поиск и эмбеддинги, 3.7 Как поменять модель чата, 3. AI-стилист, EMBEDDING_DIMS (+3 more)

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
Cohesion: 0.03
Nodes (43): nextConfig, @clerk/nextjs, next, FILE_EXT, UserStats, ALLOWED_EVENTS, POST(), POST() (+35 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1776 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Navigation.tsx`, `chat/route.ts`, `mono-subscriptions.ts`, `package.json`, `health/route.ts`, `normalize.ts`, `retailer-domains.ts`, `products/[id]/page.tsx`, `AuthForm.tsx`, `useT`, `outfit-landing.ts`, `MyLooksPanel.tsx`, `parser/page.tsx`, `app/layout.tsx`, `getOpenAIKey`, `proxy.ts`, `btn`, `requireAdmin`, `subscriptions.ts`, `locale-context.tsx`, `HowItWorksSection.tsx`, `StylistDrawer.tsx`, `BugReportButton.tsx`, `AnalyticsTracker.tsx`, `pageMetadata`, `collect/page.tsx`, `admin/stats/route.ts`, `system-health.ts`, `admin-screens/shoot.js`, `activity/page.tsx`, `plans.ts`, `product-bg-color/route.ts`, `look/[id]/page.tsx`, `plans/page.tsx`, `subscribe/page.tsx`, `looks/image/route.ts`, `duplicates/page.tsx`, `export-images/route.ts`, `analytics/route.ts`, `seo.ts`, `report/page.tsx`, `CookieConsentBanner.tsx`, `monobank.ts`, `profile/page.tsx`, `db.ts`, `JournalFeed.tsx`, `email/route.ts`, `IMG`, `ref_node_crypto`, `builder/page.tsx`, `LandingView.tsx`, `product/[id]/page.tsx`, `_view.tsx`, `getOpenAIKey`, `outfit/[id]/page.tsx`, `ai-outfits/store.ts`, `restyle/route.ts`, `pageMetadata`, `ContactsContent.tsx`, `AdminShell.tsx`, `fx.ts`, `normalizeStyleKeywords`, `privacy/page.tsx`, `app/sitemap.ts`, `duplicates/route.ts`, `ConditionalSiteLayout.tsx`, `HeroSection.tsx`, `share/route.ts`, `Setup checklist`, `opengraph-image.tsx`, `collect/route.ts`, `AIStylistShowcase.tsx`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `requireAdmin()` (e.g. with `3.2 Что происходит при запросе `POST /api/stylist/chat`` and `Переменные`) actually correct?**
  _`requireAdmin()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADMIN_SCREENS_DIR`, `ADMIN_SCREENS_PORT`, `NEXT_PUBLIC_POSTHOG_KEY` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Navigation.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13974358974358975 - nodes in this community are weakly interconnected._
- **Why does `1. Collecting with the browser extension` connect `Universal Product Parser` to `product-fields.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `logAdminAction()` (e.g. with `4. Журнал действий (Activity)` and `6. Для разработчика`) actually correct?**
  _`logAdminAction()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `chat/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1006006006006006 - nodes in this community are weakly interconnected._