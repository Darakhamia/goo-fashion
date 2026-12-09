import type { Message } from "../en";

/** Settings (with EmbeddingsCard). Keys start with "settings." unless shared with the core dictionary. */
export const settingsEn = {
  // The page. The title is nav.settings.
  "settings.subtitle": "The database, the homepage look, the OpenAI key and embeddings.",
  "settings.nav": "Settings sections",
  "settings.nav.schema": "Database",
  "settings.nav.openai": "OpenAI key",
  "settings.denied": "Access denied. Your account is not in the admin allowlist.",
  "settings.deniedHint": "Add your Clerk user ID to the {env} environment variable to get access.",
  "settings.unreachable": "Could not reach the server.",
  "settings.checking": "Checking…",
  "settings.saveFailed": "Save failed.",
  "settings.networkRetry": "Network error. Try again.",
  "settings.savedHomepage": "Saved. The homepage shows it on its next load.",
  "settings.savePartial": "Not everything was saved. The section that failed says why.",

  // Database schema. A missing column's own sentence comes from the server, in English.
  "settings.schema.title": "Database schema",
  "settings.schema.description": "Tables and columns the code relies on. A missing one quietly switches a feature off.",
  "settings.schema.helpLabel": "How the schema check works",
  "settings.schema.help":
    "Tables and optional columns the code relies on. A missing column is never an error: the row saves without it, so the feature it carries quietly stops working.",
  "settings.schema.checkFailed": "Check failed ({status}).",
  "settings.schema.allPresent": { one: "{count} column present", other: "All {count} columns present" },
  "settings.schema.missing": { one: "{count} column missing", other: "{count} columns missing" },
  "settings.schema.run": "Run {migration}.",
  "settings.schema.notApplied": { one: "{count} migration not applied", other: "{count} migrations not applied" },
  "settings.schema.showPresent": { one: "Show {count} present column", other: "Show {count} present columns" },
  "settings.schema.runInOrder": "Run, in order (numbered files are in {dir}, {file} is at the repo root): {list}",
  "settings.schema.recheck": "Re-check",
  "settings.schema.deploy.manual":
    "Migrations are still applied by hand. Run {file} once in the Supabase SQL editor — after that every deploy applies new migration files by itself, before the site starts.",
  "settings.schema.deploy.auto": "New migration files are applied automatically on every deploy.",
  "settings.schema.deploy.pending":
    "Not applied yet: {list}. The next deploy applies them; if one is still here after a deploy, the line below or the deploy log says why.",
  "settings.schema.deploy.lastOk": "Last deploy, {date}: nothing new to apply.",
  "settings.schema.deploy.lastApplied": "Last deploy, {date}: applied {list}.",
  "settings.schema.deploy.lastFailed": "Last deploy, {date}: {file} failed and was rolled back — {error}",
  "settings.schema.deploy.applyNow": "Apply now",
  "settings.schema.deploy.applying": "Applying…",
  "settings.schema.deploy.applyHint": "Runs the deploy's migration step again, for files this build already carries.",
  "settings.schema.deploy.unreadable": "Could not read which migrations the deploy applied: {error}",

  // The look on the homepage's first screen (G2-79).
  "settings.look.title": "Homepage look",
  "settings.look.description": "The look on the first screen of the homepage, with its pieces.",
  "settings.look.helpLabel": "How the homepage look works",
  "settings.look.help":
    "Choose a published look for the first screen of the homepage. The homepage shows it as soon as you save. Reset: each day the next of the looks marked “On homepage” in Outfits, or one of the newest when none are marked. If the chosen look is unpublished or deleted, the homepage quietly goes back to the look of the day.",
  "settings.look.loading": "Loading the homepage look…",
  "settings.look.loadFailed": "Could not load the homepage look ({status}).",
  "settings.look.loadFailedNetwork": "Could not reach the server to load the homepage look.",
  "settings.look.saveOff": "Saving is off until the current look loads, so the live homepage is not changed by mistake.",
  "settings.look.none": "Not chosen: each day the homepage shows the next look marked “On homepage” in Outfits.",
  "settings.look.gone": "The chosen look is no longer published. The homepage shows the look of the day until you choose another.",
  "settings.look.pieces": { one: "{count} piece", other: "{count} pieces" },
  // The stand clicks these buttons by their names.
  "settings.look.choose": "Choose a look",
  "settings.look.noPicture": "No picture",
  "settings.look.change": "Change",
  "settings.look.reset": "Reset",
  "settings.look.looksFailed": "Looks did not load ({status}).",
  "settings.look.looksFailedNetwork": "Looks did not load (network error).",

  // The look picker.
  "settings.picker.chooseLook": "click a look to choose it",
  "settings.picker.done": "Done",
  "settings.picker.searchLooks": "Search looks by name or style…",
  "settings.picker.noOutfits": "No published looks yet.",
  "settings.picker.look": "look",

  // OpenAI API key. Nothing here calls the key's test or save on its own.
  "settings.openai.title": "OpenAI API key",
  "settings.openai.description":
    "Shared by blog drafts, AI emails, the parser’s AI extraction and semantic search. Never sent to the browser.",
  "settings.openai.helpLabel": "What the OpenAI key is used for",
  "settings.openai.help":
    "Shared key for everything on the site that calls OpenAI: blog post generation, AI-written emails, AI extraction in the parser, bug reports and the stylist’s semantic search. The AI Stylist chat itself runs on Replicate and does not use it. Stored server-side and never sent to the browser.",
  "settings.openai.loadFailed": "Failed to load settings.",
  "settings.openai.loadFailedWith": "Failed to load settings: {error}",
  "settings.openai.loadFailedNetwork": "Network error loading settings.",
  "settings.openai.notConfigured": "Not configured",
  "settings.openai.offList":
    "Off until a key is added: blog post generation, AI-written emails, AI extraction in the parser, bug reports and the stylist’s semantic search.",
  "settings.openai.configured": "Configured",
  "settings.openai.viaEnv": "The key is set in the {env} environment variable. To change it, update the variable and redeploy.",
  "settings.openai.inDb": "Stored in the database. The raw key is never sent back to the browser.",
  "settings.openai.replaceHint": "Enter a new key to replace the current one.",
  "settings.openai.newKey": "New API key",
  "settings.openai.key": "API key",
  "settings.openai.showKey": "Show key",
  "settings.openai.hideKey": "Hide key",
  "settings.openai.valid": "The key works: the OpenAI API answered.",
  "settings.openai.invalid": "Key invalid or no quota",
  "settings.openai.testFailed": "Validation failed",
  "settings.openai.clearFailed": "Clear failed.",
  "settings.openai.test": "Test key",
  "settings.openai.testing": "Testing…",
  "settings.openai.update": "Update",
  "settings.openai.clear": "Clear",
  "settings.openai.clearing": "Clearing…",
  "settings.openai.clearConfirm": "Remove the stored OpenAI API key?",
  "settings.openai.clearConfirmBody":
    "Until a new key is added, these stop working: blog post generation, AI-written emails, AI extraction in the parser, bug reports and the stylist’s semantic search.",
  "settings.openai.clearConfirmAction": "Remove key",

  // Embeddings (EmbeddingsCard).
  "settings.embed.title": "Embeddings",
  "settings.embed.description": "Vectors behind the stylist’s search by meaning. Imports don’t create them; a backfill here does.",
  "settings.embed.helpLabel": "How embeddings work",
  "settings.embed.help":
    "Vectors behind the stylist’s semantic search and the {knn} mode of field mining. Imports don’t create them, so new products stay without one until a backfill runs here. The chat searches by meaning only when the server has {env} on; otherwise it uses keyword search. Uses the OpenAI key above.",
  "settings.embed.checking": "Checking coverage…",
  "settings.embed.loadFailed": "Could not load coverage ({status}).",
  "settings.embed.coverage": {
    one: "{done} of {count} product embedded · {pct}%",
    other: "{done} of {count} products embedded · {pct}%",
  },
  "settings.embed.coverageLabel": "Embedding coverage",
  "settings.embed.missing": "{count} without an embedding.",
  "settings.embed.run": "This run: {count} embedded",
  "settings.embed.runFailed": "{count} failed",
  "settings.embed.done": "Every product has an embedding.",
  "settings.embed.backfillFailed": "Backfill failed ({status}).",
  "settings.embed.emptyBatch": "The last batch embedded nothing; stopped.",
  "settings.embed.unknownLeft": "Could not tell how many products are left; stopped.",
  "settings.embed.networkSaved": "Network error. The batches already finished are saved.",
  "settings.embed.confirm": { one: "Embed {count} product?", other: "Embed {count} products?" },
  "settings.embed.confirmBody": {
    one: "This sends {count} request to OpenAI, billed to the key above. You can stop between batches.",
    other: "This sends {count} requests to OpenAI, billed to the key above. You can stop between batches.",
  },
  "settings.embed.confirmAction": { one: "Embed {count} product", other: "Embed {count} products" },
  "settings.embed.backfill": "Backfill missing",
  "settings.embed.embedding": "Embedding…",
  "settings.embed.stop": "Stop after this batch",
  "settings.embed.stopping": "Stopping after this batch…",
  "settings.embed.refresh": "Refresh",
} as const satisfies Record<string, Message>;
