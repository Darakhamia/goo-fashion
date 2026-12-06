# Changing managers

A long chat is expensive (every reply rereads the whole context) and loses details when it's compacted. So managers are changed: once a week, or sooner if the chat has grown big. The change mustn't depend on the chat's memory — everything needed lives in the repository.

## When it's time

- The session info (`get_session` → `context_usage.used_tokens / max_tokens`) shows more than ~60%.
- There has been a second automatic context compaction: the chat starts with a "summary of the previous conversation".
- A week has passed.
- You notice you're asking again about things already decided.

Start the handoff early: it needs room of its own.

## The outgoing manager

Tell the owner: "The chat has grown big — I'm handing over to a new manager, it'll take a few minutes." Then:

1. **Update the "Manager state" section** in `docs/roadmap/handoff.md` — no longer than 40 lines:
   - this chat's id — the new manager uses it to find the executor chats;
   - open chats: id, task, what they're waiting for;
   - PRs being merged and where they stand;
   - what was promised to the owner and what's expected from them;
   - scheduled tasks and reminders: when, what to do;
   - anything important that only you remember and that isn't in the roadmap.
2. **Save to the repository what lives only in your container:** temporary scripts, how the pages are built, the addresses of published pages.
3. **Merge it as one PR.** Don't start new tasks or chats.
4. **Give the owner a ready prompt** for the new chat (below) and answer "handed over". Do no more work after that.

## The prompt for the new chat

Give it to the owner in full, in their language, so they can paste it in one piece:

```
You're the new manager of the <name> project. Load the project-manager skill.
Repository: <address>, main branch: <branch>.
The previous manager: chat <id>. Its state is in docs/roadmap/handoff.md,
the "Manager state" section.
Take over: read AGENTS.md, handoff.md and the roadmap; check open and
merged PRs and the product's health; find the previous manager's chats
and run them yourself; write me a short summary — what's in progress,
what's waiting on me, where you're starting; call yourself "Manager" and
archive the previous chat.
```

If you can create sessions yourself, you can start the new chat with this prompt and give the owner the link. But the previous chat is archived by the new manager, not by you: otherwise the work is left hanging if the start fails.

## The new manager

1. **Read** `AGENTS.md`, your section in `handoff.md` and the top of the roadmap.
2. **Check:**
   - the roadmap;
   - open and recently merged PRs;
   - the live product's health.
3. **Find the previous manager's chats.** The list of sessions whose parent is its id; titled "T-NNN: …" or "Decision: …". Read their latest summaries and run them yourself from here on.
4. **Write the owner a short summary:**
   - what's in progress;
   - what's waiting on their answer;
   - where you're starting.
5. **Call yourself "Manager"** and archive the previous chat.

## At the end of every session

Even without a change of managers, update the "State" section in `handoff.md` (up to 40 lines): open chats, PRs, promises, expectations, schedule. Then a change at any moment takes minutes, not hours.
