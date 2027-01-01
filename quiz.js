const $=id=>document.getElementById(id),L=[],A=[],Q=[],mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

const esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let rows,original,groups,course,pages,S,persist=true,types
function build(pack){
 course=pack;pages=pack.pages
 const {titles,cards:sourceData}=pack
 L.length=A.length=Q.length=0
titles.forEach(([e,a,d],i)=>L.push({e:esc(e),a:esc(a),d:esc(d),i,c:[]}))
for(const item of sourceData){
 const l=L[item.l-1],c={...item,e:esc(item.e),a:esc(item.a),l,id:A.length}
 A.push(c);l.c.push(c)
 for(const [v,key,a] of c.rows){
  if(key==='-')continue
  let n=v.toLowerCase().indexOf(key.toLowerCase()),word=v.slice(n,n+key.length)
  if(n<0)throw Error(v)
  Q.push({v,a,c,word,e:v.slice(0,n)+' ______ '+v.slice(n+key.length),id:Q.length})
 }
}
rows=A.flatMap(c=>c.rows.map(([v,key,a])=>({v,key,a,c})))
original=Q.slice(),types=['أكمل العبارة','اختر المصطلح','اختر الوصف','صح أو خطأ للمطابقة','توصيل']
let index=0
rows.forEach((row,pos)=>{
 if(row.key==='-')return
 const q=original[index++]
 q.type=0;q.row=pos;q.ids=[pos]
})
// Each entry selects two literal excerpts from a single source row.
// A final marker truncates an excerpt before unrelated text.
groups=[]
function group(spec){
 const pairs=spec.split('|').map(entry=>{
   let [id,term,start,end]=entry.split('~'),r=rows[+id],v=r.v
   let n=start?v.indexOf(start):v.indexOf(term)+term.length
   let m=end?v.indexOf(end,n+1):v.length
   if(!v.includes(term)||n<0||m<=n)throw Error(entry)
   const desc=v.slice(n,m).replace(/^[\s:>–,()]+/,'').replace(/[ (]+$/,'').replace(/\)$/,'')
   if(!desc||!v.includes(desc))throw Error(entry)
   return {...r,row:+id,term,desc}
 })
 groups.push(pairs)
}
 for(const spec of pack.groups)group(spec)
function register(p,type,peers){
 Q.push({...p,id:Q.length,type,peers,ids:type===4?[...new Set(peers.map(x=>x.row))]:[p.row]})
}
for(const g of groups){
 for(const p of g)for(const t of [1,2,3])register(p,t,g)
 register(g[0],4,g)
}

}
const chapterFile=i=>course.files[i]
const byCard=c=>Q.filter(q=>q.c===c&&q.ids.every(id=>rows[id].c===c)),cardBack=id=>lesson(A[id].l.i,id)
function toggleLight(b){
 const full=document.documentElement.classList.toggle('original')
 b.textContent=full?'خفّض السطوع':'السطوع الأصلي'
}
function viewer(i,n){
 const f=chapterFile(i),total=pages[f],modal=$('viewer')
 n=Math.max(1,Math.min(total,n))
 modal.innerHTML='<div class="row between">'+btn('إغلاق ×','document.getElementById(&quot;viewer&quot;).close()')+'<b>'+say('صفحة ','Page ')+n+say(' من ',' of ')+total+'</b>'+btn(document.documentElement?.classList.contains('original')?'خفّض السطوع':'السطوع الأصلي','toggleLight(this)')+btn('تكبير / تصغير','document.getElementById(&quot;sheet&quot;).classList.toggle(&quot;zoom&quot;)')+'</div><div id="sheet"><img src="'+course.images[f+'-'+n]+'" alt="شريحة '+n+'" onclick="this.parentElement.classList.toggle(&quot;zoom&quot;)"></div><div class="row between">'+(n>1?btn('السابق','viewer('+i+','+(n-1)+')'):'<span></span>')+'<label>انتقل إلى <select onchange="viewer('+i+',+this.value)">'+Array.from({length:total},(_,j)=>'<option '+(j+1===n?'selected':'')+'>'+(j+1)+'</option>').join('')+'</select></label>'+(n<total?btn('التالي','viewer('+i+','+(n+1)+')','primary'):'<span></span>')+'</div>'
 if(!modal.open)modal.showModal();localize()
 modal.onkeydown=e=>{if(e.target.tagName==='SELECT')return;if(e.key==='ArrowLeft'&&n<total)viewer(i,n+1);if(e.key==='ArrowRight'&&n>1)viewer(i,n-1)}
}
const btn=(t,f,s='')=>'<button class="'+s+'" onclick="'+f+'">'+t+'</button>',pair=(e,a,x='',show=true)=>'<div class="en '+x+'">'+e+'</div>'+(show?'<div class="ar">'+a+'</div>':''),bar=(n,m)=>'<div class="bar"><div style="width:'+100*n/m+'%"></div></div>',count=l=>l.c.filter(c=>S.done[c.id]).length,qs=i=>Q.filter(q=>q.c.l.i===i)
function page(h,focus=false){
 save()
 $('app').innerHTML=(focus?'<div class="focus">':'<div>')+h+'</div><div class="foot"><div id="help"></div><p>'+(persist?say('تقدّمك محفوظ في هذا المتصفح','Progress saved in this browser'):say('التخزين غير متاح','Storage unavailable'))+'</p><div dir="ltr">Nawa | نواة · Smart Learning Platform<br>Developed by WAS77WAS · v'+VERSION+'</div></div>'
 scrollTo(0,0);localize()
}
function home(){
 resetRoute('lesson')
 const i=S.last||0
 page('<div class="row between"><h1>'+esc(course.name)+'</h1>'+btn('لوحة التحكم','dashboard()')+'</div><section><div class="row">'+btn('تابع المذاكرة','lesson('+i+','+(S.anchor??-1)+')','primary')+btn('مراجعة سريعة','quick()')+btn('اختبار مخصص','setup()')+btn('محاكاة · '+L.reduce((n,l)=>n+Math.min(3,available(l.i,-1).length),0),'finalExam()')+btn('نقاط الضعف','weakQuiz()')+'</div></section><div class="tools"><h2>المحاضرات</h2><input type="search" placeholder="بحث / Search" oninput="cards(this.value)"></div><div id="grid" class="grid"></div>');cards('')
}
function cards(v){v=v.toLowerCase().trim();$('grid').innerHTML=L.map(l=>{let m=l.c.filter(c=>[c.e,c.a,...c.rows.flat()].join(' ').toLowerCase().includes(v)),all=(l.e+l.a+' '+(l.i+1)).toLowerCase().includes(v);if(!all&&!m.length)return '';return btn('<div class="row between" dir="ltr"><b class="chip">LECTURE '+String(l.i+1).padStart(2,'0')+'</b><span>↗</span></div><h3 dir="ltr">'+l.e+'</h3><span dir="rtl">'+l.a+'</span><div style="margin-top:auto">'+bar(count(l),l.c.length)+'<div class="muted" dir="auto">'+count(l)+say(' من ',' of ')+l.c.length+say(' بطاقة · ',' cards · ')+(S.best[l.i]!=null?say('أفضل نتيجة ','Best ')+S.best[l.i]+'%':available(l.i,-1).length+say(' عبارة للتدريب',' prompts'))+'</div></div>'+(!all?'<small>'+m[0].e+'</small>':''),'lesson('+l.i+','+(v&&m.length?(m.find(c=>c.e.toLowerCase()===v||c.a===v)||m[0]).id:-1)+')','card')}).join('')||'ما لقينا نتيجة. جرّب كلمة أقصر.'}

