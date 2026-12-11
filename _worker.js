// Masbahati share counter. Cloudflare Pages advanced mode (_worker.js) + one D1 database bound as DB.
// Stores only random anonymous ids. No names, numbers, locations. IPs are never stored (only a salted daily hash for rate limiting).
const CORS={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type','access-control-max-age':'86400'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...CORS}});
const REF=/^[a-z0-9]{8}$/,ID=/^[a-z0-9]{16}$/,LIMIT_PER_IP_DAY=60;
let ready=null;
function init(db){return ready||(ready=db.batch([
 db.prepare('CREATE TABLE IF NOT EXISTS joins(id TEXT PRIMARY KEY, ref TEXT NOT NULL, ts INTEGER NOT NULL)'),
 db.prepare('CREATE INDEX IF NOT EXISTS joins_ref ON joins(ref)'),
 db.prepare('CREATE TABLE IF NOT EXISTS ipday(h TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(h,day))'),
 db.prepare('CREATE TABLE IF NOT EXISTS circles(code TEXT PRIMARY KEY, def TEXT NOT NULL, ts INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS cirmem(code TEXT NOT NULL, mid TEXT NOT NULL, name TEXT NOT NULL, days TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(code,mid))'),
 db.prepare('CREATE TABLE IF NOT EXISTS syn(code TEXT NOT NULL, eid TEXT NOT NULL, ts INTEGER NOT NULL, st INTEGER NOT NULL, p TEXT NOT NULL, PRIMARY KEY(code,eid))'),
 db.prepare('CREATE INDEX IF NOT EXISTS syn_st ON syn(code,st,eid)'),
 db.prepare('CREATE TABLE IF NOT EXISTS synm(code TEXT NOT NULL, k TEXT NOT NULL, ts INTEGER NOT NULL, st INTEGER NOT NULL, p TEXT NOT NULL, PRIMARY KEY(code,k))'),
 db.prepare('CREATE INDEX IF NOT EXISTS synm_st ON synm(code,st,k)'),
 db.prepare('CREATE TABLE IF NOT EXISTS syip(h TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(h,day))')]).catch(e=>{ready=null;throw e}))}
async function sha(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function api(request,env,url){
 if(!env.DB)return J({ok:false},503);
 try{await init(env.DB);
 if(url.pathname==='/api/mine'&&request.method==='GET'){
  const mid=String(url.searchParams.get('mid')||'').toUpperCase();
  if(!MID.test(mid))return J({ok:false},400);
  const rs=await env.DB.prepare('SELECT c.code AS code, c.def AS def FROM circles c JOIN cirmem m ON m.code=c.code WHERE m.mid=? GROUP BY c.code').bind(mid).all();
  const list=(rs.results||[]).map(r=>{let d={};try{d=JSON.parse(r.def||'{}')}catch(e){}return {c:r.code,n:d.n,g:d.g,t:d.t}});
  return J({ok:true,list})}
  if(url.pathname==='/api/count'&&request.method==='GET'){const c=url.searchParams.get('code')||'';if(!REF.test(c))return J({ok:false},400);
   const r=await env.DB.prepare('SELECT COUNT(*) AS n FROM joins WHERE ref=?').bind(c).first();return J({ok:true,n:r?r.n:0})}
  if(url.pathname==='/api/join'&&request.method==='POST'){let b;try{b=await request.json()}catch(e){return J({ok:false},400)}
   if(!b||!REF.test(b.ref||'')||!ID.test(b.id||''))return J({ok:false},400);
   const day=new Date().toISOString().slice(0,10),h=await sha((request.headers.get('cf-connecting-ip')||'x')+'|'+day+'|masbahati');
   const u=await env.DB.prepare('SELECT n FROM ipday WHERE h=? AND day=?').bind(h,day).first();
   if(u&&u.n>=LIMIT_PER_IP_DAY)return J({ok:true,counted:false});
   const ins=await env.DB.prepare('INSERT OR IGNORE INTO joins(id,ref,ts) VALUES(?,?,?)').bind(b.id,b.ref,Date.now()).run();
   const added=ins.meta&&ins.meta.changes>0;
   if(added){await env.DB.prepare('INSERT INTO ipday(h,day,n) VALUES(?,?,1) ON CONFLICT(h,day) DO UPDATE SET n=n+1').bind(h,day).run();
    if(Math.random()<0.02)await env.DB.prepare('DELETE FROM ipday WHERE day<?').bind(day).run()}
   return J({ok:true,counted:!!added})}
  return J({ok:false},404)
 }catch(e){return J({ok:false},503)}}

// ---- رفقة: دائرة مشتركة. تُخزَّن فقط مهام مكتملة (0/1) واسم اختياري. مفيش حسابات ولا أي بيانات تانية.
const CODE=/^[A-Z2-9]{6}$/,MID=/^[A-Z2-9]{6}$/,DAY=/^\d{4}-\d{2}-\d{2}$/;
function cleanDays(o){
 if(!o||typeof o!=='object')return {};
 const out={};let n=0;
 for(const k of Object.keys(o)){ if(n>=60)break; if(!DAY.test(k))continue;
  const v=o[k];if(!v||typeof v!=='object')continue;
  const t={};let c=0;
  for(const tid of Object.keys(v)){ if(c>=20)break; if(!/^[a-z0-9]{1,4}$/.test(tid))continue; if(v[tid]){t[tid]=1;c++} }
  if(c)out[k]=t; n++ }
 return out}
// اسم الدايرة والمهام واسم العضو بتيجي من المستخدم، فبتتنضّف هنا قبل التخزين:
// مفيش حروف تحكّم، ومفيش أقواس زاوية، ومسافات مضغوطة، وطول محدود.
const TEXT=(v,max)=>String(v==null?'':v).replace(/<[^>]*>/g,' ').replace(/[<>]/g,'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
function cleanDef(o){
 if(!o||typeof o!=='object')return null;
 const n=TEXT(o.n,40); const g=Math.max(1,Math.min(604,parseInt(o.g,10)||5));
 const t=Array.isArray(o.t)?o.t.slice(0,12):[];
 const tasks=[];for(const x of t){const i=String(x&&x.i||'').slice(0,4);const tx=TEXT(x&&x.t,40);const a=String(x&&x.a||'').slice(0,1);
  if(!/^[a-z0-9]{1,4}$/.test(i)||!tx)continue; tasks.push({i,t:tx,a:a==='m'||a==='e'||a==='w'?a:''})}
 if(!n||!tasks.length)return null;
 return {n,g,t:tasks}}
async function circleApi(request,env,url){
 if(!env.DB)return J({ok:false},503);
 await init(env.DB);
 const p=url.pathname;
 if(p==='/api/circle/create'&&request.method==='POST'){
  let b;try{b=await request.json()}catch(e){return J({ok:false},400)}
  const code=String(b&&b.code||'').toUpperCase();
  if(!CODE.test(code))return J({ok:false},400);
  const def=cleanDef(b.def);if(!def)return J({ok:false},400);
  const js=JSON.stringify(def);if(js.length>3000)return J({ok:false},400);
  const ex=await env.DB.prepare('SELECT code FROM circles WHERE code=?').bind(code).first();
  if(ex)return J({ok:true,exists:true});
  await env.DB.prepare('INSERT INTO circles(code,def,ts) VALUES(?,?,?)').bind(code,js,Date.now()).run();
  return J({ok:true})}
 const m=p.match(/^\/api\/circle\/([A-Z2-9]{6})(\/me)?$/);
 if(m){
  const code=m[1];
  const row=await env.DB.prepare('SELECT def FROM circles WHERE code=?').bind(code).first();
  if(!row)return J({ok:false,missing:true},404);
  if(m[2]&&request.method==='POST'){
   let b;try{b=await request.json()}catch(e){return J({ok:false},400)}
   const mid=String(b&&b.mid||'').toUpperCase(),name=TEXT(b&&b.name,20)||'عضو';
   if(!MID.test(mid))return J({ok:false},400);
   const days=cleanDays(b&&b.days);const js=JSON.stringify(days);if(js.length>8000)return J({ok:false},400);
   const ex=await env.DB.prepare('SELECT days FROM cirmem WHERE code=? AND mid=?').bind(code,mid).first();
   let merged=days;
   if(ex){try{const old=JSON.parse(ex.days||'{}');merged=Object.assign({},old);for(const k of Object.keys(days))merged[k]=days[k]}catch(e){}}
   await env.DB.prepare('INSERT INTO cirmem(code,mid,name,days,ts) VALUES(?,?,?,?,?) ON CONFLICT(code,mid) DO UPDATE SET name=excluded.name,days=excluded.days,ts=excluded.ts')
     .bind(code,mid,name,JSON.stringify(merged),Date.now()).run();
  }
  if(request.method==='GET'||m[2]){
   const mem=await env.DB.prepare('SELECT mid,name,days FROM cirmem WHERE code=?').bind(code).all();
   const members=(mem.results||[]).map(r=>{let d={};try{d=JSON.parse(r.days||'{}')}catch(e){}return {id:r.mid,name:r.name,days:d}});
   return J({ok:true,def:JSON.parse(row.def),members})}
 }
 return J({ok:false},404)}

/* ---- المزامنة: كود واحد = نفس البيانات على كل الأجهزة.
   السيرفر بيحفظ بصمة الكود (SHA-256) مش الكود نفسه، ومفيش أي بيانات شخصية:
   عمليات (نوع الذكر والعدد واليوم) وإعدادات التطبيق وبس.
   كل صف بيتخزن مرة واحدة برقم العملية، فالتكرار مستحيل حتى لو نفس الدفعة اتبعتت عشر مرات. */
const SYC=/^[A-Z2-9]{32}$/,SYMAX=200,SYIPD=8000;
const SYT=(v,n)=>{const s=String(v==null?'':v).replace(/[\u0000-\u001f\u007f]/g,' ').trim();return (s&&s.length<=n)?s:''};
function syG(rows,per){const o=[];for(let i=0;i<rows.length;i+=per)o.push(rows.slice(i,i+per));return o}
async function syncApi(request,env,url){
 if(!env.DB)return J({ok:false},503);
 if(request.method!=='POST')return J({ok:false},405);
 try{await init(env.DB)}catch(e){return J({ok:false},503)}
 let b;try{b=await request.json()}catch(e){return J({ok:false},400)}
 if(!b||typeof b!=='object')return J({ok:false},400);
 const code=String(b.code||'').toUpperCase();
 if(!SYC.test(code))return J({ok:false,bad:'code'},400);
 const h=await sha('masbahati-sync|'+code);
 const lim=Math.max(1,Math.min(SYMAX,parseInt(b.limit,10)||SYMAX));
 const day=new Date().toISOString().slice(0,10);
 const iph=await sha((request.headers.get('cf-connecting-ip')||'x')+'|'+day+'|masbahati-sync');
 const u=await env.DB.prepare('SELECT n FROM syip WHERE h=? AND day=?').bind(iph,day).first();
 if(u&&u.n>=SYIPD)return J({ok:false,slow:true},429);
 const push=(b.push&&typeof b.push==='object')?b.push:{},pull=(b.pull&&typeof b.pull==='object')?b.pull:{};
 const st=Date.now();
 const evs=Array.isArray(push.events)?push.events.slice(0,SYMAX):[];
 const mes=Array.isArray(push.meta)?push.meta.slice(0,SYMAX):[];
 const evRows=[],meRows=[];
 for(const e of evs){
  if(!e||typeof e!=='object')continue;
  const id=SYT(e.id,64),ty=SYT(e.type,24),ky=SYT(e.key,120),dy=SYT(e.day,10);
  const dl=(typeof e.delta==='number'&&isFinite(e.delta))?Math.max(-1e6,Math.min(1e6,Math.round(e.delta))):null;
  const ts=(typeof e.ts==='number'&&isFinite(e.ts))?Math.round(e.ts):0;
  if(!id||!ty||!ky||!/^\d{4}-\d{2}-\d{2}$/.test(dy)||dl===null)continue;
  const p=JSON.stringify({id,dev:SYT(e.dev,24),ts,day:dy,type:ty,key:ky,delta:dl});
  if(p.length>600)continue;
  evRows.push([id,ts,st,p]);
 }
 for(const m of mes){
  if(!m||typeof m!=='object')continue;
  const k=SYT(m.k,120),ts=(typeof m.ts==='number'&&isFinite(m.ts))?Math.round(m.ts):0;
  if(!k||!ts)continue;
  const p=JSON.stringify({k,v:m.v,ts});
  if(p.length>16000)continue;
  meRows.push([k,ts,st,p]);
 }
 const stm=[];
 for(const g of syG(evRows,20)){
  stm.push(env.DB.prepare('INSERT OR IGNORE INTO syn(code,eid,ts,st,p) VALUES '+g.map(()=>'(?,?,?,?,?)').join(',')).bind(...g.reduce((a,r)=>a.concat([h,r[0],r[1],r[2],r[3]]),[])));
 }
 for(const g of syG(meRows,20)){
  stm.push(env.DB.prepare('INSERT INTO synm(code,k,ts,st,p) VALUES '+g.map(()=>'(?,?,?,?,?)').join(',')+' ON CONFLICT(code,k) DO UPDATE SET ts=excluded.ts,st=excluded.st,p=excluded.p WHERE excluded.ts>synm.ts').bind(...g.reduce((a,r)=>a.concat([h,r[0],r[1],r[2],r[3]]),[])));
 }
 let ae=0,am=0;
 if(stm.length){
  const evSt=syG(evRows,20).length;
  const rs=await env.DB.batch(stm);
  for(let i=0;i<rs.length;i++){const ch=(rs[i]&&rs[i].meta&&rs[i].meta.changes)||0;if(i<evSt)ae+=ch;else am+=ch}
  await env.DB.prepare('INSERT INTO syip(h,day,n) VALUES(?,?,?) ON CONFLICT(h,day) DO UPDATE SET n=n+excluded.n').bind(iph,day,stm.length).run();
  if(Math.random()<0.02)await env.DB.prepare('DELETE FROM syip WHERE day<?').bind(day).run();
 }
 const ce=(pull.e&&typeof pull.e==='object')?pull.e:{},cm=(pull.m&&typeof pull.m==='object')?pull.m:{};
 const est=Math.max(0,parseInt(ce.st,10)||0),eid=SYT(ce.id,64)||'';
 const mst=Math.max(0,parseInt(cm.st,10)||0),mk=SYT(cm.k,120)||'';
 const er=await env.DB.prepare('SELECT eid,st,p FROM syn WHERE code=? AND (st>? OR (st=? AND eid>?)) ORDER BY st,eid LIMIT ?').bind(h,est,est,eid,lim+1).all();
 const mr=await env.DB.prepare('SELECT k,ts,st,p FROM synm WHERE code=? AND (st>? OR (st=? AND k>?)) ORDER BY st,k LIMIT ?').bind(h,mst,mst,mk,lim+1).all();
 const erows=er.results||[],mrows=mr.results||[];
 const events=erows.slice(0,lim).map(r=>{let o={};try{o=JSON.parse(r.p||'{}')}catch(e){}return {id:o.id,dev:o.dev,ts:o.ts,day:o.day,type:o.type,key:o.key,delta:o.delta,st:r.st}});
 const metas=mrows.slice(0,lim).map(r=>{let o={};try{o=JSON.parse(r.p||'{}')}catch(e){}return {k:o.k,v:o.v,ts:o.ts,st:r.st}});
 const cnt=await env.DB.prepare('SELECT COUNT(*) AS n FROM syn WHERE code=?').bind(h).first();
 return J({ok:true,added:{e:ae,m:am},n:(cnt&&cnt.n)||0,events,meta:metas,more:{e:erows.length>lim,m:mrows.length>lim}});
}

export default{async fetch(request,env){const url=new URL(request.url);if(request.method==='OPTIONS'&&url.pathname.startsWith('/api/'))return new Response(null,{status:204,headers:CORS});if(url.pathname==='/api/sync'){try{return await syncApi(request,env,url)}catch(e){return J({ok:false},503)}}if(url.pathname.startsWith('/api/circle/')){try{return await circleApi(request,env,url)}catch(e){return J({ok:false},503)}}if(url.pathname.startsWith('/api/'))return api(request,env,url);return env.ASSETS.fetch(request)}};
