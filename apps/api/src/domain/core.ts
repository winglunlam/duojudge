import { createHash } from "crypto";
export interface LabelDef{name:string;definition:string;examples:string[];not_this?:string}
export interface Dimension{name:string;labels:LabelDef[]}
export interface Rubric{id:string;name:string;dimensions:Dimension[]}
export interface Judgment{row_id:string;labels:Record<string,string>;quotes:Record<string,string>;confidence:string;reason_short:string}
export interface RowResult{row_id:string;text:string;original:Record<string,any>;a?:Judgment;b?:Judgment;status:"agreed"|"needs_review"|"human";queue_reason?:string;final_labels?:Record<string,string>;human_override?:boolean}
const L=(name:string,definition:string,examples:string[]):LabelDef=>({name,definition,examples});
export const TEMPLATES:Rubric[]=[
{id:"reviews",name:"Reviews: sentiment + topic",dimensions:[
{name:"sentiment",labels:[L("positive","Overall favourable",["Love it, works great","好用，推薦"]),L("negative","Overall unfavourable",["Broke in a day","電池好差"]),L("mixed","Both praise and complaint",["Good screen but battery poor","畫面好但好貴"]),L("neutral","No clear sentiment",["It arrived Tuesday","收到貨"])]},
{name:"topic",labels:[L("quality","Product quality/reliability",["Broke in a day","做工好"]),L("price","Price/value",["Too expensive","好抵"]),L("service","Support/service",["Support never replied","客服好幫手"]),L("delivery","Shipping/delivery",["Arrived late","送貨快"]),L("other","None of the above",["Blue colour","包裝靚"])]}]},
{id:"support",name:"Support tickets: category + urgency",dimensions:[
{name:"category",labels:[L("bug","Something broken",["App crashes on login","登入唔到"]),L("feature_request","Asks for new capability",["Please add dark mode","想加匯出功能"]),L("billing","Payment/invoice/refund",["Charged twice","點解收兩次錢"]),L("account","Login/access/profile",["Reset my password","改唔到電郵"]),L("how_to","How to use it",["How do I export?","點樣設定"]),L("other","None of the above",["Hello","多謝"])]},
{name:"urgency",labels:[L("blocking","Cannot work / urgent harm",["Production down","全公司用唔到"]),L("normal","Needs help, not blocking",["Export looks wrong","有個問題"]),L("low","Minor / cosmetic / future",["Typo on page","小建議"])]}]},
{id:"survey",name:"Survey open-ends coding",dimensions:[
{name:"theme",labels:[L("price","Cost/value concerns",["Too expensive for us","價錢太貴"]),L("usability","Ease of use / UX",["Confusing menu","好易用"]),L("features","Missing or wanted features",["Need offline mode","想要匯出"]),L("support","Help/support experience",["Support was slow","客服好好"]),L("reliability","Bugs, speed, stability",["Crashes often","成日彈app"]),L("other","None of the above",["No comment","冇意見"])]}]},
];
export function rubricHash(r:Rubric){return createHash("sha256").update(JSON.stringify(r)).digest("hex").slice(0,16)}
/** Cache format version. Bump whenever cached judgments could change
 *  meaning (mock heuristics, prompt, parsing, identity scheme), so an
 *  upgrade never reads stale entries written by an older build.
 *  v1 was the unversioned ~/.duojudge/cache.json (≤v0.1.3); its entries
 *  polluted a sample run across versions, hence versioning from v2.
 *  The version is in both the cache file name (server.ts) and every
 *  key hash, so old entries are unreachable even if copied across. */
export const CACHE_VERSION=2;
export function cacheKey(text:string,rh:string,model:string,version:number=CACHE_VERSION){
 return createHash("sha256").update(`duojudge-cache-v${version}`+"\0"+text+"\0"+rh+"\0"+model).digest("hex")}
