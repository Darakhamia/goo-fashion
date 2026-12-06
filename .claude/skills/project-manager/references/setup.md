# Skeleton for a new project

Set it up if the project has no rules, roadmap or documentation. All of it in one PR (or one folder, if there's no repository). To the owner — one line: "Set up the rules, the roadmap and the docs — every chat works from them from now on."

## Files

```
AGENTS.md                  — rules for all agents and people (the main file)
CLAUDE.md                  — one line: @AGENTS.md
docs/roadmap/roadmap.toml  — the roadmap, the single source of tasks
docs/roadmap/handoff.md    — the manager's state, for handing over
docs/wiki/README.md        — contents of the technical documentation
docs/wiki/repository.md    — the map: what lives where
docs/adr/                  — decision records: why it's this way (0001-….md)
docs/design/system.md      — the design system (after the first mockups)
docs/known-issues.md       — known problems and workarounds
```

If the project already has its own order (Notion, Linear, another roadmap format), don't break it: agree with the owner in one line where the source of tasks is, and write that into `AGENTS.md`.

## What goes into AGENTS.md

Briefly, by section:

1. **Where to start** — links to the wiki, the file map, the roadmap, the decisions.
2. **How we work** — the manager and the executors:
   - the manager doesn't write code; it edits the roadmap and the rules;
   - an executor — one task, chat title "T-NNN: short title";
   - whatever turns up along the way becomes a new task, not a fix "while we're here";
   - don't take other people's tasks.
3. **Done** — "done" = deployed and checked automatically; the roadmap statuses.
4. **The owner** — their name; talk briefly and in plain words; what only they decide.
5. **Rules that are easy to break** — the project's dangerous places. Add to them as soon as something breaks: the rule, with the reason why.
6. **Docs together with code** — a task isn't done until the wiki is updated.
7. **Checks before pushing** — which commands, where the test database is (its name must be `*_test` if the tests wipe the database).
8. **Language** — of the docs, the interface, the commit messages.

## First fill

- **Roadmap:** the parent goal and the first tasks from step 3.
- **Wiki:** a page for every subsystem that already exists in the code (short is fine), and `repository.md`.
- **ADR 0001** — the main decisions made in steps 1–2.
- **handoff.md** — a "Manager state" section with this chat's id.
