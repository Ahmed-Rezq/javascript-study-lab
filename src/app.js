const root=document.querySelector('#app'), menu=document.querySelector('#menu');
const fmt=new Intl.NumberFormat('ar-EG');
const n=value=>fmt.format(value);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let course, user, state={progress:[],quizzes:[]}, player, activeId, timer, resume=0, sentTime=0, sentWatch=false, returnTo='#home', readyYT, renderVersion=0;
const diagrams=[
 ['الصفحة','حدث المستخدم','JavaScript','تغيير مرئي'],
 ['مدخل','القيمة ونوعها','المتغير','قراءة أو تحديث'],
 ['قيم أولية','تحويل أو حساب','تطبيق المعامل','الناتج'],
 ['نص خام','اختيار جزء أو تنظيف','طريقة النص','نص أو قيمة جديدة'],
 ['مدخل','شرط','اختيار الفرع','نتيجة'],
 ['مصفوفة','فهرس أو شرط','طريقة المصفوفة','قائمة معدّلة أو نسخة'],
 ['قيمة البداية','فحص الشرط','تنفيذ الدورة','التحديث أو التوقف'],
 ['الوسائط','النطاق','تنفيذ الدالة','return'],
 ['القائمة','callback','تحويل أو فرز أو تجميع','القيمة النهائية'],
 ['الكائن','مفتاح','خاصية أو طريقة','القيمة'],
 ['شجرة DOM','اختيار عنصر','قراءة أو تحديث','الواجهة'],
 ['المتصفح','إجراء أو بيانات','واجهة BOM','الحالة الجديدة'],
 ['البيانات','نمط التفكيك','الموضع أو المفتاح','متغير محلي'],
 ['قيم ومفاتيح','Set أو Map','بحث أو إضافة','مجموعة أو قيمة'],
 ['نص','نمط Regex','اختبار أو استبدال','المطابقة'],
 ['الفئة','المُنشئ','نسخة أو prototype','حالة وسلوك'],
 ['المصدر','وقت أو تكرار أو وحدة','العملية','قيمة قابلة للاستخدام'],
 ['طلب أو بيانات','إجراء غير متزامن','معالجة الرد','تحديث التطبيق'],
 ['Promise','نجاح أو فشل','await أو then','عرض أو معالجة خطأ'],
];
const mascot=(i,extra='')=>'<span aria-hidden="true" class="mascot pose-'+(i%12)+' '+extra+'"></span>';
const button=(text,action,extra='')=>'<button type="button" class="btn '+extra+'" data-action="'+action+'">'+text+'</button>';
const trackName=lesson=>course.tracks[lesson.track][1];
const lessonOf=id=>course.lessons[id-1];
const watched=id=>Boolean(state.progress.find(row=>row.lesson===id)?.watched);
const quizzes=id=>state.quizzes.filter(row=>row.lesson===id);
const finished=id=>watched(id)&&quizzes(id).length>0;
const nextLesson=()=>course.lessons.find(item=>!finished(item.id)) || course.lessons.at(-1);
const linkFor=id=>'#lesson/'+id;
const dayLessons=day=>course.lessons.slice((day-1)*3,day*3);
const dateOf=day=>{
  const base=new Date(user?.created||Date.now());
  return new Intl.DateTimeFormat('ar-EG',{dateStyle:'medium',timeZone:'Africa/Cairo'}).format(new Date(base.getTime()+(day-1)*86400000));
};
async function api(path,data,keepalive=false){
  const r=await fetch('/api/'+path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive});
  const result=await r.json();
  if(!r.ok) throw Error(result.error||'حصل خطأ.');
  return result;
}
function render(markup){
  menu.innerHTML='<a href="#home">الرئيسية</a><a href="#plan">الخطة</a><a href="#progress">النتائج</a>'+
    (user?'<span class="nav-name">'+escape(user.name)+'</span>'+button('خروج','logout','ghost'):'<a class="btn small" href="#login">دخول</a>');
  root.innerHTML=markup;
}
function showError(error){
  root.querySelector('[data-error]')?.remove();
  const notice=document.createElement('p');notice.dataset.error='';notice.className='error';notice.setAttribute('role','alert');notice.textContent=error.message;
  root.prepend(notice);
}
function showStatus(text){
  const notice=root.querySelector('[data-status]');
  if(notice) notice.textContent=text;
}
const homeworkLink=id=>'#homework/'+id;
function card(lesson,homework=false){
  const last=quizzes(lesson.id)[0];
  const status=homework?(last?'آخر نتيجة '+n(last.score)+' / ١':'اختيار من متعدد'):
    finished(lesson.id)?'اكتمل':watched(lesson.id)?'اتشاف':'الدرس '+n(lesson.id);
  return '<a class="lesson-card" href="'+(homework?homeworkLink(lesson.id):linkFor(lesson.id))+'"><span><small class="tag">'+escape(trackName(lesson))+'</small><strong>'+escape(lesson.title)+'</strong><small>'+status+' · اليوم '+n(lesson.day)+'</small></span>'+mascot(lesson.id*5)+'</a>';
}
const sections=[
  ['lessons','الشرح','الفيديوهات والمذكرات لكل درس','watch',3],
  ['homework','الواجب','اختيار من متعدد وتصحيح فوري','work',5],
  ['challenges','التحديات','مسائل ومشاريع لكل فصل','build',9],
];
function home(){
  render('<div class="page-title"><p class="eyebrow">كورس أسامة الزيرو</p><h1>معمل <bdi>JavaScript</bdi></h1></div>'+
    '<section class="path-grid" aria-label="أقسام المعمل">'+sections.map(([path,title,desc,art,pose])=>
      '<a class="path-card path-'+art+'" href="#'+path+'"><span class="path-art" aria-hidden="true">'+
      '<span class="path-symbol">'+({watch:'▶',work:'✓',build:'{ }'}[art])+'</span>'+mascot(pose)+'</span>'+
      '<span class="path-copy"><strong>'+title+'</strong><span>'+desc+'</span></span></a>').join('')+'</section>');
}
let showAll=12;
function catalog(homework){
  const title=homework?'واجبات الدروس':'شرح الدروس';
  const next=nextLesson();
  render('<div class="page-title"><h1>'+title+'</h1><p>'+(homework?'لكل درس سؤال اختيار من متعدد. النتيجة بتظهر بعد التسليم وبتتحفظ في ركن النتائج.':'افتح الفيديو والمذكرة، أو كمّل من آخر درس بتذاكره.')+'</p></div>'+
    (!homework?'<p class="catalog-next"><a class="btn" href="'+linkFor(next.id)+'">كمّل المذاكرة</a></p>':'')+
    '<section class="stack"><div class="section-head"><label class="search">بحث<input id="search" type="search" placeholder="مثلاً المصفوفات"></label><label>الفصل<select id="track"><option value="">كل الفصول</option>'+
    course.tracks.map((x,i)=>'<option value="'+i+'">'+escape(x[1])+'</option>').join('')+'</select></label></div><div id="cards" class="cards"></div><div id="more"></div></section>');
  updateCards();
}
function updateCards(){
  const search=root.querySelector('#search'),select=root.querySelector('#track');
  if(!search||!select) return;
  const homework=location.hash==='#homework';
  const find=search.value.trim().toLocaleLowerCase('ar');
  const items=course.lessons.filter(item=>(select.value===''||item.track===Number(select.value)) && (!find || (item.title+' '+trackName(item)+' '+item.example).toLocaleLowerCase('ar').includes(find)));
  root.querySelector('#cards').innerHTML=items.slice(0,showAll).map(item=>card(item,homework)).join('')||'<p>مفيش درس مطابق للبحث.</p>';
  root.querySelector('#more').innerHTML=items.length>showAll?button('عرض دروس أكتر','more','ghost'):'';
}
function challenges(){
  render('<div class="page-title"><h1>تحديات الفصول</h1><p>كل فصل فيه مسألة قصيرة ومشروع صغير تطبّق فيهم أفكار الدروس.</p></div><section class="plan">'+
    course.tracks.map(([start,title],i)=>{
      const [problem,problemBrief,project,projectBrief]=course.challenges[i];
      const end=(course.tracks[i+1]?.[0]??course.lessons.length+1)-1;
      return '<details class="panel challenge"><summary><strong>'+escape(title)+'</strong><span>الدروس '+n(start)+'–'+n(end)+'</span></summary>'+
        '<div class="challenge-tasks"><article><p class="eyebrow">مسألة</p><h2>'+escape(problem)+'</h2><p>'+escape(problemBrief)+'</p></article>'+
        '<article><p class="eyebrow">مشروع</p><h2>'+escape(project)+'</h2><p>'+escape(projectBrief)+'</p></article></div></details>';
    }).join('')+'</section>');
}
function homeworkPage(lesson){
  const last=quizzes(lesson.id)[0];
  render('<div class="page-title"><p class="eyebrow">'+escape(trackName(lesson))+' · الدرس '+n(lesson.id)+'</p><h1>'+escape(lesson.title)+'</h1>'+
    '<div class="row"><a href="#homework">كل الواجبات</a><a href="'+linkFor(lesson.id)+'">شرح الدرس</a></div></div>'+
    '<section class="panel stack homework-panel" id="quiz"><div class="section-head"><h2>واجب الدرس</h2><span class="tag">درجة واحدة</span></div>'+
    (user?'<form class="stack" data-form="quiz" data-lesson="'+lesson.id+'"><fieldset><legend>'+escape(lesson.quiz.prompt)+'</legend>'+
    lesson.quiz.choices.map((choice,i)=>'<label class="choice"><input type="radio" name="selected" value="'+i+'" required><span>'+escape(choice)+'</span></label>').join('')+
    '</fieldset><button class="btn">سلّم الإجابة</button></form>':'<p>سجّل دخولك باسمك وكودك عشان تحل الواجب وتحفظ النتيجة.</p><a class="btn" href="#login" data-login>دخول الطالب</a>')+
    '<p id="quiz-result" role="status">'+(last?'آخر نتيجة '+n(last.score)+' / ١':'')+'</p><a href="#progress">ركن النتائج</a></section>');
}
function plan(){
  const next=nextLesson();
  render('<div class="page-title"><p class="eyebrow">٣ دروس في اليوم</p><h1>خطة المذاكرة</h1><p>الخطة تبدأ من أول يوم تسجيل. تقدر تفتح أي درس في أي وقت.</p></div>'+
    '<section class="plan">'+Array.from({length:63},(_,i)=>{
      const day=i+1, lessons=dayLessons(day), done=lessons.filter(l=>finished(l.id)).length;
      return '<details class="panel day" '+(day===next.day?'open':'')+'><summary><strong>اليوم '+n(day)+'</strong><span>'+dateOf(day)+'</span><small>'+n(done)+' من '+n(lessons.length)+' مكتمل</small></summary><div class="day-cards">'+lessons.map(lesson=>card(lesson)).join('')+'</div></details>';
    }).join('')+'</section>');
  root.querySelector('details[open]')?.classList.add('current-day');
}
function progress(){
  const latest=state.quizzes;
  const good=latest.reduce((total,row)=>total+row.score,0), completed=course.lessons.filter(l=>finished(l.id)).length;
  render('<div class="page-title"><p class="eyebrow">سجل المذاكرة</p><h1>نتائجي</h1></div>'+
    (!user?'<div class="panel"><p>ادخل بكودك عشان تشوف التقدّم ونتايج الواجبات.</p><a class="btn" href="#login">دخول</a></div>':
    '<section class="stats"><div><strong>'+n(completed)+'</strong><span>درس مكتمل</span></div><div><strong>'+n(state.progress.filter(x=>x.watched).length)+'</strong><span>فيديو اتشاف</span></div><div><strong>'+n(good)+' / '+n(latest.length)+'</strong><span>إجابات صحيحة</span></div></section>'+
    '<section class="panel stack"><h2>محاولات الواجبات</h2>'+(latest.length?'<div class="scroll"><table><thead><tr><th>الدرس</th><th>النتيجة</th><th>التاريخ</th></tr></thead><tbody>'+latest.map(row=>'<tr><td><a href="'+homeworkLink(row.lesson)+'">'+escape(lessonOf(row.lesson).title)+'</a></td><td>'+n(row.score)+' / ١</td><td>'+escape(new Intl.DateTimeFormat('ar-EG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Cairo'}).format(new Date(row.attempted)))+'</td></tr>').join('')+'</tbody></table></div>':'<p>نتيجة أول واجب هتظهر هنا بعد تسليمه.</p>')+'</section>'));
}
function signIn(register){
  render('<section class="login panel stack"><div class="login-heading"><div><p class="eyebrow">سجل تعلمك</p><h1>'+ (register?'حساب جديد':'دخول الطالب')+'</h1></div>'+mascot(5)+'</div>'+
    '<form class="stack" data-form="'+(register?'register':'login')+'"><label>اسمك<input name="name" minlength="2" maxlength="70" required autocomplete="name"></label>'+
    (register?'':'<label>كود الدخول<input name="code" required maxlength="24" dir="ltr" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX"></label>')+
    '<button class="btn">'+(register?'اعمل حساب':'ادخل')+'</button></form><a href="#'+(register?'login':'register')+'">'+(register?'عندي حساب وكود':'اعمل حساب جديد باسمك')+'</a></section>');
}
function issued(code){
  render('<section class="login panel stack"><h1>كود دخولك</h1><p>احتفظ بالكود واسمك عشان تكمل من أي جهاز.</p><output dir="ltr" class="access-code" id="issued-code">'+escape(code)+'</output>'+
    '<div class="row">'+button('انسخ الكود','copy','ghost')+'<a class="btn" href="'+escape(returnTo)+'">متابعة</a></div><p data-status role="status"></p></section>');
}
function noteMarkup(lesson){
  const diagram=diagrams[lesson.track];
  return '<article class="note" id="note"><div class="note-front"><section><p class="eyebrow">مذكرة الدرس '+n(lesson.id)+'</p><h2>'+escape(lesson.title)+'</h2><p>'+escape(lesson.note)+'</p></section>'+mascot(lesson.id*5,'note-figure')+'</div>'+
    '<div class="note-body"><div><h3>الفكرة في خطوات</h3><ol class="diagram">'+diagram.map(label=>'<li>'+escape(label)+'</li>').join('')+'</ol>'+
    '<h3>مثال</h3><pre dir="ltr"><code>'+escape(lesson.example)+'</code></pre></div><aside><div><h3>جرّب بنفسك</h3><p>'+escape(lesson.practice)+'</p></div>'+mascot(lesson.id*5+5,'note-figure second')+'</aside></div></article>';
}
function lessonPage(lesson){
  resume=state.progress.find(x=>x.lesson===lesson.id)?.seconds??0;
  sentTime=resume;sentWatch=watched(lesson.id);
  activeId=lesson.id;
  render('<section class="lesson-top"><div><p class="eyebrow">'+escape(trackName(lesson))+' · اليوم '+n(lesson.day)+'</p><h1>'+escape(lesson.title)+'</h1><p>الدرس '+n(lesson.id)+' من '+n(188)+'</p></div><a href="#plan">خطة المذاكرة</a></section>'+
    '<div class="lesson-layout"><div class="stack"><section class="panel video-panel stack"><div class="video-frame" id="player"><iframe id="lesson-video" title="شرح '+escape(lesson.title)+'" src="https://www.youtube-nocookie.com/embed/'+lesson.video+'?enablejsapi=1&amp;playsinline=1&amp;start='+resume+'&amp;origin='+encodeURIComponent(location.origin)+'" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>'+
    '<div class="row video-actions"><a href="https://www.youtube.com/watch?v='+lesson.video+'" target="_blank" rel="noopener">افتح على YouTube</a>'+
    (user?button(sentWatch?'اتسجّلت المشاهدة':'علّم الفيديو كمُشاهد','watched','ghost'):'<a href="#login" data-login>ادخل لحفظ تقدّمك</a>')+'</div><p data-status role="status"></p></section>'+
    '<section class="stack note-section"><div class="section-head"><h2>مذكرة الدرس</h2>'+
    (lesson.pdf?'<a class="btn ghost" href="'+escape(lesson.pdf)+'" target="_blank" rel="noopener">افتح المذكرة المفصّلة PDF</a>':'')+
    button('طباعة أو حفظ PDF','print','ghost')+'</div>'+noteMarkup(lesson)+'</section>'+
    '<section class="panel stack homework-callout"><h2>واجب الدرس</h2><a class="btn" href="'+homeworkLink(lesson.id)+'">افتح الواجب</a></section></div>'+
    '<aside class="panel playlist"><h2>اليوم '+n(lesson.day)+'</h2>'+dayLessons(lesson.day).map(x=>'<a '+(x.id===lesson.id?'aria-current="page" ':'')+'href="'+linkFor(x.id)+'">'+n(x.id)+' · '+escape(x.title)+'</a>').join('')+
    '<div class="lesson-nav">'+(lesson.id>1?'<a href="'+linkFor(lesson.id-1)+'">السابق</a>':'')+(lesson.id<course.lessons.length?'<a href="'+linkFor(lesson.id+1)+'">التالي</a>':'')+'</div></aside></div>');
  setupVideo(lesson.id).catch(()=>{});
}
function videoAPI(){
  if(!readyYT) readyYT=new Promise((resolve,reject)=>{
    if(window.YT?.Player){resolve();return;}
    const script=document.createElement('script');
    window.onYouTubeIframeAPIReady=resolve;
    script.src='https://www.youtube.com/iframe_api';
    script.onerror=reject;
    document.head.append(script);
  });
  return readyYT;
}
async function setupVideo(id){
  await videoAPI();
  if(activeId!==id || !document.querySelector('#lesson-video')) return;
  player=new window.YT.Player('lesson-video',{events:{
    onStateChange(e){
      if(activeId!==id || !user) return;
      if(e.data===window.YT.PlayerState.ENDED) savePosition(true).catch(()=>showStatus('تعذّر حفظ المشاهدة.'));
      if(e.data===window.YT.PlayerState.PAUSED) savePosition().catch(()=>{});
    },
  }});
  if(user) timer=setInterval(()=>{if(activeId===id && player?.getPlayerState?.()===window.YT.PlayerState.PLAYING) savePosition().catch(()=>{});},10000);
}
let saving=Promise.resolve();
function savePosition(mark=false,keepalive=false){
  if(!user||!activeId) return Promise.resolve();
  const id=activeId;
  const t=player?.getCurrentTime?.();
  const seconds=Number.isFinite(t)?Math.max(0,Math.min(14400,Math.floor(t))):resume;
  const done=mark||sentWatch;
  if(seconds===sentTime && done===sentWatch && !mark) return Promise.resolve();
  sentTime=seconds;sentWatch=done;
  const task=saving.catch(()=>{}).then(()=>api('progress',{lesson:id,seconds,watched:done},keepalive)).then(result=>{
    state.progress=[result,...state.progress.filter(x=>x.lesson!==id)];
    if(activeId===id&&mark){
      const btn=root.querySelector('[data-action="watched"]');
      if(btn) btn.textContent='اتسجّلت المشاهدة';
      showStatus('تم حفظ المشاهدة.');
    }
  }).catch(error=>{if(activeId===id){sentTime=-1;sentWatch=watched(id);}throw error;});
  saving=task;
  return task;
}
function stopPlayback(){
  savePosition().catch(()=>{});
  clearInterval(timer);
  player?.destroy?.();
  player=null;activeId=null;
}
function route(){
  renderVersion++;
  stopPlayback();
  const path=location.hash.slice(1)||'home';
  const match=path.match(/^(lesson|homework)\/(\d+)$/);
  const lesson=match&&lessonOf(Number(match[2]));
  if(lesson) (match[1]==='homework'?homeworkPage:lessonPage)(lesson);
  else if(path==='lessons'||path==='homework') {showAll=12;catalog(path==='homework');}
  else if(path==='challenges') challenges();
  else if(path==='plan') plan();
  else if(path==='progress') progress();
  else if(path==='login'||path==='register') signIn(path==='register');
  else {showAll=12;home();}
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',()=>savePosition(false,true).catch(()=>{}));
document.addEventListener('input',e=>{if(e.target.matches('#search,#track')){showAll=12;updateCards();}});
document.addEventListener('click',async e=>{
  const login=e.target.closest('[data-login]');
  if(login) returnTo=location.hash||'#home';
  const btn=e.target.closest('button[data-action]');
  if(!btn) return;
  try{
    const action=btn.dataset.action;
    if(action==='more'){showAll+=12;updateCards();}
    if(action==='print') window.print();
    if(action==='watched') await savePosition(true);
    if(action==='copy'){
      await navigator.clipboard.writeText(root.querySelector('#issued-code').textContent);
      showStatus('تم نسخ الكود.');
    }
    if(action==='logout'){
      await savePosition().catch(()=>{});
      await api('logout',{});
      user=null;state={progress:[],quizzes:[]};
      if(location.hash==='#home'||!location.hash) route();else location.hash='#home';
    }
  }catch(error){showError(error);}
});
root.addEventListener('submit',async e=>{
  const form=e.target;
  if(!form.dataset.form) return;
  e.preventDefault();
  const btn=form.querySelector('button');btn.disabled=true;
  const version=renderVersion;
  try{
    const data=Object.fromEntries(new FormData(form));
    if(form.dataset.form==='quiz'){
      const id=Number(form.dataset.lesson),selected=Number(data.selected),lesson=lessonOf(id);
      const attempt=form.dataset.selected===data.selected?form.dataset.attempt:crypto.randomUUID();
      form.dataset.attempt=attempt;
      form.dataset.selected=data.selected;
      const account=user;
      const result=await api('quiz',{lesson:id,selected,id:attempt});
      delete form.dataset.selected;
      if(user===account&&!state.quizzes.some(row=>row.id===result.id)) state.quizzes.unshift(result);
      if(version===renderVersion) document.querySelector('#quiz-result').textContent=(result.score?'إجابة صحيحة.':'الإجابة الصحيحة هي '+lesson.quiz.choices[result.correct]+'.')+' نتيجتك '+n(result.score)+' / ١.';
    }else{
      const response=await api(form.dataset.form,data);
      user={name:response.name,created:response.created};
      state=await api('progress');
      if(response.code) issued(response.code);
      else if((location.hash||'#home')===returnTo) route();
      else location.hash=returnTo;
    }
  }catch(error){if(version===renderVersion)showError(error);}
  finally{btn.disabled=false;}
});
Promise.all([api('course'),api('me')]).then(async([content,student])=>{
  course=content;user=student;
  if(user) state=await api('progress');
  route();
}).catch(showError);
