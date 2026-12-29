const KEY='WAS77WAS.study.v1',today=()=>new Date().toLocaleDateString('sv-SE'),size=x=>Object.keys(x||{}).length
let account=JSON.parse(localStorage.getItem(KEY)||'null')||{progress:{},unlocked:{},sound:false},library=[],place='dash',savedView=null,noticeTimer
function toast(msg){
 clearTimeout(noticeTimer);$('toast').hidden=false;$('toast').textContent=msg
 noticeTimer=setTimeout(()=>$('toast').hidden=true,4500)
}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(account));persist=true}catch{persist=false;toast('تعذّر الحفظ. صدّر نسخة احتياطية.')}
 $('err').textContent=(account.en?'Mistakes':'أخطائي')+' ('+size(S?.wrong)+')'
 for(const id of ['err','course'])$(id).hidden=!course
}
function stateFor(p){
 let old=p.groups.length>0?JSON.parse(localStorage.nawaSlides1||'{}'):{}
 return account.progress[p.id]??={done:old.done||{},wrong:old.wrong||{},best:old.best||{},last:old.last||0,skills:{},fixed:{},history:[],days:{},time:0}
}
function openCourse(i,enter=true){
 if(!library[i])return
 build(library[i]);S=stateFor(course);account.current=course.id;save()
 if(enter)home()
}
function closeReport(){if($('report').open)$('report').close()}
function resetRoute(route='dash'){closeReport();place=route;savedView=null}
function capture(){
 closeReport()
 if(!savedView){
  const candidate=document.activeElement?.closest('.study')||[...document.querySelectorAll('.study')].find(x=>x.getBoundingClientRect().bottom>60)
  savedView={nodes:[...$('app').childNodes],y:scrollY,place,candidate,offset:candidate?.getBoundingClientRect().top}
 }
}
function resume(html){
 const v=savedView;savedView=null
 if(v){
  place=v.place
  if(place==='mistakes')mistakes()
  else $('app').replaceChildren(...v.nodes)
  scrollTo(0,v.candidate?.isConnected?scrollY+v.candidate.getBoundingClientRect().top-v.offset:v.y)
 }else dashboard()
 save()
 if(html){
  const d=$('report');d.innerHTML='<button class="resume" onclick="closeReport()">متابعة المذاكرة ×</button>'+html
  d.showModal();d.scrollTop=0;localize()
 }
}
function track(r){
 const ok=right(r),q=r.q
 if(ok&&S.wrong[q.id]&&!r.hint)S.fixed[q.id]=1
 for(const id of q.ids){
  const skill=S.skills[id]??={wins:0,hits:0,errors:0,streak:0}
  if(!ok){skill.errors++;skill.streak=0}
  else if(!r.hint){
   skill.hits++;skill.streak++
   if(skill.wins===0||skill.day!==today()){skill.wins=Math.min(2,skill.wins+1);skill.day=today()}
   S.days[today()]=true
  }
 }
}
function priority(q){
 return Math.max(...q.ids.map(id=>{let s=S.skills[id];return !s?2:s.errors&&s.streak<2?10+s.errors:s.wins<2?1:0}))
}
function weakQuiz(){
 const candidates=original.filter(q=>priority(q)>2||S.wrong[q.id])
 const wrong=Object.keys(S.wrong).map(i=>Q[i]).filter(Boolean)
 const pool=[...new Set([...wrong,...mix(candidates)])].sort((a,b)=>priority(b)-priority(a))
 if(!pool.length)return toast('لا توجد أخطاء معلّقة')
 run(pool.slice(0,15))
}
function finish(score,percent){
 S.history.unshift({date:Date.now(),score,total:list.length,exam,percent,assisted:round.some(r=>r.hint)})
 S.history.length=Math.min(S.history.length,500)
 assess();save()
}
function metrics(pack){
 const s=stateFor(pack),lessons=pack.titles.map((t,i)=>({name:t[0],total:0,done:0,mastered:0,weak:0,good:0,attempts:0}))
 let id=0,earned=0
 pack.cards.forEach((c,i)=>{
  let l=lessons[c.l-1],active=[]
  l.total++;if(s.done[i])l.done++
  for(const [,k] of c.rows){
   const b=s.skills[id++]
   if(k==='-')continue
   active.push(b)
   if(!b)continue
   earned+=Math.min(2,b.wins)*5;l.good+=b.hits;l.attempts+=b.hits+b.errors
   if(b.errors&&b.streak<2)l.weak++
  }
  if(active.length&&active.every(x=>x?.wins===2&&x.streak>=2))l.mastered++
 })
 const done=lessons.reduce((n,l)=>n+l.done,0),mastered=lessons.reduce((n,l)=>n+l.mastered,0)
 return {pack,s,lessons,done,mastered,xp:earned,percent:Math.floor(100*done/pack.cards.length),chapters:lessons.filter(l=>l.total&&l.done===l.total).length}
}
const tiers=['Bronze · برونزي','Silver · فضي','Gold · ذهبي','Platinum · بلاتيني']
function summary(){
 const data=library.map(metrics),xp=data.reduce((n,d)=>n+d.xp,0),ranks='F E D C B A S SS SSS EX'.split(' '),gates=[0,50,150,300,600,1000,1600,2400,3400,4800],rank=gates.filter(n=>xp>=n).length-1
 const items=[]
 const add=(scope,code,tier,name,goal,ok,hidden=false)=>items.push({scope,key:scope+':'+code,tier,name,goal,ok,hidden,date:account.unlocked[scope+':'+code]})
 for(const d of data){
  const {pack:p,s}=d
  const a=(...v)=>add(p.id,...v)
  a('start',0,'البداية','أكمل أول بطاقة',d.done>0)
  a('chapter',1,'فصل كامل','أكمل كل بطاقات فصل',d.chapters>0)
  a('review',1,'تثبيت المعلومة','أجب عن نفس النقطة في يومين مختلفين',Object.values(s.skills).some(x=>x.wins>=2))
  a('clean',2,'بلا أخطاء','أتم اختبارًا كامل الدرجة دون تلميح من '+Math.min(10,p.cards.length)+' أسئلة على الأقل',s.history.some(x=>x.percent===100&&!x.assisted&&x.total>=Math.min(10,p.cards.length)))
  a('fix',0,'عودة موفّقة','صحّح خطأ سابقًا بلا تلميح',size(s.fixed)>0,true)
  a('finish',2,'من الغلاف للغلاف','أكمل جميع بطاقات المادة',d.percent===100)
  a('master',3,'إتقان المادة','أكمل المادة وأتقن أسئلة كل بطاقة قابلة للاختبار',d.percent===100&&d.mastered===p.cards.filter(c=>c.rows.some(r=>r[1]!=='-')).length)
 }
 const days=new Set(data.flatMap(d=>Object.keys(d.s.days))).size
 add('all','first',0,'الانطلاقة','أول إجابة صحيحة دون تلميح',xp>0)
 add('all','habit',1,'خطوات ثابتة','ذاكر في ٣ أيام مختلفة',days>=3)
 add('all','week',2,'أسبوع من التعلّم','اجمع ٧ أيام مذاكرة ولو متفرقة',days>=7)
 add('all','comeback',1,'المثابرة','صحّح ٥ أخطاء مختلفة',data.reduce((n,d)=>n+size(d.s.fixed),0)>=5,true)
 add('all','elite',3,'النخبة','احصل على بلاتيني في مادة وبلغ رتبة S',rank>=6&&items.some(x=>x.tier===3&&(x.date||x.ok)))
 return {items,data,xp,rank:ranks[rank],next:gates[rank+1],level:1+Math.floor(xp/100),days,won:items.filter(x=>x.date).length}
}
function chime(){
 try{const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.045;g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.26);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.27);o.onended=()=>a.close()}catch{}
}
function assess(){
 const fresh=summary().items.filter(x=>x.ok&&!x.date)
 for(const t of fresh)account.unlocked[t.key]=Date.now()
 if(fresh.length){toast('🏆 '+fresh.map(t=>t.name).join(' · '));if(account.sound)chime()}
}
const dateText=t=>new Date(t).toLocaleString(account.en?'en-GB':'ar-SA-u-ca-gregory',{dateStyle:'short',timeStyle:'short'})
function trophies(){
 resetRoute();const {items,won}=summary()
 page('<small>WAS77WAS / COLLECTION</small><h1 dir="ltr">WAS Study Trophies</h1><h2>'+won+' / '+items.length+' · '+Math.floor(won*100/items.length)+'%</h2>'+bar(won,items.length)+['all',...library.map(p=>p.id)].map(scope=>'<h2>'+(scope==='all'?'الحساب العام':esc(library.find(p=>p.id===scope).name))+'</h2><div class="grid">'+items.filter(t=>t.scope===scope).map(t=>'<section class="medal tier'+t.tier+(t.date?'':' locked')+'"><small>'+tiers[t.tier]+'</small><h3>'+(t.date?'🏆 ':'◇ ')+(t.hidden&&!t.date?'تروفي سرّي':t.name)+'</h3><p>'+(t.hidden&&!t.date?'???':t.goal)+'</p><div class="muted">'+(t.date?dateText(t.date):'مقفل')+'</div></section>').join('')+'</div>').join(''))
}
function dashboard(){
 resetRoute();const {items,data,xp,rank,next,level,days,won}=summary(),d=data.find(x=>x.pack===course)
 const stat=(a,b)=>'<div><strong>'+a+'</strong><span>'+b+'</span></div>'
 let h='<section class="banner"><small>WAS77WAS　 /　 NEW WAS STUDY　 V1.0</small><div class="row between"><div><h1>لوحة المذاكرة</h1><span dir="ltr">LV. '+level+'　 '+xp+' XP '+(next?' / '+next:'')+'</span></div><b class="rank">'+rank+'</b></div>'+bar(xp,next||xp||1)+'<div class="metrics">'+stat(won+'/'+items.length,'التروفيات')+stat(days,'أيام نشطة')+stat(Math.floor(data.reduce((n,d)=>n+d.s.time,0)/60),'دقائق نشطة')+stat(data.reduce((n,d)=>n+d.mastered,0),'دروس متقنة')+'</div></section>'
 h+='<div class="tools"><h2>موادي</h2>'+btn('استيراد مادة أو نسخة','pickPack()','primary')+btn('إضافة PDF','editor()')+'</div>'
 if(!library.length)h+='<section><h2>ابدأ بمادتك</h2><p>اختر ملف WAS من جهازك أو أنشئ دروسك من PDF. تبقى ملفاتك على هذا الجهاز.</p><p class="muted">Import a .was file or build a course from your own PDF. Files stay on this device.</p></section>'
 h+='<div class="grid">'+data.map((x,i)=>btn('<small>'+x.percent+'% · '+x.xp+' XP</small><h3>'+esc(x.pack.name)+'</h3>'+bar(x.done,x.pack.cards.length)+'<span>'+x.done+' / '+x.pack.cards.length+' بطاقة · '+x.chapters+' / '+x.lessons.length+' فصل</span>','openCourse('+i+')','card')).join('')+'</div>'
 if(d){
 h+='<section><div class="row between"><h2>'+esc(course.name)+'</h2>'+btn('تابع المذاكرة','lesson(S.last,S.anchor??-1)','primary')+btn('راجع نقاط ضعفي','weakQuiz()')+'</div><p class="muted">الإتقان يتطلب الإجابة الصحيحة دون تلميح عن كل نقطة في يومين مختلفين وإجابتين صحيحتين متتاليتين. ٥ XP لكل يوم من هذين اليومين فقط.</p>'
 const weak=d.lessons.map((x,i)=>({...x,i})).sort((a,b)=>b.weak-a.weak)
 h+='<h3>تحتاج مراجعة</h3><div class="tools">'+(weak.filter(x=>x.weak).map(x=>btn(esc(x.name)+' · '+x.weak,'lesson('+x.i+')')).join('')||'—')+'</div><h3>نقاط القوة</h3><div class="tools">'+(weak.filter(x=>x.attempts>=3&&x.good/x.attempts>=.8&&!x.weak).map(x=>btn(esc(x.name)+' · '+Math.round(100*x.good/x.attempts)+'%','lesson('+x.i+')')).join('')||'—')+'</div><details><summary>نتائج الاختبارات · '+S.history.length+'</summary>'+S.history.map(x=>'<p>'+dateText(x.date)+' · '+Number(x.score)+' / '+Number(x.total)+' · '+Number(x.percent)+'%</p>').join('')+'</details></section>'
 }
 h+='<section><h2>سجل الإنجازات</h2>'+items.filter(t=>t.date).sort((a,b)=>b.date-a.date).map(t=>'<p>'+t.name+' · '+dateText(t.date)+'</p>').join('')+btn('التروفيات','trophies()')+'</section>'
 page(h)
}
let lastInput=Date.now()
for(const event of ['keydown','pointerdown','scroll','touchstart'])addEventListener(event,()=>{lastInput=Date.now()},{passive:true})
setInterval(()=>{
 if(!S||document.hidden||!document.hasFocus()||Date.now()-lastInput>60000||!['lesson','flash','quick','quiz','mistakes'].includes(place))return
 S.time+=5
 if(place==='lesson'){
 const c=[...document.querySelectorAll('.study')].find(x=>x.getBoundingClientRect().bottom>80)
 if(c)S.anchor=+c.id.slice(1)
 }
 save()
},5000)
const EN={
'لوحتي':'Dashboard','المادة':'Study','التروفيات':'Trophies','الإعدادات':'Settings','لوحة المذاكرة':'Study dashboard','موادي':'My courses','دقائق نشطة':'Active minutes','دروس متقنة':'Mastered lessons','أيام نشطة':'Study days','استيراد مادة أو نسخة':'Import course or backup','إضافة PDF':'Add PDF','ابدأ بمادتك':'Get started','تابع المذاكرة':'Resume','راجع نقاط ضعفي':'Review weak points','تحتاج مراجعة':'Needs review','نقاط القوة':'Strengths','سجل الإنجازات':'Achievements','اختبار مخصص':'Custom quiz','المحاضرات':'Lectures','تدريب متنوّع':'Mixed practice','خصّص الاختبار':'Customize quiz','بطاقات الحفظ':'Flashcards','تصفّح السلايدات':'Browse slides','المحاضرة التالية ←':'Next lecture','العودة للرئيسية':'Home','→ المحاضرات':'Lectures','مراجعة سريعة':'Quick review','نقاط الضعف':'Weak points','لوحة التحكم':'Dashboard','تثبيت التطبيق':'Install app','تصدير نسخة احتياطية':'Export backup','استعادة نسخة':'Restore backup','تعطيل الصوت':'Mute sound','تشغيل الصوت':'Enable sound','التحقق من التحديثات':'Check for updates','تنزيل وتثبيت':'Download & install','استعادة الإصدار السابق':'Restore previous version','إغلاق ×':'Close ×','تكبير / تصغير':'Zoom','السابق':'Previous','التالي':'Next','التالي ←':'Next','خروج':'Exit','النتيجة':'Results','مراجعة الإجابات':'Review answers','إنهاء وتصحيح الاختبار':'Submit & grade','ابدأ الاختبار':'Start quiz','تحديد الكل':'Select all','إلغاء الكل':'Clear selection','متنوّع':'Mixed','اختر المصطلح':'Choose term','اختر الوصف':'Choose description','توصيل':'Match','صح أو خطأ للمطابقة':'True or false','أكمل العبارة':'Fill in the blank','خلّصته':'Done','✓ خلّصته':'✓ Done','تخطَّ':'Skip','خريطة الأسئلة':'Question map','تدريب · بعد كل إجابة':'Practice · immediate feedback','محاكاة · بعد التسليم':'Exam · grade at the end','نوع السؤال':'Question type','التصحيح':'Grading','كشف الترجمة (قد توضح الحل)':'Show translation','ترجمة النص الأصلي (قد تكشف الحل)':'Show translation (may reveal answer)','إخفاء الترجمة':'Hide translation','تحقّق':'Check','متابعة المذاكرة ×':'Resume ×','متابعة المذاكرة':'Resume','أعد الجولة':'Retry','نتيجة الجولة':'Results','تدرّب على أخطائك':'Retry mistakes','راجع إجاباتك':'Review your answers','اعتماد البطاقة':'Approve card','حفظ المادة دون إنترنت':'Save offline','إضافة مادة من PDF':'Create course from PDF','طابقت النص والترجمة مع السلايد':'I checked the excerpt and translation against the slide','مقفل':'Locked','تروفي سرّي':'Secret trophy','الحساب العام':'Account','تثبيت المعلومة':'Retention','البداية':'First step','إتقان المادة':'Mastery','فصل كامل':'Chapter complete','كشف التفاصيل':'Reveal','اكشف التفاصيل':'Reveal','ارجع للبطاقة':'View card'
}
function localize(){
 if(!account.en)return
 document.documentElement.lang='en';document.documentElement.dir='ltr'
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(w.nextNode()){
  const n=w.currentNode
  if(n.parentElement.closest('.ar,.en,script,textarea'))continue
  const s=n.nodeValue.trim()
  if(Object.hasOwn(EN,s))n.nodeValue=EN[s]
  else if(/^(درّبني|محاكاة|السلايد الأصلي|نتائج الاختبارات|السؤال) /.test(s))n.nodeValue=s.replace('درّبني','Practice').replace('محاكاة','Exam').replace('السلايد الأصلي · ص','Slide').replace('نتائج الاختبارات','Results').replace('السؤال','Question').replace(' من ',' of ')
 }
}