const norm=(s:string)=>s.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,"");
export function verifyQuote(text:string,quote:string):boolean{if(!quote||!quote.trim())return false;const t=norm(text),q=norm(quote);return q.length>=2&&t.includes(q)}
export function routeRow(row_id:string,text:string,original:any,a:Judgment|undefined,b:Judgment|undefined,rubric:Rubric):RowResult{
 const base:RowResult={row_id,text,original,a,b,status:"needs_review"};
 if(!a||!b){base.queue_reason="model_error";return base}
 for(const d of rubric.dimensions){
  if(a.labels[d.name]==="insufficient_information"||b.labels[d.name]==="insufficient_information"){base.queue_reason="insufficient_information";return base}
  const allowed=new Set(d.labels.map(l=>l.name));
  if(!allowed.has(a.labels[d.name])||!allowed.has(b.labels[d.name])){base.queue_reason="invalid_label";return base}
  if(!verifyQuote(text,a.quotes[d.name]||"")||!verifyQuote(text,b.quotes[d.name]||"")){base.queue_reason="evidence_unverified";return base}
 }
 const conf=(c:string)=>["high","medium","low"].includes(String(c).toLowerCase())?String(c).toLowerCase():"low";
 if(conf(a.confidence)==="low"||conf(b.confidence)==="low"){base.queue_reason="low_confidence";return base}
 for(const d of rubric.dimensions)if(a.labels[d.name]!==b.labels[d.name]){base.queue_reason="disagree";return base}
 base.status="agreed";base.final_labels={...a.labels};return base}
export function calibrationStats(human:Record<string,Record<string,string>>,a:Judgment[],b:Judgment[],rubric:Rubric){
 const dims=rubric.dimensions.map(d=>d.name);let n=0,aOk=0,bOk=0,agree=0,agreeOk=0;const confusion:Record<string,number>={};
 const am=new Map(a.map(j=>[j.row_id,j])),bm=new Map(b.map(j=>[j.row_id,j]));
 for(const[id,labels]of Object.entries(human)){const ja=am.get(id),jb=bm.get(id);if(!ja||!jb)continue;
  for(const d of dims){const h=labels[d];if(h==null||h==="")continue;n++;if(ja.labels[d]===h)aOk++;else confusion[`A:${ja.labels[d]}≠you:${h}`]=(confusion[`A:${ja.labels[d]}≠you:${h}`]||0)+1;
   if(jb.labels[d]===h)bOk++;else confusion[`B:${jb.labels[d]}≠you:${h}`]=(confusion[`B:${jb.labels[d]}≠you:${h}`]||0)+1;
   if(ja.labels[d]===jb.labels[d]){agree++;if(ja.labels[d]===h)agreeOk++}}}
 const perDim:Record<string,any>={};
 for(const d of dims){let dn=0,da=0,db=0,dag=0,dagOk=0;
  for(const[id,labels]of Object.entries(human)){const ja=am.get(id),jb=bm.get(id);if(!ja||!jb)continue;const h=labels[d];if(h==null||h==="")continue;
   dn++;if(ja.labels[d]===h)da++;if(jb.labels[d]===h)db++;if(ja.labels[d]===jb.labels[d]){dag++;if(ja.labels[d]===h)dagOk++}}
  const pc=(x:number,y:number)=>y?Math.round(100*x/y):0;
  perDim[d]={n:dn,modelA_accuracy:pc(da,dn),modelB_accuracy:pc(db,dn),agreement:pc(dag,dn),agreed_correct:`${dagOk}/${dag}`}}
 const pct=(x:number,y:number)=>y?Math.round(100*x/y):0;
 // Wilson-ish honest margin for n
 const margin=n?Math.round(100*1.96*Math.sqrt(0.25/n)):100;
 return{n,per_dimension:perDim,modelA_accuracy:pct(aOk,n),modelB_accuracy:pct(bOk,n),agreement:pct(agree,n),agreed_correct:`${agreeOk}/${agree}`,error_margin_pct:margin,
 confusion:Object.entries(confusion).sort((x,y)=>y[1]-x[1]).slice(0,8).map(([pair,count])=>({pair,count})),
 verdict:n?`On your ${n} calibration judgments, agreed labels were right ${agreeOk}/${agree} times. With n=${n}, treat accuracy as ±${margin}% — agreement is not correctness.`:"No calibration data."}}
