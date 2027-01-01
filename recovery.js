// Nawa snapshots preserve existing browser keys and exact source files.
function sourceList(pack){return [...(pack.imports||[]),...(pack.sources||[])]}
function sourceIds(packs){return [...new Set(packs.flatMap(sourceList).map(m=>m.hash))]}
async function studyBundle(){
 const packs=library.slice()
 if(!packs.length)throw Error('empty')
 const data={schema:1,library:packs,account:structuredClone(account),theme:appearance.mode}
 data.pdfs=await originalFiles(packs)
 data.missing=sourceIds(packs).filter(id=>!Object.hasOwn(data.pdfs,id))
 data.checksum=await hashText(JSON.stringify(data))
 return data
}
async function checkBundle(data){
 const {checksum,...body}=data
 if(data.schema!==1||!Array.isArray(data.library)||!data.library.length||!await Atlas.verify(new TextEncoder().encode(JSON.stringify(body)),checksum))throw Error('checksum')
 const ids=new Set(sourceIds(data.library))
 for(const [id,raw] of Object.entries(data.pdfs||{})){
  if(!ids.has(id)||!await Atlas.verify(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),id))throw Error('original')
  ids.delete(id)
 }
 if(!data.library.every(p=>Object.hasOwn(data.account.progress,p.id)))throw Error('progress')
 return ids.size
}
async function recoveryPoint(label){
 if(!library.length)return
 const data=await studyBundle()
 const key='verified-'+label+'-'+data.checksum
 if(!await queueStore('snapshots',key))await queueStore('snapshots',key,data)
 const saved=await queueStore('snapshots',key)
 if(saved?.checksum!==data.checksum)throw Error('snapshot')
 await checkBundle(saved)
 return key
}
function recoveryNotice(message){
 const el=$('localRecovery')
 if(el)el.textContent=message
 else toast(message)
}
async function exportStudy(){
 if(pending||running)return recoveryNotice(say('انتظر اكتمال الاستيراد','Wait for import to finish'))
 if(!library.length)return recoveryNotice(say('أضف مادة أولًا','Add a course first'))
 pending=true
 try{
  const data=await studyBundle(),missing=await checkBundle(data)
  download('WAS-Study-'+today()+'.was',data)
  recoveryNotice(say('فُحصت النسخة. تأكد من حفظ الملف ثم اختر فحص نسخة. عدد المواد ','Backup checked. Confirm the download and select Verify backup. Courses ')+data.library.length+(missing?say(' · أصول PDF غير متاحة على الجهاز ',' · Missing local PDFs ')+missing:''))
 }catch{recoveryNotice(say('تعذّر تجهيز النسخة. احتفظ بالبيانات المحلية.','Export failed. Keep local data.'))}
 finally{pending=false}
}
async function inspectStudy(file){
 if(!file)return
 try{
  const data=JSON.parse(await file.text())
  const missing=await checkBundle(data)
  recoveryNotice(say('تطابقت البصمة. المواد ','Checksum matched. Courses ')+data.library.length+say(' · الإنجازات ',' · Awards ')+size(data.account.unlocked)+say(' · ملفات PDF ',' · PDFs ')+size(data.pdfs)+(missing?say(' · أصول مفقودة ',' · Missing originals ')+missing:''))
 }catch{recoveryNotice(say('تعذّر التحقق. لم تتغيّر بياناتك.','Verification failed. No changes made.'))}
}
function recoveryPanel(){
 return '<section><h2>'+say('الحساب والمزامنة','Account & Sync')+'</h2><p id="accountState" role="status">'+say('الحفظ على هذا الجهاز فقط. لم يتم ربط حساب سحابي.','Local storage only. No cloud account linked.')+'</p><div id="accountActions"></div><label>'+say('فحص نسخة دون استيرادها','Verify a backup without importing')+'<input type="file" accept=".was,.json" onchange="inspectStudy(this.files[0])"></label><p id="localRecovery" role="status"></p><div id="restorePoints"></div></section>'
}
async function offerRecovery(){
 const el=$('restorePoints')
 if(!el)return
 try{
  for(const key of (await queueStore('snapshots')).filter(k=>/^verified-.+-[a-f0-9]{64}$/.test(String(k)))){
   const button=document.createElement('button')
   button.textContent=say('تنزيل نقطة استرجاع ','Download recovery point ')+key.slice(-8)
   button.onclick=async()=>{try{const data=await queueStore('snapshots',key);await checkBundle(data);download('Nawa-'+key.slice(-8)+'.was',data)}catch{recoveryNotice(say('تعذّر التحقق','Verification failed'))}}
   el.append(button)
  }
 }catch{recoveryNotice(say('تعذّر فتح النسخ المحلية','Local backup storage unavailable'))}
}

// Before the first write on an upgraded device, retain the prior records locally.
// Pending import jobs and original PDF blobs remain in their original stores.
async function beforeUpgrade(){
 if(!library.length)return
 if(await queueStore('snapshots','verified-upgrade-'+VERSION))return
 const profile=structuredClone(account)
 try{
  const id=await recoveryPoint('upgrade')
  if(!id)throw Error('empty')
  await queueStore('snapshots','verified-upgrade-pointer',id)
  await queueStore('snapshots','verified-upgrade-'+VERSION,id)
 }catch{
  account=profile
  $('app').innerHTML='<section><h1>'+say('حماية بياناتك','Protect your data')+'</h1><p>'+say('تعذّر إنشاء نقطة استرجاع. لم تُعدّل بياناتك. وفر مساحة على الجهاز ثم أعد المحاولة. لا تمسح بيانات المتصفح.','Could not create a recovery point. Keep your browser data and free some disk space before retrying.')+'</p><button onclick="backup()">'+say('تصدير نسخة','Export backup')+'</button><button onclick="location.reload()">'+say('إعادة المحاولة','Retry')+'</button></section>'
  return false
 }
 return true
}
