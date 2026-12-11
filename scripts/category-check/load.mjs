// `node --import ./scripts/category-check/load.mjs …` — see hooks.mjs.
import { register } from "node:module";
register(new URL("./hooks.mjs", import.meta.url));
