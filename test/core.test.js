const test=require('node:test');const assert=require('node:assert');
const c=require('../apps/api/dist/domain/core.js');
const rubric=c.TEMPLATES[0];
const J=(labels,quotes,conf='high')=>({row_id:'r_1',labels,quotes,confidence:conf,reason_short:''});
test('quote verification incl 繁中 and punctuation-insensitive',()=>{
 assert.equal(c.verifyQuote('電池用半日就冇電，好差','電池用半日就冇電'),true);
 assert.equal(c.verifyQuote('Love it, works great!','love it works great'),true);
 assert.equal(c.verifyQuote('Love it','hate it completely'),false);
 assert.equal(c.verifyQuote('x',''),false);});
test('agreement routing',()=>{
 const a=J({sentiment:'positive',topic:'quality'},{sentiment:'love it',topic:'love it'});
 const b=J({sentiment:'positive',topic:'quality'},{sentiment:'works great',topic:'works great'});
 assert.equal(c.routeRow('r_1','love it works great',{},a,b,rubric).status,'agreed');
 const b2=J({sentiment:'negative',topic:'quality'},{sentiment:'love it',topic:'love it'});
 assert.equal(c.routeRow('r_1','love it works great',{},a,b2,rubric).queue_reason,'disagree');
 const bad=J({sentiment:'positive',topic:'quality'},{sentiment:'invented quote',topic:'love it'});
 assert.equal(c.routeRow('r_1','love it works great',{},a,bad,rubric).queue_reason,'evidence_unverified');
 assert.equal(c.routeRow('r_1','love it works great',{},a,J(b.labels,b.quotes,'low'),rubric).queue_reason,'low_confidence');
 assert.equal(c.routeRow('r_1','love it',{},a,undefined,rubric).queue_reason,'model_error');});
test('calibration stats honest n',()=>{
 const human={r_1:{sentiment:'positive',topic:'quality'},r_2:{sentiment:'negative',topic:'price'}};
 const a=[{row_id:'r_1',labels:human.r_1,quotes:{},confidence:'high',reason_short:''},{row_id:'r_2',labels:{sentiment:'negative',topic:'quality'},quotes:{},confidence:'high',reason_short:''}];
 const s=c.calibrationStats(human,a,a,rubric);assert.equal(s.n,4);assert.ok(s.error_margin_pct>20);assert.match(s.verdict,/agreement is not correctness/);});
test('cache key stable + rubric sensitive',()=>{
 assert.equal(c.cacheKey('x','h1','m'),c.cacheKey('x','h1','m'));
 assert.notEqual(c.cacheKey('x','h1','m'),c.cacheKey('x','h2','m'));});
test('CSV parse quoted + export provenance',()=>{
 const rows=c.parseCSV('id,text\n1,"hello, world"\n2,"say ""hi"""');
 assert.equal(rows[0].text,'hello, world');assert.equal(rows[1].text,'say "hi"');
 const a=J({sentiment:'positive',topic:'quality'},{sentiment:'love it',topic:'love it'});
 const res=c.routeRow('r_1','love it',{id:1,review_text:'love it'},a,a,rubric);
 const out=c.exportRows([res],rubric,{run_id:'run_x',modelA:'mock-a',modelB:'mock-b'});
 assert.equal(out[0].duojudge_source,'agreed');assert.equal(out[0].duojudge_sentiment,'positive');assert.ok(out[0].rubric_hash);
 assert.match(c.toCSV(out),/duojudge_source/);});
test('mock demo produces agreements and queue',()=>{
 const rows=c.sampleRows(120).map((r,i)=>({row_id:'r_'+(i+1),text:r.review_text,original:r}));
 const ja=c.mockJudge(rows,rubric,'A'),jb=c.mockJudge(rows,rubric,'B');
 const res=rows.map((r,i)=>c.routeRow(r.row_id,r.text,r.original,ja[i],jb[i],rubric));
 const agreed=res.filter(r=>r.status==='agreed').length;
 assert.ok(agreed>60&&agreed<120,`agreed=${agreed}`);});
test('templates: survey instead of lead qualification',()=>{
 assert.deepEqual(c.TEMPLATES.map(t=>t.id),['reviews','support','survey']);});
test('PII detect + cost estimate',()=>{
 assert.ok(c.detectPII(['mail me a@b.com']).includes('email'));
 assert.ok(c.estimateCost(500,80,0.27,1.1).usd>0);});
