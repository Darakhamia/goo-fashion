<!-- wiki:code src/proxy.ts src/app/login/ src/app/register/ src/components/auth/ src/app/saved/ src/app/profile/ src/app/api/user/likes/ src/lib/context/auth-context.tsx src/lib/context/likes-context.tsx src/lib/context/cart-context.tsx src/lib/recently-viewed.ts src/lib/consent.ts src/components/consent/ src/lib/server/admin-auth.ts src/lib/server/user-scan.ts src/app/api/admin/users/ src/app/api/admin/waitlist/ src/app/api/admin/me/ -->
# Вход и пользователи
Сверено с кодом: 2026-12-06, коммит 333a21d

## Как работает

**Вход — через Clerk** (внешний сервис аккаунтов). Своей таблицы пользователей у нас нет: имя, почта, тариф и права живут в Clerk. Страницы `/login` и `/register` — это формы Clerk (`SignIn`, `SignUp`), одетые в стиль сайта (`AuthForm.tsx`). После входа человек возвращается туда, откуда пришёл (`?redirect_url=…`), иначе на главную. Так платёжная воронка `/login?redirect_url=/subscribe?plan=basic` приводит обратно к оплате.

**Что закрывает `src/proxy.ts`** (прослойка перед каждым запросом):
- `www.` → адрес без `www` (308, чтобы POST не терял тело).
- `/admin` → на главную, молча.
- `/goo-studio/*` — только вошедшим админам. Не вошёл — на `/login`, не админ — на главную.
- `/profile` и `/saved` — только вошедшим, иначе Clerk ведёт на вход.
- Всё остальное открыто. API проверяют вход сами: `/api/user/*` — через `auth()`, `/api/admin/*` — через `requireAdmin()`.

**Что о человеке хранится и где.**

| Что | Где | Переживает другое устройство |
|---|---|---|
| Имя, почта, дата регистрации | Clerk | да |
| Тариф `plan`, флаг `isAdmin` | Clerk, `publicMetadata` (пишет только сервер) | да |
| Стиль и размеры, настройки стилиста | Clerk, `unsafeMetadata` (пишет сам браузер, вкладка AI Stylist в профиле) | да |
| Лайки образов и вещей | вошёл — таблица `user_likes`; гость — `localStorage` | только у вошедшего |
| Свои образы («My looks») | `user_looks` + кэш в `localStorage`, см. [looks-ai.md](looks-ai.md) | да |
| Корзина | только `localStorage` (`goo-cart`) | нет |
| Недавно смотрели | только `localStorage` (`goo-recently-viewed`, `goo-recently-viewed-outfits`, до 12 штук) | нет, так задумано |
| Согласие на cookie | только `localStorage` (`goo-cookie-consent`) | нет |
| Тема, язык, валюта | только `localStorage` | нет |

**Лайки.** `likes-context.tsx` при входе читает `GET /api/user/likes`, при каждом сердечке шлёт `POST` и параллельно пишет копию в `localStorage`. Гость ставит лайки только в браузер. Значок «новое» на вкладках Saved считается по списку «уже видел» в `localStorage` (`goo-wishlist-seen:<id>`), отдельно для каждого аккаунта.

**Профиль** `/profile` — три вкладки: Account (тема, язык, почта, выход), Plan (статус подписки и отмена, см. [billing.md](billing.md)), AI Stylist (стиль, размеры, бюджет). `?tab=looks` уводит на `/saved?tab=looks`.

**Saved** `/saved` — три вкладки: Looks (свои образы), Pieces (лайкнутые вещи), Outfits (лайкнутые образы).

**Согласие на cookie.** Баннер виден, только если включена аналитика PostHog (`NEXT_PUBLIC_POSTHOG_KEY`) и выбора ещё нет. Выбор меняется на странице `/cookie`. PostHog включается только после «accepted», см. [analytics.md](analytics.md).

**Роли.**
- **Админ** — Clerk ID в `ADMIN_USER_IDS` или флаг `isAdmin: true` в `publicMetadata`. Проверка — `requireAdmin()` в `src/lib/server/admin-auth.ts`, та же логика в `proxy.ts`.
- **Супер-админ** — один, его ID в `SUPER_ADMIN_USER_ID`. Только он видит Activity (журнал админов), историю товара, выдаёт и снимает флаг админа, жмёт «Apply now» у миграций и тестовую оплату. Его аккаунт из админки не изменить и не удалить. Браузер узнаёт роль из `GET /api/admin/me`.

