// Durable, device-only queue. Each completed batch has immutable course IDs.
const queueDB=new Promise((resolve,reject)=>{
 const r=indexedDB.open('NawaImport'+profileSuffix,1)
 r.onupgradeneeded=()=>{for(const name of ['jobs','parts','snapshots'])r.result.createObjectStore(name)}
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
})
async function queueStore(name,id,data){
 const db=await queueDB
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(name,data===undefined?'readonly':'readwrite'),s=tx.objectStore(name)
  const r=data===null?s.delete(id):data!==undefined?s.put(data,id):id===undefined?s.getAllKeys():s.get(id)
  tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
 })
}
async function snapshot(id){
 if(await queueStore('snapshots',id)===undefined)await queueStore('snapshots',id,{account:structuredClone(account),theme:appearance.mode})
}
const fingerprint=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
const hashText=text=>fingerprint(new TextEncoder().encode(text))
function excerpts(lines){
 const seen=new Set(),facts=[]
 for(const line of lines){
  const v=line.trim()
  if(/^(course|subject|lecture|chapter|unit|page|slide)\b/i.test(v))continue
  if(seen.has(v)||v.length<12||!/[a-zA-Z]{3}/.test(v)||v.endsWith('?')||/_{2,}|…|\.\.\./.test(v))continue
  seen.add(v)
  const chain=v.split(/\s*(?:→|->)\s*/)
  if(chain.length>=3&&chain.length<=7&&chain.every(x=>x.length>1)&&new Set(chain).size===chain.length){facts.push([v,chain[0],'']);continue}
  const match=v.match(/^([\p{L}][\p{L} \d()-]{1,60}?)\s*(?::|–| — | is | are | means | refers to | consists of | has | have )\s*(.{5,})$/u)
  if(match&&/[A-Za-z]{3}/.test(match[2])){
   const ar=v.match(/\s*[|]\s*([\u0600-\u06FF].*)$/u)
   const quote=ar?v.slice(0,ar.index):v
   if(quote.includes(match[1].trim())&&quote.length>match[1].length+4)facts.push([quote,match[1].trim(),ar?.[1]||''])
  }
 }
 return facts
}
function classify(name,lines){
 const stem=name.replace(/\.pdf$/i,''),meta=[stem,...lines.slice(0,4)].join(' ')
 const unit=Number(meta.match(/(?:unit|chapter|ch|وحدة|فصل)[ _.-]*(\d+)/i)?.[1]||0)
 const lec=Number(meta.match(/(?:lecture|lec|lesson|محاضرة)[ _.-]*(\d+)/i)?.[1]||0)
 const subject=lines.find(l=>/^(course|subject|المادة)\s*:/i.test(l))?.split(':').slice(1).join(':').trim()||stem.split(/(?:unit|chapter|ch|lecture|lec|lesson|محاضرة|وحدة|فصل)[ _.-]*\d/i)[0].replace(/[ _.-]+$/,'')
 const code=meta.match(/\b[A-Z]{2,6}[ -]?\d{3,5}\b/)?.[0]
 const unitName=lines.find(x=>/^(unit|chapter|وحدة|فصل)\s*\d+/i.test(x))||''
 return {code,unitName,subject:subject&&((lec||unit)||subject!==stem)?subject:code||'غير مصنف',unit,lec,title:lines.find(l=>l.length>2&&l.length<110&&!/^(course|subject|المادة)\s*:/i.test(l))||stem}
}
let poolWorker
// Array keys isolate temporary pages from completed file and course keys.
async function finishPages(key,part){
 const db=await queueDB
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('parts','readwrite'),s=tx.objectStore('parts')
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
  s.delete(IDBKeyRange.bound([key,0],[key,4000]))
  if(part)s.put(part,key)
 })
}
async function parseSlides(file,progress,key,hash){
 const pdf=await import('./vendor/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',location.href).href
 poolWorker??=new pdf.PDFWorker()
 const task=pdf.getDocument({worker:poolWorker,data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,stopAtErrors:true})
 try{
  const doc=await task.promise,slides=[]
  const layers=(await doc.getOptionalContentConfig()).getOrder()
  if(doc.numPages>4000)throw Error('4000+')
  for(let p=1;p<=doc.numPages;p++){
   if(paused)return null
   const entry=await queueStore('parts',[key,p])
   if(entry?.source===hash&&entry.page===p&&entry.digest===await hashText(JSON.stringify([hash,p,entry.slide]))){
    slides.push({...entry.slide,facts:excerpts(entry.slide.lines)})
    progress(p,doc.numPages,true)
    continue
   }
   const page=await doc.getPage(p),lines=[]
   let line='',y
   for(const item of (await page.getTextContent()).items){
    if(!item.str)continue
    if(line&&Math.abs(item.transform[5]-y)>3){lines.push(line.trim());line=''}
    y=item.transform[5];line+=item.str
    if(item.hasEOL){lines.push(line.trim());line=''}
   }
   if(line.trim())lines.push(line.trim())
   // Ordinary pages without optional layers or annotations need no display-frame scheduling.
   const plain=!layers?.length&&!(await page.getAnnotations()).length
   const canvas=await raster(page,plain?'print':'display')
   let ocr=''
   if(!lines.length&&window.TextDetector)try{ocr=(await new TextDetector().detect(canvas)).map(t=>t.rawValue).join('\n')}catch{}
   const slide={lines,ocr,image:canvas.toDataURL('image/webp',.9)}
   const digest=await hashText(JSON.stringify([hash,p,slide]))
   await queueStore('parts',[key,p],{source:hash,page:p,slide,digest})
   slides.push({...slide,facts:excerpts(lines)})
   page.cleanup();canvas.width=0;progress(p,doc.numPages)
  }
  const meta=classify(file.name,slides[0].lines)
  return {...meta,slides,content:await hashText(JSON.stringify(slides.map(s=>[s.lines,s.image])))}
 }finally{await task.destroy()}
}
function assemble(id,name,parts){
 const p={id,name,titles:[],cards:[],files:[],pages:{},images:{},quotes:{},groups:[],imports:[]}
 const taken=new Set()
 for(const part of parts.sort((a,b)=>a.unit-b.unit||a.lec-b.lec||a.title.localeCompare(b.title,'en',{numeric:true}))){
  const i=p.titles.length+1
  p.imports.push({hash:part.hash,content:part.content,file:part.file,code:part.code,unitName:part.unitName,unit:part.unit,lec:part.lec})
  p.titles.push([part.title,'',[(part.unit?'Unit '+part.unit:''),(part.lec?'Lecture '+part.lec:''),part.file].filter(Boolean).join(' · ')+' • 1'])
  p.files.push(i);p.pages[i]=part.slides.length
  const before=p.cards.length
  part.slides.forEach((s,j)=>{
   const key=i+'-'+(j+1)
   p.images[key]=s.image;p.quotes[key]={lines:s.lines,ocr:s.ocr}
   const rows=s.facts.filter(([v])=>!taken.has(v)&&taken.add(v))
   if(rows.length)p.cards.push({l:i,p:j+1,e:s.lines[0]?.slice(0,110)||part.title,a:'',rows})
  })
  if(before===p.cards.length)p.cards.push({l:i,p:1,e:part.title,a:'',rows:[],review:true})
 }
 return p
}
function verifyQuotes(p){
 if(!p.imports)return
 if(!Array.isArray(p.imports)||p.imports.some(m=>!Number.isSafeInteger(m.unit)||m.unit<0||!Number.isSafeInteger(m.lec)||m.lec<0||typeof m.file!=='string'||!/^([a-f0-9]{64})$/.test(m.hash))||p.imports.length!==p.titles.length||!p.cards.length||p.groups.length||p.paired)throw Error('Unexpected course structure')
 for(const c of p.cards){
  const lines=p.quotes[p.files[c.l-1]+'-'+c.p].lines
  const allowed=excerpts(lines)
  for(const row of c.rows)if(!allowed.some(r=>JSON.stringify(r)===JSON.stringify(row)))throw Error('Unverified excerpt')
 }
}
let running=false,paused=false,statusText='',reportRows=[],completed=0,totalJobs=0
function reportQueue(){
 if(!$('jobs'))return
 $('jobs').textContent=statusText
 $('ratio').value=completed/Math.max(1,totalJobs)
 $('results').textContent=reportRows.join('\n')
 $('pauseQueue').textContent=paused?say('استئناف','Resume'):say('إيقاف مؤقت','Pause')
}
function smartImport(){
 resetRoute('library')
 page('<h1>'+say('الاستيراد الذكي','Smart Import')+'</h1><section id="drop"><p>'+say('اسحب ملفات PDF هنا. تُحفظ كل صفحة على جهازك لتستأنف بعد الانقطاع. نقتبس التعريفات الواضحة فقط.','Drop PDFs here. Each page is saved locally so you can resume after interruption. Only clear definitions are quoted.')+'</p><input type="file" multiple accept=".pdf" onchange="enqueue(this.files)"><p>'+say('أو اختر مجلدًا','Or select a folder')+'</p><input type="file" webkitdirectory multiple onchange="enqueue(this.files)"></section><section><progress id="ratio" max="1"></progress><p id="jobs" role="status"></p><button id="pauseQueue" onclick="pauseImport()"></button>'+action('موادي','My courses','courses()')+'<pre style="white-space:pre-wrap;max-height:17rem;overflow:auto" id="results"></pre></section>'+action('مراجعة يدوية','Manual editor','editor()')+action('استيراد نسخة','Restore backup','pickPack()'))
 $('drop').ondragover=e=>e.preventDefault()
 $('drop').ondrop=e=>{e.preventDefault();enqueue(e.dataTransfer.files)}
 reportQueue()
}
async function enqueue(files){
 if(running)return toast(say('انتظر انتهاء الدفعة','Please wait for this batch'))
 const input=Array.from(files).filter(f=>/\.pdf$/i.test(f.name))
 if(!input.length)return toast('PDF')
 running=true
 try{
  await checkStorage(input.reduce((n,f)=>n+f.size,0))
  const batch=crypto.randomUUID()
  for(const [i,file] of input.entries()){
   await queueStore('jobs',batch+'-'+String(i).padStart(6,'0'),{batch,file})
   statusText=say('حفظ محلي ','Saving locally ')+(i+1)+' / '+input.length
   if(i%10===0)reportQueue()
  }
 }catch{toast(say('تحقق من مساحة الجهاز','Check device storage'))}finally{running=false}
 await drain()
}
function pauseImport(){
 paused=!paused;localStorage['nawaPause'+profileSuffix]=paused?'1':'0';reportQueue()
 if(!paused)drain()
}
async function drain(){
 if(navigator.locks)return navigator.locks.request('nawa-import',()=>processQueue())
 return processQueue()
}
async function processQueue(){
 if(running||paused)return
 running=true
 try{
  const keys=await queueStore('jobs')
  if(!keys.length)return
  const known=library.flatMap(p=>p.imports||p.sources||[]),seen=new Set(known.flatMap(x=>[x.hash,x.content])),sets=new Map()
  completed=0;totalJobs=keys.length;reportRows=[]
  const start=performance.now()
  for(const key of keys){
   if(paused)return
   const {file,batch}=await queueStore('jobs',key)
   try{
    const hash=await fingerprint(await file.arrayBuffer())
    if(seen.has(hash))throw Error('duplicate')
    let part=await queueStore('parts',key)
    if(!part){
     part=await parseSlides(file,(i,n,reused)=>{
      statusText=file.name+' · '+i+'/'+n+' · '+(reused?say('استئناف','Resuming'):say('محفوظ محليًا','Saved locally'))
      reportQueue()
     },key,hash)
     if(!part)return
     part.hash=hash;part.file=file.name
     await finishPages(key,part)
    }
    if(seen.has(part.content))throw Error('duplicate')
    await queueStore('snapshots','original-'+hash,file)
    seen.add(hash);seen.add(part.content)
    const group=batch+' '+(part.code||part.subject).toLowerCase()+(part.subject==='غير مصنف'?key:'')
    if(!sets.has(group))sets.set(group,[])
    sets.get(group).push(key)
    const gaps=part.slides.flatMap((s,i)=>s.facts.length?[]:[i+1])
    reportRows.push(file.name+(gaps.length?' · '+say('مراجعة ص ','Review p. ')+gaps.join(', '):' ✓'))
   }catch(e){
    health.record(Atlas.classify(e).code)
    if(['QuotaExceededError','AbortError','UnknownError','InvalidStateError'].includes(e.name))throw e
    await finishPages(key,null)
    reportRows.push(file.name+' · '+(e.message==='duplicate'?say('مكرر','Duplicate'):say('فشل · تحقق من صلاحية PDF وكلمة المرور','Failed · check PDF integrity and password')))
    await queueStore('parts',key,null);await queueStore('jobs',key,null)
   }
   completed++
   const left=totalJobs-completed
   statusText=completed+'/'+totalJobs+' · '+Math.round(100*completed/totalJobs)+'% · '+say('المتبقي ','Remaining ')+left+' · ~'+Math.round((performance.now()-start)*left/completed/1000)+'s'
   reportQueue()
  }
  for(const [group,ids] of sets){
   if(paused)return
   const parts=[]
   for(const id of ids)parts.push(await queueStore('parts',id))
   const p=assemble('pdf-'+(await hashText(group)).slice(0,32),parts[0].subject,parts)
   if(p.cards.length){
    verifyQuotes(p)
    await storeCourses([p]);library.push(p);stateFor(p)
    if(!course)openCourse(library.length-1,false)
    save()
   }else reportRows.push(p.name+' · '+say('النص غير كافٍ. استخدم المراجعة اليدوية.','Insufficient text. Use manual review.'))
   for(const id of ids){await queueStore('parts',id,null);await queueStore('jobs',id,null)}
  }
  await queueStore('snapshots','report',reportRows)
  reportQueue();toast(say('انتهت المعالجة. راجع التقرير.','Processing finished. Review report.'))
 }catch(e){console.error(e);statusText=say('توقّف الحفظ. تحقق من المساحة واستأنف.','Storage interrupted. Check space and resume.');paused=true;localStorage['nawaPause'+profileSuffix]='1';reportQueue()}finally{poolWorker?.destroy();poolWorker=null;running=false}
}
async function snapshotBackup(){
 const data=await queueStore('snapshots','pre-120')
 if(!data?.account.current)return toast(say('لا توجد دراسة سابقة في هذا المتصفح','No earlier study data in this browser'))
 const backup={schema:1,...data,library:library.filter(p=>data.account.progress[p.id])}
 backup.checksum=await hashText(JSON.stringify(backup))
 download('Nawa-before-120.was',backup)
}
function reviewSources(c){
 const f=course.files[c.l.i]
 return '<p>'+say('النص غير كافٍ للاختبار. راجع الصفحات الأصلية.','Insufficient text for questions. Review the source pages.')+'</p>'+Array.from({length:course.pages[f]},(_,i)=>{
  const draft=course.quotes?.[f+'-'+(i+1)]?.ocr
  return source({...c,p:i+1})+(draft?'<details><summary>OCR · '+say('غير معتمد','Unverified')+'</summary>'+safe(draft)+'</details>':'')
 }).join('')
}
const health=Atlas.recorder(['storage-full','cancelled','timeout','denied','unknown'])
addEventListener('error',e=>health.record(Atlas.classify(e.error).code))
addEventListener('unhandledrejection',e=>health.record(Atlas.classify(e.reason).code))
async function checkStorage(bytes=0){
 try{
  const {usage,quota}=await navigator.storage.estimate()
  if(usage+bytes>=quota*.85)toast(say('المساحة منخفضة. صدّر نسخة وقلّل حجم الدفعة.','Storage low. Export a backup and choose a smaller batch.'))
 }catch{}
}
function guide(){
 return '<details><summary>'+say('دليل نواة','Nawa guide')+'</summary>'+[
 ['أضف PDF من الرئيسية. راجع تقرير الاستيراد للصفحات غير المقروءة.','Add PDFs from Home. The report lists pages requiring review.'],
 ['تُقتبس التعريفات الواضحة. قد لا تظهر ترجمة إن لم ترد في الملف. افتح الصفحة الأصلية للتحقق.','Explicit definitions are quoted. Translations may be missing when absent from the file. Open the source page to verify.'],
 ['اختر منشئ الاختبارات وحدد المحاضرات. التدريب يسمح بالتلميح والمحاكاة تؤجل الحل للتسليم.','Select lectures in Exam Builder. Practice allows hints. Simulation delays feedback until submission.'],
 ['صدّر نسخة قبل نقل الجهاز. لا تُرسل الملفات لخادم. استعد ملف was من الإعدادات.','Export before switching devices. Files stay local. Restore the was file from Settings.']
 ].map(pair=>'<p>'+say(...pair)+'</p>').join('')+'</details>'
}
function lectureDigest(i){
 const facts=rows.filter(r=>r.c.l.i===i&&r.key!=='-')
 if(!facts.length)return ''
 return '<section><h2>'+say('جدول المراجعة','Review table')+'</h2><div style="overflow:auto"><table>'+facts.map(r=>'<tr><th dir="ltr">'+safe(r.key)+'</th><td>'+english(r.v)+'<p dir="rtl">'+safe(r.a)+'</p>'+source(r.c)+'</td></tr>').join('')+'</table></div></section>'
}
async function originalFiles(packs){
 const files={}
 for(const pack of packs)for(const m of sourceList(pack)){
  const blob=await queueStore('snapshots','original-'+m.hash)
  if(blob)files[m.hash]=await new Promise((ok,no)=>{
   const reader=new FileReader()
   reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no
   reader.readAsDataURL(blob)
  })
 }
 return files
}
async function restoreOriginals(packs,files){
 const allowed=new Set(sourceIds(packs))
 for(const [hash,raw] of Object.entries(files)){
  const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
  if(!allowed.has(hash)||!await Atlas.verify(bytes,hash))throw Error('PDF checksum')
  await queueStore('snapshots','original-'+hash,new Blob([bytes],{type:'application/pdf'}))
 }
}
function sourceDetails(c){
 if(!course.imports)return ''
 const lines=course.quotes[course.files[c.l.i]+'-'+c.p].lines
 const examples=lines.filter(s=>/\b(e\.g\.|examples?|such as|for instance)\b/i.test(s))
 const comparisons=lines.filter(s=>/\b(unlike|whereas|versus|compared|contrast|vs\.)\b/i.test(s))
 const section=(ar,en,values)=>values.length?'<details><summary>'+say(ar,en)+'</summary>'+values.map(x=>english(x)).join('')+'</details>':''
 const f=course.files[c.l.i],covered=new Set(c.l.c.filter(x=>x.rows.length).map(x=>x.p))
 const gaps=Array.from({length:course.pages[f]},(_,i)=>i+1).filter(p=>!covered.has(p))
 const review=gaps.length?'<details data-review-pages><summary>'+say('صفحات للمراجعة دون أسئلة','Pages for review without questions')+' · '+gaps.length+'</summary>'+
  gaps.map(p=>source({...c,p})).join('')+'</details>':''
 return review+section('أمثلة السلايد','Slide examples',examples)+section('مواضع المقارنة','Comparisons',comparisons)+section('النص المستخرج من الصفحة','Page transcript',lines)
}
