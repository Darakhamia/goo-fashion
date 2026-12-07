import json,re,sys,unicodedata,difflib,collections
D=sys.argv[1]; resf=sys.argv[2]
S=json.load(open(f'{D}/sample.json')); R={r['i']:r for r in json.load(open(f'{D}/{resf}'))}
F=json.load(open(f'{D}/fetchlog.json'))
BASE=['black','white','grey','gray','red','blue','navy','green','olive','khaki','brown','tan','beige','cream','ivory','pink','purple','violet','yellow','orange','gold','silver','burgundy','camel','multi','multicolor','denim','indigo','charcoal','ecru','stone','sand','natural','bordeaux','teal','lilac']
ALIAS={'gray':'grey','navy':'blue','indigo':'blue','denim':'blue','charcoal':'grey','olive':'green','khaki':'green','tan':'brown','camel':'brown','cream':'white','ivory':'white','ecru':'white','stone':'beige','sand':'beige','natural':'beige','bordeaux':'red','burgundy':'red','violet':'purple','lilac':'purple','multicolor':'multi'}
def n(s): s=unicodedata.normalize('NFKD',str(s or '')).replace('​',''); return re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
def cols(lst):
    out=set()
    for c in lst or []:
        for w in n(c).split():
            if w in BASE: out.add(ALIAS.get(w,w))
    return out
# Pages gone from the store or leading to another item. The G2-36 run had
# 28,30,75,79; a later sample lists its own in <dir>/dead.json.
import os
DEAD=set(json.load(open(f'{D}/dead.json'))) if os.path.exists(f'{D}/dead.json') else {28,30,75,79}
GEO={'coldcultureworldwide.com','hoodrichuk.com'}
geo_n=[0]; sizes_found=[0]; photo1=[0]
REFSRC=collections.Counter()
def page_vals(i):
    # What the page itself states (JSON-LD), as the cloud saw it: a page in
    # another country's currency is not the reader's mistake.
    h=open(f'{D}/html/{i}.html',errors='ignore').read()
    lds=' '.join(re.findall(r'<script[^>]*ld\+json[^>]*>([\s\S]*?)</script>',h))
    return [float(x) for x in re.findall(r'"price"\s*:\s*"?(\d+(?:\.\d+)?)',lds)][:20], set(re.findall(r'"priceCurrency"\s*:\s*"([A-Z]{3})"',lds))
PAGE={i:page_vals(i) for i in range(len(S))}
def ref(i,tp,tc):
    h=open(f'{D}/html/{i}.html',errors='ignore').read()
    lds=' '.join(re.findall(r'<script[^>]*ld\+json[^>]*>([\s\S]*?)</script>',h))
    cur=re.findall(r'"priceCurrency"\s*:\s*"([A-Z]{3})"',lds)
    try:
        j=json.load(open(f'{D}/html/{i}.json'))['product']; c=None
        try: c=json.load(open(f'{D}/html/meta_{S[i]["store"]}.json')).get('currency')
        except Exception: pass
        return float(j['variants'][0]['price']), (c or (cur[0] if cur else tc)), 'shopify'
    except Exception: pass
    pr=re.findall(r'"price"\s*:\s*"?(\d+(?:\.\d+)?)',lds)
    if pr and float(pr[0])>0: return float(pr[0]), (cur[0] if cur else tc), 'jsonld'
    return tp, tc, 'card'
FIELDS=['name','brand','price','currency','category','subcategory','color','photos']
tot=collections.Counter(); ok=collections.Counter(); fixes=[]; per_store=collections.defaultdict(lambda: collections.Counter()); bad=collections.defaultdict(list)
for i,s in enumerate(S):
    t=s['truth']; r=R.get(i); p=(r or {}).get('p') if F[str(i)]['code']=='200' else None
    if i in DEAD: continue
    ret=t['retailers'][0]; nf=0
    def chk(f,good,have_truth=True):
        global nf
        if not have_truth: return
        tot[f]+=1; per_store[s['store']]['tot']+=1
        if good: ok[f]+=1; per_store[s['store']]['ok']+=1
        else:
            nf_list.append(f); bad[f].append(i)
    nf_list=[]
    P=p or {}
    pn,tn_=n(P.get('name')),n(t['name'])
    chk('name', bool(pn) and (difflib.SequenceMatcher(None,pn,tn_).ratio()>=0.85 or (len(pn)>=10 and tn_.startswith(pn))))
    chk('brand', n(P.get('brand'))==n(t['brand']))
    tp=ret.get('price') or 0
    rp,rc,src=ref(i,tp,ret.get('currency'))
    REFSRC[src]+=1
    pc=(P.get('currency') or '').upper()
    chk('currency', pc==(rc or '').upper() or (pc and pc in PAGE[i][1]), bool(rc))
    try: pp=float(P.get('price') or 0)
    except: pp=0
    chk('price', pp>0 and (abs(pp-rp)<=max(0.5,0.01*rp) or any(abs(pp-x)<=max(0.5,0.01*x) for x in PAGE[i][0])), rp>0)
    chk('category', P.get('category')==t['category'])
    chk('subcategory', n(P.get('subcategory'))==n(t.get('subcategory')), bool(t.get('subcategory')))
    tc=cols(t.get('colors'))
    chk('color', bool(cols(P.get('colors'))&tc), bool(tc))
    tn=len(t.get('images') or [])
    chk('photos', len(P.get('images') or [])>=min(tn,4), tn>0)
    if P.get('sizes'): sizes_found[0]+=1
    if P.get('images'): photo1[0]+=1
    fixes.append(len(nf_list))
out={'fields':{f:[ok[f],tot[f]] for f in FIELDS},'avg_fixes':round(sum(fixes)/len(fixes),2),'zero_fix':sum(1 for x in fixes if x==0),'n':len(fixes),'refsrc':dict(REFSRC),'sizes_found':sizes_found[0],'has_photo':photo1[0],
 'per_store':{k:round(100*v['ok']/v['tot']) for k,v in per_store.items()},'bad':{k:v for k,v in bad.items()}}
print(json.dumps({k:v for k,v in out.items() if k!='bad'},indent=0))
json.dump(out,open(f'{D}/score_{resf}','w'))
