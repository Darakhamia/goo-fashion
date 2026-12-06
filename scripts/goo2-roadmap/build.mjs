// Builds the team page for the GOO 2.0 roadmap from docs/GOO_2_ROADMAP.md, so the two never diverge.
//   node scripts/goo2-roadmap/build.mjs [--date=YYYY-MM-DD]
//   node scripts/goo2-roadmap/build.mjs --lead=Давид --out=docs/managers/david.html
// Recounts progress from the task statuses, rewrites the "Обновлено … · Готово …" line of the
// Markdown, and writes docs/goo2-roadmap.html — a complete page, published as an Artifact as is.
// With --lead it writes a manager's page instead: only the tasks whose «Ведёт» names that person.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MD = path.join(ROOT, "docs/GOO_2_ROADMAP.md");

const opt = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || "";
const date = opt("date") || new Date().toLocaleDateString("sv-SE");
const lead = opt("lead");

if (lead && !opt("out")) throw new Error("--lead needs --out=docs/managers/<name>.html");
const OUT = opt("out") ? path.resolve(ROOT, opt("out")) : path.join(ROOT, "docs/goo2-roadmap.html");

const STATUS = {
  Planned: { label: "В плане", cls: "planned" },
  "In Progress": { label: "В работе", cls: "progress" },
  "Auto Check": { label: "Проверяется", cls: "progress" },
  Done: { label: "Готово", cls: "done" },
  "Needs Owner": { label: "Ждёт Давида", cls: "owner" },
  Blocked: { label: "Заблокировано", cls: "owner" },
  Deferred: { label: "Отложено", cls: "planned" },
};
const SIZE = { S: { days: 0.5, hint: "до полудня" }, M: { days: 1.5, hint: "1–2 дня" }, L: { days: 4, hint: "3–5 дней" }, XL: { days: 10, hint: "1–2 недели" } };
const FIELDS = { "Зачем": "why", "Готово, когда": "done", "Объём": "size", "Недели": "weeks", "Кто": "who", "Зависит от": "deps", "Статус": "status", "Связано": "link", "Вопрос": "ask", "Решение": "decision", "Ведёт": "lead", "Проверено": "proof" };

