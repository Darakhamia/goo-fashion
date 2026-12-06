/**
 * In-memory stand-in for the Supabase client, for scripts/billing-check.
 * Implements only the query-builder calls billing code makes: select, insert,
 * upsert, update and the filters eq / neq / in / is / not-is-null / lt / lte /
 * gte, plus order, limit, maybeSingle. Timestamps are ISO strings, so they
 * compare as text. Tables are created on first use.
 */
type Row = Record<string, unknown>;
type Filter = (row: Row) => boolean;

export const tables: Record<string, Row[]> = {};
let nextId = 1;

function table(name: string): Row[] {
  return (tables[name] ??= []);
}

export function resetDb(): void {
  for (const k of Object.keys(tables)) delete tables[k];
}

/** Hook called before every update; lets a test change the row under a running call. */
export const hooks: { beforeUpdate?: (table: string) => void } = {};

class Query implements PromiseLike<{ data: unknown; error: null | { message: string; code?: string } }> {
  private filters: Filter[] = [];
  private op: "select" | "insert" | "upsert" | "update" = "select";
  private payload: Row | Row[] | null = null;
  private onConflict = "id";
  private returnRows = false;
  private orderBy: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private single_: "maybe" | "one" | null = null;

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
  upsert(row: Row, opts?: { onConflict?: string }): this {
    this.op = "upsert";
    this.payload = row;
    this.onConflict = opts?.onConflict ?? "id";
    return this;
  }
  update(patch: Row): this {
    this.op = "update";
    this.payload = patch;
    return this;
  }
  eq(col: string, v: unknown): this {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  neq(col: string, v: unknown): this {
    this.filters.push((r) => r[col] !== v);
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
  not(col: string, op: string, v: unknown): this {
    if (op !== "is" || v !== null) throw new Error(`fake supabase: not(${op}) is not implemented`);
    this.filters.push((r) => (r[col] ?? null) !== null);
    return this;
  }
  lt(col: string, v: string): this {
    this.filters.push((r) => r[col] != null && String(r[col]) < v);
    return this;
  }
  lte(col: string, v: string): this {
    this.filters.push((r) => r[col] != null && String(r[col]) <= v);
    return this;
  }
  gte(col: string, v: string): this {
    this.filters.push((r) => r[col] != null && String(r[col]) >= v);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }): this {
    this.orderBy = { col, asc: opts?.ascending ?? true };
    return this;
  }
  limit(n: number): this {
    this.max = n;
    return this;
  }
  maybeSingle(): this {
    this.single_ = "maybe";
    return this;
  }
  single(): this {
    this.single_ = "one";
    return this;
  }

  private run(): { data: unknown; error: null } {
    const rows = table(this.name);
    const match = (r: Row) => this.filters.every((f) => f(r));
    let out: Row[];
    if (this.op === "insert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      out = list.map((r) => ({ id: nextId++, created_at: new Date().toISOString(), ...r }));
      rows.push(...out);
    } else if (this.op === "upsert") {
      const row = this.payload as Row;
      const existing = rows.find((r) => r[this.onConflict] === row[this.onConflict]);
      if (existing) Object.assign(existing, row);
      else rows.push({ created_at: new Date().toISOString(), auto_renew: true, failed_charges: 0, ...row });
      out = [existing ?? rows[rows.length - 1]];
    } else if (this.op === "update") {
      hooks.beforeUpdate?.(this.name);
      out = rows.filter(match);
      for (const r of out) Object.assign(r, this.payload);
    } else {
      out = rows.filter(match);
    }
    if (this.orderBy) {
      const { col, asc } = this.orderBy;
      out = [...out].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1));
    }
    if (this.max != null) out = out.slice(0, this.max);
    const copy = out.map((r) => ({ ...r }));
    if (this.single_) return { data: copy[0] ?? null, error: null };
    if (this.op !== "select" && !this.returnRows) return { data: null, error: null };
    return { data: copy, error: null };
  }

  then<A, B>(
    ok?: ((v: { data: unknown; error: null }) => A | PromiseLike<A>) | null,
    fail?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .then(ok, fail);
  }
}

export const supabase = {
  from: (name: string) => new Query(name),
  rpc: async () => ({ data: null, error: { message: "fake supabase: rpc is not implemented" } }),
};
