const VERSION='1.1.1',baseURL=new URL('./',location.href).href,metaKey='was-center:'+baseURL
let newest=null,updateBusy=false,installEvent,updateStatus='',pending=false
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
async function installApp(){
 if(installEvent){await installEvent.prompt();installEvent=null}
 else alert('من قائمة المتصفح اختر تثبيت التطبيق، أو من مشاركة في Safari اختر إضافة إلى الشاشة الرئيسية.\nBrowser menu → Install app / Share → Add to Home Screen.')
}
function settings(){
 resetRoute('settings')
 const h='<h1>'+say('الإعدادات','Settings')+'</h1><section><h2>'+say('المظهر واللغة','Appearance and language')+'</h2><div class="tools">'+action('داكن / فاتح','Dark / Light','changeTheme()')+btn(account.en?'العربية':'English','toggleLanguage()')+btn(account.sound?say('تعطيل الصوت','Mute sound'):say('تشغيل الصوت','Enable sound'),'account.sound=!account.sound;if(account.sound)chime();settings()')+'</div></section>'+
 '<section><h2>'+say('التطبيق وبياناتي','App and data')+'</h2><div class="tools">'+action('تثبيت التطبيق','Install app','installApp()','primary')+action('تصدير نسخة احتياطية','Export backup','backup()')+action('استعادة نسخة','Restore backup','pickPack()')+'</div><p>'+say('على الكمبيوتر وأندرويد اختر التثبيت من قائمة المتصفح. على آيفون اختر مشاركة ثم إضافة إلى الشاشة الرئيسية. حذف بيانات الموقع قد يمسح دراستك. صدّر نسخة خاصة للنقل بين الأجهزة.','Install from your browser menu on desktop or Android. On iPhone use Share → Add to Home Screen. Clearing site data can erase progress. Export a private backup to transfer between devices.')+'</p></section>'+
 '<section><small>WAS77WAS UPDATE CENTER</small><h2 dir="ltr">Pulse</h2><p>'+say('الإصدار الحالي','Current version')+' · '+VERSION+'</p><div id="updateInfo"></div><div class="tools">'+action('التحقق من التحديثات','Check for updates','checkUpdates()')+action('تنزيل وتثبيت','Download and install','activateNew()','primary')+action('استعادة الإصدار السابق','Restore previous version','rollback()')+'</div></section>'+
 '<details><summary>'+say('متقدم · التشخيص','Advanced · Diagnostics')+'</summary><div class="tools">'+action('إجراء الفحص','Run checks','diagnostics()')+action('تصدير تقرير بلا محتوى دراسي','Export anonymous report','exportReport()')+'</div><pre dir="ltr" id="diagnosis"></pre></details>'
 page(h,true);statusLine(updateStatus)
}
async function exportReport(){await diagnostics();download('Nawa-health.json',JSON.parse($('diagnosis').textContent))}
function toggleLanguage(){account.en=!account.en;save();location.reload()}
function statusLine(s){
 updateStatus=s
 if($('updateInfo'))$('updateInfo').innerHTML=(newest?'<p>'+say('الإصدار المتاح','Available version')+' · '+esc(newest.version)+'</p><p>'+esc(account.en&&newest.notesEn||newest.notes)+'</p>':'')+'<p role="status">'+esc(account.en&&EN[s]||s)+'</p>'
}
const stateCache=()=>caches.open(metaKey)
async function getVersion(){const r=await (await stateCache()).match(baseURL+'state');return r?await r.json():{}}
async function setVersion(s){await (await stateCache()).put(baseURL+'state',new Response(JSON.stringify(s)))}
async function digest(r){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')}
async function trusted(name){
 const url=new URL(name,baseURL)
 if(url.origin!==location.origin||!url.href.startsWith(baseURL)||!isSecureContext)throw Error('source')
 url.searchParams.set('pulse',name==='version.json'?String(Date.now()):newest.version)
 const r=await fetch(url,{cache:'no-store',redirect:'error',credentials:'omit'})
 if(!r.ok||r.url!==url.href)throw Error('origin')
 return r
}
async function stage(m){
 const cache=await caches.open(metaKey+m.version),total=m.files.reduce((x,f)=>x+f.bytes,0),started=performance.now()
 let done=0,received=0
 for(const f of m.files){
  const key=baseURL+f.path
  let r=await cache.match(key)
  if(!r||await digest(r)!==f.sha){
   r=await trusted(f.path)
   if(await digest(r.clone())!==f.sha)throw Error('integrity')
   await cache.put(key,r);received+=f.bytes
  }
  done+=f.bytes
  const rate=received/Math.max(.01,(performance.now()-started)/1000)
  statusLine(Math.floor(100*done/total)+'%'+(rate?' · '+Math.round(rate/1024)+' KB/s · '+Math.ceil((total-done)/rate)+' s':''))
 }
 await cache.put(baseURL+'checked',new Response(JSON.stringify(m)))
}
function validManifest(m){
 return /^\d+\.\d+\.\d+$/.test(m.version)&&typeof m.notes==='string'&&Array.isArray(m.files)&&m.files.every(f=>/^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*[.][a-zA-Z0-9.]+$/.test(f.path)&&!f.path.includes('..')&&/^[0-9a-f]{64}$/.test(f.sha)&&Number.isSafeInteger(f.bytes)&&f.bytes>0)&&['index.html','nawa.js','atlas.svg','nawa.svg','vendor/pdf.min.mjs','vendor/pdf.worker.min.mjs','192.png','512.png','quiz.js','hub.js','updates.js','import.js','style.css','manifest.webmanifest'].every(name=>m.files.some(f=>f.path===name))
}
async function checkUpdates(apply=false){
 if(updateBusy)return
 updateBusy=true
 try{
  statusLine('جارٍ التحقق…')
  const m=await (await trusted('version.json')).json()
  if(!validManifest(m)||m.version.split('.').reduce((a,n,i)=>a||Number(n)-Number(VERSION.split('.')[i]),0)<0)throw Error('integrity')
  newest=m
  const s=await getVersion()
  if(!apply&&m.version!==VERSION){
   await registration?.update()
   if((await getVersion()).active===m.version)await acceptReady(m.version)
  }
  if(!s.active||apply){
   pending=true;await stage(m)
   if(s.active&&s.active!==m.version&&place!=='settings'){statusLine('جاهز. ثبّت من الإعدادات عند الانتهاء.');pending=false;return}
   if(s.active!==m.version){
    if(s.active&&place!=='settings')return
    await setVersion({active:m.version,previous:s.active,trial:!!s.active})
    if(s.active&&place==='settings'){location.reload();return}
   }
   pending=false
  }
  statusLine(m.version===VERSION?'أحدث إصدار · جاهز دون إنترنت':'تحديث متاح للتثبيت من الإعدادات')
 }catch(e){statusLine(e.message==='integrity'?'لم يجتز الملف التحقق. احتفظنا بالإصدار الحالي.':'تعذّر الاتصال. سيُستأنف من آخر ملف سليم عند الاتصال.')}
 finally{updateBusy=false}
}
async function activateNew(){if(place==='settings')await checkUpdates(true)}
async function rollback(){
 if(place!=='settings'||updateBusy)return
 const s=await getVersion()
 if(!s.previous)return statusLine('لا يوجد إصدار سابق محفوظ بعد.')
 const c=await caches.open(metaKey+s.previous),r=await c.match(baseURL+'checked')
 if(!r)return statusLine('الإصدار السابق غير مكتمل')
 const m=await r.json()
 for(const f of m.files){const a=await c.match(baseURL+f.path);if(!a||await digest(a)!==f.sha)return statusLine('النسخة السابقة غير سليمة')}
 await setVersion({active:s.previous,previous:s.active,held:s.active});location.reload()
}
let registration,refreshing=false
async function acceptReady(version){
 if(version===VERSION||refreshing)return
 const s=await getVersion()
 if(s.active!==version||s.held===version)return
 if(place==='dash'&&!document.hidden&&!document.querySelector('dialog[open]')){
  refreshing=true
  location.reload()
 }else statusLine(say('التحديث جاهز عند الفتح التالي','Update ready on next open'))
}
navigator.serviceWorker?.addEventListener('message',({data:d})=>{
 if(d?.type==='pulse-ready')acceptReady(d.version)
 if(d?.type==='pulse-progress')statusLine(Math.floor(100*d.done/d.total)+'%'+(d.rate?' · '+Math.round(d.rate/1024)+' KB/s · '+Math.ceil((d.total-d.done)/d.rate)+' s':''))
})
async function startUpdate(){
 if(!navigator.serviceWorker)return statusLine('يتطلب متصفحًا يدعم التثبيت واتصالًا آمنًا')
 try{
  registration=await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});await navigator.serviceWorker.ready
  const s=await getVersion()
  if(s.trial&&s.active===VERSION)await setVersion({...s,trial:false})
  window.wasReady=true
  if(s.active&&s.active!==VERSION&&s.trial){await acceptReady(s.active);return}
  await checkUpdates()
 }catch{statusLine('تعذّر تفعيل العمل دون إنترنت')}
}
addEventListener('online',()=>checkUpdates(pending&&place==='settings'))

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&place==='dash')checkUpdates()})
