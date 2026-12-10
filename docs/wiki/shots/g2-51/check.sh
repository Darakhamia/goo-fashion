#!/usr/bin/env bash
# Warms the catalogue, makes each studio change, reads the catalogue at once.
B=http://localhost:3100
cat_() { curl -s --noproxy '*' "$B/api/products?limit=100" | python3 -c "import json,sys; d=json.load(sys.stdin); print(len(d),'cards |', '; '.join(f\"{p['id']}: sub={p.get('subcategory')} store={[r.get('name') for r in p.get('retailers',[])]} bg={p.get('bgColor')}\" for p in d))"; }
post() { curl -s --noproxy '*' -X "$1" "$B$2" -H 'content-type: application/json' -d "$3"; echo; }
echo "== before"; cat_
echo "== 1. colour group: p1+p2 into one group"; post POST /api/products/group '{"ids":["p1","p2"],"primaryId":"p1","colorHexMap":{"p1":"#000000","p2":"#ffffff"}}'; cat_
echo "== 2. category rename T-Shirts -> Tees"; post PATCH /api/categories '{"kind":"subcategory","id":1,"label":"Tees"}'; cat_
echo "== 3. Retailers -> Apply shop.example.com"; post POST /api/admin/retailer-domains/apply '{"domain":"shop.example.com"}'; cat_
echo "== 4. recategorise (apply)"; post POST /api/admin/recategorize '{"apply":true,"scope":"all"}' | head -c 300; echo; curl -s --noproxy '*' "$B/api/products?limit=100" | python3 -c "import json,sys; print([(p['id'],p['category']) for p in json.load(sys.stdin) if p['id']=='p4'])"
echo "== 4b. recategorise undo"; post POST /api/admin/recategorize '{"undo":true}' | head -c 200; echo; curl -s --noproxy '*' "$B/api/products?limit=100" | python3 -c "import json,sys; print([(p['id'],p['category']) for p in json.load(sys.stdin) if p['id']=='p4'])"
echo "== 5. background (apply)"; post POST /api/admin/product-bg-color '{"ids":["p4"],"apply":true}' | head -c 300; echo; curl -s --noproxy '*' "$B/api/products?limit=100" | python3 -c "import json,sys; print([(p['id'],p.get('bgColor')) for p in json.load(sys.stdin) if p['id']=='p4'])"
echo "== 5b. background undo"; post POST /api/admin/product-bg-color '{"undo":true}' | head -c 200; echo; curl -s --noproxy '*' "$B/api/products?limit=100" | python3 -c "import json,sys; print([(p['id'],p.get('bgColor')) for p in json.load(sys.stdin) if p['id']=='p4'])"
