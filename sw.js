const base=self.registration.scope,meta='was-center:'+base
async function getState(){
 const response=await (await caches.open(meta)).match(base+'state')
 return response?response.json():{}
}
async function write(s){await (await caches.open(meta)).put(base+'state',new Response(JSON.stringify(s)))}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=e.request.url
 if(!url.startsWith(base)||e.request.method!=='GET'||e.request.cache==='no-store')return
 e.respondWith((async()=>{
  const s=await getState()
  if(s.active){
   const cache=await caches.open(meta+s.active)
   const response=await cache.match(url.split('?')[0]===base?base+'index.html':url,{ignoreSearch:true})
   if(response)return response
  }
  return fetch(e.request)
 })())
})
