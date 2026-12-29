const dbReady=new Promise((resolve,reject)=>{
 const r=indexedDB.open('WASStudyV1',1)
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
 check(/^([a-z][a-z0-9-]{1,70})$/.test(p.id)&&!(p.id in Object.prototype)&&typeof p.name==='string')
 check(p.cards.length&&p.titles.length&&Array.isArray(p.groups))
 for(let [i,t] of p.titles.entries()){
  check(t.length===3&&t.every(x=>typeof x==='string')&&Number.isInteger(p.files[i]))
  const f=p.files[i],n=p.pages[f];check(Number.isInteger(n)&&n>0&&n<=4000)
  for(let j=1;j<=n;j++)check(/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(p.images[f+'-'+j]))
  check(p.cards.some(c=>c.l===i+1&&c.rows.some(r=>r[1]!=='-')))
 }
 for(const c of p.cards){
  check(typeof c.e==='string'&&typeof c.a==='string'&&Number.isInteger(c.l)&&p.titles[c.l-1]&&Number.isInteger(c.p)&&p.images[p.files[c.l-1]+'-'+c.p])
  for(const [v,k,a] of c.rows)check(typeof v==='string'&&typeof a==='string'&&typeof k==='string'&&k&&(k==='-'||lower(v).includes(lower(k))))
 }
 build(p)
}
function download(name,value){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/octet-stream'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function backup(){download('WAS-Study-'+today()+'.was',{schema:1,library,account})}
async function installPack(data){
 const packs=data.schema===1?data.library:[data]
 const current=course
 let accepted=false
 try{
  if(!Array.isArray(packs)||!packs.length)throw Error()
  for(const p of packs)validate(p)
  if(data.schema===1){
   const b=data.account
   if(!packs.some(p=>p.id===b?.current)||!b?.progress||!b.unlocked||Object.values(b.unlocked).some(x=>!Number.isFinite(x)))throw Error()
   for(const p of packs){
    let s=b.progress[p.id]
    if(!s||(s.anchor!=null&&!Number.isInteger(s.anchor))||!Number.isInteger(s.last)||!p.titles[s.last]||!Array.isArray(s.history)||!Number.isFinite(s.time)||!['done','wrong','best','fixed','days','skills'].every(k=>s[k]&&typeof s[k]==='object'))throw Error()
    if(Object.values(s.skills).some(x=>!x||![x.wins,x.hits,x.streak,x.errors].every(Number.isFinite)))throw Error()
   }
   if(!confirm('ستستبدل النسخة تقدم المواد المطابقة على هذا الجهاز. هل تريد الاستعادة؟'))return
  }else if(library.some(p=>p.id===data.id))return toast('المادة موجودة بالفعل')
  await storeCourses(packs)
  accepted=true
  if(data.schema===1){
   for(const p of packs)account.progress[p.id]=data.account.progress[p.id]
   Object.assign(account.unlocked,data.account.unlocked)
   account.sound=!!data.account.sound;account.en=!!data.account.en
  }
  library=library.filter(x=>!packs.some(p=>p.id===x.id)).concat(packs)
  for(const p of packs)stateFor(p)
  openCourse(library.findIndex(p=>p.id===(data.account?.current||packs[0].id)),false)
  assess();save();dashboard();toast('✓ تم الحفظ على هذا الجهاز')
 }finally{if(!accepted){if(current)build(current);else course=null}}
}
function pickPack(){
 const f=document.createElement('input');f.type='file';f.accept='.was,.json,application/json,application/octet-stream'
 f.onchange=async()=>{try{toast('جارٍ التحقق من الملف…');await installPack(JSON.parse(await f.files[0].text()))}catch{if(library.length)openCourse(0,false);dashboard();toast('تعذر الاستيراد. تأكد من الملف والمساحة المتاحة.')}}
 f.click()
}
let pdfDoc,draft,renderID=0
function editor(){
 resetRoute('edit');draft=null
 page('<h2>إضافة مادة من PDF</h2><p>تُعالج الصفحات محليًا. راجع النص أمام السلايد وحدد الكلمة التي سيُطلب تذكّرها قبل اعتماد كل بطاقة.</p><section><input id="subject" placeholder="اسم المادة / Course"><input type="file" accept=".pdf" id="pdf" onchange="loadPDF(this)"><p id="message"></p></section><div id="draft"></div>',true)
}
async function loadPDF(input){
 try{
 const file=input.files[0];if(!file)return
 $('message').textContent='…';$('draft').innerHTML=''
 const pdf=await import('./vendor/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href
 const bytes=await file.arrayBuffer()
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 const id='pdf-'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
 if(library.some(p=>p.id===id))throw Error('هذا الملف موجود')
 pdfDoc=await pdf.getDocument({data:bytes,isEvalSupported:false}).promise
 draft={id,name:'',titles:[],cards:[],groups:[],images:{},files:[],pages:{1:pdfDoc.numPages}}
 $('subject').value||=file.name.replace(/\.pdf$/i,'')
 $('message').textContent='PDF · '+pdfDoc.numPages
 $('draft').innerHTML='<section><div class="row"><input id="pg" type="number" value="1" min="1" max="'+pdfDoc.numPages+'" onchange="renderPDF()"><button onclick="stepPage(-1)">السابق</button><button onclick="stepPage(1)">التالي</button></div><canvas id="canvas"></canvas><input id="unit" placeholder="الفصل / Chapter"><input id="topic" placeholder="عنوان الدرس / Lesson"><textarea id="quote" dir="ltr" placeholder="English • النص الأصلي"></textarea><input id="key" dir="ltr" placeholder="Exact answer"><textarea id="arabic" placeholder="الترجمة العربية"></textarea><label><input id="verified" type="checkbox">طابقت النص والترجمة مع السلايد</label><button onclick="approve()">اعتماد البطاقة</button><div id="draftList"></div><button class="primary" onclick="publishCourse(this)">حفظ المادة دون إنترنت</button></section>'
 await renderPDF()
 }catch(e){if($('message'))$('message').textContent='تعذّر قراءة الملف أو أنه مضاف مسبقًا. '+e.message}
}
function stepPage(n){$('pg').value=Math.min(pdfDoc.numPages,Math.max(1,+$('pg').value+n));renderPDF()}
async function raster(page){
 const view=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,1650/Math.max(view.width,view.height))})
 const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height
 await page.render({canvasContext:c.getContext('2d'),viewport}).promise
 return c
}
let extracted=''
async function renderPDF(){
 const id=++renderID,n=+$('pg').value
 $('verified').checked=false;$('canvas').dataset.page=''
 if(!Number.isInteger(n)||n<1||n>pdfDoc.numPages)return
 const p=await pdfDoc.getPage(n),c=await raster(p),t=await p.getTextContent()
 if(id!==renderID||!$('canvas'))return
 c.id='canvas';$('canvas').replaceWith(c);c.dataset.page=n
 extracted=t.items.map(x=>x.str).join(' ').replace(/\s+/g,' ').trim()
 $('quote').value=extracted;$('topic').value=$('arabic').value=$('key').value=''
}
function approve(){
 const [unit,e,v,k,a]=['unit','topic','quote','key','arabic'].map(x=>$(x).value.trim()),p=+$('pg').value
 if(!unit||!e||!v||!a||!k||k==='-'||k===v||!v.includes(k)||!$('verified').checked||+$('canvas').dataset.page!==p)return toast('أكمل الحقول واختر إجابة حرفية أقصر من النص وراجع الصفحة.')
 if(extracted&&!extracted.includes(v))return toast('اختر مقتطفًا متصلًا من النص المستخرج')
 if(draft.cards.some(c=>c.rows[0][0]===v))return toast('هذه العبارة مضافة')
 let i=draft.titles.findIndex(t=>t[0]===unit)
 if(i===-1){i=draft.titles.length;draft.titles.push([unit,'','1 • '+p]);draft.files.push(1)}
 draft.cards.push({l:i+1,p,e,a:'',rows:[[v,k,a]]})
 $('verified').checked=false;draftListView()
}
function draftListView(){
 $('draftList').innerHTML=draft.cards.map((c,i)=>'<p>'+c.p+' · '+esc(c.e)+' '+btn('حذف','draft.cards.splice('+i+',1);draftListView()')+'</p>').join('')
}
async function publishCourse(b){
 if(!draft.cards.length||!$('subject').value.trim())return toast('أضف اسمًا وبطاقة معتمدة')
 b.disabled=true
 const target=structuredClone(draft),doc=pdfDoc
 try{
 target.name=$('subject').value.trim()
 const units=[...new Set(target.cards.map(c=>c.l))]
 target.titles=units.map(i=>target.titles[i-1]);target.files=units.map(()=>1)
 target.cards.forEach(c=>c.l=units.indexOf(c.l)+1)
 for(let i=1;i<=doc.numPages;i++){
  b.textContent=i+' / '+doc.numPages
  target.images['1-'+i]=(await raster(await doc.getPage(i))).toDataURL('image/webp',.9)
 }
 await installPack(target)
 }catch(e){toast('تعذّر حفظ المادة، تحقق من المساحة');b.disabled=false}
}
function typedControl(r){
 return '<input dir="ltr" id="typed" autocomplete="off" placeholder="Answer">'+btn('تحقّق','typeAnswer()')
}
function typeAnswer(){
 const r=round[k],x=$('typed').value.trim();if(!x)return
 r.opts=[r.correct,x];answer(lower(x)===lower(r.correct)?0:1)
 if(exam)draw()
}
async function boot(){
 const db=await dbReady
 library=await new Promise((ok,no)=>{const r=db.transaction('courses').objectStore('courses').getAll();r.onsuccess=()=>ok(r.result);r.onerror=no})
 library.forEach(stateFor)
 if(library.length)openCourse(Math.max(0,library.findIndex(p=>p.id===account.current)),false)
 dashboard()
 startUpdate()
}
boot().catch(e=>{toast('تعذر تحميل البيانات المحلية. تحقق من التخزين.');console.error(e)})
