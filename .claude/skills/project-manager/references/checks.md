# Checks

The principle: **the owner doesn't do technical checks.** The manager checks — itself or with an agent, automatically. "Done" is when it's deployed and checked.

## What to check

| When | What |
|---|---|
| Accepting a PR | the task's tests, type checks, the build, the docs; screenshots from the PR |
| After a deploy | services restarted later than the merge; scheduled jobs without errors; migrations applied |
| A feature on the live product | screenshots of the screens through the service login (390/1280/1920), no page errors, the numbers add up |
| Data | a "before/after" comparison on real data, when the task is about calculations |
| A week later | the follow-up check on `recheck_on`: were there false alarms, does the effect hold |

Describe the check in the task's `next` as a recipe: a command or an address plus the expected result. Then any agent can repeat it.

## What to suggest setting up

If something's missing, suggest it to the owner as a task. One line per item: what it gives, what it costs, what they need to do.

1. **A service health page** (read-only, behind a key): the state of the services, start times, job errors, applied migrations, spending on AI and services. The owner puts the key into the project's and the sessions' environment settings — and doesn't send it in the chat.
2. **A service login for the agent** on the live product: a read-only account, so it can take screenshots as a customer would see them.
3. **A test database** named `*_test` (if the tests wipe it) and a command that brings it up.
4. **One "run everything" command** locally — the same as CI. Needed when CI minutes run out, and before every push.
5. **A screenshot script** — Playwright: a list of pages × sizes × themes, saved to a folder.
6. **A daily scheduled session** — follow-up checks on `recheck_on` and a morning health round. If it finds a bug, the task goes back to "In Progress".
7. **A watchdog** — alerts to the owner's channel when a service goes quiet or a job fails several times in a row.

## How to check

- **Through an agent**, if the check is long or reads many files. Give it the recipe from `next` and ask for the result: passed or not, with numbers.
- **Don't trust "it should work".** A check is a run and an observed result: command output, a screenshot, a page's response.
- **A false alarm** (a test failed for reasons unrelated to the task) — open a task for the flaky test instead of skipping it silently.
- **CI is paid or limited** — run it only on a finished PR. The PR stays a draft while the work goes on; "ready for review" — once.

## The live product

- Read-only, until the owner allows otherwise.
- Don't print keys in output or logs.
- Payments and other irreversible actions on the live product are done by the owner, not the agent.
- Missing access — tell the owner what's needed and where they set it up. Don't work around it.
