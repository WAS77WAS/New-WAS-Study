const VERSION='1.0.0',baseURL=new URL('./',location.href).href,metaKey='was-center:'+baseURL
let newest=null,updateBusy=false,installEvent,updateStatus='',pending=false
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
async function installApp(){
 if(installEvent){await installEvent.prompt();installEvent=null}
 else alert('من قائمة المتصفح اختر تثبيت التطبيق، أو من مشاركة في Safari اختر إضافة إلى الشاشة الرئيسية.\nBrowser menu → Install app / Share → Add to Home Screen.')
}
function settings(){
 resetRoute('settings')
 page('<h1>الإعدادات</h1><section><div class="tools">'+btn('تثبيت التطبيق','installApp()','primary')+btn('تصدير نسخة احتياطية','backup()')+btn('استعادة نسخة','pickPack()')+btn(account.en?'العربية':'English','toggleLanguage()')+btn(account.sound?'تعطيل الصوت':'تشغيل الصوت','account.sound=!account.sound;if(account.sound)chime();settings()')+'</div><p>النسخة تشمل السلايدات وتقدّمك. احفظها في مكان خاص قبل حذف بيانات المتصفح أو تغيير الجهاز.</p></section><section dir="rtl"><small>WAS77WAS</small><h2 dir="ltr">WAS77WAS Update Center</h2><p>الإصدار الحالي · '+VERSION+'</p><div id="updateInfo"></div><div class="tools">'+btn('التحقق من التحديثات','checkUpdates()')+btn('تنزيل وتثبيت','activateNew()','primary')+btn('استعادة الإصدار السابق','rollback()')+'</div></section>',true)
 statusLine(updateStatus)
}
function toggleLanguage(){account.en=!account.en;save();location.reload()}
function statusLine(s){
 updateStatus=s
 if($('updateInfo'))$('updateInfo').innerHTML=(newest?'<p>الإصدار المتاح · '+esc(newest.version)+'</p><p>'+esc(newest.notes)+'</p>':'')+'<p role="status">'+esc(s)+'</p>'
}
const stateCache=()=>caches.open(metaKey)
async function getVersion(){const r=await (await stateCache()).match(baseURL+'state');return r?await r.json():{}}
async function setVersion(s){await (await stateCache()).put(baseURL+'state',new Response(JSON.stringify(s)))}
async function digest(r){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')}
async function trusted(name){
 const url=new URL(name,baseURL)
 if(url.origin!==location.origin||!url.href.startsWith(baseURL)||!isSecureContext)throw Error('source')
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
 return /^\d+\.\d+\.\d+$/.test(m.version)&&typeof m.notes==='string'&&Array.isArray(m.files)&&m.files.every(f=>/^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*[.][a-zA-Z0-9.]+$/.test(f.path)&&!f.path.includes('..')&&/^[0-9a-f]{64}$/.test(f.sha)&&Number.isSafeInteger(f.bytes)&&f.bytes>0)&&['index.html','quiz.js','hub.js','updates.js','import.js','style.css','manifest.webmanifest'].every(name=>m.files.some(f=>f.path===name))
}
async function checkUpdates(apply=false){
 if(updateBusy)return
 updateBusy=true
 try{
  statusLine('جارٍ التحقق…')
  const m=await (await trusted('version.json')).json()
  if(!validManifest(m))throw Error('integrity')
  newest=m
  const s=await getVersion()
  if(!s.active||apply){
   pending=true;await stage(m)
   if(s.active&&s.active!==m.version&&place!=='settings'){statusLine('جاهز. ثبّت من الإعدادات عند الانتهاء.');pending=false;return}
   if(s.active!==m.version){
    await setVersion({active:m.version,previous:s.active,trial:!!s.active})
    if(s.active){save();location.reload();return}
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
 await setVersion({active:s.previous,previous:s.active});save();location.reload()
}
async function startUpdate(){
 if(!navigator.serviceWorker)return statusLine('يتطلب متصفحًا يدعم التثبيت واتصالًا آمنًا')
 try{
  await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready
  const s=await getVersion()
  if(s.trial&&s.active===VERSION)await setVersion({...s,trial:false})
  window.wasReady=true
  await checkUpdates()
 }catch{statusLine('تعذّر تفعيل العمل دون إنترنت')}
}
addEventListener('online',()=>checkUpdates(pending&&place==='settings'))
