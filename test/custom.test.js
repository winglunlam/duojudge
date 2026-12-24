// v0.1.3: custom OpenAI-compatible endpoint support.
// A local mock upstream stands in for Ollama / LM Studio / a company
// gateway. No real endpoint or key is used.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
process.env.HOME=fs.mkdtempSync(path.join(os.tmpdir(),'duojudge-test-home-'));
const test=require('node:test');const assert=require('node:assert');const http=require('node:http');
const srv=require('../apps/api/dist/index.js');const core=require('../apps/api/dist/domain/core.js');
const rubric=core.TEMPLATES[0];

function startUpstream(handler){
 return new Promise(resolve=>{
  const seen=[];
  const s=http.createServer((req,res)=>{
   let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    const parsed=body?JSON.parse(body):{};
    seen.push({url:req.url,headers:req.headers,body:parsed});
    handler(req,res,parsed,seen.length)})});
  s.listen(0,'127.0.0.1',()=>resolve({server:s,seen,base:`http://127.0.0.1:${s.address().port}/v1`}))})}
// Upstream that labels every row positive/quality, quoting the row text
// back verbatim (extracted from the prompt) so evidence verification passes.
function labellingUpstream(textsById){
 return (req,res,body)=>{
  const prompt=body.messages[0].content;
  const ids=[...prompt.matchAll(/^(r_\d+):/gm)].map(m=>m[1]);
  const results=ids.map(id=>({row_id:id,
   labels:{sentiment:'positive',topic:'quality'},
   quotes:{sentiment:textsById[id].slice(0,12),topic:textsById[id].slice(0,12)},
   confidence:'high',reason_short:'mock upstream'}));
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({results})}}]}))}}
let app,appBase;
test.before(async()=>{
 app=await srv.startTestServer();
 appBase=app.baseUrl});
