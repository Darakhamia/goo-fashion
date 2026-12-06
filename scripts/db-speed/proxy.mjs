// Stand-in for the Supabase gateway (G2-03): forwards /rest/v1/* to the local
// PostgREST and writes down every request — table, query, time, bytes — so
// measure.mjs can say which screen sent what. Clerk calls made by the server
// stub (clerk-server-stub.ts) are written to the same log.
//
//   GET  /__log?since=<n>   entries from index n
//   POST /__clerk           { method, ms }  — logged as kind "clerk"
//
// DB_SPEED_LATENCY_MS adds a delay to every database request: on prod the site
// and Supabase are on different servers, here they share one machine.
import http from "node:http";

const PORT = Number(process.env.DB_SPEED_PROXY_PORT) || 3302;
const REST = process.env.DB_SPEED_REST_URL || "http://localhost:3301";
const LATENCY = Number(process.env.DB_SPEED_LATENCY_MS) || 0;
const log = [];
let inFlight = 0;

const body = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/__log") {
      const since = Number(url.searchParams.get("since")) || 0;
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ next: log.length, entries: log.slice(since) }));
    }
    const payload = await body(req);
    if (url.pathname === "/__clerk") {
      const { method, ms } = JSON.parse(payload.toString() || "{}");
      log.push({ kind: "clerk", at: Date.now(), method: "CLERK", path: method, ms, bytes: 0, status: 200, concurrent: 0 });
      return res.end("{}");
    }
    if (!url.pathname.startsWith("/rest/v1")) {
      // Storage and anything else: logged, answered empty.
      log.push({ kind: "other", at: Date.now(), method: req.method, path: url.pathname, ms: 0, bytes: 0, status: 200, concurrent: inFlight });
      res.setHeader("content-type", "application/json");
      return res.end("[]");
    }
    const started = Date.now();
    inFlight += 1;
    const concurrent = inFlight;
    try {
      if (LATENCY) await new Promise((r) => setTimeout(r, LATENCY));
      const headers = { ...req.headers };
      delete headers.host;
      delete headers["content-length"];
      delete headers["accept-encoding"];
      const upstream = await fetch(REST + url.pathname.slice("/rest/v1".length) + url.search, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : payload,
      });
      const out = Buffer.from(await upstream.arrayBuffer());
      log.push({
        kind: "db", at: started, method: req.method,
        path: decodeURIComponent(url.pathname.slice("/rest/v1/".length) + url.search),
        ms: Date.now() - started, bytes: out.length, status: upstream.status, concurrent,
        range: req.headers.range || null,
      });
      res.statusCode = upstream.status;
      for (const [k, v] of upstream.headers) {
        if (!["content-length", "content-encoding", "transfer-encoding", "connection"].includes(k)) res.setHeader(k, v);
      }
      res.end(req.method === "HEAD" ? undefined : out);
    } catch (e) {
      log.push({ kind: "db", at: started, method: req.method, path: url.pathname + url.search, ms: Date.now() - started, bytes: 0, status: 599, concurrent });
      res.statusCode = 502;
      res.end(JSON.stringify({ message: String(e) }));
    } finally {
      inFlight -= 1;
    }
  })
  .listen(PORT, () => console.log(`db-speed proxy on :${PORT} -> ${REST}${LATENCY ? `, +${LATENCY} ms per request` : ""}`));
