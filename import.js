const dbReady=new Promise((resolve,reject)=>{
 const r=indexedDB.open('WASStudyV1'+profileSuffix,1)
 r.onupgradeneeded=()=>r.result.createObjectStore('courses',{keyPath:'id'})
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
})
async function storeCourses(packs){
 const db=await dbReady
 await new Promise((ok,no)=>{
 const t=db.transaction('courses','readwrite')
 t.oncomplete=ok;t.onabort=()=>no(t.error)
 for(const p of packs)t.objectStore('courses').put(p)
 })
 navigator.storage?.persist?.().catch(()=>{})
}
function validate(p){
 const check=x=>{if(!x)throw Error('Invalid course')}
 check(typeof p.id==='string'&&/^([a-z][a-z0-9-]{1,70})$/.test(p.id)&&p.id!=='all'&&!(p.id in Object.prototype)&&typeof p.name==='string')
 check(Array.isArray(p.cards)&&Array.isArray(p.titles)&&p.cards.length&&p.titles.length&&Array.isArray(p.groups))
 for(let [i,t] of p.titles.entries()){
  check(t.length===3&&t.every(x=>typeof x==='string')&&Number.isInteger(p.files[i]))
  const f=p.files[i],n=p.pages[f];check(Number.isInteger(n)&&n>0&&n<=4000)
  for(let j=1;j<=n;j++)check(/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(p.images[f+'-'+j]))
  check(p.imports||p.cards.some(c=>c.l===i+1&&c.rows.some(r=>r[1]!=='-')))
 }
 for(const c of p.cards){
  check(typeof c.e==='string'&&typeof c.a==='string'&&Number.isInteger(c.l)&&p.titles[c.l-1]&&Number.isInteger(c.p)&&c.p>0&&c.p<=p.pages[p.files[c.l-1]]&&p.images[p.files[c.l-1]+'-'+c.p])
  for(const [v,k,a] of c.rows)check(typeof v==='string'&&typeof a==='string'&&typeof k==='string'&&k&&(k==='-'||lower(v).includes(lower(k))))
 }
 verifyQuotes(p)
 build(p)
 check(!p.paired||p.paired.every(pair=>Array.isArray(pair)&&pair.every(id=>original.some(o=>o.row===id))))
}
function download(name,value){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/octet-stream'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function backup(){return exportStudy()}
async function installPack(data,fromSync=false){
 if(Object.hasOwn(data,'checksum')){const {checksum,...body}=data;if(!await Atlas.verify(new TextEncoder().encode(JSON.stringify(body)),checksum))throw Error('checksum')}
 const packs=data.schema===1?data.library:[data]
 const current=course
 let accepted=false
 try{
  if(!Array.isArray(packs)||!packs.length||new Set(packs.map(p=>p.id)).size!==packs.length)throw Error()
  for(const p of packs)validate(p)
  if(data.schema===1){
   const b=data.account
   if(!packs.some(p=>p.id===b?.current)||!b?.progress||!b.unlocked||Object.values(b.unlocked).some(x=>!Number.isFinite(x)))throw Error()
   for(const p of packs){
    build(p)
    let s=b.progress[p.id]
    if(!s||(s.anchor!=null&&!Number.isInteger(s.anchor))||!Number.isInteger(s.last)||!p.titles[s.last]||!Array.isArray(s.history)||!Number.isFinite(s.time)||!['done','wrong','best','fixed','days','skills'].every(k=>s[k]&&typeof s[k]==='object'))throw Error()
    if(!['done','wrong','best','fixed','skills'].every(k=>Object.keys(s[k]).every(id=>/^\d+$/.test(id))))throw Error()
    if(s.smart&&!validSession(s.smart,sourceBank()))throw Error('session')
    if(s.history.some(h=>!h||![h.score,h.date,h.total,h.percent].every(Number.isFinite))||Object.values(s.best).some(x=>!Number.isFinite(x)))throw Error()
    if(Object.keys(s.done).some(i=>!/^\d+$/.test(i)||!p.cards[i]))throw Error()
    if(Object.values(s.skills).some(x=>!x||x.wins<0||x.wins>2||![x.wins,x.hits,x.streak,x.errors].every(Number.isFinite)))throw Error()
   }
   if(!fromSync&&!confirm(packs.map(p=>p.name+' · '+p.titles.length+' '+say('محاضرات','lectures')+' · '+p.cards.length+' '+say('بطاقات','cards')+' · '+b.progress[p.id].history.length+' '+say('محاولات','attempts')).join('\n')+'\n'+size(b.unlocked)+' '+say('إنجازات','awards')+'\n'+say('استيراد النسخة ودمج التقدم؟ ستبقى بياناتك الحالية.','Import backup and merge progress? Existing data will be kept.')))return
   if(!fromSync)await recoveryPoint('before-restore')
   for(const p of packs){
    const old=library.find(x=>x.id===p.id),incoming=b.progress[p.id],live=account.progress[p.id]
    if(!old||!live)continue
    if(JSON.stringify(old.titles)!==JSON.stringify(p.titles)||JSON.stringify(old.cards)!==JSON.stringify(p.cards)||JSON.stringify(old.images)!==JSON.stringify(p.images))throw Error('conflict')
    if(fromSync)continue
    const preferLive=live.time>incoming.time||size(live.done)>size(incoming.done)
    if(old.cards.length!==p.cards.length||old.cards.some((c,i)=>c.p!==p.cards[i].p||c.l!==p.cards[i].l||JSON.stringify(c.rows.map(r=>r.slice(0,2)))!==JSON.stringify(p.cards[i].rows.map(r=>r.slice(0,2)))))throw Error('conflict')
    for(const key of ['done','fixed','days'])Object.assign(incoming[key],live[key])
    for(const [id,x] of Object.entries(live.best))incoming.best[id]=Math.max(x,incoming.best[id]||0)
    for(const [id,x] of Object.entries(live.skills)){
     const other=incoming.skills[id]
     if(!other||x.wins>other.wins||(x.wins===other.wins&&x.hits+x.errors>=other.hits+other.errors))incoming.skills[id]=x
    }
    Object.assign(incoming.wrong,live.wrong)
    incoming.history=Array.from(new Map([...incoming.history,...live.history].map(x=>[JSON.stringify(x),x])).values()).sort((a,b)=>b.date-a.date)
    incoming.time=Math.max(incoming.time,live.time)
    for(const k of ['year','semester','archived','plan','session','smart','usage'])if(live[k]!=null)incoming[k]=live[k]
    if(preferLive){incoming.last=live.last;incoming.anchor=live.anchor}
   }
   if(JSON.stringify(b).length>3600000)throw Error('size')

  }else if(library.some(p=>p.id===data.id))return toast('المادة موجودة بالفعل')
  if(data.schema===1){
   const merged={...account,progress:{...account.progress},unlocked:{...account.unlocked,...data.account.unlocked}}
   for(const p of packs)merged.progress[p.id]=data.account.progress[p.id]
   const before=localStorage.getItem(KEY)
   try{localStorage.setItem(KEY,JSON.stringify(merged))}finally{if(before!==null)localStorage.setItem(KEY,before);else localStorage.removeItem(KEY)}
  }
  const knownHashes=new Map(library.flatMap(p=>sourceList(p).flatMap(m=>[m.hash,m.content].filter(Boolean).map(h=>[h,p.id]))))
  for(const p of packs)for(const src of sourceList(p))for(const hash of [src.hash,src.content].filter(Boolean)){
   if(knownHashes.has(hash)&&knownHashes.get(hash)!==p.id)throw Error('conflict')
   knownHashes.set(hash,p.id)
  }
  const stored=packs.filter(p=>!library.some(x=>x.id===p.id))
  await queueStore('snapshots','last-restore',{account:structuredClone(account),theme:appearance.mode})
  if(data.pdfs)await restoreOriginals(packs,data.pdfs)
  await storeCourses(stored)
  accepted=true
  if(data.schema===1){
   for(const p of packs)account.progress[p.id]=data.account.progress[p.id]
   for(const [id,stamp] of Object.entries(data.account.unlocked))account.unlocked[id]=Math.min(account.unlocked[id]??stamp,stamp)
   if(fromSync){account=structuredClone(data.account)}
   if(fromSync||!library.length){account.sound=!!data.account.sound;account.en=!!data.account.en;account.effectsOff=!!data.account.effectsOff;account.helpOff=!!data.account.helpOff;document.documentElement.lang=account.en?'en':'ar';document.documentElement.dir=account.en?'ltr':'rtl';if(['light','dark','system'].includes(data.theme))appearance.set(data.theme)}
  }
  library=library.concat(stored)
  for(const p of packs)stateFor(p)
  openCourse(library.findIndex(p=>p.id===(data.account?.current||packs[0].id)),false)
  account.importFailed=false;assess();save();dashboard();toast('✓ تم الحفظ على هذا الجهاز')
 }finally{if(!accepted){if(current)build(current);else course=null}}
}
function pickPack(){
 const f=document.createElement('input');f.type='file';f.accept='.was,.json,application/json,application/octet-stream'
 f.oncancel=()=>{pending=false};pending=true
 f.onchange=async()=>{try{toast('جارٍ التحقق من الملف…');await installPack(JSON.parse(await f.files[0].text()))}catch{account.importFailed=true;dashboard();toast('تعذر الاستيراد. تأكد من الملف والمساحة المتاحة.')}finally{pending=false;globalThis.nawaChanged?.()}}
 f.click()
}
let pdfDoc,draft,renderID=0
function editor(){
 resetRoute('edit');draft=null
 page('<h2>إضافة مادة من PDF</h2><p>تُعالج الصفحات محليًا. راجع النص أمام السلايد وحدد الكلمة التي سيُطلب تذكّرها قبل اعتماد كل بطاقة.</p><section><input id="subject" placeholder="اسم المادة / Course"><input type="file" multiple accept=".pdf" id="pdf" onchange="loadPDF(this)"><p id="message"></p></section><p class="muted">'+say('يمكنك اختيار عدة ملفات PDF. صدّر عروض PowerPoint إلى PDF أولًا للحفاظ على الرسومات.','Choose one or more PDFs. Export PowerPoint to PDF first to keep the original layout.')+'</p><div id="draft"></div>',true)
}
async function loadPDF(input){
 try{
 const files=Array.from(input.files).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));if(!files.length)return
 $('message').textContent='…';$('draft').innerHTML=''
 const pdf=await import('./vendor/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href
 const sources=[],seq=[]
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 for(const file of files){
  $('message').textContent=(sources.length+1)+' / '+files.length+' · '+file.name
  const bytes=await file.arrayBuffer(),key=await hash(bytes)
  if(sources.some(s=>s.hash===key)||library.some(p=>p.id==='pdf-'+key||sourceList(p).some(x=>x.hash===key)))throw Error(say('هذا الملف موجود بالفعل','Duplicate file'))
  const doc=await pdf.getDocument({data:bytes,isEvalSupported:false}).promise
  const index=sources.length+1
  sources.push({name:file.name,hash:key,pages:doc.numPages})
  for(let p=1;p<=doc.numPages;p++)seq.push({doc,p,index})
 }
 const id='pdf-'+(files.length===1?sources[0].hash:await hash(new TextEncoder().encode(sources.map(s=>s.hash).join(','))))
 pdfDoc={originals:files,numPages:seq.length,getPage:n=>seq[n-1].doc.getPage(seq[n-1].p),seq}
 draft={id,name:'',sources,titles:[],cards:[],groups:[],images:{},files:[],pages:Object.fromEntries(sources.map((s,i)=>[i+1,s.pages]))}
 $('subject').value||=files[0].name.replace(/\.pdf$/i,'')
 $('message').textContent='PDF · '+pdfDoc.numPages
 $('draft').innerHTML='<section><div class="row"><input id="pg" type="number" value="1" min="1" max="'+pdfDoc.numPages+'" onchange="renderPDF()"><button onclick="stepPage(-1)">السابق</button><button onclick="stepPage(1)">التالي</button></div><canvas id="canvas"></canvas><input id="unit" placeholder="الفصل / Chapter"><input id="topic" placeholder="عنوان الدرس / Lesson"><textarea id="quote" dir="ltr" placeholder="English • النص الأصلي"></textarea><input id="key" dir="ltr" placeholder="Exact answer"><textarea id="arabic" placeholder="الترجمة العربية / Arabic"></textarea><label><input id="verified" type="checkbox">طابقت النص والترجمة مع السلايد</label><button onclick="approve()">اعتماد البطاقة</button><div id="draftList"></div><button class="primary" onclick="publishCourse(this)">حفظ المادة دون إنترنت</button></section>'
 localize();await renderPDF()
 }catch(e){if($('message'))$('message').textContent='تعذّر قراءة الملف أو أنه مضاف مسبقًا. '+e.message}
}
function stepPage(n){$('pg').value=Math.min(pdfDoc.numPages,Math.max(1,+$('pg').value+n));renderPDF()}
async function raster(page,intent="display"){
 const view=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,1650/Math.max(view.width,view.height))})
 const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height
 await page.render({intent,canvasContext:c.getContext('2d'),viewport}).promise
 return c
}
let extracted=''
async function renderPDF(){
 const id=++renderID,n=+$('pg').value
 $('verified').checked=false;$('canvas').dataset.page=''
 if(!Number.isInteger(n)||n<1||n>pdfDoc.numPages)return
 const p=await pdfDoc.getPage(n),c=await raster(p),t=await p.getTextContent()
 if(id!==renderID||!$('canvas'))return
 c.id='canvas';$('canvas').replaceWith(c);c.dataset.page=n;const loc=pdfDoc.seq[n-1];$('message').textContent=draft.sources[loc.index-1].name+' · '+loc.p+' / '+loc.doc.numPages
 extracted=t.items.map(x=>x.str).join(' ').replace(/\s+/g,' ').trim()
 $('quote').value=extracted;$('topic').value=$('arabic').value=$('key').value=''
}
function approve(){
 const [unit,e,v,k,a]=['unit','topic','quote','key','arabic'].map(x=>$(x).value.trim()),p=+$('pg').value
 if(!unit||!e||!v||!a||!k||k==='-'||k===v||!v.includes(k)||!$('verified').checked||+$('canvas').dataset.page!==p)return toast('أكمل الحقول واختر إجابة حرفية أقصر من النص وراجع الصفحة.')
 if(extracted&&!extracted.includes(v))return toast('اختر مقتطفًا متصلًا من النص المستخرج')
 if(draft.cards.some(c=>c.rows[0][0]===v))return toast('هذه العبارة مضافة')
 const loc=pdfDoc.seq[p-1];let i=draft.titles.findIndex((t,i)=>t[0]===unit&&draft.files[i]===loc.index)
 if(i===-1){i=draft.titles.length;draft.titles.push([unit,'',loc.index+' • '+loc.p]);draft.files.push(loc.index)}
 draft.cards.push({l:i+1,p:loc.p,e,a:'',rows:[[v,k,a]]})
 $('verified').checked=false;draftListView()
}
function reorderDraft(i){
 const prev=draft.cards[i-1];draft.cards[i-1]=draft.cards[i];draft.cards[i]=prev;draftListView()
}
function draftListView(){
 $('draftList').innerHTML=draft.cards.map((c,i)=>'<p>'+c.p+' · '+esc(c.e)+' '+(i?btn('↑','reorderDraft('+i+')'):'')+btn(say('حذف','Delete'),'draft.cards.splice('+i+',1);draftListView()')+'</p>').join('')
}
async function publishCourse(b){
 if(!draft.cards.length||!$('subject').value.trim())return toast('أضف اسمًا وبطاقة معتمدة')
 b.disabled=true
 const target=structuredClone(draft),doc=pdfDoc
 try{
 target.name=$('subject').value.trim()
 const units=[...new Set(target.cards.map(c=>c.l))]
 target.titles=units.map(i=>target.titles[i-1]);target.files=units.map(i=>target.files[i-1])
 if(target.sources.some((_,i)=>!target.files.includes(i+1))){b.disabled=false;return toast(say('اعتمد بطاقة من كل ملف','Approve a card from each file'))}
 target.cards.forEach(c=>c.l=units.indexOf(c.l)+1)
 for(let i=1;i<=doc.numPages;i++){
  b.textContent=i+' / '+doc.numPages
  const loc=doc.seq[i-1];target.images[loc.index+'-'+loc.p]=(await raster(await doc.getPage(i))).toDataURL('image/webp',.9)
 }
 for(const [i,file] of doc.originals.entries())await queueStore('snapshots','original-'+target.sources[i].hash,file)
 await installPack(target)
 }catch(e){toast('تعذّر حفظ المادة، تحقق من المساحة');b.disabled=false}
}
function typedControl(r){
 return '<input dir="ltr" id="typed" autocomplete="off" value="'+safe(r.input||'')+'" oninput="round[k].input=this.value;round[k].pick=-1;checkpoint()" placeholder="Answer">'+btn('تحقّق','typeAnswer()')
}
function typeAnswer(){
 const r=round[k],x=$('typed').value.trim();if(!x)return
 r.input=x;r.opts=[r.correct,x];answer(lower(x)===lower(r.correct)?0:1)
 if(exam)draw()
}
async function boot(){
 if(!await studyCloud.authorize()){startUpdate();return}
 const bar=document.querySelector('header')
 bar.hidden=false;bar.inert=false;bar.style.removeProperty('display')
 const db=await dbReady
 library=await new Promise((ok,no)=>{const r=db.transaction('courses').objectStore('courses').getAll();r.onsuccess=()=>ok(r.result);r.onerror=no})
 if(await beforeUpgrade()===false)return
 await snapshot('pre-120').catch(()=>toast('Snapshot unavailable'))
 const {language}=await import('./localization.mjs')
 language(document.documentElement,account.en?'en':'ar')
 library.forEach(stateFor)
 if(library.length)openCourse(Math.max(0,library.findIndex(p=>p.id===account.current)),false)
 dashboard()
 checkStorage()
 paused=localStorage['nawaPause'+profileSuffix]==='1'
 queueStore('snapshots','report').then(saved=>{reportRows=saved||[];drain()}).catch(console.error)
 startUpdate()
 studyCloud.bootCloud().catch(()=>toast(say('تعذّر تشغيل المزامنة','Sync unavailable')))
}
boot().catch(e=>{toast('تعذر تحميل البيانات المحلية. تحقق من التخزين.');console.error(e)})
