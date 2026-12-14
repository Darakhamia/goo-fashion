/**
 * A long list of links in three columns, each row a name with a line under it
 * (G2-86). The row's look is set once, on the list, so each of hundreds of rows
 * is a bare link: a page of 500 products stays well under 1 MB.
 */
const LIST = [
  "columns-1 sm:columns-2 lg:columns-3 gap-px",
  "[&>li]:break-inside-avoid [&>li]:border-b [&>li]:border-[var(--border)] [&>li]:py-4 [&>li:first-child]:pt-0",
  "[&_a]:flex [&_a]:flex-col [&_a]:min-w-0",
  "[&_a>span:first-child]:text-sm [&_a>span:first-child]:text-[var(--foreground)] [&_a>span:first-child]:truncate [&_a>span:first-child]:transition-opacity [&_a:hover>span:first-child]:opacity-60 max-md:[&_a>span:first-child]:text-base",
  "[&_a>span+span]:text-[10px] [&_a>span+span]:text-[var(--foreground-subtle)] [&_a>span+span]:mt-0.5 max-md:[&_a>span+span]:text-[13px] max-md:[&_a>span+span]:text-[var(--foreground-muted)]",
].join(" ");

export interface LinkRow {
  href: string;
  title: React.ReactNode;
  /** The title is a name (a brand, a page of brands): not translated (G2-177). */
  name?: boolean;
  note: React.ReactNode;
}

export default function LinkList({ rows }: { rows: LinkRow[] }) {
  return (
    <ul className={LIST}>
      {rows.map((r) => (
        <li key={r.href}>
          <a href={r.href}>
            <span translate={r.name ? "no" : undefined}>{r.title}</span>
            <span>{r.note}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
