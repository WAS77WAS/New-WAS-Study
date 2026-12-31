'use strict'
const copyButton=document.getElementById('copy'),report=document.getElementById('result'),link=document.getElementById('file')
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
const checksum=data=>digest(new TextEncoder().encode(JSON.stringify(data)))
function openDB(name,create=false){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(name)
  r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('copies');else r.transaction.abort()}
  r.onsuccess=()=>ok(r.result);r.onerror=no;r.onblocked=no
 })
}
async function entry(db,table,key,value){
 return new Promise((ok,no)=>{
  const t=db.transaction(table,value?'readwrite':'readonly'),s=t.objectStore(table)
  const r=value?s.add(value,key):key?s.get(key):s.getAll()
  t.oncomplete=()=>ok(r.result);t.onabort=no
 })
}
copyButton.onclick=async()=>{
 copyButton.disabled=true;report.textContent='جارٍ الفحص… Checking…'
 if(link.href)URL.revokeObjectURL(link.href)
 link.style.display='none'
 const dbs=[]
 try{
  const key='WAS77WAS.study.v1',raw=localStorage.getItem(key),account=JSON.parse(raw)
  if(!account?.progress)throw Error()
  const study=await openDB('WASStudyV1');dbs.push(study)
  const library=await entry(study,'courses')
  if(!library.length||!library.every(p=>account.progress[p.id]))throw Error()
  const pdfs={},missing=[]
  const ids=new Set(library.flatMap(p=>[...(p.imports||[]),...(p.sources||[])]).map(x=>x.hash))
  if(ids.size){
   const source=await openDB('NawaImport');dbs.push(source)
   for(const id of ids){
    const blob=await entry(source,'snapshots','original-'+id)
    if(!blob){missing.push(id);continue}
    if(await digest(await blob.arrayBuffer())!==id)throw Error()
    pdfs[id]=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)})
   }
  }
  const body={schema:1,library,account,theme:localStorage.nawaTheme||'dark',pdfs,missing}
  const hash=await checksum(body)
  if(raw!==localStorage.getItem(key))throw Error()
  const dest=await openDB('NawaVerifiedCopies',true);dbs.push(dest)
  if(!await entry(dest,'copies',hash))await entry(dest,'copies',hash,{...body,checksum:hash})
  const saved=await entry(dest,'copies',hash)
  const {checksum:stamp,...readback}=saved
  if(stamp!==hash||await checksum(readback)!==hash)throw Error()
  link.download='WAS-Study-'+hash.slice(0,10)+'.was'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(saved)],{type:'application/octet-stream'}))
  link.hidden=false;link.style.display='inline-block'
  report.textContent='تطابقت بصمة النسخة المحلية · Verified · '+hash.slice(0,10)+' · المواد '+library.length+' · الإنجازات '+Object.keys(account.unlocked||{}).length+' · أصول PDF المحفوظة '+Object.keys(pdfs).length+' · أصول مفقودة حسب السجل '+missing.length+' · تحقق من حفظ التنزيل بشكل منفصل.'
 }catch{report.textContent='تعذّر التحقق. استخدم متصفح الدراسة نفسه وتأكد من المساحة. احتفظ ببيانات المتصفح. Verification failed.'}
 finally{dbs.forEach(db=>db.close());copyButton.disabled=false}
}
