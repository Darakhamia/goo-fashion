# Documentation

Written for a developer: a person, or the next chat, who opens the project for the first time and needs to understand quickly what's where and why. Good documentation saves hours on every task: the executor reads instead of searching.

## What goes where

- **`AGENTS.md`** — working rules and dangerous places (see `references/setup.md`).
- **`docs/wiki/README.md`** — the contents: the subsystems, one line and a link each.
- **`docs/wiki/<subsystem>.md`** — a page per subsystem: data collection, payments, sign-in, interface, database, mailings and so on.
  - **The first line** — which code files it describes, for example `<!-- wiki:code web/lib/pay.ts web/app/pay/ -->`. That shows which page to update when the code changes.
  - **In the header** — "Checked against the code: date, commit".
  - **Inside:**
    - how it works: the data's path, step by step;
    - where it lives;
    - settings and environment variables;
    - database tables;
    - scheduled jobs;
    - how to check that it works;
    - pitfalls.
- **`docs/wiki/repository.md`** — the file map and a "where is …" index.
- **`docs/adr/NNNN-<topic>.md`** — decision records: context, options, what was chosen and why, consequences. One page per decision. When someone asks "why is it like this?" six months later, the answer is here.
- **`docs/known-issues.md`** — known problems: symptom, cause, workaround, the task to fix it.
- **`CHANGELOG.md`** — what changed for the customer, by date.

## Rules

- **Docs in the same PR as the code.** A task isn't done until the pages describing the changed code are updated. If a change alters nothing described (a typo, layout), the PR description gets a line "docs: not needed — <why>".
- **Anything new must be described:** an environment variable, a table, a scheduled job, an API address, an interface page, a script, a test.
- **The owner's decisions** — with a date and a name: "Anna 24.11: card payments only".
- **Don't retell the code line by line** — describe the structure, the connections and the "why".
- **Delete what's outdated** rather than piling it up: the history is in git.

## Suggest to the owner (once)

A docs check script, in CI or as one command, that finds:
- dead links and paths;
- anything enumerable (variables, tables, addresses) that isn't described;
- pages whose code changed in the branch while the pages themselves didn't.

It's cheap automation that keeps the docs from falling behind. Add it to the roadmap as a task.
