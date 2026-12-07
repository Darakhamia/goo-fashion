import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const SRC=new URL("../../src/", import.meta.url).pathname;
function tryFile(p){for(const s of ["",".ts",".tsx","/index.ts"]) if(existsSync(p+s)&&!p.endsWith("/")&&(s||/\.[mc]?[jt]sx?$/.test(p))) return p+s; return null;}
export async function resolve(spec, ctx, next){
  if(spec.startsWith("@/")){const f=tryFile(SRC+spec.slice(2)); if(f) return {url:pathToFileURL(f).href,shortCircuit:true};}
  if((spec.startsWith("./")||spec.startsWith("../"))&&ctx.parentURL?.startsWith("file:")){
    const base=path.resolve(path.dirname(fileURLToPath(ctx.parentURL)),spec);const f=tryFile(base); if(f) return {url:pathToFileURL(f).href,shortCircuit:true};}
  if(spec==="server-only") return {url:"data:text/javascript,",shortCircuit:true};
  return next(spec,ctx);
}
