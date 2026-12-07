import json,sys,time
from llama_cpp import Llama
model,D,outname=sys.argv[1],sys.argv[2],sys.argv[3]
idx=[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 and sys.argv[4] else None
P=json.load(open(f'{D}/promptsB.json'))
llm=Llama(model_path=model,n_ctx=8192,n_threads=4,n_batch=512,verbose=False)
res={}
try: res=json.load(open(f'{D}/{outname}'))
except: pass
for p in P:
    if idx is not None and p['i'] not in idx: continue
    if str(p['i']) in res: continue
    t=time.time()
    try:
        r=llm.create_chat_completion(messages=[{'role':'system','content':p['system']},{'role':'user','content':p['user']}],temperature=0,max_tokens=300)
        txt=r['choices'][0]['message']['content']; u=r['usage']
    except Exception as e:
        txt='';u={'error':str(e)[:200]}
    res[str(p['i'])]={'text':txt,'sec':round(time.time()-t,1),'usage':u}
    json.dump(res,open(f'{D}/{outname}','w'))
    print(p['i'],res[str(p['i'])]['sec'],u.get('prompt_tokens'),flush=True)
