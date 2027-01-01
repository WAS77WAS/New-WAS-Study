const VERSION='1.3.3',baseURL=new URL('./',location.href).href,metaKey='was-center:'+baseURL
let newest=null,updateBusy=false,installEvent,updateStatus='',pending=false
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
async function installApp(){
 if(installEvent){await installEvent.prompt();installEvent=null}
 else alert('من قائمة المتصفح اختر تثبيت التطبيق، أو من مشاركة في Safari اختر إضافة إلى الشاشة الرئيسية.\nBrowser menu → Install app / Share → Add to Home Screen.')
}
function settings(){
 resetRoute('settings')
 const h='<h1>'+say('الإعدادات','Settings')+'</h1>'+recoveryPanel()+'<section><h2>'+say('المظهر واللغة','Appearance and language')+'</h2><div class="tools">'+['dark','light','system'].map((m,i)=>btn((m===appearance.mode?'✓ ':'')+say(['داكن','فاتح','النظام'][i],['Dark','Light','System'][i]),"appearance.set('"+m+"');settings()")).join('')+btn(account.en?'العربية':'English','toggleLanguage()')+btn(account.effectsOff?say('تفعيل المؤثرات','Enable effects'):say('تعطيل المؤثرات','Disable effects'),'account.effectsOff=!account.effectsOff;save();settings()')+btn(account.sound?say('تعطيل الصوت','Mute sound'):say('تشغيل الصوت','Enable sound'),'account.sound=!account.sound;save();if(account.sound)chime();settings()')+'</div></section>'+
 '<section><h2>'+say('التطبيق وبياناتي','App and data')+'</h2><div class="tools">'+action('تثبيت التطبيق','Install app','installApp()','primary')+action('تصدير نسخة احتياطية','Export backup','backup()')+action('استعادة نسخة','Restore backup','pickPack()')+action('نسخة ما قبل التحديث','Pre-update backup','snapshotBackup()')+'</div><p>'+say('على الكمبيوتر وأندرويد اختر التثبيت من قائمة المتصفح. على آيفون اختر مشاركة ثم إضافة إلى الشاشة الرئيسية. حذف بيانات الموقع قد يمسح دراستك. صدّر نسخة خاصة للنقل بين الأجهزة.','Install from your browser menu on desktop or Android. On iPhone use Share → Add to Home Screen. Clearing site data can erase progress. Export a private backup to transfer between devices.')+'</p></section>'+
 '<section><small>WAS77WAS UPDATE CENTER</small><h2 dir="ltr">Pulse</h2><p>'+say('الإصدار الحالي','Current version')+' · '+VERSION+'</p><div id="pulsePrefs"></div><div id="updateInfo"></div><div class="tools">'+action('التحقق من التحديثات','Check for updates','checkUpdates()')+action('تنزيل وتثبيت','Download and install','activateNew()','primary')+action('استعادة الإصدار السابق','Restore previous version','rollback()')+'</div></section>'+
 '<details><summary>'+say('متقدم · التشخيص','Advanced · Diagnostics')+'</summary><div class="tools">'+action('إجراء الفحص','Run checks','diagnostics()')+action('تصدير تقرير بلا محتوى دراسي','Export anonymous report','exportReport()')+'</div><pre dir="ltr" id="diagnosis"></pre></details>'
 page(h+guide(),true);statusLine(updateStatus);showPulse();offerRecovery();studyCloud.buttons()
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

async function showPulse(){
 const s=await getVersion(),auto=await Pulse.automatic(),el=$('pulsePrefs')
 if(!el)return
 el.innerHTML='<p>'+say('الإصدار المثبّت','Installed version')+' · '+esc(s.active||'—')+'</p><label><input type="checkbox" id="autoPulse" '+(auto?'checked':'')+'> '+say('التحديث التلقائي','Automatic updates')+'</label><details><summary>'+say('سجل التحديثات والأخطاء','Updates and errors')+'</summary>'+Pulse.history().map(x=>'<p>'+esc(new Date(x.time).toLocaleString()+' · '+x.event+' '+x.version)+'</p>').join('')+'</details>'
 $('autoPulse').onchange=async e=>{
  const auto=e.target.checked
  await Pulse.write('preferences',{auto})
  Pulse.log(auto?'Auto on · تفعيل':'Auto off · إيقاف')
  if(auto)checkUpdates()
 }
}
function pulseIdle(){return !globalThis.nawaTransferOpen?.()&&!running&&place==='dash'&&!document.hidden&&!document.querySelector('dialog[open],input:focus,textarea:focus')&&!$('identityMenu')?.shadowRoot?.querySelector('dialog[open]')&&!pending}
let refreshing=false
async function checkUpdates(manual=false){
 if(globalThis.nawaTransferOpen?.()||studyCloud.busy||updateBusy||refreshing)return
 updateBusy=true
 try{
  newest=null
  statusLine(say('جارٍ التحقق…','Checking…'))
  const m=await Pulse.published(baseURL)
  if(m.version.split('.').reduce((a,n,i)=>a||Number(n)-Number(VERSION.split('.')[i]),0)<0)throw Error('downgrade')
  newest=m
  const state=await getVersion()
  if(!manual&&(!await Pulse.automatic()||state.held===m.version)){
   statusLine(say('التثبيت التلقائي متوقف','Automatic installation paused'));return
  }
  if(m.version===VERSION&&state.active===VERSION&&!manual){
   statusLine(say('أحدث إصدار','Up to date'));return
  }
  const worker=await Pulse.prepare()
  const idle=()=>manual?!running&&!pending&&place==='settings'&&!document.querySelector('dialog[open]'):pulseIdle()
  if(idle()&&worker){
   const active=await Pulse.request(worker,manual,true)
   if(active===m.version){
    Pulse.log('Verified · تم التحقق',active)
    if(active!==VERSION&&idle()){refreshing=true;location.reload();return}
    if(active===VERSION){statusLine(say('تم التحقق','Verified'));return}
   }
  }
  Pulse.log('Deferred · مؤجل',m.version)
  statusLine(say('التحديث مؤجل حتى العودة للرئيسية وإغلاق نوافذ نواة الأخرى','Pending until you return home and close other Nawa windows'))
 }catch(e){
  Pulse.log('Error · خطأ',['source','manifest','verification','timeout','downgrade'].includes(e.message)?e.message:'network / worker')
  statusLine(say('تعذّر التحقق. سنعيد المحاولة مع الاحتفاظ ببياناتك.','Verification failed. Your data is preserved. Will retry.'))
 }finally{updateBusy=false;if($('pulsePrefs'))showPulse()}
}
function activateNew(){if(place==='settings')return checkUpdates(true)}
async function rollback(){
 if(globalThis.nawaTransferOpen?.()||pending||studyCloud.busy||place!=='settings'||updateBusy||running)return
 const s=await getVersion()
 if(!s.previous)return statusLine(say('لا يوجد إصدار سابق محفوظ بعد.','No earlier version is saved.'))
 const c=await caches.open(metaKey+s.previous),r=await c.match(baseURL+'checked')
 if(!r)return statusLine(say('الإصدار السابق غير مكتمل','Earlier version incomplete'))
 const m=await r.json()
 for(const f of m.files){const a=await c.match(baseURL+f.path);if(!a||await digest(a)!==f.sha)return statusLine(say('النسخة السابقة غير سليمة','Earlier version failed integrity check'))}
 Pulse.log("Rollback · استعادة",s.previous);await setVersion({active:s.previous,previous:s.active,held:s.active});location.reload()
}

async function startUpdate(){
 try{
  if(!navigator.serviceWorker)throw Error('unsupported')
  const s=await getVersion()
  if(s.trial&&s.active===VERSION)await setVersion({...s,trial:false})
  window.wasReady=true
  Pulse.log('Running · قيد التشغيل',VERSION)
  await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'})
  await navigator.serviceWorker.ready
  await checkUpdates()
 }catch{statusLine(say('تعذّر تفعيل العمل دون إنترنت','Offline mode unavailable'))}
}
navigator.serviceWorker?.addEventListener('message',({data:d})=>{
 if(d?.type==='pulse-ready'&&d.version!==VERSION&&pulseIdle())checkUpdates()
 if(d?.type==='pulse-progress')statusLine(Math.floor(100*d.done/d.total)+'% · '+Math.round(d.rate/1024)+' KB/s'+(d.rate>0?' · ~'+Math.ceil((d.total-d.done)/d.rate)+' s':''))
})
addEventListener('online',()=>checkUpdates())
document.addEventListener('visibilitychange',()=>{if(pulseIdle())checkUpdates()})
setInterval(()=>{if(!document.hidden&&navigator.onLine)checkUpdates()},15*60*1000)
