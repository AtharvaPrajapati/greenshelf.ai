import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
import {approved,demoScore,search,moderate} from '../src/model.mjs';
const {products,sources}=JSON.parse(readFileSync(new URL('../src/data.json',import.meta.url),'utf8'));
test('find by product ID, manufacturer, category, and score eligibility',()=>{
 assert.deepEqual(search(products,sources,{q:'GS-101'}).map(p=>p.id),['gs-101']);
 assert.equal(search(products,sources,{q:'aster lab'}).length,2);
 assert.equal(search(products,sources,{category:'Glassware',only:true})[0].id,'gs-101');
 assert.equal(search(products,sources,{q:'not a product'}).length,0);
});
test('approval and rejection update only the correct score and summary',()=>{
 const s=moderate(sources,'ev-2','approved');assert.equal(demoScore('gs-101',s),75);assert.equal(demoScore('gs-102',s),null);
 const r=moderate(s,'ev-1','rejected');assert.deepEqual(approved('gs-101',r).map(x=>x.id),['ev-2']);
 assert.throws(()=>moderate(s,'ev-3','approved'),/mismatch/i);
 assert.throws(()=>moderate(s,'ev-2','incorrect'),/invalid/i);
});
test('Python retrieval excludes pending, rejected and mismatched records',()=>{
 const run=(query,sources)=>JSON.parse(execFileSync(process.env.PYTHON_BIN||'python3',['python/retrieve.py',JSON.stringify({query,sources,catalogueId:'gs-101'})]));
 assert.deepEqual(run('gs-101',sources).matches.map(s=>s.id),['ev-1']);
 assert.equal(run('xylophone',sources).matches.length,0);
});
