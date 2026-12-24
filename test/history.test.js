const fs=require('fs'),os=require('os'),path=require('path');
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'duojudge-hist-'));
process.env.DUOJUDGE_DATA_DIR=TMP;
const test=require('node:test');const assert=require('node:assert');
const {startTestServer,recordRun,loadHistory,stripSecrets}=require('../apps/api/dist/index.js');
const c=require('../apps/api/dist/domain/core.js');
let srv,base,runId;
test.before(async()=>{srv=await startTestServer();base=srv.baseUrl});
test.after(async()=>await srv.close());
const post=async(p,body)=>{const r=await fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return{status:r.status,body:await r.json().catch(()=>({}))}};
test('history: run recorded locally, summary listed, detail has results, key never stored',async()=>{
 const rows=c.sampleRows(120).map((r,i)=>({row_id:'r_'+(i+1),text:r.review_text,original:r}));
 const j=await post('/api/judge',{rows,rubric:c.TEMPLATES[0],file_name:'reviews.csv',uncalibrated:true,
  judgeA:{provider:'openrouter',model:'mock-a',key:'sk-or-SECRET-DO-NOT-STORE'},
  judgeB:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'qwen3:8b',key:'gateway-SECRET'},cap:1});
 // custom judge will fail to connect -> warnings, but run still succeeds via mock A queueing
 assert.equal(j.status,200);runId=j.body.run_id;assert.equal(j.body.history_saved,true);
 const raw=fs.readFileSync(path.join(TMP,'history.json'),'utf8');
 assert.ok(!raw.includes('SECRET-DO-NOT-STORE')&&!raw.includes('gateway-SECRET'),'keys must never be in history');
 const list=await (await fetch(base+'/api/history')).json();
 assert.equal(list.runs.length,1);const s=list.runs[0];
 assert.equal(s.file_name,'reviews.csv');assert.equal(s.rows,120);
 assert.equal(s.judges.b.label,'custom:qwen3:8b@localhost:11434');
 assert.equal(s.results,undefined,'list is summary only');
 const detail=await (await fetch(base+'/api/history/'+runId)).json();
 assert.equal(detail.run.results.length,120);assert.equal(detail.run.results_stored,true);});
test('history: decisions + export filename update; delete and clear',async()=>{
 const detail=await (await fetch(base+'/api/history/'+runId)).json();
 const results=detail.run.results;const q=results.find(r=>r.status==='needs_review');
 q.status='human';q.human_override=true;q.final_labels={sentiment:'positive',topic:'quality'};
 const up=await post('/api/history/update',{run_id:runId,results,export_filename:'duojudge-export-x.xlsx',key:'sk-SECRET'});
 assert.equal(up.status,200);assert.equal(up.body.run.decisions_made,1);
 assert.equal(up.body.run.export_filename,'duojudge-export-x.xlsx');
 assert.ok(!fs.readFileSync(path.join(TMP,'history.json'),'utf8').includes('sk-SECRET'));
 assert.equal((await post('/api/history/update',{run_id:'run_nope',results:[]})).status,404);
 const del=await fetch(base+'/api/history/'+runId,{method:'DELETE'});
 assert.equal(del.status,200);assert.equal((await del.json()).runs.length,0);
 assert.equal((await fetch(base+'/api/history/'+runId)).status,404);
 await post('/api/judge',{rows:[{row_id:'r_1',text:'Love it',original:{}}],rubric:c.TEMPLATES[0],
  judgeA:{provider:'openrouter',model:'mock-a'},judgeB:{provider:'openrouter',model:'mock-b'},cap:1});
 assert.equal(loadHistory(path.join(TMP,'history.json')).length,1);
 const clear=await fetch(base+'/api/history',{method:'DELETE'});
 assert.equal((await clear.json()).runs.length,0);});
test('history: oversized results stored as summary only; stripSecrets recursive',()=>{
 const big={run_id:'run_big',timestamp:'2026-12-24T00:00:00Z',file_name:'big.csv',rows:1,
  rubric_id:'x',rubric_name:'X',rubric_hash:'h',rubric:{},judges:{a:{provider:'p',model:'m',label:'m'},b:{provider:'p',model:'n',label:'n'}},
  calibration:null,uncalibrated:false,summary:{total:1,agreed:1,queued:0,reasons:{}},
  decisions_made:0,pending:0,estimate_usd:0,unknown_pricing:false,cap:1,
  export_filename:null,exported_at:null,results_stored:true,
  results:[{row_id:'r_1',text:'x'.repeat(5*1024*1024)}]};
 assert.equal(recordRun(big,path.join(TMP,'history.json')).ok,true);
 const stored=loadHistory(path.join(TMP,'history.json')).find(r=>r.run_id==='run_big');
 assert.equal(stored.results_stored,false);assert.equal(stored.results,undefined);
 assert.deepEqual(stripSecrets({a:{api_key:'x',keep:1},list:[{token:'y',keep:2}]}),{a:{keep:1},list:[{keep:2}]});});
