// Stand for G2-161: one address (port 3000), several `next start` builds behind it.
// The file given as the argument holds "<page port> <files port>": the same port
// twice is one build; two different ports are a container swap during a deploy —
// the page of one build, its /_next/static files from the other.
// Usage: node scripts/build-skew-check/proxy.mjs /path/to/mode
import http from "node:http";
import fs from "node:fs";

const modeFile = process.argv[2];
http
  .createServer((req, res) => {
    const [page, files] = fs.readFileSync(modeFile, "utf8").trim().split(/\s+/).map(Number);
    const port = req.url.startsWith("/_next/static/") ? files || page : page;
    const up = http.request({ host: "127.0.0.1", port, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(up);
  })
  .listen(3000);
