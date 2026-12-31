const profileSuffix=document.querySelector?.('meta[name=was-account]')&&localStorage['nawa.owner.v1']&&localStorage['nawa.primary']&&localStorage['nawa.primary']!==localStorage['nawa.owner.v1']?'.'+localStorage['nawa.owner.v1']:''
const KEY='WAS77WAS.study.v1'+profileSuffix,today=()=>new Date().toLocaleDateString('sv-SE'),size=x=>Object.keys(x||{}).length
let account=JSON.parse(localStorage.getItem(KEY)||'null')||{progress:{},unlocked:{},sound:false,en:navigator.language?.startsWith('en')||false},library=[],place='dash',savedView=null,noticeTimer
function toast(msg){
 if(account.en&&Object.hasOwn(EN,msg))msg=EN[msg]
 clearTimeout(noticeTimer);$('toast').hidden=false;Atlas.notify($('toast'),msg)
 noticeTimer=setTimeout(()=>$('toast').hidden=true,4500)
}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(account));persist=true;globalThis.nawaChanged?.()}catch{persist=false;toast('تعذّر الحفظ. صدّر نسخة احتياطية.')}
 $('err').textContent=(account.en?'Weak points':'نقاط الضعف')+' ('+size(S?.wrong)+')'
 for(const id of ['err','course','practice'])$(id).hidden=!course
}
function stateFor(p){
 let old=!profileSuffix&&p.groups.length>0?JSON.parse(localStorage.nawaSlides1||'{}'):{}
 return account.progress[p.id]??={done:old.done||{},wrong:old.wrong||{},best:old.best||{},last:old.last||0,skills:{},fixed:{},history:[],days:{},time:0}
}
function openCourse(i,enter=true){
 if(!library[i])return
 build(library[i]);S=stateFor(course);account.current=course.id;save()
 if(enter)home()
}
function closeReport(){if($('report').open)$('report').close()}
function resetRoute(route='dash'){markPosition();closeReport();place=route;savedView=null}
function capture(){markPosition();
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
  nav()
  scrollTo(0,v.candidate?.isConnected?scrollY+v.candidate.getBoundingClientRect().top-v.offset:v.y)
 }else dashboard()
 save()
 if(html){
  const d=$('report');d.innerHTML='<button class="resume" onclick="closeReport()">متابعة المذاكرة ×</button>'+html
  d.showModal();d.scrollTop=0;localize()
 }
}
function track(r){
 account.lastLevel??=summary().level
 const ok=right(r),q=r.q
 if(ok&&S.wrong[q.id]&&!r.hint)S.fixed[q.id]=1
 for(const id of q.ids){
  const skill=S.skills[id]??={wins:0,hits:0,errors:0,streak:0}
  if(!ok){skill.errors++;skill.streak=0}
  else if(!r.hint){
   skill.formats=[...new Set([...(skill.formats||[]),r.format||'legacy-'+q.type])];skill.hits++;skill.streak++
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
 return {pack,s,lessons,done,mastered,xp:earned,percent:Math.floor(1000*done/pack.cards.length)/10,chapters:lessons.filter(l=>l.total&&l.done===l.total).length}
}
const tiers=['Bronze · برونزي','Silver · فضي','Gold · ذهبي','Platinum · بلاتيني']
function summary(){
 const data=library.map(metrics),xp=data.reduce((n,d)=>n+d.xp,0),ranks='F E D C B A S SS SSS EX'.split(' '),gates=[0,50,150,300,600,1000,1600,2400,3400,4800],rank=gates.filter(n=>xp>=n).length-1
 const items=[]
 const add=(scope,code,tier,name,goal,ok,hidden=false)=>items.push({scope,key:scope+':'+code,tier,name:account.en&&Object.hasOwn(EN,name)?EN[name]:name,goal:account.en&&Object.hasOwn(EN,goal)?EN[goal]:goal,ok,hidden,date:account.unlocked[scope+':'+code]})
 for(const d of data){
  const {pack:p,s}=d
  const a=(...v)=>add(p.id,...v)
  a('start',0,'البداية','أكمل أول بطاقة',d.done>0)
  a('chapter',1,'فصل كامل','أكمل كل بطاقات فصل',d.chapters>0)
  a('review',1,'تثبيت المعلومة','أجب عن نفس النقطة في يومين مختلفين',Object.values(s.skills).some(x=>x.wins>=2))
  a('clean',2,'بلا أخطاء','أتم اختبارًا كامل الدرجة دون تلميح من '+Math.min(10,p.cards.length)+' أسئلة على الأقل',s.history.some(x=>x.percent===100&&!x.assisted&&x.total>=Math.min(10,p.cards.length)))
  a('fix',0,'عودة موفّقة','صحّح خطأ سابقًا بلا تلميح',size(s.fixed)>0,true)
  a('finish',2,'من الغلاف للغلاف','أكمل جميع بطاقات المادة',d.percent===100)
  extraAwards(d,a)
  const gate=platinum(d)
  a('master',3,say('إتقان المادة','Course mastery'),gate.goal,gate.ready)
  a('firstQuiz',0,say('خطوة اختبار','First test'),say('أتم ٥ أسئلة بلا تلميح بنسبة ٦٠٪','Finish five unaided questions at 60%'),s.history.some(h=>!h.assisted&&(h.count||h.total)>=5&&h.percent>=60))
  a('diverse',1,say('تغطية واسعة','Breadth'),say('أجب عن ٢٥ نقطة مختلفة بلا تلميح','Answer 25 distinct points correctly without hints'),Object.values(s.skills).filter(x=>x.hits).length>=25)
  a('final',2,say('محاكاة النهائي','Final rehearsal'),say('٩٠٪ في محاكاة نهائية من ١٠ أسئلة','90% on a simulated final of 10+ questions'),s.history.some(h=>h.exam&&h.kind==='Final'&&h.count>=10&&!h.assisted&&h.percent>=90))
  a('secondWind',2,say('عزيمة','Determination'),say('صحح ٢٠ خطأ مختلفًا','Correct 20 distinct mistakes'),size(s.fixed)>=20,true)
 }
 const days=new Set(data.flatMap(d=>Object.keys(d.s.days))).size
 add('all','first',0,'الانطلاقة','أول إجابة صحيحة دون تلميح',xp>0)
 add('all','habit',1,'خطوات ثابتة','ذاكر في ٣ أيام مختلفة',days>=3)
 add('all','week',2,'أسبوع من التعلّم','اجمع ٧ أيام مذاكرة ولو متفرقة',days>=7)
 add('all','comeback',1,'المثابرة','صحّح ٥ أخطاء مختلفة',data.reduce((n,d)=>n+size(d.s.fixed),0)>=5,true)
 add('all','elite',3,'النخبة','احصل على بلاتيني في مادة وبلغ رتبة S',rank>=6&&items.some(x=>x.tier===3&&(x.date||x.ok)))
 return {items,data,xp,rank:ranks[rank],next:gates[rank+1],level:Atlas.score(['earned'],{earned:xp}).level,days,won:items.filter(x=>x.date).length}
}
function chime(){
 try{const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.045;g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.26);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.27);o.onended=()=>a.close()}catch{}
}
function assess(){
 const {items,level}=summary(),up=level>(account.lastLevel??level);account.lastLevel=level
 const fresh=items.filter(x=>x.ok&&!x.date)
 account.unlocked=Atlas.unlock(account.unlocked,fresh).dates
 if(fresh.length||up){if(!account.effectsOff&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('toast').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],fresh.some(x=>x.tier===3)?900:350);toast((up?'✦ '+say('المستوى ','Level ')+level+'　':'')+fresh.map(t=>'🏆 '+t.name).join(' · '));if(account.sound)chime()}
}
const dateText=t=>new Date(t).toLocaleString(account.en?'en-GB':'ar-SA-u-ca-gregory',{dateStyle:'short',timeStyle:'short'})
let lastInput=Date.now()
for(const event of ['keydown','pointerdown','scroll','touchstart'])addEventListener(event,()=>{lastInput=Date.now()},{passive:true})
setInterval(()=>{
 if(!S||document.hidden||!document.hasFocus()||Date.now()-lastInput>60000||!['lesson','flash','quick','quiz','smart','mistakes'].includes(place))return
 S.time+=5
 if(place==='lesson'){
 const c=[...document.querySelectorAll('.study')].find(x=>x.getBoundingClientRect().bottom>80)
 if(c)S.anchor=+c.id.slice(1)
 }
 save()
},5000)
const tierLabel=i=>tiers[i].split(' · ')[account.en?0:1]
const EN={'✓ تم الحفظ على هذا الجهاز':'✓ Saved on this device','هذه العبارة مضافة':'Excerpt already added','اختر مقتطفًا متصلًا من النص المستخرج':'Select a continuous quote from the slide','تعذّر حفظ المادة، تحقق من المساحة':'Check available space','تعذّر الحفظ. صدّر نسخة احتياطية.':'Unable to save. Export a backup.','جارٍ التحقق من الملف…':'Checking file…','تعذر الاستيراد. تأكد من الملف والمساحة المتاحة.':'Import failed. Check the file and available storage.','المادة موجودة بالفعل':'Course already exists','لا توجد أخطاء معلّقة':'No pending mistakes','لا يوجد إصدار سابق محفوظ بعد.':'No previous version saved yet.','اختر إجابة':'Choose an answer','خروج':'Exit','التالي ←':'Next','النتيجة':'Results','إخفاء الترجمة':'Hide translation','ترجمة النص الأصلي (قد تكشف الحل)':'Show original translation (may reveal the answer)','✓ خلّصته':'✓ Done','خلّصته':'Mark done','متابعة المذاكرة ×':'Resume studying ×','تُعالج الصفحات محليًا. راجع النص أمام السلايد وحدد الكلمة التي سيُطلب تذكّرها قبل اعتماد كل بطاقة.':'Pages are processed locally. Check the excerpt and choose the exact recall term before approval.','بطاقة عشوائية من كل محاضرة':'One random card from each lecture','اختبرني في هذه البطاقات':'Quiz me on these cards','غير مصنف':'Unclassified','صحّح خطأ سابقًا بلا تلميح':'Correct a previous mistake unaided','صحّح ٥ أخطاء مختلفة':'Correct five different mistakes','تدريب متنوّع':'Mixed practice','خصّص الاختبار':'Customize exam','بطاقات الحفظ':'Flashcards','تصفّح السلايدات':'Browse slides','→ المحاضرات':'Lectures','المحاضرة التالية ←':'Next lecture','العودة للرئيسية':'Back home','مراجعة سريعة':'Quick review','اختبار مخصص':'Custom exam','لوحة التحكم':'Dashboard','أخطائي':'Mistakes','اختبر نفسك':'Test yourself','عودة موفّقة':'Comeback','الرئيسية':'Home','المذاكرة':'Study','التدريب والاختبارات':'Practice','إنجازاتي':'Achievements','أخطائي':'Mistakes','إجابة صحيحة':'Correct','✓ إجابة صحيحة':'✓ Correct','راجع الإجابة':'Check the answer','العودة للسؤال':'Back to question','أول سؤال ناقص':'First unanswered','عدد الأسئلة':'Questions','تدريب':'Practice','محاكاة':'Exam','اختبرني':'Quiz me','→ الملخص':'Summary','→ الرئيسية':'Home','كل صفحات الملف الأصلي، بما فيها الرسوم والجداول':'All original pages, including diagrams and tables','انتقل مباشرة إلى بطاقة…':'Jump to card…','في الصح والخطأ، حدّد هل يتطابق المقتطفان. في التوصيل، استخدم كل خيار مرة واحدة لتحصل على نقطة المجموعة.':'For true or false, check whether excerpts match. In matching, use each option once.','ثبّت التطبيق':'Install app','الانطلاقة':'First answer','خطوات ثابتة':'Consistent practice','أسبوع من التعلّم':'Learning week','المثابرة':'Persistence','النخبة':'Elite','بلا أخطاء':'Perfect score','عودة موفّقة':'Comeback','من الغلاف للغلاف':'Cover to cover','أكمل أول بطاقة':'Complete the first card','أكمل كل بطاقات فصل':'Complete all cards in a chapter','أجب عن نفس النقطة في يومين مختلفين':'Recall the same fact on two different days','أكمل جميع بطاقات المادة':'Complete every card','أول إجابة صحيحة دون تلميح':'Answer correctly without a hint','ذاكر في ٣ أيام مختلفة':'Study on three days','اجمع ٧ أيام مذاكرة ولو متفرقة':'Study on seven days','احصل على بلاتيني في مادة وبلغ رتبة S':'Earn a course platinum and rank S',
'لوحتي':'Dashboard','المادة':'Study','التروفيات':'Trophies','الإعدادات':'Settings','لوحة المذاكرة':'Study dashboard','موادي':'My courses','دقائق نشطة':'Active minutes','دروس متقنة':'Mastered lessons','أيام نشطة':'Study days','استيراد مادة أو نسخة':'Import course or backup','إضافة PDF':'Add PDF','ابدأ بمادتك':'Get started','تابع المذاكرة':'Resume','راجع نقاط ضعفي':'Review weak points','تحتاج مراجعة':'Needs review','نقاط القوة':'Strengths','سجل الإنجازات':'Achievements','اختبار مخصص':'Custom quiz','المحاضرات':'Lectures','تدريب متنوّع':'Mixed practice','خصّص الاختبار':'Customize quiz','بطاقات الحفظ':'Flashcards','تصفّح السلايدات':'Browse slides','المحاضرة التالية ←':'Next lecture','العودة للرئيسية':'Home','→ المحاضرات':'Lectures','مراجعة سريعة':'Quick review','نقاط الضعف':'Weak points','لوحة التحكم':'Dashboard','تثبيت التطبيق':'Install app','تصدير نسخة احتياطية':'Export backup','استعادة نسخة':'Restore backup','تعطيل الصوت':'Mute sound','تشغيل الصوت':'Enable sound','التحقق من التحديثات':'Check for updates','تنزيل وتثبيت':'Download & install','استعادة الإصدار السابق':'Restore previous version','إغلاق ×':'Close ×','تكبير / تصغير':'Zoom','السابق':'Previous','التالي':'Next','التالي ←':'Next','خروج':'Exit','النتيجة':'Results','مراجعة الإجابات':'Review answers','إنهاء وتصحيح الاختبار':'Submit & grade','ابدأ الاختبار':'Start quiz','تحديد الكل':'Select all','إلغاء الكل':'Clear selection','متنوّع':'Mixed','اختر المصطلح':'Choose term','اختر الوصف':'Choose description','توصيل':'Match','صح أو خطأ للمطابقة':'True or false','أكمل العبارة':'Fill in the blank','خلّصته':'Done','✓ خلّصته':'✓ Done','تخطَّ':'Skip','خريطة الأسئلة':'Question map','تدريب · بعد كل إجابة':'Practice · immediate feedback','محاكاة · بعد التسليم':'Exam · grade at the end','نوع السؤال':'Question type','التصحيح':'Grading','كشف الترجمة (قد توضح الحل)':'Show translation','ترجمة النص الأصلي (قد تكشف الحل)':'Show translation (may reveal answer)','إخفاء الترجمة':'Hide translation','تحقّق':'Check','متابعة المذاكرة ×':'Resume ×','متابعة المذاكرة':'Resume','أعد الجولة':'Retry','نتيجة الجولة':'Results','تدرّب على أخطائك':'Retry mistakes','راجع إجاباتك':'Review your answers','اعتماد البطاقة':'Approve card','حفظ المادة دون إنترنت':'Save offline','إضافة مادة من PDF':'Create course from PDF','طابقت النص والترجمة مع السلايد':'I checked the excerpt and translation against the slide','مقفل':'Locked','تروفي سرّي':'Secret trophy','الحساب العام':'Account','تثبيت المعلومة':'Retention','البداية':'First step','إتقان المادة':'Mastery','فصل كامل':'Chapter complete','كشف التفاصيل':'Reveal','اكشف التفاصيل':'Reveal','ارجع للبطاقة':'View card'
}
function localize(){nav();showHelp();
 if(!account.en)return
 document.documentElement.lang='en';document.documentElement.dir='ltr'
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(w.nextNode()){
  const n=w.currentNode
  if(n.parentElement.closest('.ar,.en,script,textarea'))continue
  const s=n.nodeValue.trim()
  if(Object.hasOwn(EN,s))n.nodeValue=EN[s]
  else if(s.startsWith('أتم اختبارًا كامل الدرجة'))n.nodeValue='Score 100% without hints on at least '+s.match(/\d+/)[0]+' questions'
  else if(s.includes('إجابة صحيحة')&&s.includes(' من '))n.nodeValue=s.replace(' من ',' of ').replace('إجابة صحيحة','correct')
  else if(s.includes('السؤال ')&&n.parentElement.tagName==='SUMMARY')n.nodeValue=s.replace('السؤال','Question').split(' · ').map(x=>EN[x]||x).join(' · ')
  else if(/^(درّبني|محاكاة|السلايد الأصلي|نتائج الاختبارات|السؤال) /.test(s))n.nodeValue=s.replace('درّبني','Practice').replace('محاكاة','Exam').replace('السلايد الأصلي · ص','Slide').replace('نتائج الاختبارات','Results').replace('السؤال','Question').replace(' من ',' of ')
 }
}