// ── Parse ────────────────────────────────────────────────────────────────────
const src = fs.readFileSync(MD, "utf8");
const lines = src.split("\n");
const title = lines[0].replace(/^# /, "");
const weeks = [];
const waiting = [];
const proposals = [];
const stages = [];
let intro = "";
let section = "intro";
let stage = null;
let task = null;

for (const line of lines.slice(2)) {
  let m;
  if ((m = line.match(/^## Этап (\d+)\. (.+)$/))) {
    section = "stage";
    stage = { n: m[1], name: m[2], promise: "", tasks: [] };
    stages.push(stage);
    task = null;
  } else if (line.startsWith("## ")) {
    section = /Календарь/.test(line) ? "weeks" : /Ждёт решения/.test(line) ? "waiting" : /Предложения/.test(line) ? "proposals" : "other";
  } else if (section === "intro" && line.trim() && !intro) {
    intro = line.trim();
  } else if (section === "weeks" && (m = line.match(/^- Неделя (\d+): (.+)$/))) {
    const [label, note] = m[2].split(" · ");
    weeks[Number(m[1]) - 1] = { label, note: note || "" };
  } else if ((section === "waiting" || section === "proposals") && line.startsWith("- **")) {
    const mm = line.match(/^- \*\*(.+?)\*\*\s*(.*)$/);
    (section === "waiting" ? waiting : proposals).push({ head: mm[1], body: mm[2] });
  } else if (section === "stage" && (m = line.match(/^### (G2-\d+) · (.+)$/))) {
    task = { id: m[1], title: m[2], stage: stage.n };
    stage.tasks.push(task);
  } else if (section === "stage" && task && (m = line.match(/^- ([^:]+): (.*)$/)) && FIELDS[m[1]]) {
    task[FIELDS[m[1]]] = m[2];
  } else if (section === "stage" && !task && line.trim() && !stage.promise) {
    stage.promise = line.trim();
  }
}

const tasks = stages.flatMap((s) => s.tasks);
for (const t of tasks) {
  const w = (t.weeks || "1").match(/(\d+)(?:–(\d+))?/);
  t.from = Number(w[1]);
  t.to = Number(w[2] || w[1]);
  if (!SIZE[t.size]) throw new Error(`${t.id}: unknown size "${t.size}"`);
  if (!STATUS[t.status]) throw new Error(`${t.id}: unknown status "${t.status}"`);
}
const done = tasks.filter((t) => t.status === "Done").length;
const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
const ownerTasks = tasks.filter((t) => t.status === "Needs Owner");
const days = tasks.reduce((sum, t) => sum + SIZE[t.size].days, 0);
const lastWork = Math.max(...tasks.filter((t) => !/после релиза/.test(weeks[t.to - 1]?.note || "")).map((t) => t.to));

// Keep the Markdown's progress line true.
const fresh = `Обновлено: ${date} · Готово: ${done} из ${tasks.length} (${pct} %)`;
fs.writeFileSync(MD, src.replace(/^Обновлено: .+$/m, fresh));

// A manager's page: the same page, narrowed to the tasks this person leads.
if (lead) {
  for (const s of stages) s.tasks = s.tasks.filter((t) => (t.lead || "").includes(lead));
  stages.splice(0, stages.length, ...stages.filter((s) => s.tasks.length));
  tasks.splice(0, tasks.length, ...stages.flatMap((s) => s.tasks));
  waiting.length = 0;
  proposals.length = 0;
}
const mine = {
  done: tasks.filter((t) => t.status === "Done").length,
  open: tasks.filter((t) => t.status !== "Done" && t.status !== "Deferred").length,
};

const teamUrl = (src.match(/Опубликована: (https:\/\/\S+?)\.?\s/) || [])[1] || "";

// ── Render ───────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
const chip = (t) => `<span class="st ${STATUS[t.status].cls}">${STATUS[t.status].label}</span>`;
const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const weekSpan = (t) => (t.from === t.to ? `нед. ${t.from}` : `нед. ${t.from}–${t.to}`);

const W = weeks.length;
let row = 2;
const gantt = [];
weeks.forEach((w, i) => {
  gantt.push(`<div class="wk${w.note ? " quiet" : ""}" style="grid-column:${i + 2}"><b>${i + 1}</b><span>${esc(w.label)}</span></div>`);
});
const cols = weeks.map((w, i) => `<div class="col${w.note ? " hatch" : ""}" style="grid-column:${i + 2};grid-row:2/ROWEND"></div>`);
for (const s of stages) {
  gantt.push(`<div class="sg" style="grid-row:${row}">Этап ${s.n}. ${esc(s.name)}</div>`);
  row++;
  for (const t of s.tasks) {
    gantt.push(`<a class="lab" href="#${t.id}" data-size="${t.size}" data-st="${STATUS[t.status].cls}" style="grid-row:${row}"><i>${t.id}</i> ${esc(t.title)}</a>`);
    gantt.push(`<div class="bar ${STATUS[t.status].cls}" data-size="${t.size}" data-st="${STATUS[t.status].cls}" style="grid-row:${row};grid-column:${t.from + 1}/${t.to + 2}" title="${t.id} · ${esc(t.title)} · ${t.size}">${t.size}</div>`);
    row++;
  }
}
const ganttHtml = cols.map((c) => c.replace("ROWEND", String(row))).join("") + gantt.join("");

const sizeCols = Object.keys(SIZE)
  .map((k) => {
    const list = tasks.filter((t) => t.size === k);
    const d = list.reduce((sum, t) => sum + SIZE[k].days, 0);
    return `<div class="sz"><h3><span>${k}</span> ${SIZE[k].hint}</h3><p class="muted">${list.length} задач · ≈ ${String(d).replace(".", ",")} дн. работы</p><ul>${list
      .map((t) => `<li data-size="${t.size}" data-st="${STATUS[t.status].cls}"><a href="#${t.id}">${t.id}</a> ${esc(t.title)}</li>`)
      .join("")}</ul></div>`;
  })
  .join("");

const cards = waiting.map((c) => `<li><b>${md(c.head)}</b> ${md(c.body)}</li>`).join("");
const props = proposals.map((c) => `<li><b>${md(c.head)}</b> ${md(c.body)}</li>`).join("");

const detail = stages
  .map(
    (s) => `<section class="stage" id="stage-${s.n}"><h2>Этап ${s.n}. ${esc(s.name)}</h2><p class="lead">${md(s.promise)}</p>${s.tasks
      .map(
        (t) => `<article class="task" id="${t.id}" data-size="${t.size}" data-st="${STATUS[t.status].cls}">
<header><span class="id">${t.id}</span><h3>${esc(t.title)}</h3>${chip(t)}</header>
<p class="meta"><span>Объём <b>${t.size}</b> · ${SIZE[t.size].hint}</span><span>${weekSpan(t)} · ${esc(weeks[t.from - 1]?.label || "")}</span><span>Кто: ${esc(t.who)}</span>${t.lead ? `<span>Ведёт: <b>${esc(t.lead)}</b></span>` : ""}${t.deps && t.deps !== "—" ? `<span>После ${esc(t.deps)}</span>` : ""}</p>
<p>${md(t.why)}</p><p><span class="k">Готово, когда:</span> ${md(t.done)}</p>${t.ask ? `<p class="ask"><span class="k">Вопрос к Давиду:</span> ${md(t.ask)}</p>` : ""}${t.decision ? `<p><span class="k">Решение:</span> ${md(t.decision)}</p>` : ""}${t.proof ? `<p><span class="k">Проверено:</span> ${md(t.proof)}</p>` : ""}${t.link ? `<p class="muted">${md(t.link)}</p>` : ""}
</article>`,
      )
      .join("")}</section>`,
  )
  .join("");

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${lead ? `Задачи менеджера: ${esc(lead)}` : "Роадмап GOO 2.0"}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Poppins:wght@800&display=swap">
<style>
/* VOICE work: a team schedule, read like a newspaper graphics desk — finding first, then the chart.
   IDEA a fashion house production calendar: seasons of work laid on weeks up to the launch.
   PICTURE the 13-week timeline, one bar per task, grouped by stage; holidays hatched.
   COLOUR GOO tokens: warm paper #F4F2EE / ink #0A0A0A, dark night #0A0A0A; amber marks "waits for David", green done.
   TYPE Inter Tight (the site's face), Poppins 800 only for the GOO wordmark.
   LAYOUT title and figures across the top, decisions under them, timeline full width; on a phone it scrolls sideways. */
:root{color-scheme:light dark;--bg:light-dark(#F4F2EE,#0A0A0A);--surface:light-dark(#FFFFFF,#141414);--ink:light-dark(#0A0A0A,#F0EEE8);--muted:light-dark(#6B6B6B,#8E8E89);--line:light-dark(#E4E1DA,#232321);--soft:light-dark(rgba(10,10,10,.05),rgba(240,238,232,.07));--owner:light-dark(#9A6A12,#D9A441);--done:light-dark(#2F7D50,#5DB585);--prog:light-dark(#2F5E99,#7FA7D9);--sans:"Inter Tight",system-ui,-apple-system,"Segoe UI",sans-serif}
:root[data-theme=light]{color-scheme:light}
:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:24px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased;overflow-x:clip}
.band{padding:clamp(28px,4vw,56px) max(5vw,16px)}
.wrap{max-width:1240px;margin:0 auto}
a{color:inherit}
code{font-size:.9em;background:var(--soft);padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
.top{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:32px 48px;align-items:end;border-bottom:1px solid var(--line);padding-bottom:28px}
.mark{font:800 15px/1 Poppins,var(--sans);letter-spacing:.18em;margin:0 0 18px}
h1{font-size:clamp(34px,5vw,52px);line-height:1.05;letter-spacing:-.02em;margin:0;text-wrap:balance;font-weight:700}
.finding{font-size:17px;color:var(--muted);margin:14px 0 0;max-width:60ch}
.figs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 20px}
.fig b{display:block;font-size:clamp(28px,3.4vw,40px);line-height:1;letter-spacing:-.02em;font-weight:700;white-space:nowrap}
.fig span{display:block;font-size:13px;color:var(--muted);margin-top:6px}
.fig.owner b{color:var(--owner)}
h2{font-size:clamp(24px,2.6vw,32px);line-height:1.1;letter-spacing:-.02em;margin:0 0 6px;font-weight:700}
.lead{color:var(--muted);margin:0 0 20px;max-width:70ch}
.muted{color:var(--muted);font-size:14px}
.decide{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;margin-top:32px}
.decide ul{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.decide li{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px 16px;font-size:15px}
.decide .wait li{border-left:3px solid var(--owner)}
.decide li b{display:block;margin-bottom:2px}
.tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}
.tools span{font-size:14px;color:var(--muted);margin-right:4px}
.tools button{font:500 15px var(--sans);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:999px;min-height:44px;padding:0 16px;cursor:pointer}
.tools button:hover{border-color:var(--muted)}
.tools button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.tools button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
.gantt{display:grid;grid-template-columns:minmax(220px,300px) repeat(${W},minmax(44px,1fr));min-width:860px;position:relative;padding-bottom:8px}
.wk{grid-row:1;padding:12px 4px 10px;text-align:center;border-bottom:1px solid var(--line);font-size:13px;line-height:1.25;position:sticky;top:0}
.wk b{display:block;font-size:15px}
.wk span{display:block;color:var(--muted);white-space:nowrap;font-size:12.5px}
.wk.quiet b{color:var(--muted)}
.col{border-left:1px solid var(--line)}
.col.hatch{background:repeating-linear-gradient(135deg,var(--soft) 0 6px,transparent 6px 12px)}
.sg{grid-column:1/-1;padding:16px 16px 6px;font-weight:700;font-size:14px;position:relative;z-index:1}
.lab{grid-column:1;padding:4px 12px 4px 16px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-decoration:none;position:relative;z-index:1;line-height:24px}
.lab:hover{text-decoration:underline}
.lab i{font-style:normal;color:var(--muted);font-variant-numeric:tabular-nums;margin-right:4px}
.bar{margin:5px 3px;border-radius:6px;background:var(--ink);color:var(--bg);font:600 12.5px/22px var(--sans);text-align:center;position:relative;z-index:1}
.bar.owner{background:var(--owner);color:#fff}
.bar.done{background:var(--done);color:#fff}
.bar.progress{background:var(--prog);color:#fff}
.legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;color:var(--muted);margin-top:12px}
.legend i{display:inline-block;width:18px;height:10px;border-radius:3px;background:var(--ink);margin-right:6px;vertical-align:middle}
.legend .o{background:var(--owner)}
.legend .p{background:var(--prog)}
.legend .d{background:var(--done)}
.legend .h{background:repeating-linear-gradient(135deg,var(--muted) 0 3px,transparent 3px 6px);border:1px solid var(--line)}
.sizes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.sz{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px}
.sz h3{margin:0;font-size:15px;font-weight:500;color:var(--muted)}
.sz h3 span{font-size:28px;font-weight:700;color:var(--ink);margin-right:6px;letter-spacing:-.02em}
.sz p{margin:4px 0 10px}
.sz ul{list-style:none;padding:0;margin:0;display:grid;gap:6px;font-size:14px}
.sz a{color:var(--muted);text-decoration:none;font-variant-numeric:tabular-nums;margin-right:4px}
.stage{margin-top:44px}
.task{border-top:1px solid var(--line);padding:18px 0;display:grid;gap:6px}
.task header{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px}
.task h3{margin:0;font-size:18px;line-height:1.3;font-weight:600;flex:1 1 20em}
.task p{margin:0;max-width:78ch}
.id{font-variant-numeric:tabular-nums;color:var(--muted);font-weight:600;font-size:15px}
.meta{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;color:var(--muted)}
.k{font-weight:600}
.ask{border-left:3px solid var(--owner);padding-left:10px}
.st{font-size:13px;font-weight:600;border-radius:999px;padding:2px 10px;border:1px solid var(--line);white-space:nowrap}
.st.owner{color:var(--owner);border-color:var(--owner)}
.st.done{color:var(--done);border-color:var(--done)}
.st.progress{color:var(--prog);border-color:var(--prog)}
.dim{opacity:.22}
.task.dim,.sz li.dim{display:none}
@media(max-width:900px){.top,.decide{grid-template-columns:minmax(0,1fr)}.sizes{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.sizes{grid-template-columns:minmax(0,1fr)}.decide{gap:28px}}
@media(prefers-reduced-motion:no-preference){.bar{transition:opacity .2s}}
</style>
</head>
<body>
<div class="band"><div class="wrap">
${lead ? `<div class="top">
<div><p class="mark">GOO</p><h1>Задачи: ${esc(lead)}</h1>
<p class="finding">${tasks.length ? `${esc(lead)} ведёт ${tasks.length} ${plural(tasks.length, "задачу", "задачи", "задач")} роадмапа GOO 2.0: готово ${mine.done}, открыто ${mine.open}.` : `Пока ${esc(lead)} не ведёт ни одной задачи.`} Общий план — ${teamUrl ? `<a href="${esc(teamUrl)}">на странице роадмапа</a>` : "на странице роадмапа"}.</p></div>
<div class="figs">
<div class="fig"><b>${tasks.length}</b><span>задач ведёт</span></div>
<div class="fig"><b>${mine.done}</b><span>готово</span></div>
<div class="fig"><b>${tasks.filter((t) => t.status === "In Progress" || t.status === "Auto Check").length}</b><span>в работе</span></div>
<div class="fig owner"><b>${tasks.filter((t) => t.status === "Needs Owner" || t.status === "Blocked").length}</b><span>ждут ответа или заблокированы</span></div>
</div>
</div>
` : `<div class="top">
<div><p class="mark">GOO</p><h1>${esc(title.replace(/^Роадмап /, ""))}</h1>
<p class="finding">${tasks.length} задач в ${stages.length} этапах за ${lastWork} недель: старт 7 декабря, выход — конец февраля 2027. Первыми идут почта, скорость базы и уборка, следом новый вид сайта и онбординг, затем трафик, AI и каталог.</p></div>
<div class="figs">
<div class="fig"><b>${tasks.length}</b><span>задач, готово ${done} (${pct} %)</span></div>
<div class="fig"><b>≈ ${Math.round(days)}</b><span>дней работы исполнителей</span></div>
<div class="fig"><b>${lastWork} нед.</b><span>до выхода: ${esc(weeks[0].label.replace(/–\d+/, ""))} — ${esc(weeks[lastWork - 1].label.replace(/^\d+–/, ""))}</span></div>
<div class="fig owner"><b>${waiting.length + ownerTasks.length - ownerTasks.filter((t) => waiting.some((w) => w.body.includes(t.id))).length}</b><span>вопросов ждут Давида</span></div>
</div>
</div>
<div class="decide">
<div class="wait"><h2>Ждёт решения Давида</h2><p class="lead">Вопросы к задачам — в их карточках ниже, выделены жёлтым.</p>${cards ? `<ul>${cards}</ul>` : "<p>Общих вопросов сейчас нет.</p>"}</div>
<div><h2>Предложения менеджера</h2><p class="lead">Ещё не одобрены: принятое войдёт в задачи.</p><ul>${props}</ul></div>
</div>
`}</div></div>

<div class="band" style="padding-top:0"><div class="wrap">
<h2>План по неделям</h2>
<p class="lead">Строка — задача, полоса — недели, буква — объём. Нажмите на задачу, чтобы открыть её карточку.</p>
<div class="tools" role="group" aria-label="Фильтр по объёму"><span>Показать:</span>
<button type="button" id="f-all" data-f="all" aria-pressed="true">Все</button>
${Object.keys(SIZE).map((k) => `<button type="button" id="f-${k}" data-f="${k}" aria-pressed="false">${k} · ${SIZE[k].hint}</button>`).join("\n")}
<button type="button" id="f-owner" data-f="owner" aria-pressed="false">Ждёт Давида</button>
</div>
<div class="scroll"><div class="gantt">${ganttHtml}</div></div>
<div class="legend"><span><i></i>в плане</span><span><i class="p"></i>в работе</span><span><i class="d"></i>готово</span><span><i class="o"></i>ждёт решения Давида</span><span><i class="h"></i>праздники и время после выхода</span><span>S — до полудня · M — 1–2 дня · L — 3–5 дней · XL — 1–2 недели</span></div>
</div></div>

<div class="band" style="padding-top:0"><div class="wrap">
<h2>От быстрых задач к большим</h2>
<p class="lead">Те же задачи по объёму работы. Быстрые можно раздать параллельно уже на первой неделе, большие режутся на шаги при старте.</p>
<div class="sizes">${sizeCols}</div>
</div></div>

<div class="band" style="padding-top:0"><div class="wrap">
${detail}
<p class="muted" style="margin-top:40px">Источник — <code>docs/GOO_2_ROADMAP.md</code>, страница собрана ${esc(date)}. Ревью, из которого вырос план: <code>docs/TEAM_REVIEW_2026-12-05.md</code>.</p>
</div></div>
<script>
{
  const buttons = [...document.querySelectorAll(".tools button")];
  const items = [...document.querySelectorAll("[data-size]")];
  const apply = (f) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === f)));
    items.forEach((el) => {
      const on = f === "all" || el.dataset.size === f || (f === "owner" && el.dataset.st === "owner");
      el.classList.toggle("dim", !on);
    });
  };
  buttons.forEach((b) => b.addEventListener("click", () => apply(b.dataset.f)));
}
</script>
</body>
</html>
`;

fs.writeFileSync(OUT, html);
console.log(`${path.relative(ROOT, OUT)}: ${tasks.length} tasks, ${tasks.filter((t) => t.status === "Done").length} done, ${stages.length} stages`);
