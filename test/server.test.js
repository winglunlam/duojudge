const test=require('node:test');const assert=require('node:assert');
const {startTestServer}=require('../apps/api/dist/index.js');
const c=require('../apps/api/dist/domain/core.js');
let srv,base;
test.before(async()=>{srv=await startTestServer();base=srv.baseUrl});
test.after(async()=>await srv.close());
const post=async(p,body)=>{const r=await fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return{status:r.status,body:await r.json().catch(()=>({}))}};
const mockRun=(rows,extra={})=>post('/api/judge',{rows,rubric:c.TEMPLATES[0],
 judgeA:{provider:'openrouter',model:'mock-a'},judgeB:{provider:'openrouter',model:'mock-b'},cap:1,...extra});
test('v0.1.6: blank rows queued without model calls; all-blank and empty are clear 400s',async()=>{
 const ok=await mockRun([{row_id:'r_1',text:'Love it, works great',original:{}},{row_id:'r_2',text:'  ',original:{}}]);
 assert.equal(ok.status,200);
 const blank=ok.body.results.find(r=>r.row_id==='r_2');
 assert.equal(blank.queue_reason,'insufficient_information');
 assert.ok(ok.body.warnings.some(w=>/blank-text/.test(w)));
 assert.equal((await mockRun([{row_id:'r_1',text:'',original:{}}])).status,400);
 assert.equal((await mockRun([])).status,400);});
test('v0.1.6: invalid cap and invalid rubric are 400s, never silent',async()=>{
 const rows=[{row_id:'r_1',text:'Love it',original:{}}];
 assert.equal((await mockRun(rows,{cap:'abc'})).status,400);
 assert.equal((await mockRun(rows,{cap:-1})).status,400);
 assert.equal((await post('/api/judge',{rows,rubric:{dimensions:[]},
  judgeA:{provider:'openrouter',model:'mock-a'},judgeB:{provider:'openrouter',model:'mock-b'}})).status,400);
 assert.equal((await post('/api/judge',{rows,rubric:{dimensions:[{name:'x',labels:[{name:'a'},{name:'a'}]}]},
  judgeA:{provider:'openrouter',model:'mock-a'},judgeB:{provider:'openrouter',model:'mock-b'}})).status,400);});
test('v0.1.6: parse empty file 400; estimate accepts rows+avgChars',async()=>{
 const empty=await post('/api/parse',{filename:'x.csv',base64:Buffer.from('only,header\n').toString('base64')});
 assert.equal(empty.status,400);assert.match(empty.body.error,/No data rows/);
 const est=await post('/api/estimate',{rows:100,avgChars:80,
  judgeA:{provider:'openrouter',model:'mock-a'},judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(est.status,200);assert.equal(est.body.rows,100);});
test('v0.1.6: CSV export carries UTF-8 BOM for Excel',async()=>{
 const r=await fetch(base+'/api/export',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({results:[{row_id:'r_1',text:'好用',original:{text:'好用'},status:'agreed',final_labels:{sentiment:'positive',topic:'quality'}}],
   rubric:c.TEMPLATES[0],format:'csv',run_id:'run_test',modelA:'mock-a',modelB:'mock-b'})});
 const buf=Buffer.from(await r.arrayBuffer());
 assert.deepEqual([...buf.subarray(0,3)],[0xef,0xbb,0xbf]);
 assert.ok(buf.toString('utf8').includes('好用'));});