test('empty inputs do not crash',()=>{
 assert.deepEqual(c.parseCSV(''),[]);assert.equal(c.toCSV([]),'');
 assert.equal(c.calibrationStats({},[],[],rubric).n,0);});
test('v0.1.1: calibration counts only human-labelled dimensions',()=>{
 const human={r_1:{sentiment:'positive'},r_2:{sentiment:'negative'}}; // topic not labelled by human
 const a=[{row_id:'r_1',labels:{sentiment:'positive',topic:'other'},quotes:{},confidence:'high',reason_short:''},
          {row_id:'r_2',labels:{sentiment:'negative',topic:'other'},quotes:{},confidence:'high',reason_short:''}];
 const s=c.calibrationStats(human,a,a,rubric);
 assert.equal(s.n,2);assert.equal(s.modelA_accuracy,100);});
test('v0.1.1: invented labels never auto-agree',()=>{
 const a=J({sentiment:'ecstatic',topic:'quality'},{sentiment:'love it',topic:'love it'});
 const r=c.routeRow('r_1','love it works great',{},a,a,rubric);
 assert.equal(r.status,'needs_review');assert.equal(r.queue_reason,'invalid_label');
 const missing=J({sentiment:'positive'},{sentiment:'love it',topic:'love it'});
 assert.equal(c.routeRow('r_1','love it',{},missing,missing,rubric).queue_reason,'invalid_label');});
test('v0.1.1: direct provider model ids are translated, OpenRouter ids untouched',()=>{
 const srv=require('../apps/api/dist/index.js');
 assert.equal(srv.providerModelId('google/gemini-3.1-flash-lite','gemini'),'gemini-3.1-flash-lite');
 assert.equal(srv.providerModelId('anthropic/claude-haiku-4.5','anthropic'),'claude-haiku-4-5');
 assert.equal(srv.providerModelId('openai/gpt-5-mini','openai'),'gpt-5-mini');
 assert.equal(srv.providerModelId('deepseek/deepseek-chat','deepseek'),'deepseek-chat');
 assert.equal(srv.providerModelId('anthropic/claude-haiku-4.5','openrouter'),'anthropic/claude-haiku-4.5');});
test('v0.1.1: model JSON survives code fences and trailing prose',()=>{
 const srv=require('../apps/api/dist/index.js');
 assert.deepEqual(srv.parseModelJSON('```json\n{"results":[]}\n```').results,[]);
 assert.deepEqual(srv.parseModelJSON('Here you go: {"results":[{"row_id":"r_1"}]} hope that helps').results.length,1);});
test('v0.1.4: mock quotes are clean clause spans, never mid-word slices',()=>{
 const rows=[{row_id:'r_1',text:'Good screen but battery poor, too expensive'},
             {row_id:'r_2',text:'電池用半日就冇電，好差'},
             {row_id:'r_3',text:'Love it, works great and delivery was fast'}];
 const ja=c.mockJudge(rows,rubric,'A'),jb=c.mockJudge(rows,rubric,'B');
 // the old ±6-char slice gave "ttery poor, too" here
 assert.equal(jb[0].quotes.sentiment,'Good screen but battery poor');
 assert.equal(c.mockQuote(rows[0].text,'expensive'),'too expensive');
 assert.equal(c.mockQuote('電池用半日就冇電，好差','電池'),'電池用半日就冇電');
 assert.equal(ja[1].quotes.sentiment,'好差');
 assert.equal(ja[1].quotes.topic,'電池用半日就冇電');
 for(const j of[...ja,...jb])for(const q of Object.values(j.quotes)){
  assert.ok(!/^ttery\b/.test(q),q);
  assert.equal(q,q.trim())}
 // every mock quote on the full sample: verbatim + boundary-aligned
 const sample=c.sampleRows(120).map((r,i)=>({row_id:'r_'+(i+1),text:r.review_text}));
 for(const variant of['A','B'])for(const j of c.mockJudge(sample,rubric,variant)){
  const text=sample.find(r=>r.row_id===j.row_id).text;
  for(const q of Object.values(j.quotes)){
   assert.ok(c.verifyQuote(text,q),`unverified mock quote ${JSON.stringify(q)}`);
   const i=text.indexOf(q);assert.ok(i>=0,q);
   const before=i===0?'':text[i-1],after=text[i+q.length]||'';
   assert.ok(before===''||/[\s,.;!?，。；！？、|()（）]/.test(before),`mid-word start: ${JSON.stringify(q)} in ${JSON.stringify(text)}`);
   assert.ok(after===''||/[\s,.;!?，。；！？、|()（）]/.test(after),`mid-word end: ${JSON.stringify(q)} in ${JSON.stringify(text)}`)}}});
