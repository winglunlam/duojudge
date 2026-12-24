const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const webSrc=path.join(__dirname,'..','apps','web','src');
function readAll(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const p=path.join(dir,e.name);
 return e.isDirectory()?readAll(p):[fs.readFileSync(p,'utf8')]}).join('\n')}
const ui=readAll(webSrc);
const css=fs.readFileSync(path.join(webSrc,'styles.css'),'utf8');
const distIndex=fs.readFileSync(path.join(__dirname,'..','apps','web','dist','index.html'),'utf8');
test('v0.2.0 UI: React stepper flow, no external dependencies',()=>{
 for(const step of['Import','Rubric','Calibrate','Run','Review','Export'])assert.ok(ui.includes(step),step);
 assert.match(css,/--accent:/);assert.match(css,/\.dropzone/);assert.match(css,/\.stepper/);
 assert.doesNotMatch(distIndex,/https?:\/\//,'built UI must not load CDN assets — offline/local use');
 assert.doesNotMatch(ui,/500 reviews in\. 47 decisions/,'no illustrative headline');
 assert.match(ui,/120/);assert.match(ui,/100/);assert.match(ui,/20/);});
test('v0.2.0 UI: all workflow controls preserved as components',()=>{
 for(const id of['file','textCol','template','custLabels','modelA','modelB','key','provA','provB','baseA','baseB','cap','calArea','queueArea','runBtn','exportXlsxBtn','exportCsvBtn'])
  assert.ok(ui.includes('id="'+id+'"')||ui.includes("id={'"+id+"'}")||ui.includes('id={`'+id.slice(0,-1)+'${side}`'),id); // modelA/B etc. are id={`model${side}`}
 for(const comp of['TopBar','Hero','Stepper','ImportStep','RubricStep','CalibrateStep','RunStep','ReviewQueue','ExportStep','HistorySection','SummaryRail','CalibrationReport'])
  assert.ok(fs.existsSync(path.join(webSrc,'components',comp+'.tsx')),comp);
 assert.match(ui,/agreement ≠ correctness|Agreement is not correctness/i);});
test('v0.1.8 UI: sticky stepper cannot clip section headings',()=>{
 assert.match(css,/\.step \.s\{[^}]*white-space:nowrap[^}]*overflow:hidden[^}]*text-overflow:ellipsis/);
 assert.match(css,/\.card\{[^}]*scroll-margin-top:222px/);
 assert.match(css,/\.rail\{[^}]*top:222px/);
 assert.doesNotMatch(css,/scroll-margin-top:198px/);});
test('v0.1.9 UI: history section + button overflow guards',()=>{
 for(const id of['step-history','historyArea','historyDetail','clearHistoryBtn'])
  assert.ok(ui.includes('id="'+id+'"'),id);
 assert.match(ui,/never API keys|never.*keys/i);
 assert.match(css,/\.btn\{[^}]*white-space:normal[^}]*max-width:100%/);
 assert.doesNotMatch(css,/\.queue-actions \.btn\{[^}]*white-space:nowrap/);
 assert.match(css,/\.queue-actions\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(150px,100%\),1fr\)\)/);
 assert.match(css,/@media\(max-width:680px\)\{\.topbar \.pill\{display:none\}/);});
test('v0.2.0 structure: NestJS MVC modules + React workspace',()=>{
 const apiSrc=path.join(__dirname,'..','apps','api','src');
 for(const m of['meta','parse','estimate','judging','history','export'])
  for(const f of['controller','service','module'])
   assert.ok(fs.existsSync(path.join(apiSrc,'modules',m,m+'.'+f+'.ts')),m+'.'+f);
 for(const f of['providers/models.catalog.ts','providers/provider.service.ts','domain/core.ts','app.module.ts','main.ts'])
  assert.ok(fs.existsSync(path.join(apiSrc,f)),f);
 const pkg=JSON.parse(fs.readFileSync(path.join(__dirname,'..','package.json'),'utf8'));
 assert.deepEqual(pkg.workspaces,['apps/api','apps/web']);
 assert.equal(pkg.version,'0.2.0');
 assert.match(pkg.scripts.build,/@duojudge\/api/);assert.match(pkg.scripts.build,/@duojudge\/web/);
 const apiPkg=JSON.parse(fs.readFileSync(path.join(__dirname,'..','apps','api','package.json'),'utf8'));
 assert.ok(apiPkg.dependencies['@nestjs/core'],'NestJS backend');
 const webPkg=JSON.parse(fs.readFileSync(path.join(__dirname,'..','apps','web','package.json'),'utf8'));
 assert.ok(webPkg.dependencies.react&&webPkg.devDependencies.vite,'React + Vite frontend');});
