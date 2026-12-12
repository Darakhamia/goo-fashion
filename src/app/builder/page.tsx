import { connection } from "next/server";
import BuilderClient from "./BuilderClient";
import { cataloguePage } from "@/lib/server/catalogue-page";
import { withTimeout } from "@/lib/server/with-timeout";
import { CATALOG_BATCH, openingQuery, type BuilderInitial } from "./first-screen";

/** Longer than a warm catalogue answers in; past it the client asks itself. */
const FIRST_SCREEN_TIMEOUT_MS = 3000;

/** A fresh "featured" shuffle and the server's answer to it, if it comes in time. */
async function openingScreen(): Promise<BuilderInitial> {
  const seed = Math.random();
  const answer = await withTimeout(
    cataloguePage(openingQuery(seed), { limit: CATALOG_BATCH, facets: true }),
    { page: null, error: "timed out" },
    "builder first screen",
    FIRST_SCREEN_TIMEOUT_MS,
  );
  return { seed, page: answer.page ?? undefined };
}

/**
 * The builder, with its first batch of catalogue cards written into the page
 * (G2-120). It used to be a client page that asked /api/products/list only
 * once its JavaScript had run: on a slow phone that was 4.5 s in, and the
 * first photo showed at 5.7 s. Now the photos are in the HTML and start with
 * the page; the client fetches every batch after the first, as before.
 *
 * Each visit gets its own "featured" shuffle, so the page renders per request.
 * A slow or failed read leaves the answer out, and the client fetches it.
 */
export default async function BuilderPage() {
  await connection();
  return <BuilderClient initial={await openingScreen()} />;
}