test('v0.1.4: cache keys are version-isolated',()=>{
 assert.ok(c.CACHE_VERSION>=2);
 assert.equal(c.cacheKey('x','h','m'),c.cacheKey('x','h','m',c.CACHE_VERSION));
 assert.notEqual(c.cacheKey('x','h','m',1),c.cacheKey('x','h','m',2));
 assert.notEqual(c.cacheKey('x','h','m',c.CACHE_VERSION),c.cacheKey('x','h','m',c.CACHE_VERSION+1));});
test('v0.1.5: CLI banner version comes from package.json, never hardcoded',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const cli=fs.readFileSync(path.join(__dirname,'..','apps','api','dist','main.js'),'utf8');
 assert.ok(cli.includes('package.json'),'banner must read version from package.json');
 assert.ok(!/duojudge v0\.\d+\.\d+/.test(cli),'hardcoded version in banner: '+cli.match(/duojudge v[^\s]*/));
 const lic=fs.readFileSync(path.join(__dirname,'..','LICENSE'),'utf8');
 assert.ok(lic.includes('Permission is hereby granted')&&lic.includes('THE SOFTWARE IS PROVIDED "AS IS"'),'LICENSE must carry full MIT text');});
test('v0.1.6: calibration reports per-dimension, counts only labelled dims',()=>{
 const human={r_1:{sentiment:'positive',topic:'quality'},r_2:{sentiment:'negative'}};
 const a=[{row_id:'r_1',labels:{sentiment:'positive',topic:'price'},quotes:{},confidence:'high'},
          {row_id:'r_2',labels:{sentiment:'negative',topic:'price'},quotes:{},confidence:'high'}];
 const b=[{row_id:'r_1',labels:{sentiment:'positive',topic:'quality'},quotes:{},confidence:'high'},
          {row_id:'r_2',labels:{sentiment:'positive',topic:'quality'},quotes:{},confidence:'high'}];
 const s=c.calibrationStats(human,a,b,rubric);
 assert.equal(s.n,3); // 2 sentiment + 1 topic, unlabelled topic never invented
 assert.equal(s.per_dimension.sentiment.n,2);
 assert.equal(s.per_dimension.topic.n,1);
 assert.equal(s.per_dimension.topic.modelA_accuracy,0);
 assert.equal(s.per_dimension.topic.modelB_accuracy,100);
 assert.equal(s.per_dimension.sentiment.agreed_correct,'1/1');});
test('v0.1.6: CSV BOM, duplicate headers, TSV',()=>{
 const rows=c.parseCSV('\ufefftext,text\nhello,world');
 assert.deepEqual(Object.keys(rows[0]),['text','text (2)']);
 assert.equal(rows[0].text,'hello');
 const tsv=c.parseCSV('a\tb\n1\t2','\t');
 assert.equal(tsv[0].b,'2');});
test('v0.1.6: check-models expected prices parse from src and match MODELS',()=>{
 const fs2=require('fs'),path2=require('path');
 const src=fs2.readFileSync(path2.join(__dirname,'..','apps','api','src','providers','models.catalog.ts'),'utf8');
 const parsed=[...src.matchAll(/\{id:"([^"]+)",label:"[^"]*",family:"[^"]*",pin:([\d.]+),pout:([\d.]+)\}/g)]
  .map(m=>({id:m[1],pin:Number(m[2]),pout:Number(m[3])})).filter(m=>!m.id.startsWith('mock'));
 const {MODELS}=require('../apps/api/dist/index.js');
 assert.equal(parsed.length,4);
 for(const m of MODELS.filter(x=>!x.id.startsWith('mock'))){
  const p=parsed.find(x=>x.id===m.id);assert.ok(p,m.id);
  assert.equal(p.pin,m.pin);assert.equal(p.pout,m.pout)}
 const pkg=JSON.parse(fs2.readFileSync(path2.join(__dirname,'..','package.json'),'utf8'));
 assert.equal(pkg.scripts['check-models'],'node scripts/check-models.mjs');
 assert.ok(fs2.existsSync(path2.join(__dirname,'..','scripts','check-models.mjs')));
 assert.ok(fs2.existsSync(path2.join(__dirname,'..','docs','duojudge-social-preview.png')));});
