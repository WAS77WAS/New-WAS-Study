// Pure adapters. Host provides durable storage and a per-app authenticated transport.
const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true})
export const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const safe=k=>!['__proto__','constructor','prototype'].includes(k)
export function merge(base,local,remote,resolve=()=>undefined){
 const conflicts=[]
 function visit(b,l,r,path){
  if(same(l,r)||same(b,r))return l
  if(same(l,b))return r
  const result=resolve(path,b,l,r)
  if(result!==undefined)return result
  if((b===undefined||plain(b))&&plain(l)&&plain(r)){
   const out={}
   for(const key of new Set([...Object.keys(l),...Object.keys(r)])){
    if(!safe(key))throw Error('invalid-key')
    const value=visit(b?.[key],l[key],r[key],[...path,key])
    if(value!==undefined)out[key]=value
   }
   return out
  }
  conflicts.push(path)
  return l
 }
 const value=visit(base,local,remote,[])
 return {value,conflicts}
}
const chunkSize=256*1024
export async function encode(records){
 const parts=new Map(),index={}
 for(const key of Object.keys(records).sort()){
  if(!safe(key)||!key||key.length>180)throw Error('invalid-key')
  const data=encoder.encode(JSON.stringify(records[key]))
  index[key]=[]
  for(let i=0;i<data.length;i+=chunkSize){
   const bytes=data.slice(i,i+chunkSize),id=await hash(bytes)
   parts.set(id,bytes);index[key].push(id)
  }
 }
 return {parts,index}
}
export async function decode(index,get){
 if(!plain(index)||Object.keys(index).length>10000)throw Error('invalid-index')
 const records={}
 let total=0
 for(const [key,list] of Object.entries(index)){
  if(!safe(key)||!Array.isArray(list)||!list.length)throw Error('invalid-index')
  const chunks=[]
  for(let offset=0;offset<list.length;offset+=4){
   const batch=await Promise.all(list.slice(offset,offset+4).map(async id=>{
   if(!/^[a-f0-9]{64}$/.test(id))throw Error('invalid-index')
   const bytes=await get(id)
   if(!bytes||bytes.byteLength>chunkSize||await hash(bytes)!==id)throw Error('integrity')
   total+=bytes.byteLength
   if(total>256*1024*1024)throw Error('quota')
   return bytes
   }))
   chunks.push(...batch)
  }
  records[key]=JSON.parse(decoder.decode(await new Blob(chunks).arrayBuffer()))
 }
 return records
}
export function engine({app,user,store,remote,resolve}){
 if(!/^[a-z][a-z0-9-]{0,47}$/.test(app)||!/^[-a-zA-Z0-9_]{1,128}$/.test(user))throw Error('identity')
 const prefix='was.1:'+app+':'+user+':'
 const get=k=>store.get(prefix+k),put=(k,v)=>store.put(prefix+k,v)
 let serial=Promise.resolve()
 function run(fn){const step=serial.then(fn);serial=step.catch(()=>{});return step}
 const checked=head=>{if(head.user!==user||head.app!==app||!Number.isSafeInteger(head.rev)||head.rev<0||!plain(head.index))throw Error('identity');return head}
 async function pull(head){
  return decode(head.index,async id=>{
   const cached=await get(id)
   if(cached&&await hash(cached)===id)return cached
   const bytes=await remote.get(id)
   if(await hash(bytes)!==id)throw Error('integrity')
   await put(id,bytes);return bytes
  })
 }
 async function cache(value){
  const encoded=await encode(value)
  for(const [id,bytes] of encoded.parts)if(!await get(id))await put(id,bytes)
  return encoded
 }
 async function sync(){
  const state=await get('state')||{rev:0,base:{},local:{}}
  const head=checked(await remote.head())
  if(head.rev<state.rev||head.rev===state.rev&&!sameIndex(head.index,state.base))throw Error('rollback')
  // A clean first launch is not evidence of a successful migration.
  if(!head.rev&&!Object.keys(state.local).length&&!Object.keys(head.index).length)
   return {status:'empty',value:{},revision:0}
  // A new device can restore directly. Never rewrite the remote head on first read.
  if(!state.rev&&!Object.keys(state.local).length&&head.rev){
   const value=await pull(head)
   await put('state',{rev:head.rev,local:head.index,base:head.index,dirty:false,last:Date.now()})
   return {status:'restored',value,revision:head.rev}
  }
  const local=await decode(state.local,id=>get(id))
  const cloud=await pull(head)
  const base=await decode(state.base,id=>get(id))
  const {value,conflicts}=merge(base,local,cloud,resolve)
  if(conflicts.length){
   await put('conflict',{local:state.local,cloud:head.index,rev:head.rev,conflicts})
   return {status:'conflict',conflicts}
  }
  const {index,parts}=await cache(value)
  let next=head
  if(!sameIndex(index,head.index)){
   const known=new Set(Object.values(head.index).flat())
   for(const [id,bytes] of parts){
    if(known.has(id))continue
    if(!await remote.has(id))await remote.put(id,bytes)
    if(await hash(await remote.get(id))!==id)throw Error('integrity')
   }
   next=checked(await remote.commit(head.rev,index))
   if(next.rev!==head.rev+1||!sameIndex(next.index,index))throw Error('conflict')
  }
  await put('state',{rev:next.rev,local:index,base:index,dirty:false,last:Date.now()})
  return {status:'synced',value,revision:next.rev}
 }
 return {
  save(records){return run(async()=>{
   const state=await get('state')||{rev:0,base:{}}
   const {index}=await cache(records)
   await put('state',{...state,local:index,dirty:!sameIndex(index,state.base)})
  })},
  state:()=>get('state'),sync:()=>run(sync),
  read:async()=>decode((await get('state'))?.local||{},id=>get(id)),
  conflict:async()=>{const c=await get('conflict');if(!c)return null;return {...c,local:await decode(c.local,id=>get(id)),cloud:await decode(c.cloud,id=>get(id))}},
  choose(side){return run(async()=>{
   const c=await get('conflict'),s=await get('state')
   if(!c||!s||!['local','cloud'].includes(side)||!sameIndex(s.local,c.local)||checked(await remote.head()).rev!==c.rev)throw Error('conflict')
   await put('recovery:'+c.rev,c)
   await put('state',{rev:c.rev,base:c.cloud,local:c[side],dirty:side==='local'})
   return sync()
  })}
 }
}
function sameIndex(a,b){return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>same(a[k],b[k]))}
export function schedule(task,report,host=window){
 let retry=1000,timer,stopped=false,working=false,again=false
 async function attempt(){
  if(stopped)return
  if(working){again=true;return}
  if(!host.navigator.onLine){report('offline');return}
  working=true;report('syncing')
  try{const r=await task();retry=1000;if(!stopped)report(r.status)}
  catch(e){
   if(stopped)return
   const kind=['quota','login','integrity','conflict','rollback'].includes(e.message)?e.message:'pending'
   report(kind)
   if(kind==='pending'){start(retry);retry=Math.min(300000,retry*2)}
  }finally{working=false;if(again){again=false;start(1000)}}
 }
 function start(delay=500){clearTimeout(timer);if(!stopped)timer=setTimeout(attempt,delay)}
 const resume=()=>start(0)
 host.addEventListener('online',resume)
 const interval=setInterval(()=>{if(!host.document.hidden)resume()},60000)
 resume()
 return {start,stop(){stopped=true;clearTimeout(timer);clearInterval(interval);host.removeEventListener('online',resume)}}
}
