"use client";

import { useState, useEffect } from "react";
import type { Outfit } from "@/lib/types";
import { styleLabel } from "@/lib/style-keywords";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/Toast";
import { HelpButton, HelpPanel, useHelp } from "@/components/admin/HelpToggle";
import { AdminPage, SectionNav, useScrollSpy } from "@/components/admin/AdminPage";
import { FormPanel, FormSection } from "@/components/admin/FormSection";
import { SaveBar } from "@/components/admin/SaveBar";
import { Badge } from "@/components/admin/Badge";
import { PageHeader } from "@/components/admin/PageHeader";
import { btn, FIELD_LABEL, INPUT } from "../_ui/recipes";
import { useT, type T } from "../_i18n";
import EmbeddingsCard from "./EmbeddingsCard";
import { Spinner, LoadingLine, sayFailure, withSlots, type Failure } from "./recipes";
import { Modal } from "@/components/admin/Modal";

interface KeyStatus {
  configured: boolean;
  source: "env" | "database" | null;
  maskedKey?: string;
}

// ── Homepage look (G2-79) ────────────────────────────────────────────────────

/** A published look as the picker and the preview show it. */
interface LookItem {
  id: string;
  name: string;
  imageUrl: string;
  /** Its styles; "" when it has none. */
  sub: string;
  pieces: { id: string; name: string; imageUrl: string }[];
}

/** The pieces the preview shows under the look's picture. */
const PREVIEW_PIECES = 6;

/**
 * Where a saved selection is in loading. Until it is "ready" the editor has no
 * idea what is live, so Save stays off: saving the empty placeholder would
 * change the live homepage.
 */
type LoadState = "loading" | "ready" | "error";

// ── Database schema check ────────────────────────────────────────────────────

interface SchemaCheck {
  table: string;
  column: string;
  migration: string;
  breaks: string;
  present: boolean;
  error?: string;
}

interface SchemaReport {
  ok: boolean;
  checks: SchemaCheck[];
  missingMigrations: string[];
  /** The super admin may re-run the deploy's migration step from here. */
  canApply?: boolean;
  /** Migrations the deploy applies (scripts/migrate.mjs). */
  deploy?: {
    automatic: boolean;
    pending: string[];
    lastRun: { at: string; applied: string[]; failed: string | null; error: string | null } | null;
    error?: string;
  };
}