export function estimateCost(rows:number,avgChars:number,pricePerMIn:number,pricePerMOut:number){
 const inTok=rows*(avgChars/3+220),outTok=rows*90;return{input_tokens:Math.round(inTok),output_tokens:Math.round(outTok),usd:+((inTok/1e6)*pricePerMIn+(outTok/1e6)*pricePerMOut).toFixed(4)}}
export function detectPII(texts:string[]):string[]{const hits=new Set<string>();
 const pats:[string,RegExp][]=[["email",/[\w.+-]+@[\w-]+\.[\w.]+/],["phone",/(\+?\d[\s-]?){8,}/],["id-like number",/\b\d{8,}\b/]];
 for(const t of texts)for(const[name,re]of pats)if(re.test(t))hits.add(name);return[...hits]}
export function parseCSV(text:string,delim=","):Record<string,string>[]{ text=text.replace(/^\ufeff/,"");
 const rows:string[][]=[];let row:string[]=[],cur="",q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
  else if(c==='"')q=true;else if(c===delim){row.push(cur);cur=""}
  else if(c==="\n"){row.push(cur);rows.push(row);row=[];cur=""}
  else if(c!=="\r")cur+=c}
 if(cur||row.length){row.push(cur);rows.push(row)}
 const clean=rows.filter(r=>r.some(c=>c.trim()));if(!clean.length)return[];
 const seen:Record<string,number>={};
 const head=clean[0].map(h=>{let name=h.trim()||"column";seen[name]=(seen[name]||0)+1;
   if(seen[name]>1)name=`${name} (${seen[name]})`;return name});
 return clean.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??""])))}
