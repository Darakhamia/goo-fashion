import fs from "node:fs";
const R=new URL("../../src/", import.meta.url).pathname;
const D=process.argv[2];
const { parsePage } = await import(R+"lib/server/parser/parse-page.ts");
const { DEFAULT_SITE_CONFIGS } = await import(R+"lib/server/parser/configs.ts");
const { commonTitleSuffix } = await import(R+"lib/server/product-fields.ts");
const { shouldUseAi } = await import(R+"lib/server/parser/ai-extract.ts");
const { extractProduct } = await import(R+"lib/server/parser/extract.ts");
const sample=JSON.parse(fs.readFileSync(D+"/sample.json"));
const titles={};
for(let i=0;i<sample.length;i++){const f=`${D}/html/${i}.html`; if(!fs.existsSync(f))continue; const m=fs.readFileSync(f,"utf8").match(/<title[^>]*>([\s\S]*?)<\/title>/i); (titles[sample[i].store]??=[]).push((m?.[1]??"").trim());}
const out=[];
for(let i=0;i<sample.length;i++){
  const s=sample[i]; const f=`${D}/html/${i}.html`;
  let html=fs.readFileSync(f,"utf8");
  let shopify; const jf=`${D}/html/${i}.json`;
  if(fs.existsSync(jf)){try{const j=JSON.parse(fs.readFileSync(jf,"utf8")); let cur; try{cur=JSON.parse(fs.readFileSync(`${D}/html/meta_${s.store}.json`,"utf8")).currency}catch{} if(j.product) shopify={product:j.product,currency:cur};}catch{}}
  const t0=performance.now();
  let r,err; try{ r=await parsePage(s.url,{siteConfigs:DEFAULT_SITE_CONFIGS,aiSettings:{enabled:false,mode:"auto",downloadImages:false},html,evidence:shopify?{shopify}:undefined,titleSuffix:commonTitleSuffix(titles[s.store].slice(0,12))||undefined,categoryTree:JSON.parse(fs.readFileSync(D+"/cats.json")).groups}); }catch(e){err=String(e).slice(0,200)}
  const ms=performance.now()-t0;
  let weak=null; try{ weak=shouldUseAi(extractProduct(html,null,s.url,shopify?{shopify}:undefined)); }catch{}
  out.push({i,ms:Math.round(ms),err,aiWouldRun:weak,p:r?.product??null});
}
fs.writeFileSync(D+"/resA.json",JSON.stringify(out));
console.log("done",out.filter(o=>o.p).length,"products; errors",out.filter(o=>o.err).length, "avg ms", Math.round(out.reduce((a,o)=>a+o.ms,0)/out.length));
