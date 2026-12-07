# Repairs the local model's JSON (stray quotes, cut-off answers) the way a
# JSON-constrained run would not have produced them. <dir> <in> <out>
import json,sys
from json_repair import repair_json
D,i,o=sys.argv[1:4]
r=json.load(open(f'{D}/{i}')); bad=0
for k,v in r.items():
    t=v['text']; a=t.find('{')
    try: json.loads(t[a:]) ; continue
    except Exception: bad+=1
    obj=repair_json(t[a:] if a>=0 else '{}',return_objects=True)
    if isinstance(obj,list): obj=next((x for x in obj if isinstance(x,dict)),{})
    v['text']=json.dumps(obj if isinstance(obj,dict) else {}); v['repaired']=True
json.dump(r,open(f'{D}/{o}','w')); print('repaired',bad,'of',len(r))
