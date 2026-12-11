// Lets plain Node load the app's TypeScript as is (Node 22 strips the types):
// resolves the "@/…" alias to src/ and an extensionless relative import inside
// a .ts file to its .ts file. Registered by load.mjs; nothing else uses it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src");

export async function resolve(spec, ctx, next) {
  let target = null;
  if (spec.startsWith("@/")) target = path.join(SRC, spec.slice(2));
  else if (/^\.\.?\//.test(spec) && ctx.parentURL?.endsWith(".ts")) {
    target = path.join(path.dirname(fileURLToPath(ctx.parentURL)), spec);
  }
  if (target) {
    for (const file of [target, `${target}.ts`, path.join(target, "index.ts")]) {
      if (fs.existsSync(file) && fs.statSync(file).isFile()) return next(pathToFileURL(file).href, ctx);
    }
  }
  return next(spec, ctx);
}
