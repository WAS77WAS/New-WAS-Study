const say=(ar,en)=>account.en?en:ar
const safe=x=>esc(String(x??'')).replaceAll('"','&quot;').replaceAll("'","&#39;")
const action=(ar,en,f,s='')=>btn(say(ar,en),f,s)
function themeLabel(){
 const light=document.documentElement.dataset.theme==='light'
 $('theme').textContent=light?'☾':'☼'
 $('theme').setAttribute('aria-label',say('المظهر','Theme'))
 $('theme').title=light?say('الوضع الداكن','Dark mode'):say('الوضع الفاتح','Light mode')
}
function changeTheme(){
 const theme=document.documentElement.dataset.theme==='light'?'dark':'light'
 appearance.set(theme);themeLabel()
 try{localStorage.nawaTheme=theme}catch{toast(say('تعذّر حفظ المظهر','Could not save theme'))}
}
function nav(){
 themeLabel()
 for(const e of document.querySelectorAll('[data-route]')){
 const active=({smart:'quiz',edit:'library',flash:'lesson',quick:'lesson',setup:'quiz'})[place]||place
 if(e.dataset.route===active)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')
 }
}
const trophyIcon='<svg width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M10 5H30V14C30 30 10 30 10 14Z" fill="currentColor" fill-opacity=".15"/><path d="M10 9H4Q4 21 13 20M30 9H36Q36 21 27 20M20 26V33M11 35H29"/><path d="M20 9L22 13L26 14L23 17L24 21L20 19L16 21L17 17L14 14L18 13Z" stroke="none" fill="currentColor"/></svg>'
function trophyProgress(t){
 if(t.date)return 100
 if(t.hidden)return 0
 const [id,code]=t.key.split(':'),p=library.find(p=>p.id===id)
 if(!p){const x=summary();return Math.min(100,Math.floor(100*({habit:x.days/3,week:x.days/7,elite:Math.min(x.xp/1600,1)*.5+(x.items.some(v=>v.scope!=='all'&&v.tier===3&&v.date)?.5:0)})[code]||0))}
 const d=metrics(p)
 if(code==='master')return platinum(d).progress
 return Math.min(99,Math.floor(100*({chapter:Math.max(...d.lessons.map(x=>x.done/Math.max(1,x.total))),finish:d.percent/100,master:(d.done+d.mastered)/(d.pack.cards.length+d.pack.cards.filter(c=>c.rows.some(r=>r[1]!=='-')).length),clean:Math.max(0,...d.s.history.filter(h=>!h.assisted&&h.total>=Math.min(10,p.cards.length)).map(h=>h.percent/100)),review:Math.max(0,...Object.values(d.s.skills).map(v=>v.wins/2))})[code]||0))
}
function trophies(){
 resetRoute('trophies');const {items,won}=summary()
 page('<section><small>WAS STUDY TROPHIES</small><h1>'+say('إنجازاتي','Achievements')+'</h1><strong dir="ltr">'+won+' / '+items.length+'　'+Math.floor(won*100/items.length)+'%</strong>'+bar(won,items.length)+'</section>'+['all',...library.map(p=>p.id)].map(scope=>'<h2>'+(scope==='all'?say('الحساب العام','Account'):esc(library.find(p=>p.id===scope).name))+'</h2><div class="grid">'+items.filter(t=>t.scope===scope).map(t=>{
 const secret=t.hidden&&!t.date,n=trophyProgress(t)
 return '<section class="medal tier'+t.tier+(t.date?'':' locked')+'"><div class="row between"><small>'+tierLabel(t.tier)+'</small>'+['✦','◆','★','♛'][t.tier]+trophyIcon+'</div><h3>'+(secret?say('تروفي سرّي','Secret trophy'):t.name)+'</h3><p>'+(secret?'•••':t.goal)+'</p>'+(secret?'':bar(n,100))+'<div class="muted">'+(t.date?'✓ '+dateText(t.date):say('مقفل','Locked')+(secret?'':' · '+n+'%'))+'</div></section>'}).join('')+'</div>').join(''))
}
function dashboard(){
 if(window.wasReady&&newest&&newest.version!==VERSION)setTimeout(()=>{if(pulseIdle())checkUpdates()},300)
 resetRoute();const {items,data,xp,rank,level,days,won}=summary(),d=data.find(x=>x.pack===course)
 const stat=(a,b)=>'<div><strong dir="ltr">'+a+'</strong><span>'+b+'</span></div>'
 const restore=action('استيراد مادة أو نسخة','Import course or backup','pickPack()','primary')
 const prior=action('نقل تقدّمي السابق','Recover progress','recovery()')
 let h='<section class="banner"><div><small dir="ltr">NAWA　/　'+say('مساحة التعلّم','LEARNING SPACE')+'</small><h1>'+(d?say('أهلًا بعودتك','Welcome back'):say('مرحبًا بك في نواة','Welcome to Nawa'))+'</h1><p>'+(d?esc(course.name)+' · <bdi>'+L[S.last].e+'</bdi>':say('اجمع موادك، وراجع أخطاءك، وتابع تقدّمك من مكان واحد.','Study your courses, review mistakes and track progress in one place.'))+'</p>'+(d?action('أكمل مذاكرتك','Resume studying','lesson(S.last,S.anchor??-1)','primary')+action('منشئ الاختبارات','Smart Exam Builder','smartBuilder()','primary')+(S.smart?action('متابعة النموذج','Resume form','showSmart()'):'')+(S.session?action('تابع الاختبار','Resume quiz','restoreQuiz()'):action('راجع نقاط ضعفي','Review weak points','weakQuiz()')):restore+prior)+'</div><img src="atlas.svg" alt=""></section>'
 h+='<div class="metrics"><div class="level"><b class="rank">'+rank+'</b><div class="grow"><b>'+say('المستوى ','Level ')+level+'</b>'+bar(xp%100,100)+'<span dir="ltr">'+xp+' / '+level*100+' XP</span></div></div>'+stat(won+'/'+items.length,say('الإنجازات','Achievements'))+stat(days,say('أيام نشطة','Active days'))+stat(Math.floor(data.reduce((n,d)=>n+d.s.time,0)/60),say('دقائق نشطة','Active minutes'))+stat(data.reduce((n,d)=>n+d.mastered,0),say('بطاقات متقنة','Mastered cards'))+'</div>'
 h+='<div class="tools"><h2>'+say('موادي','My courses')+'</h2>'+action('＋ إضافة PDF','＋ Add PDF','smartImport()')+(d?action('إدارة المواد','Manage courses','courses()'):'')+'</div>'
 if(d)h+=action('اختبار سريع','Build exam','smartBuilder()','primary')
 h+=courseGrid(data,false)+rewardBoard(items,data,d)
 if(!d)h+='<section><h3>'+say('لديك مادة في الموقع القديم؟','Studied on the previous site?')+'</h3><p class="muted">'+say('اختر «نقل تقدّمي السابق» لاستعادة البطاقات والأخطاء من ملفك. تبقى بياناتك في هذا المتصفح.','Recover cards and mistakes from your previous export. Your data stays in this browser.')+'</p></section>'
 if(d){
 const weak=d.lessons.map((x,i)=>({...x,i})).sort((a,b)=>b.weak-a.weak)
 h+='<section><div class="row between"><h2>'+say('تقدّمي','My progress')+'</h2>'+action('خطتي الدراسية','Study plan','plan()')+'</div><p>'+say('الإتقان يحتاج إجابتين صحيحتين متتاليتين دون تلميح وإجابة صحيحة في يومين مختلفين لكل نقطة.','Mastery requires two consecutive unaided correct answers and correct recall on two different days per point.')+'</p>'
 h+='<div class="tools"><h3>'+say('تحتاج مراجعة','Needs review')+'</h3>'+(weak.filter(x=>x.weak).map(x=>btn(esc(x.name)+' · '+x.weak,'lesson('+x.i+')')).join('')||'—')+'</div><div class="tools"><h3>'+say('نقاط القوة','Strengths')+'</h3>'+(weak.filter(x=>x.attempts>=3&&x.good/x.attempts>=.8&&!x.weak).map(x=>btn(esc(x.name)+' · '+Math.round(100*x.good/x.attempts)+'%','lesson('+x.i+')')).join('')||'—')+'</div>'
 const log=S.history,sum=(arr,k)=>arr.reduce((a,x)=>a+Number(x[k]),0),n=sum(log,'total')
 h+='<details><summary>'+say('نتائج الاختبارات','Quiz history')+' · '+log.length+'</summary><p>'+say('الإجابات في الجولات المكتملة','Completed quiz answers')+' · '+n+'　'+(n?Math.round(100*sum(log,'score')/n)+'%':'—')+'</p>'+[1,7,30].map(days=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()+1-days);return '<p>'+say('آخر ','Last ')+days+say(' يوم · إجابات ',' days · answers ')+sum(log.filter(x=>x.date>=date),'total')+'</p>'}).join('')+log.map(x=>'<p>'+safe(x.kind||'')+' · '+dateText(x.date)+' · '+Number(x.score)+' / '+Number(x.total)+' · '+Number(x.percent)+'%</p>').join('')+'</details></section>'
 }
 if(won)h+='<section><h2>'+say('سجل الإنجازات','Achievement history')+'</h2>'+items.filter(t=>t.date).sort((a,b)=>b.date-a.date).map(t=>'<p>'+t.name+' · '+dateText(t.date)+'</p>').join('')+'</section>'
 page(h)
}
function courseGrid(data,manage){
 return '<div class="grid">'+data.map((d,i)=>{
 const p=d.pack,s=d.s
 if(!manage&&s.archived)return ''
 const title=[s.year,s.semester].filter(Boolean).map(safe).join(' / ')
 const card=btn('<small dir="ltr">'+title+'　'+d.percent+'% · '+d.xp+' XP</small><h3>'+esc(p.name)+'</h3>'+bar(d.done,p.cards.length)+'<span><bdi dir="ltr">'+d.done+' / '+p.cards.length+'</bdi>'+say(' بطاقة · ',' cards · ')+'<bdi dir="ltr">'+d.chapters+' / '+d.lessons.length+'</bdi>'+say(' محاضرة',' lectures')+'</span>','openCourse('+i+')','card')
 if(!manage)return card
 return '<section>'+card+'<p>'+say('المتبقي ','Remaining ')+(d.lessons.length-d.chapters)+'</p><div class="tools">'+action('تنظيم','Organize','organize('+i+')')+btn(s.archived?say('إلغاء الأرشفة','Unarchive'):say('أرشفة','Archive'),'archiveCourse('+i+')')+action('تصدير','Export','single('+i+')')+'</div></section>'
 }).join('')+'</div>'
}
function courses(){resetRoute('library');page('<h1>'+say('موادي','My courses')+'</h1><div class="tools">'+action('إضافة مادة','Add course','smartImport()','primary')+action('استيراد مادة أو نسخة','Import course or backup','pickPack()')+action('نقل تقدّمي السابق','Recover progress','recovery()')+'</div>'+courseGrid(library.map(metrics),true))}
function organize(i){
 const s=stateFor(library[i])
 const year=prompt(say('السنة الدراسية','Academic year'),s.year||'');if(year===null)return
 const semester=prompt(say('الفصل الدراسي','Semester'),s.semester||'');if(semester===null)return
 Object.assign(s,{year,semester});save();courses()
}
function archiveCourse(i){const s=stateFor(library[i]);s.archived=!s.archived;save();courses()}
function single(i){const p=library[i];download('Nawa-'+p.id+'.was',{schema:1,library:[p],account:{...account,current:p.id,progress:{[p.id]:stateFor(p)},unlocked:Object.fromEntries(Object.entries(account.unlocked).filter(([k])=>k.startsWith(p.id+':')))}})}
function recovery(){
 resetRoute('library')
 page('<h1>'+say('استعادة دراستك','Recover your study data')+'</h1><section><p>'+say('١. في المتصفح الذي ذاكرت عليه، افتح موقعك القديم واختر «تصدير المادة وتقدّمي».','1. Open the previous site in your original browser and export your progress.')+'</p><p>'+say('٢. اختر ملف My-Study.was هنا. ملف المادة وحده لا يتضمن تقدّمك.','2. Select My-Study.was here. A course-only file has no progress.')+'</p><p>'+say('٣. راجع البطاقات والأخطاء. لا تُنشأ درجات أو نقاط بديلة.','3. Check your completed cards and mistakes. No scores or XP are invented.')+'</p><div class="tools">'+action('اختيار نسخة سابقة','Choose backup','pickPack()','primary')+'</div></section>',true)
}
function training(){
 resetRoute('setup')
 const methods=[
 ['اختبار مخصص','Custom quiz','setup()','اختر المحاضرات ونوع الأسئلة ووقت التصحيح.','Choose lectures, question types and grading.'],
 ['الاستعداد للنهائي','Final exam','finalExam()','محاكاة تغطي كل المحاضرات، مع التصحيح عند التسليم.','Cover all lectures and grade at the end.'],
 ['مراجعة سريعة','Quick review','quick()','بطاقة عشوائية من كل محاضرة.','One random card per lecture.'],
 ['الحفظ النشط','Active recall','flash(S.last,0)','استرجع الإجابة ثم اكشف تفاصيل البطاقة.','Recall, then reveal each card.'],
 ['التكرار المتباعد','Spaced review','spaced()','راجع ما أجبت عنه سابقًا بعد يوم، ثم بعد سبعة أيام عند الإتقان.','Review after one day, then after seven days once mastered.'],
 ['نقاط الضعف','Weak points','weakQuiz()','تدرّب على الأخطاء السابقة بدءًا بالأكثر تكرارًا.','Start with recurring mistakes.'],
 ['الزبدة للاختبار','Key terms','terms()','المصطلحات ونصوصها الأصلية من المحاضرة الأخيرة.','Terms and excerpts from your last lecture.'],
 ['مراجعة شاملة','Full review','lesson(S.last)','راجع كل بطاقات المحاضرة وافتح السلايدات الأصلية.','Review the full lecture with slide references.']]
 page('<h1>'+say('التدريب والاختبارات','Practice and exams')+'</h1><div class="tools">'+action('منشئ الاختبارات','Smart Exam Builder','smartBuilder()','primary')+(S.smart?action('متابعة النموذج','Resume form','showSmart()'):'')+(S.session?action('تابع الاختبار','Resume quiz','restoreQuiz()','primary'):'')+action('مساعد نواة','Nawa assistant','assistantMenu()')+'</div><div class="grid">'+methods.map(([ar,en,f,a,b])=>btn('<h3>'+say(ar,en)+'</h3><p class="muted">'+say(a,b)+'</p>',f,'card')).join('')+'</div>')
}
function spaced(){
 const due=original.filter(q=>{const b=S.skills[q.row];return b&&(!b.day||Date.parse(today())-Date.parse(b.day)>=(b.wins>=2&&b.streak>=2?7:1)*86400000)})
 if(!due.length)return toast(say('لا توجد مراجعات مستحقة اليوم','No reviews due today'))
 run(mix(due).slice(0,20))
}
function terms(){
 resetRoute('quick')
 page(lectureDigest(S.last)+'<h1>'+say('الزبدة للاختبار','Key terms')+'</h1>'+original.filter(q=>q.c.l.i===S.last).map(q=>'<section>'+english(q.word,'term')+evidence(q)+'</section>').join(''),true)
}
function assistantMenu(){
 page('<h1>'+say('مساعد نواة','Nawa assistant')+'</h1><p>'+say('اختصارات محلية للنصوص المعتمدة فقط. لا يولّد شروحات جديدة.','Local shortcuts to approved material. No generated explanations.')+'</p><section class="tools">'+action('أكمل مذاكرتك','Resume','lesson(S.last,S.anchor??-1)')+action('اختبرني في المحاضرة','Quiz this lecture','lessonQuiz(S.last)')+action('راجع أخطائي','My mistakes','mistakes()')+action('أعطني الزبدة','Key terms','terms()')+action('درّبني على نقاط ضعفي','Review weak points','weakQuiz()')+'</section>')
}
function plan(){
 resetRoute('library')
 page('<h1>'+say('خطتي الدراسية','Study plan')+'</h1><section><label>'+say('تاريخ الاختبار','Exam date')+'<input type="date" min="'+today()+'" id="datePlan" value="'+safe(S.plan?.date)+'"></label><label>'+say('دقائق الدراسة اليومية','Daily minutes')+'<input type="number" id="minutes" min="1" max="1440" value="'+safe(S.plan?.minutes||45)+'"></label>'+action('توزيع من اليوم','Schedule from today','schedulePlan()','primary')+'</section><div id="schedule"></div>',true)
 if(S.plan)schedulePlan()
}
function schedulePlan(){
 const date=$('datePlan').value,minutes=+$('minutes').value,days=(Date.parse(date)-Date.parse(today()))/86400000
 if(!(days>=0&&days<=3660&&minutes>=1&&minutes<=1440))return toast(say('راجع التاريخ والوقت','Check date and time'))
 S.plan={date,minutes};save()
 const queue=metrics(course).lessons.map((x,i)=>({...x,i})).filter(x=>x.weak||x.mastered<x.total).sort((a,b)=>b.weak-a.weak)
 const span=Math.max(1,days),schedule={}
 queue.forEach((l,i)=>{const d=new Date(Date.parse(today())+86400000*Math.floor(i*span/Math.max(1,queue.length)));(schedule[d.toISOString().slice(0,10)]??=[]).push(l)})
 $('schedule').innerHTML=Object.entries(schedule).map(([day,lessons])=>'<section><h3>'+day+'</h3><p>'+say('دقائق لكل محاضرة ','Minutes per lecture ')+(minutes/lessons.length).toFixed(1)+'</p><div class="tools">'+lessons.map(l=>btn(safe(l.name)+(l.weak?' ↻':''),'lesson('+l.i+')')).join('')+'</div></section>').join('')||say('لا توجد مهام متبقية','No work left')
}
function checkpoint(){
 if(place!=='quiz'||!round||round.finished||!S)return
 S.session={chapter,exam,k,round:round.map(({q,order,other,...r})=>({...r,id:q.id,order:order.map(p=>q.peers.indexOf(p)),other:other===q?-1:other?q.peers.indexOf(other):null}))}
 save()
}
function restoreQuiz(){
 const x=S.session;if(!x)return
 try{
 const restored=x.round.map(({id,order,other,...r})=>{const q=Q[id];if(!q||!Array.isArray(r.opts)||!r.opts.every(w=>typeof w==='string'))throw Error()
 return {...r,q,order:order.map(i=>q.peers[i]),other:other===-1?q:other==null?undefined:q.peers[other]}})
 if(!restored[x.k])throw Error()
 lesson(S.last,S.anchor??-1);capture();place='quiz';chapter=x.chapter;exam=x.exam;round=restored;list=round.map(r=>r.q);miss=[];go(x.k)
 }catch{toast(say('تعذر فتح الجولة المحفوظة','Unable to restore the quiz'))}
}
function markPosition(){
 if(place==='lesson'&&S){
 const c=[...document.querySelectorAll('.study')].find(e=>e.getBoundingClientRect().bottom>60)
 if(c)S.anchor=Number(c.id.slice(1))
 save()
 }
}
addEventListener('pagehide',()=>{markPosition();checkpoint()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){markPosition();checkpoint()}})
async function diagnostics(){
 const status={events:health.report(),version:VERSION,courses:library.length,invalid:0,storage:persist,offline:false,importFailed:!!account.importFailed}
 try{
 const s=await getVersion();status.offline=!!s.active&&await (await caches.open(metaKey+s.active)).match(baseURL+'checked')!==undefined
 const storage=await navigator.storage.estimate();status.freeMB=Math.floor((storage.quota-storage.usage)/1048576)
 }catch{}
 const current=course
 for(const p of library)try{validate(p);if(!account.progress[p.id]||!Number.isFinite(metrics(p).xp))throw Error()}catch{status.invalid++}
 if(current)build(current)
 status.updateAvailable=!!newest&&newest.version!==VERSION
 status.achievements=Object.values(account.unlocked).every(Number.isFinite)
 $('diagnosis').textContent=JSON.stringify(status,null,2)
}
function help(){
 account.helpOff=!account.helpOff;save();showHelp()
}
function showHelp(){
 const el=$('help');if(!el)return
 const message=({dash:['استورد نسخة سابقة أو تابع آخر بطاقة. تقدّمك محفوظ في هذا المتصفح.','Import a backup or resume your last card. Data stays in this browser.'],settings:['صدّر نسخة قبل تغيير الجهاز. استعادة الإصدار تغيّر الواجهة فقط.','Export before changing devices. Rollback affects only the app.'],lesson:['إكمال البطاقة يسجّل القراءة. التدريب دون تلميح يرفع الإتقان.','Marking a card tracks reading. Unassisted practice builds mastery.'],quiz:['التلميح يساعدك في الفهم ويوقف نقاط هذا السؤال.','Hints disable XP for this question.'],library:['الأرشفة تخفي المادة من القائمة الرئيسية وتبقي بياناتها.','Archiving hides courses without deleting their data.'],edit:['استيراد الملفات يستخدم مساحة محلية. راجع النص والترجمة قبل اعتماد البطاقة.','Files use local storage. Verify text and translation before saving.']})[place]
 el.innerHTML=message?(!account.helpOff?'<p>'+say(...message)+'</p>':'')+btn(account.helpOff?say('إظهار الشرح','Show help'):say('إخفاء الشرح','Hide help'),'help()'):''
}
Object.assign(EN,{'جارٍ التحقق…':'Checking…','أحدث إصدار · جاهز دون إنترنت':'Up to date · Ready offline','تحديث متاح للتثبيت من الإعدادات':'Update available in Settings','تعذّر الاتصال. سيُستأنف من آخر ملف سليم عند الاتصال.':'Offline. Verified files are retained for retry.','لا يوجد إصدار سابق محفوظ بعد.':'No previous version saved yet.','لم يجتز الملف التحقق. احتفظنا بالإصدار الحالي.':'Integrity check failed. Current version retained.','جاهز. ثبّت من الإعدادات عند الانتهاء.':'Ready. Install from Settings when finished.','بطاقة عشوائية من كل محاضرة':'One random card per lecture','اختبرني في هذه البطاقات':'Quiz these cards','ما عندك أخطاء مسجلة.':'No mistakes yet.','اختبر نفسك':'Start a quiz','تُعالج الصفحات محليًا. راجع النص أمام السلايد وحدد الكلمة التي سيُطلب تذكّرها قبل اعتماد كل بطاقة.':'Pages are processed locally. Compare the excerpt with the slide and select an answer before approval.'})
Object.assign(EN,{'خفّض السطوع':'Dim slide','السطوع الأصلي':'Original brightness','انتقل إلى':'Go to','صحّح ٥ أخطاء مختلفة':'Correct five different mistakes','صحّح خطأ سابقًا بلا تلميح':'Correct a mistake without a hint','أكمل المادة وأتقن أسئلة كل بطاقة قابلة للاختبار':'Finish all cards and master every testable card','☆ علّم للمراجعة':'☆ Flag','★ معلّم للمراجعة':'★ Flagged','ما لقينا نتيجة. جرّب كلمة أقصر.':'No results. Try a shorter search.'})