const source=c=>btn(say('السلايد الأصلي · ص ','Original slide · p. ')+c.p,'viewer('+c.l.i+','+c.p+')','slidebutton')
function cardInfo(c){if(c.review)return reviewSources(c);return '<div class="facts">'+c.rows.map(([v,k,a],i)=>'<div class="fact"><b>'+(i+1)+'</b><div>'+pair(esc(v),esc(a))+'</div></div>').join('')+'</div>'+source(c)+sourceDetails(c)}
function cardRound(c){
 const pool=byCard(c)
 return original.filter(q=>q.c===c).map(q=>mix(pool.filter(x=>x.row===q.row&&x.type!==4))[0]||q)
}
function block(c){
 const n=original.filter(q=>q.c===c).length
 return '<section class="study" id="c'+c.id+'"><small dir="ltr">LECTURE '+(c.l.i+1)+' · PDF '+c.p+'</small>'+pair(c.e,c.a,'term')+cardInfo(c)+'<div class="tools">'+btn(S.done[c.id]?'✓ خلّصته':'خلّصته','mark('+c.id+',this)',S.done[c.id]?'primary':'')+(n?btn('درّبني · '+n,'run(cardRound(A['+c.id+']))','primary'):'')+'</div></section>'
}
function quick(){resetRoute('quick');const a=L.map(l=>mix(l.c.filter(c=>byCard(c).length))[0]).filter(Boolean);if(!a.length)return toast(say('النص غير كافٍ','Insufficient source text'));page(btn('→ الرئيسية','home()')+'<h1>مراجعة سريعة</h1><p>بطاقة عشوائية من كل محاضرة</p>'+btn('اختبرني في هذه البطاقات','run(['+a.map(c=>mix(byCard(c))[0].id)+'].map(id=>Q[id]))','primary')+a.map(block).join(''),true)}

