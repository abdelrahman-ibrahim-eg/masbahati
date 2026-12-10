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
 db.prepare('CREATE TABLE IF NOT EXISTS cirmem(code TEXT NOT NULL, mid TEXT NOT NULL, name TEXT NOT NULL, days TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(code,mid))')]).catch(e=>{ready=null;throw e}))}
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

export default{async fetch(request,env){const url=new URL(request.url);if(request.method==='OPTIONS'&&url.pathname.startsWith('/api/'))return new Response(null,{status:204,headers:CORS});if(url.pathname.startsWith('/api/circle/')){try{return await circleApi(request,env,url)}catch(e){return J({ok:false},503)}}if(url.pathname.startsWith('/api/'))return api(request,env,url);return env.ASSETS.fetch(request)}};