/** The deploy's side of migrations: still by hand, or automatic and how the last run went. */
function DeployMigrations({
  deploy,
  canApply,
  onApplied,
  t,
}: {
  deploy: NonNullable<SchemaReport["deploy"]>;
  canApply: boolean;
  onApplied: () => void;
  t: T;
}) {
  const [applying, setApplying] = useState(false);
  const [log, setLog] = useState("");
  const mono = (s: string) => <span className="font-mono text-[var(--foreground)]">{s}</span>;
  const applyNow = async () => {
    setApplying(true);
    try {
      const res = await fetch("/api/admin/migrations", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      setLog(String(json.log || json.error || `HTTP ${res.status}`));
    } catch {
      setLog(t("settings.unreachable"));
    } finally {
      setApplying(false);
      onApplied();
    }
  };
  const run = deploy.lastRun;
  const date = run ? new Date(run.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  return (
    <div className="mt-3 space-y-1.5 text-[11px] text-[var(--foreground-muted)] leading-relaxed">
      {deploy.error ? (
        <p className="text-[var(--err)]">{t("settings.schema.deploy.unreadable", { error: deploy.error })}</p>
      ) : !deploy.automatic ? (
        <p>{withSlots(t("settings.schema.deploy.manual"), { file: mono("supabase/migrations/026_migration_runner.sql") })}</p>
      ) : (
        <>
          <p>{t("settings.schema.deploy.auto")}</p>
          {deploy.pending.length > 0 && (
            <p>{withSlots(t("settings.schema.deploy.pending"), { list: mono(deploy.pending.join(", ")) })}</p>
          )}
          {run && (
            <p className={run.failed ? "text-[var(--err)]" : undefined}>
              {run.failed
                ? withSlots(t("settings.schema.deploy.lastFailed"), { date, file: mono(run.failed), error: run.error ?? "" })
                : run.applied.length
                ? withSlots(t("settings.schema.deploy.lastApplied"), { date, list: mono(run.applied.join(", ")) })
                : t("settings.schema.deploy.lastOk", { date })}
            </p>
          )}
          {canApply && deploy.pending.length > 0 && (
            <div className="pt-1">
              <button onClick={applyNow} disabled={applying} title={t("settings.schema.deploy.applyHint")} className={btn("secondary")}>
                {applying ? t("settings.schema.deploy.applying") : t("settings.schema.deploy.applyNow")}
              </button>
            </div>
          )}
          {log && (
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-[var(--border)] p-2 font-mono text-[10px] text-[var(--foreground-muted)] whitespace-pre-wrap">
              {log}
            </pre>
          )}
        </>
      )}
    </div>
  );
}

function renderSchemaCheck(c: SchemaCheck, t: T) {
  return (
    <li key={`${c.table}.${c.column}`} className="flex items-start gap-2">
      <span
        className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
          c.present ? "bg-[var(--ok)]" : c.error ? "bg-[var(--err)]" : "bg-[var(--warn)]"
        }`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="text-[11px] text-[var(--foreground)] font-mono">
          {c.table}.{c.column}
        </p>
        {!c.present && (
          <p className="text-[11px] text-[var(--foreground-muted)] leading-relaxed">
            {/* What breaks comes from the server, in English. */}
            {c.error ? c.error : `${c.breaks} ${t("settings.schema.run", { migration: c.migration })}`}
          </p>
        )}
      </div>
    </li>
  );
}

/** A saved selection that did not load: say so, keep Save off, offer a retry. */
function SelectionLoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div>
      <p className="text-[11px] text-[var(--err)] leading-relaxed">{message}</p>
      <p className="text-[11px] text-[var(--foreground-muted)] mt-1 leading-relaxed">{t("settings.look.saveOff")}</p>
      <button onClick={onRetry} className={`mt-3 ${btn("secondary")}`}>
        {t("common.retry")}
      </button>
    </div>
  );
}

/** The chosen look: its picture, name, pieces, and Change / Reset. */
function LookPreview({
  look,
  onChange,
  onReset,
}: {
  look: LookItem;
  onChange: () => void;
  onReset: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col sm:flex-row gap-4">
      <div className="w-32 aspect-[4/5] shrink-0 rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--background)]">
        {look.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={look.imageUrl} alt={look.name} decoding="async" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[12px] text-[var(--foreground-subtle)]">
            {t("settings.look.noPicture")}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[var(--foreground)] truncate">{look.name}</p>
        <p className="text-[12px] text-[var(--foreground-subtle)] mt-0.5 truncate">
          <span className="capitalize">{look.sub}</span> · {t("settings.look.pieces", { count: look.pieces.length })}
        </p>
        {look.pieces.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("settings.look.pieces", { count: look.pieces.length })}>
            {look.pieces.slice(0, PREVIEW_PIECES).map((p) => (
              <li
                key={p.id}
                title={p.name}
                className="w-12 h-12 rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--background)]"
              >
                {p.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt={p.name} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button onClick={onChange} className={btn("secondary")}>
            {t("settings.look.change")}
          </button>
          <button onClick={onReset} className={btn("ghost")}>
            {t("settings.look.reset")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Picks one published look; the search is by name and style. */
function LookPickerModal({
  looks,
  selectedId,
  onPick,
  onClose,
}: {
  looks: LookItem[];
  selectedId: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const filtered = q ? looks.filter((p) => `${p.name} ${p.sub}`.toLowerCase().includes(q)) : looks;
  const title = t("settings.look.title");

  return (
    <Modal
      onClose={onClose}
      label={title}
      panelClassName="w-full max-w-2xl max-h-[90dvh] md:max-h-[80vh] flex flex-col rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border)] flex items-center gap-3 shrink-0">
        <div className="min-w-0">
          <p className="text-[15px] leading-[22px] font-medium text-[var(--foreground)]">{title}</p>
          <p className="text-[11px] text-[var(--foreground-subtle)] mt-0.5">{t("settings.picker.chooseLook")}</p>
        </div>
        <button onClick={onClose} className={`ml-auto ${btn("primary")}`}>
          {t("settings.picker.done")}
        </button>
      </div>

      <div className="px-5 py-3 border-b border-[var(--border)] shrink-0">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("settings.picker.searchLooks")}
          aria-label={t("settings.picker.searchLooks")}
          className={`w-full ${INPUT}`}
        />
      </div>

      <div className="overflow-y-auto overscroll-contain p-4">
        {filtered.length === 0 ? (
          <p className="text-[11px] text-[var(--foreground-subtle)] text-center py-10">{t("settings.picker.noOutfits")}</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {filtered.map((p) => {
              const selected = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onPick(p.id)}
                  aria-pressed={selected}
                  className={`relative rounded-lg overflow-hidden border text-left transition-colors ${
                    selected ? "border-[var(--foreground)]" : "border-[var(--border)] hover:border-[var(--foreground-muted)]"
                  }`}
                >
                  <div className="aspect-[4/5] bg-[var(--background)] flex items-center justify-center">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt={p.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[13px] font-semibold text-[var(--foreground-subtle)]">
                        {p.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--foreground)] text-[var(--surface)] flex items-center justify-center">
                      <svg width="9" height="9" viewBox="0 0 11 11" fill="none" aria-hidden="true">
                        <path d="M1.5 5.5L4.5 8.5L9.5 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  )}
                  <div className="px-2 py-1.5">
                    <p className="text-[12px] font-medium text-[var(--foreground)] truncate">{p.name}</p>
                    <p className="text-[12px] text-[var(--foreground-subtle)] truncate">
                      <span className="capitalize">{p.sub}</span> · {t("settings.look.pieces", { count: p.pieces.length })}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

const SECTION_IDS = ["schema", "look", "openai", "embeddings"];

/** The shape of an OpenAI project key, as the key field's example. */
const KEY_PLACEHOLDER = "sk-proj-...";

export default function SettingsPage() {
  const t = useT();
  const confirm = useConfirm();
  const toast = useToast();
  const currentSection = useScrollSpy(SECTION_IDS);
  const schemaHelp = useHelp("settings-schema");
  const lookHelp = useHelp("settings-look");
  const openaiHelp = useHelp("settings-openai");

  // ── OpenAI key state ──────────────────────────────────────────────────────
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [loadError, setLoadError] = useState<Failure>("");
  const [unauthorized, setUnauthorized] = useState(false);

  const [inputKey, setInputKey] = useState("");
  const [showInput, setShowInput] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [saveError, setSaveError] = useState<Failure>("");

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<"ok" | "fail" | null>(null);
  const [testError, setTestError] = useState<Failure>("");

  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<Failure>("");

  // ── Homepage look state ───────────────────────────────────────────────────
  /** Published looks, for the picker and the preview. */
  const [looks, setLooks] = useState<LookItem[]>([]);
  const [looksError, setLooksError] = useState<Failure>("");
  const [looksReady, setLooksReady] = useState(false);
  const [lookId, setLookId] = useState<string | null>(null);
  /** What is live: the last loaded or saved choice, for the SaveBar to compare with. */
  const [savedLookId, setSavedLookId] = useState<string | null>(null);
  const [lookLoad, setLookLoad] = useState<LoadState>("loading");
  const [lookLoadError, setLookLoadError] = useState<Failure>("");
  const [lookError, setLookError] = useState<Failure>("");
  const [pickingLook, setPickingLook] = useState(false);
  /** The SaveBar's one save is running. */
  const [savingAll, setSavingAll] = useState(false);

  // ── Database schema state ─────────────────────────────────────────────────
  const [schema, setSchema] = useState<SchemaReport | null>(null);
  const [schemaError, setSchemaError] = useState<Failure>("");
  const [schemaLoading, setSchemaLoading] = useState(false);

  useEffect(() => {
    loadLook();
    loadLooks();
    loadStatus();
    loadSchema();
  }, []);

  async function loadSchema() {
    setSchemaLoading(true);
    setSchemaError("");
    try {
      const res = await fetch("/api/admin/schema-check", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setSchemaError(json?.error || { key: "settings.schema.checkFailed", vars: { status: res.status } });
        setSchema(null);
      } else {
        setSchema(json as SchemaReport);
      }
    } catch {
      setSchemaError({ key: "settings.unreachable" });
      setSchema(null);
    } finally {
      setSchemaLoading(false);
    }
  }

  // ── Homepage look loaders / handlers ──────────────────────────────────────

  async function loadLook() {
    setLookLoad("loading");
    setLookLoadError("");
    try {
      const res = await fetch("/api/admin/homepage-look", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookLoadError(data?.error || { key: "settings.look.loadFailed", vars: { status: res.status } });
        setLookLoad("error");
        return;
      }
      const id = typeof data.lookId === "string" && data.lookId ? data.lookId : null;
      setLookId(id);
      setSavedLookId(id);
      setLookLoad("ready");
    } catch {
      setLookLoadError({ key: "settings.look.loadFailedNetwork" });
      setLookLoad("error");
    }
  }

  // The looks only feed the picker and the preview; a failure there does not
  // risk the saved choice, but the preview could not show it — so say why.
  async function loadLooks() {
    setLooksError("");
    try {
      const res = await fetch("/api/outfits", { cache: "no-store" });
      if (!res.ok) {
        setLooksError({ key: "settings.look.looksFailed", vars: { status: res.status } });
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setLooks(
          (data as Outfit[]).map((o) => ({
            id: o.id,
            name: o.name,
            imageUrl: o.imageUrl,
            sub: (o.styleKeywords ?? []).map(styleLabel).join(", "),
            pieces: (o.items ?? []).map((i) => ({ id: i.product.id, name: i.product.name, imageUrl: i.product.imageUrl })),
          }))
        );
        setLooksReady(true);
      }
    } catch {
      setLooksError({ key: "settings.look.looksFailedNetwork" });
    }
  }

  /** Saves the homepage look; true when it is live. */
  async function saveLook(): Promise<boolean> {
    if (lookLoad !== "ready") return false;
    setLookError("");
    try {
      const res = await fetch("/api/admin/homepage-look", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lookId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setLookError(json.error ?? { key: "settings.saveFailed" }); return false; }
      setSavedLookId(lookId);
      return true;
    } catch {
      setLookError({ key: "settings.networkRetry" });
      return false;
    }
  }

  // ── Load key status on mount ──────────────────────────────────────────────

  async function loadStatus() {
    setLoadError("");
    try {
      const res = await fetch("/api/admin/settings?key=openai_api_key", { cache: "no-store" });
      if (res.status === 401) { setUnauthorized(true); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(
          data?.error
            ? { key: "settings.openai.loadFailedWith", vars: { error: String(data.error) } }
            : { key: "settings.openai.loadFailed" }
        );
        return;
      }
      setStatus(data as KeyStatus);
    } catch {
      setLoadError({ key: "settings.openai.loadFailedNetwork" });
    }
  }

  // ── Save new key ──────────────────────────────────────────────────────────
  /** Saves the typed key; true when it is stored. */
  async function saveKey(): Promise<boolean> {
    const value = inputKey.trim();
    if (!value) return false;
    setSaveError("");
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "openai_api_key", value }),
      });
      const json = await res.json();
      if (!res.ok) { setSaveError(json.error ?? { key: "settings.saveFailed" }); return false; }
      setStatus({ configured: true, source: "database", maskedKey: json.maskedKey });
      setInputKey("");
      setShowInput(false);
      return true;
    } catch {
      setSaveError({ key: "settings.networkRetry" });
      return false;
    }
  }

  // ── Test key ──────────────────────────────────────────────────────────────
  async function testKey() {
    setTesting(true);
    setTestResult(null);
    setTestError("");
    try {
      const res = await fetch("/api/admin/settings/test", { method: "POST" });
      const json = await res.json();
      setTestResult(json.ok ? "ok" : "fail");
      if (!json.ok) setTestError(json.error ?? { key: "settings.openai.testFailed" });
    } catch {
      setTestResult("fail");
      setTestError({ key: "common.networkError" });
    } finally {
      setTesting(false);
    }
  }

  // ── Clear key ─────────────────────────────────────────────────────────────
  async function clearKey() {
    if (
      !(await confirm({
        title: t("settings.openai.clearConfirm"),
        body: t("settings.openai.clearConfirmBody"),
        confirmLabel: t("settings.openai.clearConfirmAction"),
        tone: "danger",
      }))
    ) return;
    setClearing(true);
    setClearError("");
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/settings?key=openai_api_key", { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        setClearError(json.error ?? { key: "settings.openai.clearFailed" });
        return;
      }
      setStatus({ configured: false, source: null });
      setShowInput(false);
    } catch {
      setClearError({ key: "settings.networkRetry" });
    } finally {
      setClearing(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (unauthorized) {
    return (
      <AdminPage layout="form">
        <PageHeader title={t("nav.settings")} />
        <div className="rounded-xl border border-[var(--border)] px-5 py-4">
          <p className="text-[12px] text-[var(--foreground-muted)] leading-relaxed">{t("settings.denied")}</p>
          <p className="text-[11px] text-[var(--foreground-subtle)] mt-2 leading-relaxed">
            {withSlots(t("settings.deniedHint"), {
              env: <code className="font-mono text-[11px]">{"ADMIN_USER_IDS"}</code>,
            })}
          </p>
        </div>
      </AdminPage>
    );
  }

  // The key can be typed in whenever it is not managed by the environment:
  // straight away when there is none, after "Update" when there is one.
  const editingKey =
    status !== null && status.source !== "env" && (!status.configured || showInput);

  // ── One Save for the page ─────────────────────────────────────────
  // The homepage look and a new key are saved together from the SaveBar;
  // what is unsaved is told apart from what is live by comparing with the
  // last loaded or saved copy.
  const lookDirty = lookLoad === "ready" && lookId !== savedLookId;
  const keyDirty = editingKey && inputKey.trim() !== "";
  const dirty = lookDirty || keyDirty;
  // Looks as the picker shows them: their styles, or just "look" when they
  // have none.
  const lookItems = looks.map((l) => ({ ...l, sub: l.sub || t("settings.picker.look") }));
  const chosenLook = lookId ? lookItems.find((l) => l.id === lookId) : undefined;

  async function saveAll() {
    setSavingAll(true);
    const results: boolean[] = [];
    if (lookDirty) results.push(await saveLook());
    if (keyDirty) results.push(await saveKey());
    setSavingAll(false);
    if (results.every(Boolean)) {
      toast.ok(lookDirty ? t("settings.savedHomepage") : t("common.saved"));
    } else {
      toast.err(t("settings.savePartial"));
    }
  }

  function discardAll() {
    setLookId(savedLookId);
    setLookError("");
    setInputKey("");
    setSaveError("");
    if (status?.configured) setShowInput(false);
  }

  const missingColumns = schema ? schema.checks.filter((c) => !c.present).length : 0;
  // Once the deploy applies migrations itself, a file it has not applied yet is
  // its job, not one to run by hand: only the rest is listed under "Run, in order".
  const deployPending = schema?.deploy?.automatic ? schema.deploy.pending : [];
  const runByHand = schema ? schema.missingMigrations.filter((m) => !deployPending.includes(m)) : [];

  return (
    <AdminPage
      layout="form"
      nav={
        <SectionNav
          label={t("settings.nav")}
          current={currentSection}
          items={[
            { id: "schema", label: t("settings.nav.schema"), badge: missingColumns ? <Badge tone="warn">{missingColumns}</Badge> : undefined },
            { id: "look", label: t("settings.look.title") },
            { id: "openai", label: t("settings.nav.openai") },
            { id: "embeddings", label: t("settings.embed.title") },
          ]}
        />
      }
    >
      <PageHeader title={t("nav.settings")} subtitle={t("settings.subtitle")} />

      <FormPanel>
        {/* ── Database schema ──
            The app and its migrations deploy separately, and several write paths
            drop an unknown column rather than lose the row — so a migration that
            was never run costs a feature silently. This says out loud what the
            database actually has. */}
        <FormSection
          id="schema"
          title={t("settings.schema.title")}
          description={t("settings.schema.description")}
          extra={<HelpButton help={schemaHelp} label={t("settings.schema.helpLabel")} />}
        >
          {schemaHelp.open && (
            <HelpPanel help={schemaHelp}>
              <p>{t("settings.schema.help")}</p>
            </HelpPanel>
          )}
          <div>
          {schemaLoading && !schema && <LoadingLine label={t("settings.checking")} />}

          {schemaError && <p className="text-[11px] text-[var(--err)]">{sayFailure(schemaError, t)}</p>}

          {schema && (
            <>
              <Badge tone={schema.ok ? "ok" : "warn"}>
                {schema.ok
                  ? t("settings.schema.allPresent", { count: schema.checks.length })
                  : missingColumns === 0 && schema.missingMigrations.length > 0
                  ? t("settings.schema.notApplied", { count: schema.missingMigrations.length })
                  : t("settings.schema.missing", { count: missingColumns })}
              </Badge>

              {/* What needs doing comes first; the columns that are fine fold
                  away, so the card is one line when the database is complete. */}
              {!schema.ok && (
                <ul className="mt-3 space-y-2">
                  {schema.checks.filter((c) => !c.present).map((c) => renderSchemaCheck(c, t))}
                </ul>
              )}
              {schema.checks.some((c) => c.present) && (
                <details className="mt-3">
                  <summary className="w-fit cursor-pointer py-2 md:py-0.5 text-[12px] text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
                    {t("settings.schema.showPresent", { count: schema.checks.filter((c) => c.present).length })}
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {schema.checks.filter((c) => c.present).map((c) => renderSchemaCheck(c, t))}
                  </ul>
                </details>
              )}

              {runByHand.length > 0 && (
                <p className="text-[11px] text-[var(--foreground-muted)] mt-3 leading-relaxed">
                  {withSlots(t("settings.schema.runInOrder"), {
                    dir: <span className="font-mono">{"supabase/migrations/"}</span>,
                    file: <span className="font-mono">{"supabase-schema.sql"}</span>,
                    list: <span className="font-mono text-[var(--foreground)]">{runByHand.join(", ")}</span>,
                  })}
                </p>
              )}
              {schema.deploy && (
                <DeployMigrations deploy={schema.deploy} canApply={!!schema.canApply} onApplied={loadSchema} t={t} />
              )}
            </>
          )}

          {/* Re-check stays reachable after a failed check too — that is when
              it is needed. */}
          {(schema || schemaError) && (
            <button onClick={loadSchema} disabled={schemaLoading} className={`mt-4 ${btn("secondary")}`}>
              {schemaLoading ? t("settings.checking") : t("settings.schema.recheck")}
            </button>
          )}
          </div>
        </FormSection>

        {/* ── Homepage look (G2-79) ── */}
        <FormSection
          id="look"
          title={t("settings.look.title")}
          description={t("settings.look.description")}
          extra={<HelpButton help={lookHelp} label={t("settings.look.helpLabel")} />}
        >
          {lookHelp.open && (
            <HelpPanel help={lookHelp}>
              <p>{t("settings.look.help")}</p>
            </HelpPanel>
          )}
          {looksError && (
            <p className="text-[12px] text-[var(--err)] leading-relaxed">{sayFailure(looksError, t)}</p>
          )}
          <div>
            {lookLoad === "loading" && <LoadingLine label={t("settings.look.loading")} />}
            {lookLoad === "error" && (
              <SelectionLoadFailed message={sayFailure(lookLoadError, t)} onRetry={loadLook} />
            )}
            {lookLoad === "ready" && (chosenLook ? (
              <LookPreview look={chosenLook} onChange={() => setPickingLook(true)} onReset={() => setLookId(null)} />
            ) : (
              <div>
                {/* A choice whose look is not in the list: gone, once the list
                    has loaded; until then there is nothing to say about it. */}
                {(!lookId || looksReady) && (
                  <p className="text-[12px] text-[var(--foreground-muted)] leading-relaxed">
                    {lookId ? t("settings.look.gone") : t("settings.look.none")}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button onClick={() => setPickingLook(true)} className={btn("secondary")}>
                    {t("settings.look.choose")}
                  </button>
                  {lookId && (
                    <button onClick={() => setLookId(null)} className={btn("ghost")}>
                      {t("settings.look.reset")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {lookError && <p role="alert" className="text-[12px] text-[var(--err)]">{sayFailure(lookError, t)}</p>}
        </FormSection>

        {/* ── OpenAI key ── */}
        <FormSection
          id="openai"
          title={t("settings.openai.title")}
          description={t("settings.openai.description")}
          extra={<HelpButton help={openaiHelp} label={t("settings.openai.helpLabel")} />}
        >
          {openaiHelp.open && (
            <HelpPanel help={openaiHelp}>
              <p>{t("settings.openai.help")}</p>
            </HelpPanel>
          )}
          <div>
          {/* Loading */}
          {status === null && !loadError && <LoadingLine label={t("common.loading")} />}

          {/* Load error */}
          {loadError && (
            <div>
              <p className="text-[11px] text-[var(--err)]">{sayFailure(loadError, t)}</p>
              <button onClick={loadStatus} className={`mt-3 ${btn("secondary")}`}>
                {t("common.retry")}
              </button>
            </div>
          )}

          {/* Not configured */}
          {status && !status.configured && (
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-[var(--border-strong)]" />
                <p className="text-[11px] font-medium text-[var(--foreground-muted)]">
                  {t("settings.openai.notConfigured")}
                </p>
              </div>
              <p className="text-[11px] text-[var(--foreground-subtle)] leading-relaxed">{t("settings.openai.offList")}</p>
            </div>
          )}

          {/* Configured — env source */}
          {status?.configured && status.source === "env" && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full bg-[var(--ok)]" />
                <p className="text-[11px] font-medium text-[var(--foreground)]">
                  {t("settings.openai.configured")}
                </p>
              </div>
              {status.maskedKey && (
                <p className="font-mono text-[11px] text-[var(--foreground-muted)] mb-1 break-all">{status.maskedKey}</p>
              )}
              <p className="text-[11px] text-[var(--foreground-subtle)] leading-relaxed">
                {withSlots(t("settings.openai.viaEnv"), {
                  env: <code className="font-mono text-[11px]">{"OPENAI_API_KEY"}</code>,
                })}
              </p>
            </div>
          )}

          {/* Configured — database source */}
          {status?.configured && status.source === "database" && !showInput && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full bg-[var(--ok)]" />
                <p className="text-[11px] font-medium text-[var(--foreground)]">
                  {t("settings.openai.configured")}
                </p>
              </div>
              {status.maskedKey && (
                <p className="font-mono text-[11px] text-[var(--foreground-muted)] mb-1 break-all">{status.maskedKey}</p>
              )}
              <p className="text-[11px] text-[var(--foreground-subtle)] mb-4">{t("settings.openai.inDb")}</p>
            </div>
          )}

          {/* Input form — add or update */}
          {editingKey && (
            <div>
              {status?.configured && (
                <p className="text-[11px] text-[var(--foreground-muted)] mb-3">{t("settings.openai.replaceHint")}</p>
              )}
              <label htmlFor="openai-key-input" className={FIELD_LABEL}>
                {status?.configured ? t("settings.openai.newKey") : t("settings.openai.key")}
              </label>
              <div className="relative">
                <input
                  id="openai-key-input"
                  type={showRaw ? "text" : "password"}
                  value={inputKey}
                  onChange={(e) => { setInputKey(e.target.value); setSaveError(""); }}
                  placeholder={KEY_PLACEHOLDER}
                  spellCheck={false}
                  autoComplete="off"
                  className={`w-full pr-10 md:pr-9 font-mono ${INPUT}`}
                />
                <button
                  type="button"
                  onClick={() => setShowRaw((v) => !v)}
                  aria-label={showRaw ? t("settings.openai.hideKey") : t("settings.openai.showKey")}
                  className="absolute right-0 md:right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-auto md:h-auto flex items-center justify-center text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors"
                >
                  {showRaw ? (
                    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M1 7C1 7 3 3 7 3C11 3 13 7 13 7C13 7 11 11 7 11C3 11 1 7 1 7Z" stroke="currentColor" strokeWidth="1.2" />
                      <circle cx="7" cy="7" r="1.5" stroke="currentColor" strokeWidth="1.2" />
                      <path d="M2 2L12 12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M1 7C1 7 3 3 7 3C11 3 13 7 13 7C13 7 11 11 7 11C3 11 1 7 1 7Z" stroke="currentColor" strokeWidth="1.2" />
                      <circle cx="7" cy="7" r="1.5" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  )}
                </button>
              </div>
              {saveError && (
                <p className="text-[11px] text-[var(--err)] mt-2">{sayFailure(saveError, t)}</p>
              )}
            </div>
          )}

          {/* Test result */}
          {testResult === "ok" && (
            <div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--ok)]">
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
                <path d="M1.5 5.5L4.5 8.5L9.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t("settings.openai.valid")}
            </div>
          )}
          {testResult === "fail" && (
            <div className="mt-3 flex items-start gap-2 text-[11px] text-[var(--err)]">
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none" className="mt-0.5 shrink-0" aria-hidden="true">
                <path d="M1.5 1.5L9.5 9.5M9.5 1.5L1.5 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <span>{testError ? sayFailure(testError, t) : t("settings.openai.invalid")}</span>
            </div>
          )}

          {/* Clear error */}
          {clearError && (
            <p className="text-[11px] text-[var(--err)] mt-3">{sayFailure(clearError, t)}</p>
          )}
          </div>

          {/* The key's own actions. Saving a typed key is the page's SaveBar. */}
          {status !== null && (status.configured || editingKey) && (
            <div className="flex items-center gap-2 flex-wrap">
            {/* Cancel — only in update mode (a key is already configured) */}
            {editingKey && status.configured && (
              <button
                onClick={() => { setShowInput(false); setInputKey(""); setSaveError(""); }}
                className={btn("ghost")}
              >
                {t("common.cancel")}
              </button>
            )}

            {/* Test key */}
            {status.configured && !showInput && (
              <>
                <button
                  onClick={testKey}
                  disabled={testing}
                  className={btn("secondary")}
                >
                  {testing && <Spinner />}
                  {testing ? t("settings.openai.testing") : t("settings.openai.test")}
                </button>

                {/* Update key — only for database-stored keys */}
                {status.source === "database" && (
                  <button
                    onClick={() => { setShowInput(true); setTestResult(null); }}
                    className={btn("secondary")}
                  >
                    {t("settings.openai.update")}
                  </button>
                )}
              </>
            )}

            {/* Clear — only for database-stored keys */}
            {status.configured && status.source === "database" && !showInput && (
              <button
                onClick={clearKey}
                disabled={clearing}
                className={`ml-auto ${btn("danger")}`}
              >
                {clearing ? t("settings.openai.clearing") : t("settings.openai.clear")}
              </button>
            )}
            </div>
          )}
        </FormSection>

        {/* ── Embeddings ── */}
        <EmbeddingsCard />
      </FormPanel>

      <SaveBar
        dirty={dirty}
        saving={savingAll}
        onSave={() => void saveAll()}
        onDiscard={discardAll}
      />

      {/* ── Picker ── */}
      {pickingLook && (
        <LookPickerModal
          looks={lookItems}
          selectedId={lookId}
          onPick={(id) => { setLookId(id); setPickingLook(false); }}
          onClose={() => setPickingLook(false)}
        />
      )}
    </AdminPage>
  );
}
