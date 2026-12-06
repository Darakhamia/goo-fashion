# Состояние менеджеров

У каждого менеджера свой раздел, до 40 строк. Обновляется в конце каждого сеанса, чтобы чат можно было сменить за минуты. Порядок смены — скилл `.claude/skills/project-manager/`, файл `references/handoff.md`.

Что писать: id чата; работающие исполнители (id, задача, чего ждут); PR и где они; что обещано людям и чего ждём от них; страницы-артефакты (slug, последняя версия); всё важное, чего нет в роадмапе.

## Давид

Обновлено: 2026-12-06.

- Чат менеджера: `session_014ZNhZDYYRkMyvPrnitKvEH`, ветка `claude/exciting-keller-3f4c3d`, PR Darakhamia/goo-fashion#956 (черновик).
- Исполнителей нет.
- Сделано 05–06.12: ревью команды, роадмап GOO 2.0, удаление прежних планов, правила менеджеров, папка `docs/wiki/`, G2-01 (Resend), G2-16 (отчёт по поиску).
- Ждём от Давида: включить доступ по ссылке к страницам ниже, если команде они нужны.
- Давид 06.12: правило «прямо в master» снято, у задач свои ветки и PR, сливает менеджер.
- Страницы (менять только republish по slug и версии):
  - Роадмап для команды: https://claude.ai/artifact/A8x3zNh2eSMujUmzg7QLcK — slug `49fe618c-354e-42d2-a5a0-13f1838be644`, версия `1796563770-900b`. Собирается `node scripts/goo2-roadmap/build.mjs`.
  - Задачи Давида: https://claude.ai/artifact/G4VZqT2ZQKW7b4Ge8Md2Rt — slug `79f5ea6c-0349-4050-86b8-795997f738c7`, версия `1796563384-ff86`. Собирается `node scripts/goo2-roadmap/build.mjs --lead=Давид --out=docs/managers/david.html`.
  - Отчёт по поиску: https://claude.ai/artifact/WumFCkRaCtVfCXfpERuq2k — slug `f236f6cc-073f-4d7d-9d5c-ce7c86bdb2a5`, версия `1796563372-20ec`. Файл `docs/search-report-2026-12.html`.
