// Atlas local runtime. Generated with scripts/browser-kit.mjs
globalThis.Atlas=(()=>{
function score(ids,points,step=100){
 if(!Number.isSafeInteger(step)||step<1)throw RangeError()
 const awards=[...new Set(ids)]
 let xp=0
 for(const id of awards){
  if(!Object.hasOwn(points,id)||!Number.isSafeInteger(points[id])||points[id]<0||!Number.isSafeInteger(xp+=points[id]))throw RangeError()
 }
 return {awards,xp,level:1+Math.floor(xp/step)}
}

// Award dates are append-only. Unlock rules are supplied by each project.
function unlock(previous,rules,now=Date.now()){
 if(!Number.isSafeInteger(now)||now<=0)throw RangeError('timestamp')
 const dates={...previous},fresh=[]
 for(const {key,ok} of rules){
  if(!/^[a-z0-9:._-]+$/i.test(key)||Object.hasOwn(Object.prototype,key))throw TypeError('award id')
  if(ok===true&&!Object.hasOwn(dates,key)){dates[key]=now;fresh.push(key)}
 }
 return {dates,fresh}
}

function recorder(codes,limit=40){
 if(!Number.isInteger(limit)||limit<1||limit>500)throw RangeError()
 const allowed=new Set(codes),rows=[]
 return {record(code){if(!allowed.has(code))throw Error('Unknown event');rows.unshift({code,time:new Date().toISOString()});if(rows.length>limit)rows.pop()},report:()=>structuredClone(rows)}
}

function classify(error){
 switch(error?.name){
  case 'QuotaExceededError':return {code:'storage-full',retry:false}
  case 'AbortError':return {code:'cancelled',retry:false}
  case 'TimeoutError':return {code:'timeout',retry:true}
  case 'NotAllowedError':return {code:'denied',retry:false}
  default:return {code:'unknown',retry:false}
 }
}

function backup(project,data){if(!project||data===undefined)throw TypeError();return JSON.stringify({schema:1,project,data})}
function restore(text,project,validate){
 const obj=JSON.parse(text)
 if(!project||obj?.schema!==1||obj.project!==project||validate(obj.data)!==true)throw Error('Invalid backup')
 return obj.data
}

async function verify(bytes,pin){
 if(!/^[a-f0-9]{64}$/.test(pin))throw Error('Invalid SHA-256')
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===pin
}

function suggest(topics,screen,query,lang='ar'){
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
 return topics.map(t=>{
  const text=t[lang]||t.en
  const score=(t.screen===screen?2:0)+words.filter(w=>text.toLowerCase().includes(w)).length
  return {id:t.id,text,score}
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,5)
}

function settings(store,key,defaults,valid){
 if(!key||!valid(defaults))throw Error('Invalid defaults')
 return {
  read(){try{const v=JSON.parse(store.getItem(key));if(v?.version===1&&valid(v.value))return v.value}catch{}return structuredClone(defaults)},
  save(value){if(!valid(value))throw TypeError();store.setItem(key,JSON.stringify({version:1,value}))}
 }
}

function notify(region,message,urgent=false){
 if(typeof message!=='string'||!message.trim())throw TypeError()
 region.setAttribute('role',urgent?'alert':'status')
 region.textContent=message
}

return Object.freeze({score,unlock,recorder,classify,backup,restore,verify,suggest,settings,notify})
})()