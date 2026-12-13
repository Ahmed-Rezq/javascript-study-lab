const root=document.querySelector('#app'), menu=document.querySelector('#menu');
const fmt=new Intl.NumberFormat('ar-EG');
const n=value=>fmt.format(value);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const course=PUBLIC_COURSE;
const storageKey='javascript-lab-public-study-v2';
const legacyKey='javascript-lab-public-watched-v1';
const state=loadState();
let canSave=true, player, activeId, timer, resume=0, sentTime=0, sentWatch=false, readyYT;
function loadState(){
  const initial={progress:{},homework:{},created:new Date().toISOString()};
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(saved && saved.progress && saved.homework && Number.isFinite(Date.parse(saved.created))) return saved;
    const legacy=JSON.parse(localStorage.getItem(legacyKey)||'[]');
    if(Array.isArray(legacy)){
      for(const id of legacy){
        if(Number.isInteger(id)&&id>=1&&id<=course.lessons.length) initial.progress[id]={watched:true,seconds:0};
      }
    }
  }catch{}
  return initial;
}
function saveState(){
  try {localStorage.setItem(storageKey,JSON.stringify(state));}
  catch {canSave=false;}
}
const mascot=(i,extra='')=>'<span aria-hidden="true" class="mascot pose-'+(i%12)+' '+extra+'"></span>';
const button=(text,action,extra='')=>'<button type="button" class="btn '+extra+'" data-action="'+action+'">'+text+'</button>';
const trackName=lesson=>course.tracks[lesson.track][1];
const lessonOf=id=>course.lessons[id-1];
const watched=id=>Boolean(state.progress[id]?.watched);
const finished=id=>watched(id)&&Boolean(state.homework[id]);
const nextLesson=()=>course.lessons.find(item=>!finished(item.id)) || course.lessons.at(-1);
const linkFor=id=>'#lesson/'+id;
const dayLessons=day=>course.lessons.slice((day-1)*3,day*3);
const dateOf=day=>{
  const base=new Date(state.created);
  return new Intl.DateTimeFormat('ar-EG',{dateStyle:'medium',timeZone:'Africa/Cairo'}).format(new Date(base.getTime()+(day-1)*86400000));
};
function render(markup){
  const current=location.hash||'#home';
  const navLink=(href,label)=>'<a class="nav-tile" href="'+href+'"'+(current===href?' aria-current="page"':'')+'>'+label+'</a>';
  menu.innerHTML=navLink('#home','الرئيسية')+navLink('#plan','الخطة')+navLink('#progress','النتائج');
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
  const status=homework?(state.homework[lesson.id]?'الواجب مكتمل':'تطبيق عملي'):
    finished(lesson.id)?'اكتمل':watched(lesson.id)?'اتشاف':'الدرس '+n(lesson.id);
  return '<a class="lesson-card" href="'+(homework?homeworkLink(lesson.id):linkFor(lesson.id))+'"><span><small class="tag">'+escape(trackName(lesson))+'</small><strong>'+escape(lesson.title)+'</strong><small>'+status+' · اليوم '+n(lesson.day)+'</small></span>'+mascot(lesson.id*5)+'</a>';
}
const sections=[
  ['lessons','الشرح','فيديو لكل درس مرتّب حسب الفصل','watch',3],
  ['homework','الواجب','تمرين عملي بعد كل درس','work',5],
  ['challenges','التحديات','مسائل ومشاريع لكل فصل','build',9],
];
function home(){
  render('<div class="page-title"><p class="eyebrow">كورس أسامة الزيرو</p><h1>معمل <bdi>JavaScript</bdi></h1><p>اتفرّج على الشرح وطبّق كل درس. تقدّمك بيتحفظ على المتصفح ده.</p></div>'+
    '<section class="path-grid" aria-label="أقسام المعمل">'+sections.map(([path,title,desc,art,pose])=>
      '<a class="path-card path-'+art+'" href="#'+path+'"><span class="path-art" aria-hidden="true">'+
      '<span class="path-symbol">'+({watch:'▶',work:'✓',build:'{ }'}[art])+'</span>'+mascot(pose)+'</span>'+
      '<span class="path-copy"><strong>'+title+'</strong><span>'+desc+'</span></span></a>').join('')+'</section>');
}
let showAll=12;
function catalog(homework){
  const title=homework?'واجبات الدروس':'شرح الدروس';
  const next=nextLesson();
  render('<div class="page-title"><h1>'+title+'</h1><p>'+(homework?'لكل درس تطبيق قصير. علّمه كمكتمل بعد ما تخلصه.':'افتح الفيديو أو كمّل من آخر درس بتذاكره.')+'</p></div>'+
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
  const items=course.lessons.filter(item=>(select.value===''||item.track===Number(select.value)) && (!find || (item.title+' '+item.original+' '+trackName(item)+' '+item.id).toLocaleLowerCase('ar').includes(find.replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-1632)))));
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
  const done=Boolean(state.homework[lesson.id]);
  render('<div class="page-title"><p class="eyebrow">'+escape(trackName(lesson))+' · الدرس '+n(lesson.id)+'</p><h1>'+escape(lesson.title)+'</h1>'+
    '<div class="row"><a href="#homework">كل الواجبات</a><a href="'+linkFor(lesson.id)+'">شرح الدرس</a></div></div>'+
    '<section class="panel stack homework-panel" id="quiz"><h2>واجب الدرس</h2><p>'+escape(lesson.practice)+'</p>'+
    '<label class="choice"><input type="checkbox" id="practice-done" '+(done?'checked':'')+'><span>خلصت التطبيق</span></label>'+
    '<p data-status role="status"></p><a href="#progress">ركن النتائج</a></section>');
  root.querySelector('#practice-done').addEventListener('change',event=>{
    if(event.target.checked) state.homework[lesson.id]=new Date().toISOString();
    else delete state.homework[lesson.id];
    saveState();
    showStatus(canSave?'اتحدّث سجل الواجب.':'التغيير موجود طول ما الصفحة مفتوحة. المتصفح مانع الحفظ.');
  });
}
function plan(){
  const next=nextLesson();
  render('<div class="page-title"><p class="eyebrow">٣ دروس في اليوم</p><h1>خطة المذاكرة</h1><p>الخطة بتبدأ من أول يوم فتحت فيه المعمل على المتصفح ده. تقدر تفتح أي درس في أي وقت.</p></div>'+
    '<section class="plan">'+Array.from({length:course.lessons.at(-1).day},(_,i)=>{
      const day=i+1, lessons=dayLessons(day), done=lessons.filter(l=>finished(l.id)).length;
      return '<details class="panel day" '+(day===next.day?'open':'')+'><summary><strong>اليوم '+n(day)+'</strong><span>'+dateOf(day)+'</span><small>'+n(done)+' من '+n(lessons.length)+' مكتمل</small></summary><div class="day-cards">'+lessons.map(lesson=>card(lesson)).join('')+'</div></details>';
    }).join('')+'</section>');
  root.querySelector('details[open]')?.classList.add('current-day');
}
function progress(){
  const completed=course.lessons.filter(item=>finished(item.id)).length;
  const views=course.lessons.filter(item=>watched(item.id)).length;
  const practice=course.lessons.filter(item=>state.homework[item.id]);
  render('<div class="page-title"><p class="eyebrow">سجل المذاكرة</p><h1>نتائجي</h1><p>التقدّم محفوظ على المتصفح ده.</p></div>'+
    '<section class="stats"><div><strong>'+n(completed)+'</strong><span>درس مكتمل</span></div><div><strong>'+n(views)+'</strong><span>فيديو اتشاف</span></div><div><strong>'+n(practice.length)+'</strong><span>واجب مكتمل</span></div></section>'+
    '<section class="panel stack"><h2>الواجبات المكتملة</h2>'+(practice.length?'<ul>'+practice.map(item=>
      '<li><a href="'+homeworkLink(item.id)+'">'+escape(item.title)+'</a></li>').join('')+'</ul>':'<p>أول واجب تعلّمه كمكتمل هيظهر هنا.</p>')+'</section>');
}
function lessonPage(lesson){
  resume=state.progress[lesson.id]?.seconds??0;
  sentTime=resume;sentWatch=watched(lesson.id);
  activeId=lesson.id;
  render('<section class="lesson-top"><div><p class="eyebrow">'+escape(trackName(lesson))+' · اليوم '+n(lesson.day)+'</p><h1>'+escape(lesson.title)+'</h1><p>الدرس '+n(lesson.id)+' من '+n(188)+'</p></div><a href="#plan">خطة المذاكرة</a></section>'+
    '<div class="lesson-layout"><div class="stack"><section class="panel video-panel stack"><div class="video-frame" id="player"><iframe id="lesson-video" title="شرح '+escape(lesson.title)+'" src="https://www.youtube-nocookie.com/embed/'+lesson.video+'?enablejsapi=1&amp;playsinline=1&amp;start='+resume+'&amp;origin='+encodeURIComponent(location.origin)+'" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>'+
    '<div class="row video-actions"><a href="https://www.youtube.com/watch?v='+lesson.video+'" target="_blank" rel="noopener">افتح على YouTube</a>'+
    button(sentWatch?'اتسجّلت المشاهدة':'علّم الفيديو كمُشاهد','watched','ghost')+'</div><p data-status role="status"></p></section>'+
    '<p><a href="'+escape(lesson.source)+'" target="_blank" rel="noopener">صفحة الدرس الأصلية</a></p>'+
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
      if(activeId!==id) return;
      if(e.data===window.YT.PlayerState.ENDED) savePosition(true);
      if(e.data===window.YT.PlayerState.PAUSED) savePosition();
    },
  }});
  timer=setInterval(()=>{if(activeId===id && player?.getPlayerState?.()===window.YT.PlayerState.PLAYING) savePosition();},10000);
}
function savePosition(mark=false){
  if(!activeId) return;
  const id=activeId;
  const t=player?.getCurrentTime?.();
  const seconds=Number.isFinite(t)?Math.max(0,Math.min(14400,Math.floor(t))):resume;
  const done=mark||sentWatch;
  if(seconds===sentTime && done===sentWatch && !mark) return;
  sentTime=seconds;sentWatch=done;
  state.progress[id]={seconds,watched:done};
  saveState();
  if(mark){
    const btn=root.querySelector('[data-action="watched"]');
    if(btn)btn.textContent='اتسجّلت المشاهدة';
    showStatus(canSave?'تم حفظ المشاهدة.':'المتصفح مانع حفظ التقدّم.');
  }
}
function stopPlayback(){
  savePosition();
  clearInterval(timer);
  player?.destroy?.();
  player=null;activeId=null;
}
function route(){
  stopPlayback();
  const path=location.hash.slice(1)||'home';
  const match=path.match(/^(lesson|homework)\/(\d+)$/);
  const lesson=match&&lessonOf(Number(match[2]));
  if(lesson) (match[1]==='homework'?homeworkPage:lessonPage)(lesson);
  else if(path==='lessons'||path==='homework') {showAll=12;catalog(path==='homework');}
  else if(path==='challenges') challenges();
  else if(path==='plan') plan();
  else if(path==='progress') progress();
  else {showAll=12;home();}
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',()=>savePosition());
document.addEventListener('input',event=>{
  if(event.target.matches('#search,#track')){showAll=12;updateCards();}
});
document.addEventListener('click',event=>{
  const action=event.target.closest('button[data-action]')?.dataset.action;
  if(action==='more'){showAll+=12;updateCards();}
  if(action==='watched') savePosition(true);
});
saveState();
try{route();}catch(error){showError(error);}