**Экран Users** (`/goo-studio/users`) — аккаунты Clerk по 25 на страницу. Clerk не умеет фильтровать по тарифу и бану, поэтому сервер для фильтров и счётчиков сам обходит список, до 10 000 человек. Обход без поиска запоминается на 5 минут и общий для Users, дашборда и Email (`src/lib/server/user-scan.ts`, G2-59). Свои правки админа (тариф, бан, удаление) и смена тарифа оплатой сбрасывают память сразу. Новый пользователь попадает в счётчики через 5 минут или по кнопке «Обновить» на дашборде. Что можно: поиск, фильтр по тарифу и статусу, сменить имя и тариф, забанить, выдать админа (только супер-админ), сбросить лимит стилиста, удалить. Удалить себя нельзя. Перед удалением сервер выключает автопродление и подписку в monobank. Если это не вышло, аккаунт не удаляется. Каждое действие пишется в журнал (см. [admin.md](admin.md)).

**Экран Waitlist** (`/goo-studio/waitlist`) — архив почт из старой формы ожидания. Формы на сайте больше нет, новые адреса не приходят. Пункта в меню нет, экран открывается по адресу. Можно скопировать все адреса и удалить один.

## Где лежит

| Что | Где |
|---|---|
| Проверка доступа к страницам | `src/proxy.ts` |
| Роли на сервере | `src/lib/server/admin-auth.ts` |
| Формы входа | `src/app/login/`, `src/app/register/`, `src/components/auth/AuthForm.tsx` |
| Пользователь в браузере | `src/lib/context/auth-context.tsx` |
| Лайки | `src/lib/context/likes-context.tsx`, `src/app/api/user/likes/route.ts` |
| Корзина | `src/lib/context/cart-context.tsx` |
| Недавно смотрели | `src/lib/recently-viewed.ts` |
| Согласие на cookie | `src/lib/consent.ts`, `src/components/consent/` |
| Users, Waitlist (API) | `src/app/api/admin/users/`, `src/app/api/admin/waitlist/` |

## Переменные окружения

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — публичный ключ Clerk для браузера. Без него сайт собирается с ключом-заглушкой, но вход не работает.
- `CLERK_SECRET_KEY` — серверный ключ Clerk: проверка сессии, экран Users, журнал (почта админа), дашборд.
- `ADMIN_USER_IDS` — Clerk ID админов через запятую. Пусто — в админку попадут только люди с флагом `isAdmin`. Ещё это получатели писем об оплате и поломках.
- `SUPER_ADMIN_USER_ID` — Clerk ID супер-админа. Он тоже должен быть в `ADMIN_USER_IDS`. Пусто — Activity закрыт для всех, выдать админа не может никто.

## Таблицы

- `user_likes` — лайки вошедших: `user_id` (Clerk ID), `entity_type` (`outfit` или `product`), `entity_id`. Читает и пишет `/api/user/likes`. Слияние дублей в Duplicates переносит лайки на оставшийся товар. Создаётся корневым `supabase-migration-user-data.sql`, а не файлом из `supabase/migrations/`.
- `waitlist` — архив почт (`email`, дата). Код только читает и удаляет. Создаёт `000_baseline.sql`.

## Как проверить

- Вход: открыть `/profile` без входа — должен увести на `/login?redirect_url=…`, после входа вернуть.
- Роль: `GET /api/admin/me` под админом отвечает `{ userId, isSuperAdmin }`, под остальными — 401.
- Лайк: поставить сердечко под входом, обновить страницу на другом устройстве — лайк на месте.
- Экраны Users и Waitlist на стенде: `shoot.js --only=users,waitlist` (см. [admin.md](admin.md)).

## Подводные камни

- **Флаг `isAdmin` работает, только если в Clerk настроен свой session token** с `publicMetadata`. Иначе флаг пишется, но в админку не пускает. Надёжный путь — `ADMIN_USER_IDS`. Выданные права подхватываются после нового входа.
- **Тариф в Users меняется только в Clerk.** Продление по счёту после этого не списывает и закрывается, тариф админа остаётся. Подписка банка продолжает списывать и при списании вернёт оплаченный тариф. См. [billing.md](billing.md).
- **Лайки гостя не переезжают в аккаунт.** После входа список берётся из базы, гостевой остаётся лежать в браузере. И `/saved` гостю закрыт, так что свои гостевые лайки он нигде не увидит.
- **На общем компьютере** после выхода гость видит лайки из `localStorage` — это последний список, который правили в этом браузере, возможно под чужим аккаунтом.
- **Удаление пользователя не чистит базу:** его строки в `user_likes` и `user_looks` остаются.
- `unsafeMetadata` может переписать сам пользователь из браузера. Сервер не должен верить этим полям как правам.
- `src/lib/storage.ts` — не про данные пользователя: он кладёт сгенерированные картинки в Supabase Storage (бакет `generated-outfits`).
