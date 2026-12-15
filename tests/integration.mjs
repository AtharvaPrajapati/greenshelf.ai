import assert from 'node:assert/strict';
const root='http://127.0.0.1:'+ (process.env.PORT||8787);
async function call(path,method='GET',body){const r=await fetch(root+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return [r.status,await r.json()];}
assert.equal((await call('/api/health'))[1].storage,'memory');
assert.equal((await call('/api/products?q=GS-101'))[1].items.length,1);
assert.equal((await call('/api/products/gs-101'))[1].score,60);
assert.equal((await call('/api/products/gs-102'))[1].score,null);
assert.equal((await call('/api/reviews/ev-3','PATCH',{status:'approved'}))[0],400);
assert.equal((await call('/api/reviews/ev-2','PATCH',{status:'approved'}))[0],200);
assert.equal((await call('/api/products/gs-101'))[1].score,75);
assert.deepEqual((await call('/api/evidence/retrieve','POST',{catalogueId:'gs-101',query:'stockroom'}))[1].matches.map(s=>s.id),['ev-2']);
assert.equal((await call('/api/reviews/ev-2','PATCH',{status:'rejected'}))[0],200);
assert.equal((await call('/api/evidence/retrieve','POST',{catalogueId:'gs-101',query:'stockroom'}))[1].matches.length,0);
assert.equal((await call('/api/products/nonexistent'))[0],404);
console.log('Express + Python: 11 assertions passed');
