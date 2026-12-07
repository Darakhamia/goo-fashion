# Picks the 200 products of the G2-36 sample from the public catalogue
# (/api/products/list): stores the cloud can download, single-retailer
# products, fixed seed. Writes <dir>/catalog.json and <dir>/sample.json.
import json,urllib.parse,random,collections,sys,os,subprocess,time
D=sys.argv[1]; os.makedirs(D,exist_ok=True)
items=[]
for o in range(0,20000,200):
    page=json.loads(subprocess.run(['curl','-s',f'https://goo-fashion.com/api/products/list?limit=200&offset={o}'],capture_output=True,text=True).stdout)
    items+=[x['product'] for x in page['items']]
    if o+200>=page['total']: break
    time.sleep(0.3)
json.dump(items,open(f'{D}/catalog.json','w'))
subprocess.run(['curl','-s','https://goo-fashion.com/api/categories','-o',f'{D}/cats.json'])
random.seed(36)
stores=['coldcultureworldwide.com','hoodrichuk.com','solebox.com','newrock.com','ssense.com','int.burberry.com','tomfordfashion.com','enfantsrichesdeprimes.com','sneakersnstuff.com','purple-brand.com','racerworldwide.net','scuffers.com','amiri.com']
by=collections.defaultdict(list)
for p in items:
    rs=p.get('retailers',[])
    if len(rs)!=1: continue
    d=urllib.parse.urlparse(rs[0]['url']).netloc.replace('www.','')
    if d in stores: by[d].append(p)
quota={s:15 for s in stores}; quota['newrock.com']=17; quota['ssense.com']=18
sample=[]
for s in stores:
    sample+=[dict(store=s,url=p['retailers'][0]['url'],truth=p) for p in random.sample(by[s],quota[s])]
json.dump(sample,open(f'{D}/sample.json','w'),indent=0)
print(len(sample))
