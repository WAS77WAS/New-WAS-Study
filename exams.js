// A reference always resolves to a literal row or a curated within-row pairing.
const formats=['Multiple Choice','True / False','Multiple Select','Matching','Comparison','Spot the mismatch','Distinguish','Direct recall','Scenario','Application','Inference','Concept','Classification','Ordering']
const modes=['Quiz','Midterm','Final','Custom Exam','Weakness Exam','Quick Review']
function sourceBank(){
 const bank=original.map(q=>({id:q.id,term:q.word,desc:q.e,row:q.row,c:q.c,group:null}))
 groups.forEach((g,i)=>g.forEach(r=>{
  const q=original.find(q=>q.row===r.row)
  if(q&&r.v.includes(r.term)&&r.v.includes(r.desc))bank.push({id:q.id,term:r.term,desc:r.desc,row:r.row,c:r.c,group:i})
 }))
 if(course.imports)for(const q of original){
  const desc=q.v.slice(q.word.length).replace(/^[: –]+/,'')
  if(desc.length>=5&&q.v.startsWith(q.word))bank.push({id:q.id,term:q.word,desc,row:q.row,c:q.c,group:'pdf:'+q.c.l.i})
 }
 return bank
}
function eligibleTypes(r){
 const a=r.group===null?[0,7]:[0,1,2,3,4,5,6,11]
 if(/\b(example|such as|for instance|case)\b/i.test(r.desc))a.push(8)
 if(/\b(used to|function|purpose|responsible for)\b/i.test(r.desc))a.push(9)
 if(/\b(if|therefore|results in|leads to|because)\b/i.test(r.desc))a.push(10)
 if(/\b(classified|categories|types of|divided into|classified into|belongs to)\b/i.test(r.desc))a.push(12)
 if(r.group===null&&sequence(r).length>=3)a.push(13)
 return a
}
function sequence(r){
 const chain=rows[r.row].v.split(/\s*(?:→|->)\s*/)
 return chain.length<=7&&new Set(chain).size===chain.length&&chain.every(x=>x.trim().length>1)?chain:[]
}
function generateForms(cfg,bank=sourceBank()){
 const available=bank.map((r,i)=>({...r,i})).filter(r=>cfg.scope.includes(r.c.l.i))
 const concepts=new Set(),used=new Set(),forms=[],counts={}
 const usage=r=>S.usage?.[r.row]||0
 for(let n=0;n<cfg.forms;n++){
  const form=[]
  const pool=mix(available).sort((a,b)=>usage(a)-usage(b)||priority(Q[b.id])-priority(Q[a.id])||Number(a.group===null)-Number(b.group===null))
  for(const r of pool){
   if(cfg.kind===4&&!S.wrong[r.id]&&priority(Q[r.id])<=2)continue
   const signature=rows[r.row].v.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
   if(concepts.has(signature)||used.has(r.row)||!eligibleTypes(r).some(t=>cfg.types.includes(t)))continue
   const candidates=mix(pool.filter(x=>x.row!==r.row&&x.term.toLowerCase()!==r.term.toLowerCase()&&x.desc!==r.desc&&!r.desc.toLowerCase().includes(x.term.toLowerCase())&&
    (r.group===null?x.group===null:x.group===r.group)))
   const near=x=>Number(r.c.l.i===x.c.l.i)*2+Number(r.c===x.c)*2+Number(r.term.slice(0,3)===x.term.slice(0,3))
   candidates.sort((a,b)=>near(b)-near(a))
   const peers=[]
   for(const x of candidates){
    if(!peers.some(y=>lower(y.term)===lower(x.term)||y.desc===x.desc))peers.push(x)
    if(peers.length===8)break
   }
   if(!peers.length&&!eligibleTypes(r).includes(13))continue
   const options=eligibleTypes(r).filter(t=>cfg.types.includes(t)&&(t===13||peers.length>=([2,5].includes(t)?2:1)))
   if(!options.length)continue
   const depth=t=>[0,0,2,3,2,2,1,0,2,3,3,1,2,2][t]
   const cost=t=>(counts[t]||0)+Math.abs(depth(t)-cfg.level)*0.75
   const type=mix(options).sort((a,b)=>cost(a)-cost(b))[0]
   const others=cfg.level<2&&peers.length>3?[peers[0],...mix(peers.slice(1)).slice(0,2)]:peers.slice(0,3)
   if(type===5)others.splice(2)
   if(type===13)others.splice(0)
   const order=others.map(x=>x.i)
   const posKey='p'+type+'-'+order.length
   if(!counts[posKey]?.length)counts[posKey]=mix(Array.from({length:order.length+1},(_,i)=>i))
   const pos=counts[posKey].pop()
   order.splice(pos,0,r.i)
   const target=[r.i]
   if([2,3,4,5].includes(type))target.push(...others.slice(0,type===3?cfg.level+1:1).map(x=>x.i))
   const refs=type===4?target:mix(target),flip=Boolean((counts[type]||0)%2)
   form.push({chain:type===13?mix(sequence(r).map((_,i)=>i)):null,primary:r.i,type,order,refs,flip,picks:[],weight:cfg.weight&&[2,3,4,5].includes(type)?2:1})
   concepts.add(signature);used.add(r.row);counts[type]=(counts[type]||0)+1
   if(form.length===cfg.count)break
  }
  if(!form.length)break
  forms.push(form)
 }
 return forms
}
function smartBuilder(){
 resetRoute('setup')
 const units=[...new Set(L.map(l=>course.imports?.[l.i]?.unit||0))]
 const field=(label,id,value,max,min=1)=>'<label>'+label+' <input type="number" id="'+id+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>'
 const menu=(id,items)=>'<select id="'+id+'">'+items.map((x,i)=>'<option value="'+i+'">'+safe(x)+'</option>').join('')+'</select>'
 page('<h1>Smart Exam Builder</h1><section>'+menu('subjectChoice',library.map(p=>p.name))+menu('examKind',modes)+menu('difficulty',['Easy','Medium','Hard','Expert'])+menu('simulation',['Practice','Real Exam'])+'<div class="tools">'+field(say('أسئلة','Questions'),'amount',10,150)+field(say('نماذج','Forms'),'forms',6,20)+field(say('دقائق · 0 بلا مؤقت','Minutes · 0 untimed'),'minutes',0,360,0)+'</div><label><input id="weighted" type="checkbox"> '+say('درجتان للأسئلة المركبة','Double marks for compound items')+'</label></section><section><h2>'+say('النطاق','Scope')+'</h2>'+action('الكل','All','scopeSet(true)')+action('إلغاء الكل','None','scopeSet(false)')+units.map(u=>'<details open><summary>Unit '+(u||'—')+'</summary>'+btn('✓','scopeSet(true,'+u+')')+btn('×','scopeSet(false,'+u+')')+L.filter(l=>(course.imports?.[l.i]?.unit||0)===u).map(l=>'<div><label><input checked type="checkbox" name="lect" data-unit="'+u+'" value="'+l.i+'"> '+(l.i+1)+' · '+l.e+'</label></div>').join('')+'</details>').join('')+'</section><section><h2>'+say('الأنواع حسب توافر الدليل','Types where supported by evidence')+'</h2><div class="tools">'+formats.map((s,i)=>'<label><input type="checkbox" checked name="format" value="'+i+'"> '+s+'</label>').join('')+'</div></section>'+action('إنشاء النماذج','Generate forms','makeForms()','primary')+'<div id="choices"></div>')
 $('subjectChoice').value=library.indexOf(course)
 $('subjectChoice').onchange=e=>{openCourse(+e.target.value,false);smartBuilder()}
 $('examKind').onchange=e=>{$('amount').value=[10,25,40,15,10,5][+e.target.value];$('simulation').value=['0','4','5'].includes(e.target.value)?0:1}
}
function scopeSet(on,unit){document.querySelectorAll('[name=lect]').forEach(b=>{if(unit==null||+b.dataset.unit===unit)b.checked=on})}
let proposed,smartBank
function makeForms(){
 const selected=name=>Array.from(document.querySelectorAll('[name='+name+']:checked'),b=>+b.value)
 const num=id=>Math.max(+$(id).min,Math.min(+$(id).max,Math.floor(+$(id).value)))
 const cfg={scope:selected('lect'),types:selected('format'),level:+$('difficulty').value,kind:+$('examKind').value,count:num('amount'),forms:num('forms'),time:num('minutes'),real:!!+$('simulation').value,weight:$('weighted').checked}
 smartBank=sourceBank()
 const forms=generateForms(cfg,smartBank)
 proposed={forms,cfg,id:course.id}
 $('choices').innerHTML='<p>'+say('نماذج دون تكرار النقطة الرئيسية. يقل العدد عند نقص الأدلة','Distinct forms. Fewer questions indicate limited slide evidence')+' · '+forms.length+'/'+cfg.forms+'</p>'+forms.map((f,i)=>btn('Form '+(i+1)+' · '+f.length+'/'+cfg.count,'beginForm('+i+')')).join('')
 $('choices').scrollIntoView()
}
function beginForm(i){
 if(S.smart&&!confirm(say('استبدال الاختبار المعلّق؟','Replace unfinished exam?')))return
 if(proposed.id!==course.id)return smartBuilder()
 const {cfg,forms}=proposed
 S.smart={cfg,questions:forms[i],at:0,end:cfg.time?Date.now()+60000*cfg.time:0}
 showSmart()
}
function questionView(x){
 const b=smartBank,t=x.type,a=x.refs.map(i=>b[i]),o=x.order.map(i=>b[i])
 const term=i=>b[i].term,desc=i=>b[i].desc
 const prompt=['Choose the term for this excerpt.','Does this pairing match the slide?','Select the terms for both excerpts.','Match each excerpt to a term.','Which term matches the first excerpt rather than the second?','Which term is not paired with either excerpt?','Which description is paired with this term?','Complete the exact quotation.','Which term is used in this example?','Which term has this role?','Which term completes the stated relationship?','Which term is defined here?','Which term matches this classification?','Arrange the items in the order shown on the slide.'][t]
 let stems=a.map(r=>r.desc),opts=x.order.map(term),answer=[x.order.indexOf(x.refs[0])]
 if(t===1){stems.push(x.flip?o.find(r=>r.term!==a[0].term).term:a[0].term);opts=['True','False'];answer=[+x.flip]}
 if(t===2||t===3)answer=x.refs.map(i=>x.order.indexOf(i))
 if(t===5)answer=[x.order.findIndex(i=>!x.refs.includes(i))]
 if(t===6){stems=[a[0].term];opts=x.order.map(desc)}
 if(t===13){
  const chain=sequence(a[0]);stems=chain.map((_,i)=>String(i+1));opts=x.chain.map(i=>chain[i]);answer=chain.map((_,i)=>x.chain.indexOf(i))
 }
 return {prompt,stems,opts,answer}
}
function smartCorrect(x){
 const {answer}=questionView(x)
 return x.picks.length===answer.length&&answer.every((n,i)=>x.type===2?x.picks.includes(n):x.picks[i]===n)
}
function proofSmart(x){
 const v=questionView(x)
 return '<section>'+v.stems.map(s=>'<p dir="ltr">'+safe(s)+'</p>').join('')+'<p>'+say('إجابتك','Your answer')+' · '+safe(x.picks.map(i=>v.opts[i]).join(' · ')||'—')+'</p><b>'+(smartCorrect(x)?'✓':'✗')+' '+safe(v.answer.map(i=>v.opts[i]).join(' · '))+'</b>'+x.order.map(i=>{
  const r=smartBank[i],f=rows[r.row]
  const relation=x.refs.includes(i)?say('المقتطف المطلوب','Target excerpt'):say('بديل له مقتطف مختلف','Alternative from a different excerpt')
  return '<hr>'+relation+' · <b>'+safe(r.term)+'</b> · '+say('المصدر','Evidence')+' '+(r.c.l.i+1)+'<p dir="ltr">'+safe(f.v)+'</p><p dir="rtl">'+safe(f.a)+'</p>'+source(f.c)
 }).join('')+'</section>'
}
function smartPick(j,i=0){
 const x=S.smart.questions[S.smart.at]
 if(x.lock)return
 if(x.type===2)x.picks=x.picks.includes(j)?x.picks.filter(n=>n!==j):x.picks.concat(j)
 else x.picks[i]=j
 showSmart()
}
function showSmart(){
 const s=S.smart
 if(!s)return
 smartBank=sourceBank();place='smart'
 if(!validSession(s,smartBank))return toast(say('تعذّرت مطابقة النموذج بمصادره','Source mismatch'))
 if(s.end&&s.end<=Date.now())return submitSmart()
 const x=s.questions[s.at],v=questionView(x)
 if(!x.seen){
  x.seen=true;S.usage??={}
  for(const i of x.refs){const row=smartBank[i].row;S.usage[row]=(S.usage[row]||0)+1}
 }
 const option=(opt,j,i)=>btn(((x.type===2?x.picks.includes(j):x.picks[i]===j)?'✓ ':'')+safe(opt),'smartPick('+j+','+i+')')
 const showOpts=i=>'<div class="tools">'+v.opts.map((opt,j)=>option(opt,j,i)).join('')+'</div>'
 const translations=['اختر مصطلح المقتطف','هل تتطابق العبارة والمصطلح في السلايد؟','اختر مصطلحي المقتطفين','صل كل مقتطف بمصطلحه','أي مصطلح يخص المقتطف الأول دون الثاني؟','أي مصطلح لا يقابله أي من المقتطفين؟','اختر وصف المصطلح','أكمل الاقتباس','ما المصطلح الوارد في المثال؟','ما المصطلح الذي يؤدي هذا الدور؟','ما المصطلح الذي يكمل العلاقة المذكورة؟','ما المصطلح المعرّف هنا؟','ما المصطلح المطابق للتصنيف؟','رتّب العناصر حسب السلايد.']
 const content='<details dir="rtl"><summary>العربية</summary>'+translations[x.type]+'</details>'+v.stems.map((line,i)=>'<p>'+safe(line)+'</p>'+([3,13].includes(x.type)?showOpts(i):'')).join('')+([3,13].includes(x.type)?'':showOpts(0))
 page('<section dir="ltr"><small>'+modes[s.cfg.kind]+' · '+(s.at+1)+' / '+s.questions.length+' · '+Number(x.weight)+' pt <b id="clock"></b></small><h2>'+v.prompt+'</h2>'+content+'</section>'+(!s.cfg.real?(x.lock?proofSmart(x):action('تحقق','Check','S.smart.questions[S.smart.at].lock=true;showSmart()')+action('تلميح','Hint','smartHint()')):'')+'<section>'+s.questions.map((q,i)=>btn((q.picks.length?'• ':'')+(i+1),'S.smart.at='+i+';showSmart()',s.at===i?'primary':'')).join('')+'</section>'+action('تسليم','Submit','if(confirmSubmit())submitSmart()','primary')+action('حفظ ومغادرة','Save and exit','training()'))
}
function smartHint(){
 const x=S.smart.questions[S.smart.at];x.hint=true;save()
 const c=smartBank[x.refs[0]].c;viewer(c.l.i,c.p)
}
function confirmSubmit(){return confirm(say('تسليم الاختبار؟','Submit exam?')+' '+S.smart.questions.filter(q=>!q.picks.length).length+' '+say('دون إجابة','unanswered'))}
function submitSmart(){
 const s=S.smart
 if(!s)return
 const lectures={},seen=new Set()
 let score=0,total=0
 for(const x of s.questions){
  const ok=smartCorrect(x)
  total+=x.weight;if(ok)score+=x.weight
  for(const i of x.refs){
   const ref=smartBank[i],q=Q[ref.id]
   if(seen.has(q.row))continue
   seen.add(q.row)
   const l=lectures[q.c.l.i]??={hits:0,n:0}
   l.n++;if(ok)l.hits++
   record({q,opts:[0,1],pick:+!ok,correct:0,hint:x.hint,format:'smart-'+x.type})
  }
 }
 const percent=Math.round(score*100/total)
 S.history.unshift({score,total,date:Date.now(),percent,assisted:s.questions.some(x=>x.hint),exam:s.cfg.real,kind:modes[s.cfg.kind],level:s.cfg.level,form:s.questions.map(x=>smartBank[x.primary].row).sort((a,b)=>a-b).join(','),count:s.questions.length,lectures})
 delete S.smart;assess();save()
 lesson(S.last,S.anchor??-1)
 const d=$('report')
 d.innerHTML=action('متابعة الدرس','Back to lesson','closeReport()')+'<h1>'+score+'/'+total+' · '+percent+'%</h1>'+Object.entries(lectures).map(([i,l])=>'<p>'+L[i].e+' · '+l.hits+'/'+l.n+'</p>').join('')+action('نموذج جديد','Another form','smartBuilder()')+action('تدريب على الأخطاء','Train weak points','closeReport();weakQuiz()')+s.questions.map((x,i)=>'<h3>'+(i+1)+' · '+safe(questionView(x).prompt)+'</h3>'+proofSmart(x)).join('')
 d.showModal();d.scrollTop=0
}
setInterval(()=>{
 const s=S?.smart
 if(!s?.end||!$('clock'))return
 const remaining=Math.ceil((s.end-Date.now())/1000)
 if(remaining<=0)submitSmart()
 else $('clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
},500)
function platinum(d){
 const required=d.pack.cards.filter(c=>c.rows.some(r=>r[1]!=='-')).length
 const passed=d.s.history.some(h=>h.exam&&!h.assisted&&h.percent>=85&&(h.count??h.total)>=Math.min(10,required))
 const ready=!d.pack.cards.some(c=>c.review)&&!!required&&d.percent===100&&d.mastered===required&&passed&&d.lessons.every(l=>l.total)
 const goal=say('اقرأ الكل وأتقن البطاقات واختبر دون تلميح','Complete reading, master cards and pass unaided')+' · '+d.done+'/'+d.pack.cards.length+' · '+d.mastered+'/'+required+' · '+Math.min(10,required)+' Q ≥ 85% '+(passed?'✓':'○')
 return {ready,goal,progress:ready?100:Math.min(99,Math.floor(40*d.percent/100+40*d.mastered/Math.max(1,required)+20*Number(passed)))}
}
function rewardBoard(items,data,d){
 const days=new Set(data.flatMap(x=>Object.keys(x.s.days)))
 const date=new Date()
 let streak=0
 while(days.has(date.toLocaleDateString('sv-SE'))){streak++;date.setDate(date.getDate()-1)}
 return '<section><div class="tools">'+tiers.map((tier,i)=>'<b class="tier'+i+'">'+tierLabel(i)+' · '+items.filter(t=>t.tier===i&&t.date).length+'</b>').join('')+'</div><p>'+say('أيام متتالية','Streak')+' · '+streak+'</p>'+data.filter(x=>!x.s.archived).map(x=>'<small>'+safe(x.pack.name)+' · Platinum '+(account.unlocked[x.pack.id+':master']?100:platinum(x).progress)+'%</small>'+bar(account.unlocked[x.pack.id+':master']?100:platinum(x).progress,100)).join('')+(d?'<p>'+say('مؤشر الاستعداد حسب الإتقان','Readiness by mastery')+' · '+Math.floor(100*d.mastered/d.pack.cards.length)+'%</p>'+analyticsPanel(d)+(size(S.wrong)?action('مقترح · راجع الأخطاء','Suggested · Correct mistakes','weakQuiz()'):action('مقترح · محاكاة اختبار','Suggested · Exam builder','smartBuilder()')):'')+'</section>'
}
function validSession(s,b){
 return Number.isInteger(s.at)&&s.at>=0&&Number.isFinite(s.end)&&modes.includes(modes[s.cfg?.kind])&&
 Array.isArray(s.questions)&&s.questions[s.at]&&s.questions.length<=150&&s.questions.every(x=>
 [1,2].includes(x.weight)&&Number.isInteger(x.type)&&!!formats[x.type]&&Array.isArray(x.picks)&&
 Array.isArray(x.order)&&x.order.length>=(x.type===13?1:2)&&x.order.length<=4&&x.order.every(i=>Number.isInteger(i)&&b[i]&&s.cfg.scope.includes(b[i].c.l.i))&&
 Array.isArray(x.refs)&&x.refs.length>0&&x.refs.every(i=>x.order.includes(i))&&x.picks.every(i=>i===null||Number.isInteger(i)&&i>=0&&i<(x.type===13?x.chain.length:x.order.length)))
}
function extraAwards(d,add){
 const s=d.s,h=s.history,skills=Object.values(s.skills),correct=skills.filter(x=>x.hits>0).length
 const tiersOfReading=[[5,0],[50,1],[100,2]]
 for(const [n,t] of tiersOfReading)add('read'+n,t,say('رفّ البطاقات','Card shelf')+' '+n,say('أكمل بطاقات مختلفة','Complete distinct cards')+' · '+n,d.done>=n)
 add('ten',0,say('عشر خطوات','Ten steps'),say('أجب عن ١٠ نقاط مختلفة بلا تلميح','Recall 10 distinct points unaided'),correct>=10)
 add('depth',1,say('من زاويتين','Two angles'),say('أجب عن ٥ نقاط بصيغتين مختلفتين','Recall five points in two formats'),skills.filter(x=>x.formats?.length>=2).length>=5)
 add('chapters',1,say('ثلاث محطات','Three stops'),say('أكمل ثلاث محاضرات','Complete three lectures'),d.chapters>=3)
 add('masterLecture',2,say('سيد المحاضرة','Lecture master'),say('أتقن كل بطاقات محاضرة','Master every card in one lecture'),d.lessons.some(l=>l.total>0&&l.total===l.mastered))
 const qualified=h.filter(x=>x.exam&&!x.assisted&&x.count>=10&&x.percent>=85)
 add('challenge',2,say('تحدي الخبراء','Expert challenge'),say('اجتز محاكاة خبير من ١٠ أسئلة بنسبة ٨٥٪','Score 85% in an expert simulation of at least ten questions'),qualified.some(x=>x.level===3))
 add('threeForms',2,say('ملك النماذج','Three victories'),say('اجتز ٣ نماذج مختلفة من ١٠ أسئلة بنسبة ٨٥٪','Pass three distinct 10+ question simulations at 85%'),new Set(qualified.map(x=>x.form).filter(Boolean)).size>=3)
 add('rebound',1,say('قفزة','Rebound'),say('حسّن نتيجتك ١٥ نقطة في النموذج نفسه','Improve by 15 points on the same form'),h.some((x,i)=>x.form&&x.exam&&!x.assisted&&h.slice(i+1).some(y=>y.exam&&y.form===x.form&&x.percent>=y.percent+15)),true)
 const dates=Object.keys(s.days).map(Date.parse).filter(Number.isFinite).sort((a,b)=>a-b)
 for(const n of [3,7])add('chain'+n,n===3?1:2,say('سلسلة','Streak')+' '+n,say('أيام مذاكرة متتالية','Consecutive study days')+' · '+n,dates.some((v,i)=>v-dates[i-n+1]===(n-1)*86400000))
}
function analyticsPanel(d){
 const h=d.s.history
 if(!h.length)return ''
 const weak=original.filter(q=>d.s.skills[q.row]?.errors&&d.s.skills[q.row].streak<2).sort((a,b)=>d.s.skills[b.row].errors-d.s.skills[a.row].errors)
 const diversity=Object.values(d.s.skills).filter(x=>x.formats?.length>=2).length
 return '<details><summary>'+say('آخر نتيجة','Latest score')+' · '+Number(h[0].percent)+'% · '+say('المتوسط','Average')+' '+Math.round(h.reduce((n,x)=>n+x.percent,0)/h.length)+'%</summary><p dir="ltr">'+h.slice(0,8).reverse().map(x=>Number(x.percent)+'%').join(' → ')+'</p><p>'+say('نقاط أُجيبت بأكثر من صيغة','Points recalled in multiple formats')+' · '+diversity+'</p><p>'+say('هذا مؤشر تدريب ولا يضمن درجة الاختبار.','Practice metrics do not guarantee a grade.')+'</p>'+weak.slice(0,8).map(q=>'<p>'+safe(q.word)+' × '+Number(d.s.skills[q.row].errors)+' '+source(q.c)+'</p>').join('')+'</details>'
}
