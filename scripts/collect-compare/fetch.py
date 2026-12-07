import json,subprocess,time,threading,collections,os,sys,urllib.parse,re
os.chdir(sys.argv[1])
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
sample=json.load(open('sample.json'))
by=collections.defaultdict(list)
for i,s in enumerate(sample): by[s['store']].append((i,s))
log={}
def get(u,out):
    t=time.time()
    r=subprocess.run(['curl','-s','-L','-m','30','--compressed','-A',UA,'-H','Accept-Language: en-US,en;q=0.9','-H','Accept: text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8','-o',out,'-w','%{http_code}',u],capture_output=True,text=True)
    return r.stdout, time.time()-t
def work(store,lst):
    for i,s in lst:
        code,dt=get(s['url'],f'html/{i}.html'); log[i]={'code':code,'sec':round(dt,2)}
        time.sleep(1.5)
        u=s['url'].split('?')[0]
        if '/products/' in u:
            c2,_=get(u.rstrip('/')+'.json',f'html/{i}.json'); log[i]['json']=c2; time.sleep(1.5)
    pu=urllib.parse.urlparse(lst[0][1]['url'])
    get(f'{pu.scheme}://{pu.netloc}/meta.json',f'html/meta_{store}.json')
th=[threading.Thread(target=work,args=kv) for kv in by.items()]
[t.start() for t in th];[t.join() for t in th]
json.dump(log,open('fetchlog.json','w'),indent=0)
print(collections.Counter(v['code'] for v in log.values()), collections.Counter(v.get('json') for v in log.values()))