test.after(async()=>await app.close());
async function post(pathname,obj){
 const r=await fetch(appBase+pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
 return{status:r.status,body:await r.json()}}
const rowsOf=texts=>texts.map((t,i)=>({row_id:'r_'+(i+1),text:t,original:{id:i+1,review_text:t}}));

test('normalizeBaseUrl: variants accepted, junk rejected',()=>{
 assert.equal(srv.normalizeBaseUrl('http://localhost:11434/v1'),'http://localhost:11434/v1');
 assert.equal(srv.normalizeBaseUrl('http://localhost:11434/v1/'),'http://localhost:11434/v1');
 assert.equal(srv.normalizeBaseUrl('https://gateway.example.com/v1/chat/completions'),'https://gateway.example.com/v1');
 assert.equal(srv.normalizeBaseUrl('localhost:11434/v1'),'http://localhost:11434/v1');
 assert.equal(srv.normalizeBaseUrl('  https://gw.example.com/api/v1// '),'https://gw.example.com/api/v1');
 assert.throws(()=>srv.normalizeBaseUrl('ftp://example.com/v1'),/http or https/);
 assert.throws(()=>srv.normalizeBaseUrl('gateway.example.com/v1'),/must start with http/);
 assert.throws(()=>srv.normalizeBaseUrl('https://user:pass@gw.example.com/v1'),/username\/password/);
 assert.throws(()=>srv.normalizeBaseUrl('https://gw.example.com/v1?api_key=x'),/query string/);
 assert.throws(()=>srv.normalizeBaseUrl(''),/required/);});

test('custom endpoint, no key: judged via {base}/chat/completions, temperature 0, model as typed',async()=>{
 const texts=['Love it works great custom-one','Excellent quality love it custom-one','Great quality, love it custom-one'];
 const up=await startUpstream(labellingUpstream({r_1:texts[0],r_2:texts[1],r_3:texts[2]}));
 try{
  const{status,body}=await post('/api/judge',{rows:rowsOf(texts),rubric,cap:1,
   judgeA:{provider:'custom',baseUrl:up.base+'/chat/completions',model:'qwen3:8b'}, // full-path paste, no key
   judgeB:{provider:'openrouter',model:'mock-b'}});
  assert.equal(status,200,JSON.stringify(body));
  assert.equal(body.summary.agreed,2); // r_1 queued: mock B is low-confidence on row 0 by design
  assert.equal(body.results[0].queue_reason,'low_confidence');
  assert.equal(body.modelA,'custom:qwen3:8b@127.0.0.1:'+up.server.address().port);
  assert.equal(body.estimate_usd,null);assert.equal(body.unknown_pricing,true);
  assert.ok(body.warnings.some(w=>/cap is advisory/.test(w)),body.warnings.join(';'));
  assert.equal(up.seen.length,1);
  assert.equal(up.seen[0].url,'/v1/chat/completions');
  assert.equal(up.seen[0].headers.authorization,undefined); // empty key -> no auth header
  assert.equal(up.seen[0].body.model,'qwen3:8b');
  assert.equal(up.seen[0].body.temperature,0);
  // cache: identical re-run does not call upstream again
  const again=await post('/api/judge',{rows:rowsOf(texts),rubric,cap:1,
   judgeA:{provider:'custom',baseUrl:up.base,model:'qwen3:8b'},
   judgeB:{provider:'openrouter',model:'mock-b'}});
  assert.equal(again.status,200);assert.equal(up.seen.length,1);
 }finally{up.server.close()}});

test('cache is per-endpoint: same model name + text on another base URL is not a cache hit',async()=>{
 const texts=['Love it works great custom-two'];
 const up1=await startUpstream(labellingUpstream({r_1:texts[0]}));
 const up2=await startUpstream(labellingUpstream({r_1:texts[0]}));
 try{
  for(const up of[up1,up2]){
   const{status}=await post('/api/judge',{rows:rowsOf(texts),rubric,
    judgeA:{provider:'custom',baseUrl:up.base,model:'same-name'},
    judgeB:{provider:'openrouter',model:'mock-b'}});
   assert.equal(status,200)}
  assert.equal(up1.seen.length,1);assert.equal(up2.seen.length,1);
 }finally{up1.server.close();up2.server.close()}});

test('same custom endpoint+model twice blocked; same name on different endpoints allowed',async()=>{
 const texts=['Love it works great custom-three'];
 const up1=await startUpstream(labellingUpstream({r_1:texts[0]}));
 const up2=await startUpstream(labellingUpstream({r_1:texts[0]}));
 try{
  const blocked=await post('/api/judge',{rows:rowsOf(texts),rubric,
   judgeA:{provider:'custom',baseUrl:up1.base,model:'m1'},
   judgeB:{provider:'custom',baseUrl:up1.base+'/',model:'m1'}});
  assert.equal(blocked.status,400);assert.match(blocked.body.error,/Same model twice/);
  const allowed=await post('/api/judge',{rows:rowsOf(texts),rubric,
   judgeA:{provider:'custom',baseUrl:up1.base,model:'m1',key:'k1'},
   judgeB:{provider:'custom',baseUrl:up2.base,model:'m1',key:'k2'}});
  assert.equal(allowed.status,200,JSON.stringify(allowed.body));
  assert.equal(up1.seen[0].headers.authorization,'Bearer k1');
 }finally{up1.server.close();up2.server.close()}});

test('estimate: custom unknown pricing vs user-supplied prices; cap enforced only when known',async()=>{
 const texts=['x'.repeat(90)];
 const unknown=await post('/api/estimate',{texts,
  judgeA:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'qwen3:8b'},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(unknown.status,200);
 assert.equal(unknown.body.total_usd,null);assert.equal(unknown.body.unknown_pricing,true);
 assert.equal(unknown.body.a.usd,null);
 const priced=await post('/api/estimate',{texts,
  judgeA:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'qwen3:8b',pin:1,pout:2},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(priced.body.unknown_pricing,false);assert.ok(priced.body.total_usd>0);
 const half=await post('/api/estimate',{texts,
  judgeA:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'qwen3:8b',pin:1},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(half.status,400);assert.match(half.body.error,/both input and output/);
 // priced custom + tiny cap -> run blocked before any call
 const capped=await post('/api/judge',{rows:rowsOf(['Love it works great custom-cap']),rubric,cap:0.000001,
  judgeA:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'qwen3:8b',pin:100,pout:100},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(capped.status,400);assert.match(capped.body.error,/exceeds your hard cap/);});

test('invalid custom config is a clear 400, not a silent queue',async()=>{
 const bad=await post('/api/judge',{rows:rowsOf(['hello custom-bad']),rubric,
  judgeA:{provider:'custom',baseUrl:'ftp://example.com/v1',model:'m'},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(bad.status,400);assert.match(bad.body.error,/http or https/);
 const noModel=await post('/api/judge',{rows:rowsOf(['hello custom-bad2']),rubric,
  judgeA:{provider:'custom',baseUrl:'http://localhost:11434/v1',model:'  '},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(noModel.status,400);assert.match(noModel.body.error,/model name is required/);});

test('unreachable custom endpoint: clear warning, rows queued not dropped; both fail = 502 first error',async()=>{
 // grab a port then close it so connections are refused
 const dead=await startUpstream((req,res)=>res.end('{}'));
 const deadBase=dead.base;await new Promise(r=>dead.server.close(r));
 const one=await post('/api/judge',{rows:rowsOf(['Love it works great custom-dead']),rubric,
  judgeA:{provider:'custom',baseUrl:deadBase,model:'qwen3:8b'},
  judgeB:{provider:'openrouter',model:'mock-b'}});
 assert.equal(one.status,200,JSON.stringify(one.body));
 assert.equal(one.body.summary.queued,1);
 assert.equal(one.body.results[0].queue_reason,'model_error');
 assert.ok(one.body.warnings.some(w=>/unreachable/.test(w)&&/server is running/.test(w)),one.body.warnings.join(';'));
 const dead2=await startUpstream((req,res)=>res.end('{}'));
 const deadBase2=dead2.base;await new Promise(r=>dead2.server.close(r));
 const both=await post('/api/judge',{rows:rowsOf(['Love it works great custom-dead-both']),rubric,
  judgeA:{provider:'custom',baseUrl:deadBase,model:'m-a'},
  judgeB:{provider:'custom',baseUrl:deadBase2,model:'m-b'}});
 assert.equal(both.status,502);assert.match(both.body.error,/Both models failed/);
 assert.match(both.body.error,/unreachable/);});

test('custom endpoint auth/404 errors surface with hints',async()=>{
 const up401=await startUpstream((req,res)=>{res.writeHead(401,{'Content-Type':'application/json'});res.end('{"error":"bad key"}')});
 const up404=await startUpstream((req,res)=>{res.writeHead(404,{'Content-Type':'application/json'});res.end('{"error":"model not found"}')});
 try{
  const a=await post('/api/judge',{rows:rowsOf(['Love it works great custom-401']),rubric,
   judgeA:{provider:'custom',baseUrl:up401.base,model:'m',key:'wrong'},
   judgeB:{provider:'openrouter',model:'mock-b'}});
  assert.ok(a.body.warnings.some(w=>/401/.test(w)&&/auth rejected/.test(w)),a.body.warnings.join(';'));
  const b=await post('/api/judge',{rows:rowsOf(['Love it works great custom-404']),rubric,
   judgeA:{provider:'custom',baseUrl:up404.base,model:'nope'},
   judgeB:{provider:'openrouter',model:'mock-b'}});
  assert.ok(b.body.warnings.some(w=>/404/.test(w)&&/base URL/.test(w)),b.body.warnings.join(';'));
 }finally{up401.server.close();up404.server.close()}});
