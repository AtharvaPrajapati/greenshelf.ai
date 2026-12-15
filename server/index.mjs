import express from 'express';
import {MongoClient} from 'mongodb';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {approved,demoScore,search,moderate} from '../src/model.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/data.json',import.meta.url),'utf8'));
const app=express(),run=promisify(execFile), python=process.env.PYTHON_BIN||'python3';
app.disable('x-powered-by');
app.use(express.json({limit:'8kb'}));
let decisions=new Map(),client,collection;
if(process.env.MONGO_URL){
 client=new MongoClient(process.env.MONGO_URL,{serverSelectionTimeoutMS:5000});
 await client.connect();
 collection=client.db(process.env.MONGO_DB||'greenshelf_demo').collection('decisions');
 await collection.createIndex({sourceId:1},{unique:true});
}
async function sources(){const states=collection?new Map((await collection.find({}, {projection:{_id:0,sourceId:1,status:1}}).toArray()).map(x=>[x.sourceId,x.status])):decisions;return fixture.sources.map(s=>({...s,status:states.get(s.id)||s.status}));}
app.get('/api/health',(_req,res)=>res.json({ok:true,storage:collection?'mongodb':'memory',data:'fictional'}));
app.get('/api/snapshot',async(_req,res)=>res.json({products:fixture.products,sources:await sources()}));
app.get('/api/products',async(req,res)=>{
 const str=(x,n)=>typeof x==='string'?x.slice(0,n):'';
 res.json({items:search(fixture.products,await sources(),{q:str(req.query.q,120),category:str(req.query.category,60),sort:str(req.query.sort,20),only:req.query.only==='true'})});
});
app.get('/api/products/:id',async(req,res)=>{
 const p=fixture.products.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:'Product not found.'});
 const s=await sources();res.json({product:p,score:demoScore(p.id,s),sources:approved(p.id,s)});
});
app.patch('/api/reviews/:id',async(req,res)=>{
 const {id}=req.params, status=req.body?.status;
 try{moderate(fixture.sources,id,status);}catch(e){return res.status(400).json({error:e.message});}
 if(collection) await collection.updateOne({sourceId:id},{$set:{status}},{upsert:true}); else decisions.set(id,status);
 res.json({sources:await sources()});
});
app.post('/api/evidence/retrieve',async(req,res)=>{
 const p=fixture.products.find(x=>x.id===req.body?.catalogueId);if(!p)return res.status(404).json({error:'Product not found.'});
 const question=req.body?.query;
 if(typeof question!=='string'||question.trim().length<2||question.length>200)return res.status(400).json({error:'Use a query between 2 and 200 characters.'});
 const verified=approved(p.id,await sources());
 try{
 const {stdout}=await run(python,[fileURLToPath(new URL('../python/retrieve.py',import.meta.url)), JSON.stringify({query:question,catalogueId:p.id,sources:verified})],{timeout:4000,maxBuffer:30000});
 res.json(JSON.parse(stdout));
 }catch{res.status(503).json({error:'Python retrieval unavailable. Check PYTHON_BIN and try again.'});}
});
app.use('/api',(_r,res)=>res.status(404).json({error:'API route not found.'}));
app.use(express.static(fileURLToPath(new URL('../dist',import.meta.url))));
app.use((err,_req,res,_next)=>{const code=err.status>=400&&err.status<500?err.status:500;res.status(code).json({error:code===500?'Demo service error.':'Invalid request.'});});
const port=Number(process.env.PORT||8787);
const http=app.listen(port,'127.0.0.1',()=>console.log('GreenShelf demo listening on http://127.0.0.1:'+port));
for(const sig of ['SIGTERM','SIGINT']) process.on(sig,()=>http.close(async()=>{await client?.close();process.exit(0);}));
