# GOO Fashion

[goo-fashion.com](https://goo-fashion.com) — каталог одежды из разных магазинов с AI-стилистом. Сайт ничего не продаёт: корзина собирает ссылки на магазины. Есть готовые образы, конструктор образа и платные тарифы (monobank, гривна). Каталог наполняет команда через админку `/goo-studio` и расширение Chrome.

**Стек:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4. Вход — Clerk. База и файлы — своя Supabase (PostgREST и Storage, только с сервера). AI — Replicate и OpenAI. Почта — Resend, лимиты — Upstash Redis, аналитика — PostHog. Прод — Coolify, миграции базы применяются сами при каждом деплое.

## Запуск

Нужен Node 22 (версия в `.node-version`).

```bash
npm ci
cp .env.example .env.local   # что делает каждая переменная — в комментариях файла
npm run dev                  # http://localhost:3000, админка — /goo-studio
```

Без ключей Supabase сайт показывает демо-каталог, а сохранения и админка не работают. Для входа нужны ключи Clerk (dev-инстанс). Чтобы зайти в админку, впишите свой Clerk user ID в `ADMIN_USER_IDS`.

Перед PR — то же, что делает CI: `npm run lint`, `npx tsc --noEmit`, `npm run i18n:check`, `npm run build`, `node scripts/wiki-check.mjs`. Автотестов нет.

## Документация

- [docs/wiki/](docs/wiki/README.md) — техдокументация: как устроен каждый раздел, карта репозитория, деплой, решения, известные проблемы.
- [docs/GOO_2_ROADMAP.md](docs/GOO_2_ROADMAP.md) — единственный план работ (GOO 2.0).
- [CLAUDE.md](CLAUDE.md) — правила для AI-агентов в этом репозитории.