export function toCSV(rows:Record<string,any>[]):string{
 if(!rows.length)return"";const head=Object.keys(rows[0]);
 const esc=(v:any)=>{const s=String(v??"");return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 return[head.join(","),...rows.map(r=>head.map(h=>esc(r[h])).join(","))].join("\n")}
export function exportRows(results:RowResult[],rubric:Rubric,meta:{run_id:string;modelA:string;modelB:string}):Record<string,any>[]{
 const rh=rubricHash(rubric);
 return results.map(r=>{const out:Record<string,any>={...r.original};
  for(const d of rubric.dimensions)out[`duojudge_${d.name}`]=r.final_labels?.[d.name]??"";
  out.duojudge_source=r.status==="agreed"?"agreed":r.status==="human"?"human":"needs_review";
  for(const d of rubric.dimensions){out[`model_a_${d.name}`]=r.a?.labels[d.name]??"";out[`model_b_${d.name}`]=r.b?.labels[d.name]??"";
   out[`model_a_quote_${d.name}`]=r.a?.quotes[d.name]??"";out[`model_b_quote_${d.name}`]=r.b?.quotes[d.name]??""}
  out.human_override=!!r.human_override;out.queue_reason=r.queue_reason??"";out.rubric_hash=rh;out.run_id=meta.run_id;
  out.model_a=meta.modelA;out.model_b=meta.modelB;out.labelled_at=new Date().toISOString();return out})}
// Deterministic mock models: keyword heuristics, A/B differ slightly to create disagreements.
const KW:Record<string,string[]>={
 positive:["love","great","good","畫面好","excellent","好用","推薦","滿意","fast","helpful","好好","抵","靚"],negative:["broke","bad","poor","差","壞","貴","slow","crash","彈","冇電","late","慢"],
 quality:["broke","battery","電池","quality","做工","壞"],price:["expensive","price","貴","抵","charged","收錢"],service:["support","客服","service","replied"],
 delivery:["arrived","delivery","送貨","shipping","late"],bug:["crash","error","登入唔到","彈","broken"],feature_request:["add","please add","想要","想加","need offline"],
 billing:["charged","invoice","refund","收兩次錢","billing"],account:["password","login","account","電郵"],how_to:["how do","how to","點樣"],
 blocking:["down","cannot work","用唔到","urgent"],low:["typo","minor","小建議"],usability:["confusing","easy","易用","menu"],features:["need","want","想要","匯出","offline"],
 reliability:["crash","彈","slow","慢","stability"],support:["support","客服"]};
/** Clean verbatim evidence span for the mock judges: the clause
 *  containing the matched keyword, trimmed — never a raw character
 *  slice. The old ±6-char window produced fragments like
 *  "ttery poor, too" in the queue UI. Clause boundaries are
 *  punctuation (Latin and CJK), so English spans start/end on word
 *  boundaries and 繁中 spans on clause boundaries. Over-long clauses
 *  are windowed around the keyword, re-aligned to spaces where the
 *  text has them. The result is always a substring of the row text,
 *  so verifyQuote passes exactly as it would for a real model. */
export function mockQuote(text:string,keyword?:string):string{
 const t=text.trim();if(!t)return t;
 const lower=t.toLowerCase();
 const idx=keyword?lower.indexOf(keyword.toLowerCase()):-1;
 const focus=idx>=0?idx:0;
 const focusEnd=idx>=0?idx+(keyword as string).length:Math.min(t.length,24);
 const boundary=/[,.;!?，。；！？、|()（）[\]{}:：\n]/;
 let start=focus;while(start>0&&!boundary.test(t[start-1]))start--;
 let end=focusEnd;while(end<t.length&&!boundary.test(t[end]))end++;
 let span=t.slice(start,end).trim();
 if(span.length>64){ // window around the keyword, word-aligned
  let s=Math.max(start,focus-24),e=Math.min(end,focusEnd+24);
  if(s>start){const sp=t.indexOf(" ",s);if(sp>=0&&sp<focus)s=sp+1}
  if(e<end){const sp=t.lastIndexOf(" ",e);if(sp>focusEnd)e=sp}
  span=t.slice(s,e).trim()}
 return span||t.slice(0,24).trim()}
export function mockJudge(rows:{row_id:string;text:string}[],rubric:Rubric,variant:"A"|"B"):Judgment[]{
 return rows.map((r,idx)=>{const t=r.text.toLowerCase();const labels:Record<string,string>={},quotes:Record<string,string>={};
  for(const d of rubric.dimensions){let best=d.labels[d.labels.length-1].name,bestScore=0;
   for(const lab of d.labels){let s=0;for(const kw of KW[lab.name]||[])if(t.includes(kw.toLowerCase()))s++;
    if(variant==="B"&&lab.name==="mixed")s+=0; // B never invents mixed unless both signals
    if(s>bestScore){bestScore=s;best=lab.name}}
   if(d.name==="sentiment"){const pos=(KW.positive||[]).some(k=>t.includes(k)),neg=(KW.negative||[]).some(k=>t.includes(k));
    if(pos&&neg)best=variant==="A"?"mixed":"negative";else if(pos)best="positive";else if(neg)best="negative";else if(bestScore===0)best="neutral"}
   if(d.name==="urgency"&&bestScore===0)best="normal";
   if(bestScore===0&&d.name!=="sentiment"&&d.name!=="urgency")best=d.labels.some(l=>l.name==="other")?"other":best;
   labels[d.name]=best;
   const kw=(KW[best]||[]).find(k=>t.includes(k.toLowerCase()));
   quotes[d.name]=mockQuote(r.text,kw)}
  const conf=idx%17===0?"low":"high";
  return{row_id:r.row_id,labels,quotes,confidence:conf,reason_short:"mock keyword match"}})}
export const SAMPLE_REVIEWS:string[]=[
"Love it, works great and delivery was fast","電池用半日就冇電，好差","Good screen but battery poor, too expensive","Support never replied, very bad service","好用，推薦，送貨快","Broke in a day, terrible quality","It arrived Tuesday","畫面好但好貴","Excellent quality, worth the price","客服好幫手，好滿意",
"App crashes often, slow and frustrating","包裝靚，價錢好抵","Delivery arrived late again","Great value, love the quality","做工好，但送貨慢","Neutral, does the job","Too expensive for what it is","好易用，客服好好","Battery died, broke after a week","Fast delivery, excellent service"];
export function sampleRows(n=120){return Array.from({length:n},(_,i)=>({id:String(i+1),review_text:SAMPLE_REVIEWS[i%SAMPLE_REVIEWS.length]+(i>=SAMPLE_REVIEWS.length?` (#${Math.floor(i/SAMPLE_REVIEWS.length)+1})`:"")}))}
