import fs from "node:fs";
const R=new URL("../../src/", import.meta.url).pathname;
const [D,inF,outPure,outHyb]=process.argv.slice(2);
const P=R+"lib/server/parser/";
const { extractProduct } = await import(P+"extract.ts");
const { normalizeExtract } = await import(P+"normalize.ts");
const { mergeAiIntoRaw, shouldUseAi } = await import(P+"ai-extract.ts");
const { mergeShopifyIntoRaw } = await import(P+"shopify.ts");
const { DEFAULT_SITE_CONFIGS, matchSiteConfig } = await import(P+"configs.ts");
const { commonTitleSuffix } = await import(R+"lib/server/product-fields.ts");
const tree=JSON.parse(fs.readFileSync(D+"/cats.json")).groups;
const sample=JSON.parse(fs.readFileSync(D+"/sample.json"));
const res=JSON.parse(fs.readFileSync(D+"/"+inF));
function lenient(t){
  t=(t||"").replace(/```(?:json)?/g,""); const a=t.indexOf("{"); if(a<0) return null; t=t.slice(a);
  try{return JSON.parse(t)}catch{}
  for(let cut=t.length;cut>1;cut--){ const ch=t[cut-1]; if(ch!==','&&ch!=='"'&&ch!==']'&&ch!=='}'&&ch!=='l') continue;
    let s=t.slice(0,cut).replace(/,\s*$/,""); const st=[]; let inS=false,esc=false;
    for(const c of s){ if(inS){ if(esc)esc=false; else if(c==='\\')esc=true; else if(c==='"')inS=false; continue;} if(c==='"')inS=true; else if(c==='{'||c==='[')st.push(c); else if(c==='}'||c===']')st.pop(); }
    if(inS) continue; s+=st.reverse().map(c=>c==='{'?'}':']').join("");
    try{return JSON.parse(s)}catch{} }
  return null;
}
const str=(v,m=500)=>{ if(typeof v==="number")return String(v); if(typeof v!=="string")return undefined; const s=v.trim(); return !s||/^(null|n\/a)$/i.test(s)?undefined:s.slice(0,m)};
const arr=(v,m)=>Array.isArray(v)?[...new Set(v.map(x=>str(x)).filter(Boolean))].slice(0,m):[];
const titles={};
sample.forEach((s,i)=>{const m=fs.readFileSync(`${D}/html/${i}.html`,"utf8").match(/<title[^>]*>([\s\S]*?)<\/title>/i);(titles[s.store]??=[]).push((m?.[1]??"").trim())});
const pure=[],hyb=[]; let badJson=0, aiRuns=0;
for(let i=0;i<sample.length;i++){
  const s=sample[i], r=res[String(i)]; const html=fs.readFileSync(`${D}/html/${i}.html`,"utf8");
  const sfx=commonTitleSuffix(titles[s.store].slice(0,12))||undefined;
  if(!r){pure.push({i,p:null,missing:true});hyb.push({i,p:null,missing:true});continue;}
  const j=lenient(r.text); if(!j) badJson++;
  const pj={...(j||{})};
  // Lenient reading: the small model often copies JSON-LD shapes instead of the asked ones.
  const pick=(v)=>v&&typeof v==="object"&&!Array.isArray(v)?(v.name??v.value??v["@id"]):v;
  pj.brand=pick(pj.brand); pj.name=pick(pj.name); pj.color=pick(pj.color);
  const off=Array.isArray(pj.offers)?pj.offers[0]:pj.offers;
  if(off&&typeof off==="object"){ pj.price??=off.price??off.lowPrice; pj.currency??=off.priceCurrency; }
  pj.currency??=pj.priceCurrency;
  if(typeof pj.images==="string") pj.images=[pj.images];
  pj.images??=Array.isArray(pj.image)?pj.image:(pj.image?[pj.image]:undefined);
  if(Array.isArray(pj.images)) pj.images=pj.images.map(pick);
  const images=arr(pj.images,10).filter(u=>/^(https?:)?\/\/|^\//.test(u)&&html.includes(u.replace(/^https?:/,"").split("?")[0].slice(0,120)));
  const price=str(pj.price,40)?.replace(/[^\d.,]/g,""), po=str(pj.priceOriginal,40)?.replace(/[^\d.,]/g,""), cur=str(pj.currency,10)?.toUpperCase();
  const f={name:str(pj.name,300),brand:str(pj.brand,80),price:price||undefined,priceOriginal:po||undefined,currency:cur&&/^[A-Z]{3}$/.test(cur)?cur:undefined,images:images.length?images:undefined,sizes:arr(pj.sizes,40),color:str(pj.color,60),material:str(pj.material,300),description:str(pj.description,2000)};
  // pure: model only
  const raw0={images:f.images?[...f.images]:[],image:f.images?.[0],sizes:[],strategies:["local-llm"]};
  const m0=mergeAiIntoRaw(raw0,f,s.url).raw;
  let p0=null; try{p0=normalizeExtract(m0,s.url,null,{titleSuffix:sfx,tree})}catch{ /* left empty: scored as missing */ }
  pure.push({i,sec:r.sec,usage:r.usage,p:p0});
  // hybrid: scripts first, model only on weak pages (like today's auto mode)
  const matched=matchSiteConfig(s.url,DEFAULT_SITE_CONFIGS);
  let raw=extractProduct(html,matched,s.url,undefined);
  const jf=`${D}/html/${i}.json`;
  if(fs.existsSync(jf)){try{const jj=JSON.parse(fs.readFileSync(jf,"utf8")); let c; try{c=JSON.parse(fs.readFileSync(`${D}/html/meta_${s.store}.json`,"utf8")).currency}catch{} if(jj.product) raw=mergeShopifyIntoRaw(raw,jj.product,s.url,c);}catch{}}
  const weak=shouldUseAi(raw); if(weak){aiRuns++; raw=mergeAiIntoRaw(raw,f,s.url).raw;}
  let p1=null; try{p1=normalizeExtract(raw,s.url,matched,{titleSuffix:sfx,tree})}catch{ /* left empty: scored as missing */ }
  hyb.push({i,aiRan:weak,p:p1});
}
fs.writeFileSync(D+"/"+outPure,JSON.stringify(pure)); fs.writeFileSync(D+"/"+outHyb,JSON.stringify(hyb));
console.log("done; bad json",badJson,"weak pages (model would run)",aiRuns,"of",sample.length);
