export const approved = (id, sources) => sources.filter(s=>s.catalogueId===id && s.status==='approved' && !s.mismatch);
export const demoScore = (id,sources) => {const n=approved(id,sources).length; return n ? Math.min(100,60+(n-1)*15) : null;};
export function search(products,sources,{q='',category='',sort='relevance',only=false}={}){
 const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean).slice(0,12);
 return products.map(p=>{ const fields=[p.id,p.name,p.company,p.category,p.description].map(x=>x.toLowerCase()); let hit=0;
 for(const term of terms){const idx=fields.findIndex(s=>s.includes(term)); if(idx<0)return null; hit+=10-idx;}
 return {...p,hit,score:demoScore(p.id,sources)};
 }).filter(p=>p&&(!category||p.category===category)&&(!only||p.score!==null)).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='score'?(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name):b.hit-a.hit||a.name.localeCompare(b.name));
}
export function moderate(sources,id,status){
 if(!['approved','rejected','pending'].includes(status)) throw Error('Invalid review status.');
 const record=sources.find(s=>s.id===id); if(!record) throw Error('Source not found.');
 if(status==='approved'&&record.mismatch) throw Error('Catalogue mismatch: this source cannot be approved.');
 return sources.map(s=>s.id===id?{...s,status}:s);
}
