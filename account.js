// Only a separately deployed HTTPS origin can enable the authenticated service.
// GitHub Pages always retains the pre-existing local profile.
const studyCloud=(()=>{
 const active=location.hostname!=='was77was.github.io'&&
  (location.protocol==='https:'||location.hostname==='127.0.0.1')&&document.querySelector('meta[name="was-account"]')?.content==='study'
 const key='nawa.owner.v1',lock='nawa.lock.v1',dirty='nawa.pending.v1'+profileSuffix,consent='nawa.consent.v1'+profileSuffix
 const official='https://nawa-account-pilot.was77was.workers.dev/'
 let menu,received=0,total=0,limit=104857600
 function login(){location.assign(active?'/account/login':official)}
 function manage(){if(!running&&!pending)settings();else toast(say('أكمل النشاط أولًا','Finish this activity first'))}
 async function change(){
  if(globalThis.nawaTransferOpen?.()||busy||pending||running)return status('busy')
  if(library.length)await recoveryPoint('switch')
  sessionStorage.setItem('nawa.switch','yes')
  location.assign('/account/login?switch=1')
 }
 function mount(){
  const node=$('identityMenu')
  menu=AtlasAccount(node,{en:account.en,profile:me,login,actions:[
   ['إدارة الحساب والخصوصية','Account & privacy',manage],
   ['تبديل الحساب','Switch account',change],['إضافة حساب Google','Add a Google account',change],
   ['مزامنة الآن','Sync now',()=>client?runner.start(0):manage()],
   ['إدارة الأجهزة والجلسات','Devices & sessions',()=>{manage();$('accountActions')?.querySelector('[data-sessions]')?.click()}],
   ['النسخ الاحتياطي والاسترجاع','Backup & recovery',manage],
   ['تسجيل الخروج','Sign out',()=>{manage();$('accountActions')?.querySelector('[data-logout]')?.click()}]
  ]})
 }
 let me,runner,client,state='local',generation=0,busy=false,used=0,last=0,waiting=false
 function status(code){
  state=code
  const label=$('accountState')

  const labels={
   empty:['الحساب متصل ولا توجد مواد سحابية بعد. افتح نواة من متصفح الدراسة الأصلي لنقل نسختك، ثم وافق على الرفع.','Connected. No cloud courses yet. Open Nawa in your original study browser to transfer and approve upload.'],
   held:['رفع الملفات متوقف بموافقتك. راجع الحساب للاستئناف.','Uploads paused. Review in Account.'],local:['تم الحفظ على الجهاز فقط','Local only'],synced:['تمت المزامنة','Synced'],syncing:['جارٍ المزامنة','Syncing'],
   offline:['لا يوجد اتصال. تبقى التغييرات على الجهاز.','Offline. Changes stay on device.'],
   pending:['تغييرات تنتظر المزامنة. سنعيد المحاولة.','Pending changes. Retrying automatically.'],
   login:['سجّل الدخول بحساب Google المرتبط','Sign in with the linked Google account'],
   conflict:['يوجد تعارض. احتفظنا بالنسختين للمراجعة.','Conflict. Both versions retained for review.'],
   quota:['المساحة غير كافية. صدّر نسخة احتياطية.','Insufficient space. Export a backup.'],
   integrity:['تعذّر التحقق. احتفظ بالنسخة المحلية.','Integrity check failed. Keep the local copy.'],
   rollback:['الإصدار السحابي أقدم. توقفت المزامنة.','Older cloud revision. Sync paused.'],
   restored:['استُعيدت البيانات','Restored'],busy:['ستُستأنف المزامنة عند العودة للرئيسية','Sync will resume on the dashboard']
  }
  const short=say(...(labels[code]||labels.pending))
  const progress=code==='syncing'&&total?' · '+received+' / '+total:''
  const warning=used>=limit*.9?say('مساحة السحابة قاربت الامتلاء. صدّر نسخة احتياطية.','Cloud storage nearly full. Export a backup.'):''
  const detail=short+progress+(warning?' · '+warning:'')+(me?' · '+me.email:'')+(last?' · '+say('آخر مزامنة ','Last sync ')+new Date(last).toLocaleString():'')+(client?' · '+(used/1048576).toFixed(1)+' / '+(limit/1048576).toFixed(0)+' MiB':'')
  if(label)label.textContent=detail
  if(active){
   menu?.update(short+progress,detail)
   $('identityNotice').textContent=code==='syncing'&&!library.length?say('استعادة موادك تلقائيًا، أبقِ الصفحة مفتوحة','Restoring your courses. Keep this window open.'):['empty','conflict','quota','integrity','pending','login','rollback','held'].includes(code)?short:warning
   const notice=$('identityNotice')
   if(code==='empty'&&me&&typeof receiveNawa==='function'){
    const move=document.createElement('button')
    move.textContent=say('نقل دراستي من هذا الجهاز','Transfer studies from this device')
    move.onclick=()=>receiveNawa(me.user)
    notice.append(' ',move)
   }
  }
 }
 async function api(route,method='GET',data){
  const r=await fetch('/account/'+route,{method,cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(20000),
   headers:{'X-WAS':'study','X-Owner':me?.user||'','Content-Type':data instanceof Uint8Array?'application/octet-stream':'application/json'},
   body:data instanceof Uint8Array?data:JSON.stringify(data)})
  if(method==='HEAD'&&r.status===404)return false
  if(!r.ok)throw Error(({401:'login',403:'login',409:'pending',507:'quota'})[r.status]||'pending')
  if(method==='HEAD')return true
  return route.startsWith('part/')&&method==='GET'?new Uint8Array(await r.arrayBuffer()):r.json()
 }
 const remote={head:async()=>{const h=await api('head');used=h.used;limit=h.limit||limit;received=0;total=Object.values(h.index).flat().length;return h},has:id=>api('part/'+id,'HEAD'),put:(id,v)=>api('part/'+id,'PUT',v),get:async id=>{const part=await api('part/'+id);received++;if(received%4===0)status('syncing');return part},commit:(rev,index)=>api('commit','POST',{rev,index})}
 const store={get:k=>queueStore('snapshots',k),put:(k,v)=>queueStore('snapshots',k,v)}
 function resolve(path,b,l,r){
  if(path[0]==='account'&&path[1]==='unlocked'&&path.length===3&&Number.isFinite(l)&&Number.isFinite(r))return Math.min(l,r)
  if(path[0]==='account'&&path[1]==='progress'&&path.length===4&&path[3]==='history'&&Array.isArray(l)&&Array.isArray(r)){
   const unique=new Map()
   for(const row of [...l,...r]){
    const id=row.id||row.date
    if(unique.has(id)&&JSON.stringify(unique.get(id))!==JSON.stringify(row))return
    unique.set(id,row)
   }
   return [...unique.values()].sort((a,b)=>b.date-a.date)
  }
 }
 async function records(){
  if(!library.length)return {}
  const data=await studyBundle()
  if(await checkBundle(data))throw Error('integrity')
  const result={account:data.account,theme:data.theme}
  for(const course of data.library)result['course:'+course.id]=course
  for(const [id,bytes] of Object.entries(data.pdfs))result['pdf:'+id]=bytes
  return result
 }
 function idle(){return !running&&!pending&&!updateBusy&&['dash','settings'].includes(place)&&!document.querySelector('dialog[open],textarea:focus,input:focus')}
 function current(){return JSON.stringify(account)+'|'+appearance.mode+'|'+library.map(p=>p.id).join(',')}
 async function apply(data){
  if(!data.account)return
  const packs=Object.entries(data).filter(([k])=>k.startsWith('course:')).map(([,v])=>v)
  const pdfs=Object.fromEntries(Object.entries(data).filter(([k])=>k.startsWith('pdf:')).map(([k,v])=>[k.slice(4),v]))
  if(!packs.length||library.some(p=>!packs.some(v=>v.id===p.id)))throw Error('conflict')
  const bundle={schema:1,account:data.account,theme:data.theme,library:packs,pdfs}
  bundle.checksum=await hashText(JSON.stringify(bundle))
  if(await checkBundle(bundle))throw Error('integrity')
  pending=true
  try{await installPack(bundle,true)}finally{pending=false}
 }
 async function cycle(){
  if(globalThis.nawaTransferOpen?.()||!idle()||busy){runner?.start(3000);return {status:'busy'}}
  busy=true
  const stamp=current(),start=generation
  try{
   if(me.user!==localStorage[key]||localStorage[lock])throw Error('login')
   // Keep first authorization inside the retry scheduler, including interrupted first launches.
   if(!me.granted){
    if(localStorage[consent]!==me.user)throw Error('login')
    await api('grant','POST',{consent:true})
    me.granted=true
   }
   const prior=await client.state()
   const marker='nawa-inflight:'+me.user
   const previous=await store.get(marker)
   waiting=!!previous&&previous.rev!==(prior?.rev||0)
   if(!waiting&&prior?.last&&!prior.dirty&&library.length&&await store.get('nawa-sync-stamp:'+me.user)===await hashText(stamp)){
    const head=await remote.head()
    if(head.rev===prior.rev){
     if(generation!==start||current()!==stamp||me.user!==localStorage[key]||localStorage[lock])throw Error('pending')
     last=Date.now();localStorage.removeItem(dirty);return {status:'synced'}}
   }
   if(library.length&&!waiting){
    const additions=library.filter(p=>!prior?.local?.['course:'+p.id])
    if(additions.length){
     const signature=await hashText(JSON.stringify(additions.map(p=>[p.id,sourceList(p).map(x=>x.hash)])))
     const approval='nawa.files.'+me.user+'.'+signature
     if(localStorage[approval]!=='allow'){
      if(localStorage[approval]==='hold'||!confirm(say('مزامنة المواد الجديدة وملفاتها مع حسابك؟ سيبقى الحفظ محليًا إذا رفضت.','Sync new courses and their files to your account? Decline to keep changes local.')+' '+additions.length+' · '+me.email+' · '+(new Blob([JSON.stringify(additions)]).size/1048576).toFixed(1)+' MiB + PDF')){
       localStorage[approval]='hold';status('held');buttons();return {status:'held'}
      }
      await recoveryPoint('approved-upload')
      localStorage[approval]='allow'
     }
    }
   }
   const data=await records()
   if(!idle()||generation!==start||current()!==stamp||me.user!==localStorage[key]||localStorage[lock])throw Error('pending')
   if(!library.length&&prior?.rev&&!waiting)throw Error('conflict')
   if(waiting){
    const expected=await store.get('nawa-sync-stamp:'+me.user)
    if(expected!==await hashText(stamp))throw Error('conflict')
   }
   if(!waiting&&library.length)await client.save(data)
   await store.put('nawa-sync-stamp:'+me.user,await hashText(stamp))
   await store.put(marker,{rev:prior?.rev||0})
   const result=await client.sync()
   if(result.status==='empty'){
    if(library.length||prior?.rev||waiting)throw Error('conflict')
    await store.put(marker,false)
    last=0
    return {status:'empty'}
   }
   if(result.status==='conflict'){status('conflict');buttons();return result}
   waiting=true
   if(!idle()||generation!==start||current()!==stamp)throw Error('conflict')
   const different=Object.keys(result.value).length!==Object.keys(data).length||Object.keys(data).some(k=>JSON.stringify(data[k])!==JSON.stringify(result.value[k]))
   if(different){
    if(!result.value.account)throw Error('integrity')
    if(library.length&&!await queueStore('snapshots','pre-cloud-restore'))await queueStore('snapshots','pre-cloud-restore',await recoveryPoint('before-sync'))
    if(!idle()||generation!==start||current()!==stamp||me.user!==localStorage[key]||localStorage[lock])throw Error('conflict')
    await apply(result.value)
   }
   if(!different&&(generation!==start||current()!==stamp))throw Error('pending')
   await store.put('nawa-sync-stamp:'+me.user,await hashText(current()))
   await store.put(marker,false)
   waiting=false;last=Date.now();localStorage.removeItem(dirty)
   return {status:different?'restored':'synced'}
  }finally{busy=false}
 }
 async function start(){
  const {engine,schedule}=await import('./sync.mjs')
  client=engine({app:'study',user:me.user,store,remote,resolve})
  last=library.length?(await client.state())?.last||0:0
  runner=schedule(cycle,status);buttons()
 }
 function buttons(){
  const area=$('accountActions')
  if(!area||!active)return
  area.replaceChildren()
  function add(ar,en,fn){
   const b=document.createElement('button')
   b.textContent=say(ar,en)
   b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){status(e.message)}finally{b.disabled=false}}
   area.append(b);return b
  }
  if(!me||state==='login')add('تسجيل الدخول عبر Google','Sign in with Google',()=>location.assign('/account/login'))
  else{
   if(!client)add('ربط هذا الجهاز ومزامنة دراستي','Link device and sync my studies',linkLocal)
   else{
    add('مزامنة الآن','Sync now',()=>{
     for(const k of Object.keys(localStorage))if(k.startsWith('nawa.files.'+me.user+'.')&&localStorage[k]==='hold')localStorage.removeItem(k)
     runner.start(0)
    })
    if(state==='conflict')for(const side of ['local','cloud']){
     add(side==='local'?'اختيار نسخة الجهاز':'اختيار النسخة السحابية',side==='local'?'Choose local version':'Choose cloud version',async()=>{
      if(!idle()||busy)return
      const c=await client.conflict()
      if(!c||await store.get('nawa-sync-stamp:'+me.user)!==await hashText(current()))return status('conflict')
      const selected=c[side]
      if(library.some(p=>!selected['course:'+p.id])||Object.keys(c.cloud).some(k=>k.startsWith('course:')&&!selected[k]))return status('conflict')
      if(!confirm(say('سيُحفظ إصدار للاسترجاع قبل اعتماد النسخة المحددة كاملة. متابعة؟','Keep a recovery revision and use the entire selected version?')))return
      busy=true
      try{
       if(library.length)await recoveryPoint('conflict')
       await store.put('nawa-inflight:'+me.user,{rev:-1})
       const result=await client.choose(side)
       if(side==='cloud')await apply(result.value)
       await store.put('nawa-inflight:'+me.user,false)
       localStorage.removeItem(dirty);waiting=false;last=Date.now();status('synced')
      }finally{busy=false;buttons()}
     })
    }
    add('الجلسات المرتبطة','Sessions',async()=>{
     const sessions=await api('sessions')
     buttons()
     const heading=document.createElement('p')
     heading.textContent=say('عدد الجلسات النشطة، بما فيها هذا الجهاز ','Active sessions including this device ')+sessions.length
     area.append(heading)
     for(const entry of sessions)if(entry.id!==me.session){
      const expiry=new Date(entry.expires).toLocaleDateString()
      add('إنهاء جلسة تنتهي في '+expiry,'Revoke session expiring '+expiry,async()=>{
       if(confirm(say('إنهاء هذه الجلسة؟','Revoke this session?')))await api('logout','POST',{id:entry.id})
       buttons()
      })
     }
    }).dataset.sessions='1'
   }
   add('تسجيل الخروج','Sign out',async()=>{
    if(globalThis.nawaTransferOpen?.()||busy||running||pending)return status('busy')
    if(!confirm(say('ستبقى بياناتك محليًا لهذا الحساب فقط. قد توجد تغييرات لم تُرفع. هل تريد المتابعة؟','Local work stays on this device. Uploads may be pending. Continue?')))return
    if(library.length)await recoveryPoint('logout')
    runner?.stop();localStorage[lock]=me.session||'1'
    try{await api('logout','POST',{})}finally{location.reload()}
   }).dataset.logout='1'
   if(typeof receiveNawa==='function'&&!busy)add('نقل نسخة محلية قديمة','Transfer a local checkpoint',()=>receiveNawa(me.user))
  }
  status(state)
 }
 async function authorize(){
  if(!active){
   mount()
   $('identityNotice').textContent=say('النسخة المحلية السابقة · بياناتك باقية هنا. افتح نواة الرسمية للدخول والمزامنة.','Previous local edition · Data stays here. Open official Nawa for account sync.')+' · v'+VERSION
   const recovery=document.createElement('a')
   recovery.href='./rescue.html';recovery.textContent=say(' • حفظ نسخة للنقل',' • Save a transfer copy')
   $('identityNotice').append(recovery)
   return true
  }
  try{
   me=await api('me')
   if(me.app!=='study'||!me.user||!me.session)throw Error('identity')
   const switching=sessionStorage.getItem('nawa.switch')==='yes'
   sessionStorage.removeItem('nawa.switch')
   if(!localStorage['nawa.primary'])localStorage['nawa.primary']=localStorage[key]||me.user
   if(localStorage[key]&&me.user!==localStorage[key]){
    if(!switching)throw Error('identity')
    localStorage[key]=me.user;location.reload();return false
   }
   if(me.session&&localStorage[lock]===me.session)throw Error('login')
   if(!localStorage[key])localStorage[key]=me.user
   localStorage.removeItem(lock);mount();status('syncing')
   return true
  }catch(e){
   me=null
   if((e.name==='TypeError'||e.name==='TimeoutError')&&!navigator.onLine&&localStorage[key]&&!localStorage[lock]){menu=AtlasAccount($('identityMenu'),{en:account.en,profile:{name:'WAS'},actions:[['الإعدادات','Settings',manage]]});return true}
   $('app').innerHTML='<section><h1>WAS Account</h1><p>'+say('استخدم حساب Google المرتبط ببيانات هذا الجهاز.','Use the Google account linked to this device.')+'</p><a href="/account/login" class="primary" style="display:inline-block;padding:14px;border-radius:12px">Google · تسجيل الدخول · Sign in</a></section>'
   return false
  }
 }
 async function linkLocal(){
  if(!me||busy||client||!idle()||localStorage[key]!==me.user||localStorage[lock])return status('busy')
  busy=true
  try{
   const stamp=current()
   if(!confirm(say('مزامنة مكتبة هذا الجهاز وملفاتها مع هذا الحساب؟','Sync the library and files on this device with this account?')+' '+me.email+' · '+library.length))return
   if(library.length)await recoveryPoint('before-link')
   if(current()!==stamp||!idle()||localStorage[key]!==me.user||localStorage[lock])throw Error('pending')
   localStorage[consent]=me.user
   await start()
  }finally{busy=false}
 }
 async function bootCloud(){
  if(!active)return
  if(!me)return status('offline')
  if(library.length&&localStorage[consent]!==me.user){
   status('local')
   const button=document.createElement('button')
   button.textContent=say('مراجعة نقل مكتبة الجهاز إلى حسابي','Review transfer to my account')
   button.onclick=()=>linkLocal().catch(()=>status('integrity'))
   $('identityNotice').replaceChildren(button)
   return
  }
  localStorage[consent]=me.user
  if(!client)await start()
 }
 document.addEventListener('visibilitychange',()=>{
  if(active&&runner&&!document.hidden&&navigator.onLine&&!busy&&!localStorage[lock]&&state!=='login')runner.start(500)
 })
 addEventListener('online',()=>{if(active&&!me&&!localStorage[lock])authorize().then(ok=>ok&&bootCloud()).catch(()=>status('pending'))})
 addEventListener('storage',e=>{if(active&&[key,lock].includes(e.key))location.reload()})
 return {get status(){return state},authorize,bootCloud,buttons,get busy(){return busy},changed(){
  if(!active||pending||!localStorage[key])return
  generation++
  if(localStorage[key]){localStorage[dirty]='1';status(navigator.onLine?'pending':'offline');runner?.start(1800)}
 }}
})()

globalThis.nawaChanged=()=>studyCloud.changed()
