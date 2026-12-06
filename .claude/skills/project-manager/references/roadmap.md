# Roadmap

One file, one source of truth about tasks: `docs/roadmap/roadmap.toml`. Everything else (the owner's page, a README with the list) is built from it. For a small project a Markdown table will do — what matters is that there's one source.

## A task

```toml
[meta]
updated = 2026-11-24          # date of the last evening pass
owner = "Anna"                # what to call the owner

[[task]]
id = "T-012"
title = "Card payments: first payment and receipt"
goal = "A customer pays by card in a minute and gets access right away."
parent = "T-010"              # the parent goal, if this is a step of a big task
requirements = [
  "The “Pay” button leads to the bank's page, and after paying, back with access",
  "A bank refusal — clear text, no money taken",
]
components = ["web/app/pay", "web/lib/bank.ts"]   # so parallel chats don't edit the same thing
depends = ["T-011"]
status = "Planned"
priority = "P1"               # P0 on fire, P1 important, P2 normal, P3 someday
size = "M"                    # S — half a day, M — a day or two, L — cut into steps
tests = "tests/pay.test.ts — successful payment and refusal"
next = "Waiting for the payment screen mockup."
added = 2026-11-24
```

Fields for special cases:
- `assignee` — when the project has several people, each with their own manager;
- `testing_since` — the merge date, set together with the `Auto Check` status;
- `done` — the date the task became `Completed`;
- `recheck_on` — the date of the follow-up check;
- `owner_question`, `owner_options`, `owner_advice`, `owner_default` — a card for the owner.

## Statuses

```
Planned → In Progress → Auto Check → (Manual Check) → Completed (+ recheck_on)
separately: Needs Owner · Blocked · Deferred
```

- **Planned** — described, not started.
- **In Progress** — a chat is working on it.
- **Auto Check** — merged. `next` says what to check automatically and how: the commands and the expected result. The manager's agent checks it, not the executor itself.
- **Manual Check** — only if automation can't, for example judging how something looks. An agent does it with screenshots, not the owner.
- **Completed** — deployed and checked. If it needs a check a week later (say, "no false alarms"), the task is still `Completed` and gets a `recheck_on`. Follow-up checks are done by one daily scheduled session; if it finds a bug, the task goes back to `In Progress` with a note on what broke.
- **Needs Owner** — waiting for the owner's answer. If `next` says "waiting for the owner", the status must be this one, not "In Progress".
- **Blocked** — waiting on something external (a bank, a supplier, another task).
- **Deferred** — put off deliberately, with a reason.

A dependency counts as met only at `Completed`.

## Rules

- **Lock the number right away.** Merge a new task into the main branch before starting its chat: parallel chats and other managers won't take the same number. Numbers are never reused.
- **Cut big things up.** A task longer than two days — a parent goal plus steps.
- **`next` — one or two lines:** where the task is and what's next. History belongs in the PR, not the roadmap.
- **The roadmap changes together with the code:** status, tests and next — in the same PR as the work.
- **Everyone edits only their own:** an executor — only its task's block, the manager — everything.
- **The owner's decisions** — in the task, with a date: "Anna 24.11: we go without SMS".

## The "Waiting on the owner" card

The owner goes to one place and answers briefly. The card has:
1. **The question** — one, in plain words, without code context.
2. **Something to look at** — a screenshot or a link, if it's a visual matter (required).
3. **Options** — "yes / no" or 2–3.
4. **The manager's advice** and what happens by default. For small things, the advice stands after three days without an answer.

## The owner's page

Publish the task page at **one and the same address** (not a new one each time) — for example, an Artifact built from the generated HTML. On it:
- what got done this week;
- what's in progress;
- what's waiting on their answer — the cards at the top;
- what's next.

Update it in the evening in one pass, after merging the fresh main branch first — otherwise a stale copy will overwrite other people's statuses.
