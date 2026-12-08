/**
 * In-memory stand-in for the Supabase client, for the price-check test.
 * Only what price-sync/run.ts calls: select, insert, update, upsert, delete;
 * eq, in, is, or ("col.is.null,col.lt.X"), order, range, maybeSingle. A table
 * can be told to fail its next writes (`failWrites`), and `beforeUpdate` lets
 * a test edit a row between the run's read and its write. Updating a product
 * moves its `updated_at` unless only the check's own columns change, as the
 * trigger of migrations 027 and 045 does.
 */
type Row = Record<string, unknown>;
type Filter = (row: Row) => boolean;
type Result = { data: unknown; error: null | { message: string } };

export const tables: Record<string, Row[]> = {};
let nextId = 1;
let tick = 0;
const table = (name: string) => (tables[name] ??= []);

export function resetDb(): void {
  for (const k of Object.keys(tables)) delete tables[k];
  for (const k of Object.keys(failWrites)) delete failWrites[k];
  hooks.beforeUpdate = undefined;
}

/** table → "insert" | "update" | "delete": that write answers with an error. */
export const failWrites: Record<string, string[]> = {};
export const hooks: { beforeUpdate?: (table: string) => void } = {};

export const stamp = () => new Date(Date.UTC(2026, 11, 8, 0, 0, 0) + ++tick * 1000).toISOString();
const BOOKKEEPING = new Set(["price_checked_at", "price_review"]);

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private payload: Row | Row[] | null = null;
  private returnRows = false;
  private orders: { col: string; asc: boolean }[] = [];
  private window: [number, number] | null = null;
  private single_ = false;

  constructor(private readonly name: string) {}

  select(): this {
    if (this.op !== "select") this.returnRows = true;
    return this;
  }
  insert(row: Row | Row[]): this {
    this.op = "insert";
    this.payload = row;
    return this;
  }
  upsert(row: Row): this {
    this.op = "upsert";
    this.payload = row;
    return this;
  }
  update(patch: Row): this {
    this.op = "update";
    this.payload = patch;
    return this;
  }
  delete(): this {
    this.op = "delete";
    return this;
  }
  eq(col: string, v: unknown): this {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  in(col: string, vs: unknown[]): this {
    this.filters.push((r) => vs.includes(r[col]));
    return this;
  }
  is(col: string, v: null): this {
    this.filters.push((r) => (r[col] ?? null) === v);
    return this;
  }
  or(expr: string): this {
    const parts = expr.split(",").map((p) => {
      const [col, op, ...rest] = p.split(".");
      const val = rest.join(".");
      if (op === "is" && val === "null") return (r: Row) => (r[col] ?? null) === null;
      if (op === "lt") return (r: Row) => r[col] != null && String(r[col]) < val;
      throw new Error(`fake supabase: or(${p}) is not implemented`);
    });
    this.filters.push((r) => parts.some((f) => f(r)));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }): this {
    this.orders.push({ col, asc: opts?.ascending ?? true });
    return this;
  }
  range(from: number, to: number): this {
    this.window = [from, to];
    return this;
  }
  maybeSingle(): this {
    this.single_ = true;
    return this;
  }

  private run(): Result {
    const rows = table(this.name);
    const match = (r: Row) => this.filters.every((f) => f(r));
    const failing = failWrites[this.name] ?? [];
    if (failing.includes(this.op)) return { data: null, error: { message: `fake: ${this.op} on ${this.name} failed` } };
    let out: Row[];
    if (this.op === "insert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      out = list.map((r) => ({ id: nextId++, checked_at: stamp(), ...r }));
      rows.push(...out);
    } else if (this.op === "upsert") {
      const row = this.payload as Row;
      const existing = rows.find((r) => r.key === row.key);
      if (existing) Object.assign(existing, row);
      else rows.push({ ...row });
      out = [];
    } else if (this.op === "update") {
      hooks.beforeUpdate?.(this.name);
      out = rows.filter(match);
      const patch = this.payload as Row;
      const touches = Object.keys(patch).some((k) => !BOOKKEEPING.has(k));
      for (const r of out) Object.assign(r, patch, this.name === "products" && touches ? { updated_at: stamp() } : {});
    } else if (this.op === "delete") {
      out = rows.filter(match);
      tables[this.name] = rows.filter((r) => !match(r));
    } else {
      out = rows.filter(match);
    }
    for (const { col, asc } of [...this.orders].reverse()) {
      out = [...out].sort((a, b) => {
        const x = a[col] ?? null, y = b[col] ?? null;
        if (x === y) return 0;
        if (x === null) return -1;
        if (y === null) return 1;
        return (String(x) < String(y) ? -1 : 1) * (asc ? 1 : -1);
      });
    }
    if (this.window) out = out.slice(this.window[0], this.window[1] + 1);
    const copy = out.map((r) => structuredClone(r));
    if (this.single_) return { data: copy[0] ?? null, error: null };
    if (this.op !== "select" && !this.returnRows) return { data: null, error: null };
    return { data: copy, error: null };
  }

  then<A, B>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.run()).then(ok, fail);
  }
}

export const supabase = { from: (name: string) => new Query(name) };
export const isSupabaseConfigured = true;
