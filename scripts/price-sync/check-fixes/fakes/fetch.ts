/** Stand-in for the parser's fetchPublicUrl: the store pages a test puts in `pages`. */
export const pages = new Map<string, { status?: number; body: string; type?: string }>();

export async function fetchPublicUrl(raw: string): Promise<Response> {
  const page = pages.get(raw);
  if (!page) return new Response("not found", { status: 404 });
  return new Response(page.body, {
    status: page.status ?? 200,
    headers: { "content-type": page.type ?? "text/html" },
  });
}
