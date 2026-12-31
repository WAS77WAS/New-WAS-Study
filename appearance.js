globalThis.atlasAppearance=function({key,root=document.documentElement,initial='system',change=()=>{},media=matchMedia('(prefers-color-scheme: dark)')}){
 const modes=['dark','light','system']
 let mode=initial
 try{if(key&&modes.includes(localStorage.getItem(key)))mode=localStorage.getItem(key)}catch{}
 function paint(){
  root.dataset.theme=mode==='system'?(media.matches?'dark':'light'):mode
  root.style.colorScheme=root.dataset.theme
  change(root.dataset.theme,mode)
 }
 function set(value){
  if(!modes.includes(value))throw RangeError('theme')
  mode=value;paint();globalThis.nawaChanged?.()
  if(key)try{localStorage.setItem(key,mode)}catch{return false}
  return true
 }
 media.addEventListener('change',paint)
 paint()
 return {set,get mode(){return mode},dispose(){media.removeEventListener('change',paint)}}
}
