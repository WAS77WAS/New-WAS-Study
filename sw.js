const release={"version": "1.1.1", "notes": "تحديث تلقائي للواجهة القديمة عند فتح آمن مع حفظ المواد والتقدّم.", "notesEn": "Automatic upgrades for old cached versions on safe navigation. Your courses and progress stay local.", "files": [{"path": "nawa.js", "sha": "afa550edcd5f33f2125e9bb3b7607de27d8af5d4bf671fc6193ce54fb81b1499", "bytes": 20514}, {"path": "nawa.svg", "sha": "a5cc5e09591cc14c13475e6680359f373db5c1599f2c2ddad3335747af44316f", "bytes": 702}, {"path": "atlas.svg", "sha": "25009026034f2552eb6893ff0fac4b401113a59949759a79788ab53168b89ffb", "bytes": 2019}, {"path": "index.html", "sha": "e78f781778b8b8644f8a8ee6bcb24754d87e7c613d1813066085a39118bc8b1a", "bytes": 2446}, {"path": "style.css", "sha": "f6a79fcfb99e30712f43df4a4393e0d7ff9fae418bcc832b65a589b08319a306", "bytes": 13485}, {"path": "hub.js", "sha": "0503b7d23ed9056c5d450d60b06cec2af7565282eaeb7a4c810e4fe7e792bd23", "bytes": 14545}, {"path": "quiz.js", "sha": "decd1c07394cc56a4c0b04a86eda6db34e8caeb505fca383c8f53f03ac8c587f", "bytes": 22281}, {"path": "updates.js", "sha": "c5ea34ff5611210df8b059c605ce29983f2a55c1903b8e1001162be6678890a7", "bytes": 8933}, {"path": "import.js", "sha": "ab81123e4b658da9d6dacd3b590fd167b67cf24143a9d12f106f7b3be2241a78", "bytes": 14191}, {"path": "manifest.webmanifest", "sha": "3627e5e78d8bfdbd1986860d0d726babdd9b0750adf1eb0874f9b1165269da78", "bytes": 349}, {"path": "192.png", "sha": "f78aa1bb437f436e89579be8f9b6b13a18aeb4560fb8d14b8636d47798a8e730", "bytes": 12128}, {"path": "512.png", "sha": "a8d28dc08ac7c646b46e83bd00ea5807ad1730e57470eccdb058fd9a3a91c2ea", "bytes": 41480}, {"path": "vendor/pdf.min.mjs", "sha": "2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685", "bytes": 430304}, {"path": "vendor/pdf.worker.min.mjs", "sha": "51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1", "bytes": 1244253}]};
// Generated sw.js prepends the release manifest. The worker URL must stay stable.
const base=self.registration.scope, meta='was-center:'+base
const entry=base+'index.html'
const cacheFor=v=>caches.open(meta+v)
async function state(){
 const response=await (await caches.open(meta)).match(base+'state')
 return response?response.json():{}
}
async function sha(r){
 const bytes=await r.arrayBuffer()
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
async function download(){
 const {active}=await state()
 const next=await cacheFor(release.version),old=active&&await cacheFor(active)
 let done=0,received=0
 const total=release.files.reduce((n,f)=>n+f.bytes,0),started=performance.now()
 await Promise.all(release.files.map(async f=>{
  const key=base+f.path
  let r=await next.match(key)
  if(!r||await sha(r)!==f.sha){
   r=old&&await old.match(key)
   if(!r||await sha(r.clone())!==f.sha){
    const url=key+'?pulse='+f.sha.slice(0,16)
    r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'})
    if(!r.ok||r.url!==url||await sha(r.clone())!==f.sha)throw Error('Release verification failed: '+f.path)
    received+=f.bytes
   }
   await next.put(key,r)
  }
  done+=f.bytes
  const rate=received/Math.max(.01,(performance.now()-started)/1000)
  const clients=await self.clients.matchAll({includeUncontrolled:true,type:'window'})
  for(const c of clients)if(c.url.startsWith(base))c.postMessage({type:'pulse-progress',done,total,rate})
 }))
 await next.put(base+'checked',new Response(JSON.stringify(release)))
}
async function promote(){
 const s=await state()
 if(s.active!==release.version){
  const delta=s.active&&release.version.split('.').reduce((d,n,i)=>d||Number(n)-Number(s.active.split('.')[i]),0)
  if(delta<0)return
  const ready=await (await cacheFor(release.version)).match(base+'checked')
  if(!ready)throw Error('Incomplete release')
  await (await caches.open(meta)).put(base+'state',new Response(JSON.stringify({active:release.version,previous:s.active,trial:!!s.active})))
 }
}
self.addEventListener('install',e=>e.waitUntil(download().then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await promote()
 await self.clients.claim()
 for(const c of await self.clients.matchAll({type:'window'})){
  if(c.url.startsWith(base))c.postMessage({type:'pulse-ready',version:release.version})
 }
})()))
self.addEventListener('message',e=>{
 if(!e.source?.url.startsWith(base)||!e.ports[0]||e.data?.type!=='pulse-open')return
 e.waitUntil((async()=>{
  try{
   await download()
   await promote()
   e.ports[0].postMessage({ok:true,version:(await state()).active})
  }catch{e.ports[0].postMessage({ok:false})}
 })())
})
self.addEventListener('fetch',e=>{
 const req=e.request,url=req.url.split('?')[0]
 if(!url.startsWith(base)||req.method!=='GET'||req.cache==='no-store')return
 // The recovery entry and release manifest must never be pinned to an old shell.
 if(url===base+'pulse.html'||url===base+'version.json'){
  e.respondWith(fetch(req,{cache:'no-store'}));return
 }
 const key=url===base?entry:url
 if(!release.files.some(f=>base+f.path===key))return
 e.respondWith((async()=>{
  const s=await state()
  if(s.active){
   const r=await (await cacheFor(s.active)).match(key)
   if(r)return r
  }
  return fetch(req,{cache:'no-store'})
 })())
})
