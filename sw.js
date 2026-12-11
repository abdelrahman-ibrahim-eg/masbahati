const V='tasbih-v775';const FILES=['./adhkar.json','./','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./fonts/plex-ar-400-arabic.woff2','./fonts/plex-ar-600-arabic.woff2','./fonts/plex-ar-700-arabic.woff2','./fonts/plex-ar-400-latin.woff2','./fonts/plex-ar-600-latin.woff2','./fonts/plex-ar-700-latin.woff2'];const BIG=['./quran.json','./AmiriQuran.ttf','./timings.json'];
function ok(f,r){if(!r.ok)return false;const t=r.headers.get('content-type')||'';return f!=='./'||t.indexOf('text/html')===0}
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(FILES.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(!ok(f,r))throw new Error('bad '+f);return c.put(f,r)}))).then(()=>Promise.all(BIG.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(r.ok)return c.put(f,r)}).catch(()=>{}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
 /* الصفحات اللي كانت مفتوحة على النسخة القديمة بس هي اللي بتتحدّث لوحدها.
    الزائر الجديد لسه مش متحكم فيه، فمش بنعمل له أي تحميل زيادة. */
 const old=await self.clients.matchAll({type:'window'});
 const k=await caches.keys();await Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)));
 await self.clients.claim();
 await new Promise(r=>setTimeout(r,700));
 for(const c of old){try{if(c.url&&c.url.indexOf(self.registration.scope)===0)c.navigate(c.url)}catch(x){}}
})())});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res.ok&&/quran\.json|AmiriQuran|timings\.json/.test(e.request.url)){const cp=res.clone();caches.open(V).then(c=>c.put(e.request,cp))}return res}).catch(()=>caches.match('./'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():self.clients.openWindow('./')))});
/* تذكير الورد وأذكار الصباح والمساء بدون أي سيرفر: بيقرأ نفس بيانات الجهاز ويعرض إشعار محلي.
   أندرويد بيشغّله من وقت للتاني لو التطبيق متثبت ومستخدم، ومش مضمون. */
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('tasbih',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function all(db,store){return new Promise((res,rej)=>{const q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>rej(q.error)})}
function putM(db,rec){return new Promise(res=>{const tx=db.transaction('meta','readwrite');tx.objectStore('meta').put(rec);tx.oncomplete=()=>res(1);tx.onerror=tx.onabort=()=>res(0)})}
/* v7.7.0: مناسبات اليوم (جمعة، ليلة الاثنين والخميس، الأيام البيض) من التقويم الهجري على الجهاز */
const HMN=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
let HF=null;try{HF=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',year:'numeric'})}catch(e){}
function hOf(d){if(!HF)return null;try{const p={};for(const x of HF.formatToParts(d))p[x.type]=x.value;const m=+p.month,dd=+p.day,y=+p.year;return(m&&dd)?{y,m,d:dd}:null}catch(e){return null}}
function occList(M,d){
 const o=[],w=d.getDay(),h=hOf(d),t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1),ht=hOf(t),wt=t.getDay();
 const hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
 if(w===5&&M.occfri!==0)o.push({k:'fri',t:'النهاردة الجمعة'});
 if(h&&h.d>=13&&h.d<=15&&M.occwd!==0)o.push({k:'wd',t:'النهاردة يوم من الأيام البيض'});
 if(hm>=(M.occT||'21:00')){
  if(wt===1&&M.occfast!==0)o.push({k:'fastn',t:'بكرة الاثنين صيام'});
  if(wt===4&&M.occfast!==0)o.push({k:'fastn',t:'بكرة الخميس صيام'});
  if(ht&&(ht.d===13||ht.d===14||ht.d===15)&&M.occwd!==0)o.push({k:'wdn',t:'بكرة يوم من الأيام البيض'});
 }
 return o}
async function remCheck(){
 try{
  const db=await idb(),meta=await all(db,'meta'),evs=await all(db,'events');
  const M={};for(const m of meta)M[m.k]=m.v;
  if(M.remOn===0)return;
  const d=new Date(),td=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const wg=M.goal||5;let pages=0;for(const e of evs)if(e.type==='wird'&&e.key==='pages'&&e.day===td)pages+=e.delta;
  const P=[];
  if(hm>=(M.tm||'05:30')&&!M['done:m:'+td])P.push('أذكار الصباح');
  if(hm>=(M.te||'17:00')&&!M['done:e:'+td])P.push('أذكار المساء');
  if(hm>=(M.tw||'20:00')&&pages<wg)P.push('وردك اليومي');
  const O=occList(M,d).filter(x=>!M['occn:'+x.k+':'+td]);
  if(!P.length&&!O.length)return;
  const key='swnotified:'+td+':'+P.join('|')+':'+O.map(x=>x.k).join('|');
  if(M[key])return;
  await putM(db,{k:key,v:1,ts:Date.now()});
  for(const x of O)await putM(db,{k:'occn:'+x.k+':'+td,v:1,ts:Date.now()});
  await self.registration.showNotification('مسبحتي',{body:(P.length?'فاضل النهاردة: '+P.join(' · ')+' · ':'')+O.map(x=>x.t).join(' · '),tag:'masb-rem',icon:'./icon-192.png',badge:'./icon-192.png',data:{url:'./'}});
 }catch(e){}
}
self.addEventListener('periodicsync',e=>{if(e.tag==='masbahati-rem')e.waitUntil(remCheck())});
