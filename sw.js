const release={"version": "1.2.0", "notes": "استيراد PDF محلي واختبارات من السلايدات ومظهر النظام.", "notesEn": "Local PDF imports, slide exams and system theme.", "files": [{"path": "atlas.js", "sha": "2ace1ec1afb564c55b53da5633bb32558e13463f5515e4a9a79da521f635b495", "bytes": 3181}, {"path": "appearance.js", "sha": "7ed954df76380568ff8d32ac82ffc208b37590a49321f777a5d57901a0d76ff6", "bytes": 798}, {"path": "localization.mjs", "sha": "19986cceac994ae09f93e6683c8d77538ceecf279c648f52be64f34603bfc6bc", "bytes": 1047}, {"path": "smart.js", "sha": "2b107a16ac648e9a6b82ff089a7d1368ea71fd0b5079e5f3b70651d1f140d52c", "bytes": 16002}, {"path": "exams.js", "sha": "fb981f9ac54ec105b9811627483b5e49a4f1b0aca020823458cd6e94b00cb741", "bytes": 20065}, {"path": "nawa.js", "sha": "2f4101f0bc25412be9c0c51070aa33c3a62c1029bed5cb8a9765f0e5aba86868", "bytes": 21314}, {"path": "nawa.svg", "sha": "a5cc5e09591cc14c13475e6680359f373db5c1599f2c2ddad3335747af44316f", "bytes": 702}, {"path": "atlas.svg", "sha": "25009026034f2552eb6893ff0fac4b401113a59949759a79788ab53168b89ffb", "bytes": 2019}, {"path": "index.html", "sha": "149d5a4312550bac7d79b57431d571d2d3e8c8c09a4ba7ce24c3a95756b43c23", "bytes": 2606}, {"path": "style.css", "sha": "f6a79fcfb99e30712f43df4a4393e0d7ff9fae418bcc832b65a589b08319a306", "bytes": 13485}, {"path": "hub.js", "sha": "c998be834fbfd5363641b45aa09c87a3919da7e25a84d0dd93528a91f2be01a9", "bytes": 18253}, {"path": "quiz.js", "sha": "07ab8d1c1a9755bf00d4ffd4daf9b2551903a7a288513e4c7953ec15ca41f4f7", "bytes": 22967}, {"path": "updates.js", "sha": "7f4930bb9ac4b6ec52f7e724bfde12d9e5395120a7f69fa91bca513535a907d6", "bytes": 8856}, {"path": "pulse.js", "sha": "8a7bb9b30cd4c723ca12d08b93ed5c8cd443e91038bf46a9af716b11f1ce430f", "bytes": 2437}, {"path": "import.js", "sha": "9dc8326ebfd65456f2e3bd61091ed0214e996282c5a426f6844807f716f979c2", "bytes": 15781}, {"path": "manifest.webmanifest", "sha": "3627e5e78d8bfdbd1986860d0d726babdd9b0750adf1eb0874f9b1165269da78", "bytes": 349}, {"path": "192.png", "sha": "f78aa1bb437f436e89579be8f9b6b13a18aeb4560fb8d14b8636d47798a8e730", "bytes": 12128}, {"path": "512.png", "sha": "a8d28dc08ac7c646b46e83bd00ea5807ad1730e57470eccdb058fd9a3a91c2ea", "bytes": 41480}, {"path": "vendor/pdf.min.mjs", "sha": "2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685", "bytes": 430304}, {"path": "vendor/pdf.worker.min.mjs", "sha": "51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1", "bytes": 1244253}]};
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
async function promote(source,manual=false){
 const prefs=await (await caches.open(meta)).match(base+'preferences')
 const s0=await state()
 if(s0.active&&!manual&&(s0.held===release.version||prefs&&(await prefs.json()).auto===false))return
 // Unknown clients, including pre-Pulse tabs, veto changing their shell.
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 if(s0.active&&windows.some(c=>c.url.startsWith(base)&&(!source||c.id!==source)&&!c.url.startsWith(base+'pulse.html')))return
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
 if(!e.source?.url.startsWith(base)||!e.ports[0]||!['pulse-open','pulse-idle'].includes(e.data?.type))return
 e.waitUntil((async()=>{
  try{
   if(e.data.type==='pulse-open')await download()
   await promote(e.source.id,e.data.manual===true)
   e.ports[0].postMessage({ok:true,version:(await state()).active})
  }catch{e.ports[0].postMessage({ok:false})}
 })())
})
self.addEventListener('fetch',e=>{
 const req=e.request,url=req.url.split('?')[0]
 if(!url.startsWith(base)||req.method!=='GET'||req.cache==='no-store')return
 // The recovery entry and release manifest must never be pinned to an old shell.
 if(url===base+'pulse.html'){
  e.respondWith(fetch(req,{cache:'no-store'}).catch(()=>Response.redirect(base)));return
 }
 if(url===base+'version.json'){
  e.respondWith(fetch(req,{cache:'no-store'}));return
 }
 const key=url===base?entry:url
 if(!release.files.some(f=>base+f.path===key))return
 e.respondWith((async()=>{
  if(key===entry&&req.mode==='navigate')await promote(e.replacesClientId)
  const s=await state()
  if(s.active){
   const r=await (await cacheFor(s.active)).match(key)
   if(r)return r
  }
  return fetch(req,{cache:'no-store'})
 })())
})
