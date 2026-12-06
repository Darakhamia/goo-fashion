#!/usr/bin/env node
// Проверка документации docs/wiki/ (G2-06). Запускает CI-задача «docs: wiki».
//
// Что ловит:
//   1. Битые ссылки: относительная ссылка [..](путь) из страницы wiki ведёт
//      на файл, которого нет. Пути в строке <!-- wiki:code … --> тоже должны быть.
//   2. Страницы без входа: .md в docs/wiki/, на который нет ссылки из README.md
//      (кроме решений в adr/ — на них ведёт ссылка на саму папку).
//   3. Неописанные таблицы: таблица из supabase/migrations/*.sql, исходной
//      схемы (supabase-schema.sql, supabase-migration-*.sql) или
//      scripts/ci/tables-without-migration.sql, имя которой
//      не встречается в wiki в `обратных кавычках`.
//   4. Неописанные переменные: переменная из .env.example без упоминания
//      `ИМЯ` в wiki.
//   5. Только в PR (--base=<sha>): код из строки wiki:code какой-то страницы
//      изменился, а сама страница нет. Исключение — строка
//      «docs: не нужно — почему» в описании PR или в сообщении коммита PR.
//
// Запуск:
//   node scripts/wiki-check.mjs                      проверки 1–4
//   node scripts/wiki-check.mjs --base=origin/master  плюс проверка 5
// В CI описание PR читается через GitHub API (переменные PR_NUMBER,
// GITHUB_REPOSITORY, GH_TOKEN), поэтому «Re-run» видит свежее описание.
// Локально описание можно передать через PR_BODY.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const WIKI = join(ROOT, "docs/wiki");
const EXEMPT_RE = /docs:\s*не\s+нужно\s*[—–-]+\s*\S/i;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.length ? v.join("=") : true];
  }),
);

const errors = [];
const fail = (msg) => errors.push(msg);
const rel = (p) => relative(ROOT, p).split("\\").join("/");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
}

const pages = walk(WIKI).sort();
const text = new Map(pages.map((p) => [p, readFileSync(p, "utf8")]));

// Строка <!-- wiki:code a b c --> → список путей от корня репозитория.
function codePaths(src) {
  const m = src.match(/<!--\s*wiki:code\s+([\s\S]*?)-->/);
  return m ? m[1].split(/\s+/).filter(Boolean) : [];
}

// ── 1. Ссылки ────────────────────────────────────────────────────────────────
for (const [page, src] of text) {
  // Код в ``` и `…` не проверяем: там примеры, а не ссылки.
  const prose = src.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const m of prose.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = decodeURIComponent(target.split("#")[0]);
    if (!path) continue;
    if (!existsSync(resolve(dirname(page), path))) {
      fail(`${rel(page)}: битая ссылка «${target}»`);
    }
  }
  for (const p of codePaths(src)) {
    if (!existsSync(join(ROOT, p))) {
      fail(`${rel(page)}: в строке wiki:code нет такого пути «${p}»`);
    }
  }
}

// ── 2. Страницы без входа из README ──────────────────────────────────────────
const readme = text.get(join(WIKI, "README.md")) ?? "";
for (const page of pages) {
  const r = relative(WIKI, page).split("\\").join("/");
  if (r === "README.md" || r.startsWith("adr/")) continue;
  if (!readme.includes(`](${r})`)) {
    fail(`docs/wiki/${r}: на страницу нет ссылки из docs/wiki/README.md`);
  }
}

// Всё, что написано в wiki в `обратных кавычках`, — словарь упоминаний.
const mentioned = new Set();
for (const src of text.values()) {
  for (const m of src.matchAll(/`([^`\n]+)`/g)) {
    for (const w of m[1].split(/[^A-Za-z0-9_]+/)) if (w) mentioned.add(w);
  }
}

// ── 3. Таблицы ───────────────────────────────────────────────────────────────
const schemaFiles = [
  ...readdirSync(join(ROOT, "supabase/migrations"))
    .filter((f) => /^[0-9]{3}_[a-z0-9_]+\.sql$/.test(f))
    .map((f) => join(ROOT, "supabase/migrations", f)),
  ...readdirSync(ROOT)
    .filter((f) => f === "supabase-schema.sql" || /^supabase-migration-.*\.sql$/.test(f))
    .map((f) => join(ROOT, f)),
  // Таблицы, которые на проде есть, а ни один файл их не создаёт (только для CI).
  join(ROOT, "scripts/ci/tables-without-migration.sql"),
];
const tables = new Map(); // имя → где создана
for (const f of schemaFiles) {
  const sql = readFileSync(f, "utf8").replace(/--.*$/gm, "");
  const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z0-9_]+)"?/gi;
  for (const m of sql.matchAll(re)) {
    const name = m[1].toLowerCase();
    if (!tables.has(name)) tables.set(name, rel(f));
  }
}
for (const [name, file] of tables) {
  if (!mentioned.has(name)) {
    fail(`таблица \`${name}\` (${file}) не описана ни на одной странице wiki`);
  }
}

// ── 4. Переменные окружения ──────────────────────────────────────────────────
const envVars = new Set();
for (const line of readFileSync(join(ROOT, ".env.example"), "utf8").split("\n")) {
  const m = line.match(/^#?\s*([A-Z][A-Z0-9_]+)=/);
  if (m) envVars.add(m[1]);
}
for (const v of envVars) {
  if (!mentioned.has(v)) {
    fail(`переменная \`${v}\` из .env.example не описана ни на одной странице wiki`);
  }
}

// ── 5. Код раздела изменился, страница нет ───────────────────────────────────
let diffNote = "";
if (args.base) {
  const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8" });
  const changed = git("diff", "--name-only", `${args.base}...HEAD`)
    .split("\n")
    .filter(Boolean);
  const changedSet = new Set(changed);

  const stale = [];
  for (const [page, src] of text) {
    const paths = codePaths(src);
    if (!paths.length || changedSet.has(rel(page))) continue;
    const hits = changed.filter((f) =>
      paths.some((p) => f === p || f.startsWith(p.endsWith("/") ? p : `${p}/`)),
    );
    if (hits.length) stale.push({ page: rel(page), hits });
  }

  if (stale.length) {
    let body = process.env.PR_BODY ?? "";
    const { PR_NUMBER, GITHUB_REPOSITORY } = process.env;
    if (!body && PR_NUMBER && GITHUB_REPOSITORY) {
      try {
        body = execFileSync(
          "gh",
          ["api", `repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}`, "--jq", ".body // \"\""],
          { encoding: "utf8" },
        );
      } catch {
        console.warn("Не удалось прочитать описание PR, смотрю только коммиты.");
      }
    }
    const log = git("log", "--format=%B", `${args.base}..HEAD`);
    if (EXEMPT_RE.test(body) || EXEMPT_RE.test(log)) {
      diffNote = "Код разделов менялся, страницы нет — есть строка «docs: не нужно — …», пропускаю.";
    } else {
      for (const { page, hits } of stale) {
        fail(
          `${page}: код раздела изменился, страница нет (${hits.slice(0, 5).join(", ")}${hits.length > 5 ? ", …" : ""}). ` +
            "Обновите страницу или добавьте в описание PR строку «docs: не нужно — почему».",
        );
      }
    }
  }
}

// ── Итог ─────────────────────────────────────────────────────────────────────
const summary = `wiki: ${pages.length} страниц, ${tables.size} таблиц, ${envVars.size} переменных`;
if (diffNote) console.log(diffNote);
if (errors.length) {
  console.error(`${summary}. Ошибок: ${errors.length}\n`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(`${summary}. Всё в порядке.`);