function lesson(i,id=-1){resetRoute('lesson');if(i!==S.last)S.anchor=null;S.last=i;let l=L[i];page('<div class="row between">'+btn('→ المحاضرات','home()')+'<small dir="ltr">PDF '+l.d+'</small></div><section>'+pair(l.e,l.a,'term')+'<div class="tools">'+btn('تدريب متنوّع','lessonQuiz('+i+')','primary')+btn('خصّص الاختبار','setup('+i+')')+(l.c.length?btn('بطاقات الحفظ','flash('+i+',0)'):'')+btn('تصفّح السلايدات','viewer('+i+','+parseInt(l.d.split('•')[1])+')','slidebutton')+'</div></section>'+''+'<details class="source"><summary>كل صفحات الملف الأصلي، بما فيها الرسوم والجداول</summary><div class="tools">'+Array.from({length:pages[chapterFile(i)]},(_,n)=>btn(n+1,'viewer('+i+','+(n+1)+')')).join('')+'</div></details><select class="jump" aria-label="انتقل لبطاقة" onchange="if(this.value)document.getElementById(this.value).scrollIntoView()"><option value="">انتقل مباشرة إلى بطاقة…</option>'+l.c.map(c=>'<option value="c'+c.id+'">'+c.e+' · '+c.a+'</option>').join('')+'</select>'+l.c.map(block).join('')+btn(i<L.length-1?'المحاضرة التالية ←':'العودة للرئيسية',i<L.length-1?'lesson('+(i+1)+')':'home()','primary'),true);if(id>=0&&$('c'+id)){$('c'+id).scrollIntoView();S.anchor=id;save()}}
function mark(id,b){if(S.done[id])delete S.done[id];else S.done[id]=1;b.textContent=S.done[id]?say('✓ خلّصته','✓ Done'):say('خلّصته','Done');b.classList.toggle('primary',!!S.done[id]);assess();save()}
function flash(i,j){resetRoute('flash');S.last=i;S.anchor=L[i].c[j].id;let l=L[i],c=l.c[j];page(btn('→ الملخص','lesson('+i+')')+bar(j+1,l.c.length)+'<section class="flash">'+(j+1)+' / '+l.c.length+'<div class="en term">'+c.e+'</div><br>'+btn('اكشف التفاصيل','this.nextElementSibling.hidden=false;this.hidden=true')+'<div hidden><div class="ar">'+c.a+'</div>'+cardInfo(c)+'</div></section><div class="row between">'+(j?btn('السابق','flash('+i+','+(j-1)+')'):'')+btn(S.done[c.id]?'✓ خلّصته':'خلّصته','mark('+c.id+',this)')+btn(j+1<l.c.length?'التالي ←':'اختبرني',j+1<l.c.length?'flash('+i+','+(j+1)+')':'lessonQuiz('+i+')','primary')+'</div>',true)}
function setup(only=-1){if(place==='lesson'||place==='flash')capture();else resetRoute();place='setup';page('<h2>اختبار مخصص</h2><section><div class="quizSetup"><div>نوع السؤال<select class="jump" id="styleQ" onchange="capacity()"><option value="-1">متنوّع</option>'+types.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')+'</select></div><div>التصحيح<select id="timing" class="jump"><option value="practice">تدريب · بعد كل إجابة</option><option value="exam">محاكاة · بعد التسليم</option></select></div></div><p class="muted">في الصح والخطأ، حدّد هل يتطابق المقتطفان. في التوصيل، استخدم كل خيار مرة واحدة لتحصل على نقطة المجموعة.</p><br><div class="row">عدد الأسئلة <input id="num" type="number" min="1" value="20" style="width:100px">'+btn('تحديد الكل','selectAll(true)')+btn('إلغاء الكل','selectAll(false)')+btn('ابدأ الاختبار','custom()','primary')+'</div><p id="status" role="status"></p></section><div class="grid">'+L.map(l=>'<label><input type="checkbox" '+(only<0||only===l.i?'checked':'')+' value="'+l.i+'" onchange="capacity()"><div class="grow"><small>LECTURE '+(l.i+1)+'</small>'+pair(l.e,l.a)+'</div></label>').join('')+'</div>'+btn('ابدأ الاختبار','custom()','primary'));capacity()}
const selected=()=>[...document.querySelectorAll('label input:checked')].map(b=>+b.value)
function selectAll(s){document.querySelectorAll('label input').forEach(b=>b.checked=s);capacity()}
function available(i,t){
 return t<0?original.filter(q=>q.c.l.i===i):qs(i).filter(q=>q.type===t)
}
function capacity(){
 const m=selected().reduce((n,i)=>n+available(i,+$('styleQ').value).length,0)
 $('num').max=m
 if(+$('num').value>m&&m)$('num').value=m
 $('status').textContent=say('المتاح '+m+' سؤالًا • التوزيع بالتساوي قدر الإمكان',m+' available questions • balanced across lectures')
}
function custom(){
 const n=+$('num').value,t=+$('styleQ').value
 if(!Number.isInteger(n)||n<1||n>+$('num').max){$('status').textContent='حدّد المحاضرات واختر عددًا من 1 إلى '+$('num').max;return}
 const buckets=mix(selected()).map(i=>available(i,t)),a=[]
 while(a.length<n)for(const b of buckets)if(b.length&&a.length<n)a.push(b.pop())
 const counts=L.map(l=>a.filter(q=>q.c.l===l).length)
 run(counts.flatMap((m,i)=>m?sample(i,m,t):[]),-1,$('timing').value==='exam')
}
function sample(i,n,t=-1){
 if(t>=0)return mix(available(i,t)).slice(0,n)
 const pool=mix(qs(i)).sort((x,y)=>priority(y)-priority(x)),picked=[],used=new Set(),cards=new Set()
 const availableCount=available(i,-1).length,cycle=mix([1,2,3,4,0])
 while(picked.length<n){
   const free=pool.filter(q=>!q.ids.some(id=>used.has(id))&&q.ids.length-1<=availableCount-used.size-(n-picked.length))
   const type=cycle[picked.length%5],preferred=free.filter(q=>q.type===type)
   const choices=preferred.length?preferred:free
   const strong=choices.filter(x=>x.type!==0||x.v.length>38);const pick=strong.length?strong:choices;const q=pick.find(x=>!cards.has(x.c))||pick[0]
   if(!q)throw Error('No remaining question')
   picked.push(q);cards.add(q.c);q.ids.forEach(id=>used.add(id))
 }
 return picked
}
function lessonQuiz(i){run(sample(i,Math.min(15,available(i,-1).length)),i)}
function finalExam(){run(L.flatMap(l=>sample(l.i,Math.min(3,available(l.i,-1).length))),-1,true)}
function mistakes(){resetRoute('mistakes');
 const a=Object.keys(S.wrong).map(id=>Q[id]).filter(Boolean)
 page('<h2>أخطائي</h2><section>'+(a.length?say('الإجابة الصحيحة دون تلميح تزيل السؤال من القائمة. ','Correct answers without hints remove mistakes. ')+btn(say('راجع الأخطاء (','Review mistakes (')+a.length+')','run(Object.keys(S.wrong).map(id=>Q[id]))','primary'):'ما عندك أخطاء مسجلة. '+btn('اختبر نفسك','setup()'))+'</section>'+[...new Set(a.flatMap(q=>q.ids.map(id=>rows[id].c)))].map(block).join(''),true)
}
const lower=w=>w.toLowerCase()
function gapOptions(q){
 const pool=new Map(),num=w=>/^[0-9]/.test(w),kind=w=>num(w)?0:w.includes(' ')?1:2
 const neighbors=mix(original.filter(o=>o.c.l===q.c.l)).sort((a,b)=>Math.abs(q.c.p-a.c.p)-Math.abs(q.c.p-b.c.p))
 for(const {word:w} of neighbors){
  const key=lower(w)
  if(!lower(q.v).includes(key)&&!key.includes(lower(q.word)))pool.set(key,w)
 }
 const choices=[...pool.values()].sort((a,b)=>Number(kind(b)===kind(q.word))-Number(kind(a)===kind(q.word)))
 return mix([q.word,...choices.slice(0,3)])
}
function prepare(q){
 let opts=[],prompt='',correct,order=[],values=[],other
 if(q.type===0){
  opts=gapOptions(q);prompt=q.e;correct=q.word
  if(course.paired?.some(a=>a.includes(q.row))){
   const pair=course.paired.find(a=>a.includes(q.row))
   opts=mix(pair.map(id=>original.find(o=>o.row===id).word))
  }
 }else if(q.type<=2){
  const [front,back]=q.type===1?['desc','term']:['term','desc']
  prompt=q[front];correct=q[back];opts=mix([correct,...mix(q.peers.filter(p=>p.row!==q.row||p.term!==q.term)).slice(0,3).map(p=>p[back])])
 }else if(q.type===3){
  other=Math.random()<.5?q:mix(q.peers.filter(p=>p.term!==q.term))[0]
  prompt=q.term;correct=other===q?'True':'False';opts=['True','False']
 }else{
  order=mix(q.peers);opts=mix(q.peers.map(p=>p.term));values=order.map(()=>-1)
 }
 return {q,opts,prompt,correct,order,values,other,typed:q.type===0&&opts.length===1,pick:-1,locked:false,flag:false}
}
let list,k,chapter,exam,round,miss,tr
function run(a,i=-1,deferred=false){
 if(S.session&&!confirm(say('سيحل التدريب الجديد محل جولتك المحفوظة. متابعة؟','Replace saved quiz?')))return
 if(!a.length)return toast(say('النص غير كافٍ','Insufficient source text'));capture();place='quiz';list=mix(a);chapter=i;exam=deferred;round=list.map(prepare);miss=[];go(0)
}
function go(n){k=n;tr=false;draw()}
const complete=r=>r.q.type===4?r.values.every(v=>v>=0):r.pick>=0
const right=r=>r.q.type===4?r.order.every((p,j)=>r.opts[r.values[j]]===p.term):r.opts[r.pick]===r.correct
const english=(s,cls='')=>'<div class="en '+cls+'">'+esc(s)+'</div>'
function evidence(q){
 return q.ids.map(id=>{const r=rows[id];return '<div class="proof">'+pair(esc(r.v),esc(r.a))+source(r.c)+'</div>'}).join('')
}
function feedback(r){
 const ok=right(r),q=r.q
 let h='<b>'+(ok?'✓ إجابة صحيحة':'راجع الإجابة')+'</b>'
 if(q.type===4){
  h+=r.order.map((p,i)=>'<div class="proof">'+english(p.desc)+(r.opts[r.values[i]]!==p.term?english('✗ '+r.opts[r.values[i]],'wrongText'):'')+english('✓ '+p.term,'rightText')+'</div>').join('')
 }else{
  if(!ok)h+=english('✗ '+r.opts[r.pick],'wrongText')
  h+=english('✓ '+r.correct,'rightText')
  if(q.type===3)h+=english(q.term+' ↔ '+q.desc)
 }
 if(q.type===3&&r.other.term!==q.term)h+=english(r.other.term+' ↔ '+r.other.desc)
 const options=q.type===0?original.filter(x=>x!==q&&x.c.l===q.c.l&&r.opts.includes(x.word)).filter((x,i,arr)=>arr.findIndex(y=>y.word===x.word)===i):q.type===1||q.type===2?q.peers.filter(x=>x.row!==q.row&&r.opts.includes(q.type===1?x.term:x.desc)):[]
 const alternatives=options.length?'<details><summary>'+say('مصادر البدائل','Option evidence')+'</summary>'+options.map(x=>evidence({ids:[x.row]})).join('')+'</details>':''
 const extra=q.type===3&&q.row!==r.other.row?evidence({ids:[r.other.row]}):''
 return '<div class="proof">'+h+evidence(q)+extra+alternatives+'</div>'
}
function heading(r){
 const q=r.q
 const instructions=['Complete the exact slide text.','Choose the matching term.','Choose the matching excerpt.','Do these two excerpts match on the slide?','Match each excerpt with its term.']
 const context=q.type===0&&!lower(q.c.e).includes(lower(q.word))?q.c.e:''
 return '<div class="row between"><b class="chip">'+types[q.type]+'</b><small dir="ltr">LECTURE '+(q.c.l.i+1)+'</small></div>'+english(instructions[q.type],'instruction')+(context?english(context,'hint'):'')+(r.prompt?english(r.prompt,'term'):'')+(q.type===3?english(r.other.desc,'statement'):'')
}
function choosePair(j,v){
 const r=round[k];if(r.locked)return
 if(v>=0){const taken=r.values.indexOf(v);if(taken>=0){r.values[taken]=-1;$('p'+taken).value='-1'}}
 r.values[j]=v;checkpoint();$('check').disabled=!complete(r)
}
function controls(r){
 const q=r.q
 if(q.type===0&&r.typed&&!r.locked)return typedControl(r);if(q.type===4)return r.order.map((p,j)=>'<div class="proof">'+english(p.desc)+'<select dir="ltr" class="jump" aria-label="Match '+(j+1)+'" id="p'+j+'" onchange="choosePair('+j+',+this.value)" '+(r.locked?'disabled':'')+'><option value="-1">— Choose —</option>'+r.opts.map((w,i)=>'<option value="'+i+'" '+(r.values[j]===i?'selected':'')+'>'+esc(w)+'</option>').join('')+'</select></div>').join('')
 return r.opts.map((w,i)=>'<button aria-pressed="'+(r.pick===i)+'" class="choice '+(r.locked?(w===r.correct?'good':r.pick===i?'bad':''):r.pick===i?'chosen':'')+'" onclick="answer('+i+')" '+(r.locked?'disabled':'')+'>'+english('ABCD'[i]+'. '+w)+'</button>').join('')
}
function draw(){
 checkpoint()
 const r=round[k],q=r.q,done=round.filter(complete).length
 let h='<div class="row between">'+btn('خروج','leave()')+'<b>السؤال '+(k+1)+' من '+list.length+'</b><small>'+(exam?say('محاكاة','Exam'):say('تدريب','Practice'))+' · '+done+' / '+list.length+'</small></div>'+bar(done,list.length)
 h+='<section>'+heading(r)
 if(!exam&&!r.locked)h+=btn(tr?'إخفاء الترجمة':'ترجمة النص الأصلي (قد تكشف الحل)','round[k].hint=true;tr=!tr;draw()')+(tr?q.ids.map(id=>'<div class="ar">'+esc(rows[id].a)+'</div>').join(''):'')
 h+=controls(r)
 if(exam||(!r.locked&&q.type===4))h+='<div class="tools">'+(exam?btn(r.flag?'★ معلّم للمراجعة':'☆ علّم للمراجعة','round[k].flag=!round[k].flag;draw()'):'')+'<button id="check" class="primary" '+(complete(r)?'':'disabled')+' onclick="advance()">'+(exam?k===list.length-1?'مراجعة الإجابات':'التالي ←':'تحقّق')+'</button></div>'
 if(r.locked)h+=feedback(r)+btn(k+1===list.length?'النتيجة':'التالي ←','advance()','primary')
 h+='</section>'
 if(exam)h+='<div class="row between">'+(k?btn('السابق','go(k-1)'):'')+btn('خريطة الأسئلة','overview()')+(k<list.length-1?btn('تخطَّ','go(k+1)'):'')+'</div>'
 page(h,true)
}
function leave(){checkpoint();resume();toast(say('حُفظت الجولة. تابعها من الرئيسية','Quiz saved. Resume from Home.'))}
function answer(i){
 const r=round[k];if(r.locked)return
 r.pick=i;checkpoint()
 if(exam){document.querySelectorAll('.choice').forEach((b,j)=>{b.classList.toggle('chosen',i===j);b.setAttribute('aria-pressed',i===j)});$('check').disabled=false}
 else advance()
}
function record(r){
 if(r.recorded)return;r.recorded=true;track(r)
 if(right(r)&&!r.hint)delete S.wrong[r.q.id]
 else if(!right(r))S.wrong[r.q.id]=1
}
function advance(){
 const r=round[k];if(!complete(r))return
 if(!exam&&!r.locked){r.locked=true;record(r);assess();draw();document.querySelector('.proof').scrollIntoView({block:'nearest'});return}
 if(k+1<list.length)go(k+1)
 else if(exam)overview()
 else result()
}
function overview(){
 const left=round.filter(r=>!complete(r)).length
 page('<h2>مراجعة الإجابات</h2><section><p>'+say('متبقي ','Remaining ')+left+say(' · المعلّم بنجمة ',' · Flagged ')+round.filter(r=>r.flag).length+'</p><div class="tools">'+round.map((r,i)=>btn((r.flag?'★ ':'')+(i+1)+(complete(r)?' ✓':''),'go('+i+')',complete(r)?'chosen':'')).join('')+'</div>'+btn('العودة للسؤال','go(k)')+' '+(left?btn('أول سؤال ناقص','go(round.findIndex(r=>!complete(r)))','primary'):btn('إنهاء وتصحيح الاختبار','result()','primary'))+'</section>',true)
}
function result(){
 if(!round.every(complete))return overview()
 if(round.finished)return;round.finished=true;delete S.session;if(exam)round.forEach(record)
 miss=round.filter(r=>!right(r)).map(r=>r.q)
 const score=list.length-miss.length,n=Math.round(100*score/list.length)
 if(chapter>=0)S.best[chapter]=Math.max(n,S.best[chapter]||0)
 const stats=types.map((s,i)=>{const b=round.filter(r=>r.q.type===i);return b.length?'<div class="row between proof"><b>'+s+'</b><span dir="ltr">'+b.filter(right).length+' / '+b.length+'</span></div>':''}).join('')
 finish(score,n)
 const report=('<section><h2>نتيجة الجولة</h2><h1>'+n+'%</h1><p>'+score+' من '+list.length+' إجابة صحيحة</p>'+stats+'<div class="tools">'+(miss.length?btn('تدرّب على أخطائك','run(miss)','primary'):'')+btn('أعد الجولة','run(list,chapter,exam)')+btn('متابعة المذاكرة','closeReport()','primary')+'</div></section><h2>راجع إجاباتك</h2>'+round.map((r,i)=>'<details class="source"><summary>'+(right(r)?'✓':'✗')+' السؤال '+(i+1)+' · '+types[r.q.type]+(r.flag?' ★':'')+'</summary>'+heading(r)+feedback(r)+btn('ارجع للبطاقة','cardBack('+r.q.c.id+')')+'</details>').join(''))
 resume(report)
}
