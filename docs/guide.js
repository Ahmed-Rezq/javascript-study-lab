(() => {
  const themeButton = document.querySelector('#theme-button');
  const page = document.documentElement;
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try { preference = localStorage.getItem('js-lab-theme'); } catch {}
  function setTheme(theme) {
    page.dataset.theme = theme;
    themeButton.textContent = theme==='dark' ? 'الوضع النهاري' : 'الوضع الليلي';
    themeButton.setAttribute('aria-pressed', String(theme==='dark'));
  }
  setTheme(preference || (systemTheme.matches ? 'dark' : 'light'));
  themeButton.addEventListener('click', () => {
    preference = page.dataset.theme==='dark' ? 'light' : 'dark';
    setTheme(preference);
    try { localStorage.setItem('js-lab-theme',preference); } catch {}
  });
  systemTheme.addEventListener('change',event => {
    if(!preference) setTheme(event.matches ? 'dark' : 'light');
  });

  const guide = document.querySelector('#guide');
  const toggle = document.querySelector('#guide-toggle');
  const voice = document.querySelector('#guide-voice');
  const hint = document.querySelector('#guide-hint');
  const walker = document.querySelector('#walker');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const speech = window.speechSynthesis;
  const speechAvailable = Boolean(speech && window.SpeechSynthesisUtterance);
  const recording = new Audio();
  recording.preload='none';
  const descriptions = [
    ['a[href="#lessons"]','هنا كل دروس الكورس.'],
    ['a[href="#plan"]','دي خطتك: تلات فيديوهات في اليوم.'],
    ['a[href="#progress"]','هنا تقدّمك ونتايج الكويزات.'],
    ['.homework-panel','طبّق التمرين وعلّمه كمكتمل لما تخلصه.',false],
    ['#theme-button','من هنا تغيّر بين الليلي والنهاري.'],
    ['label.search, #search','اكتب اسم الدرس أو الفكرة اللي بتدور عليها.'],
    ['label:has(#track), #track','اختار الموضوع عشان تشوف دروسه.'],
    ['.lesson-card','افتح الدرس عشان تشوف الفيديو وتعمل الواجب.',false],
    ['.day > summary','افتح اليوم وشوف الدروس اللي عليك.'],
    ['.video-panel, #player','ده فيديو الدرس.',false],
    ['[data-action="watched"]','دوس هنا بعد ما تتفرج عشان تسجّل المشاهدة.'],
    ['#practice-done','علّم التمرين بعد ما تخلصه.',false],
    ['.challenge','افتح الفصل عشان تشوف المسألة والمشروع.',false],
    ['a[href^="#homework/"]','افتح التطبيق العملي للدرس.',false],
    ['.playlist','من هنا تنقل بين دروس النهارده.'],
    ['.stats','الأرقام دي بتلخّص الكورس أو تقدّمك.'],
    ['.hero a[href^="#lesson/"]','من هنا تبدأ، أو ترجع للدرس اللي مكمّلتوش.'],
  ];
  const supported = Object.fromEntries(descriptions);
  const selector = descriptions.map(([key])=>key).join(',');
  let expanded = true, voiceOn = false, delay, walkEnd, speechVersion = 0, lastTarget, position = 0;
  function stopVoice() {
    speechVersion++;
    recording.pause();
    recording.onended=null;
    speech?.cancel();
    guide.classList.remove('talking');
  }
  function setVoice(value) {
    voiceOn=value;
    voice.textContent=voiceOn ? 'أوقف الصوت' : 'شغّل الصوت';
    voice.setAttribute('aria-pressed',String(voiceOn));
    if(!value) stopVoice();
  }
  function voiceFallback(text,version) {
    if(!speechAvailable) {
      setVoice(false);
      voice.textContent='جرّب تشغيل الصوت تاني';
      return;
    }
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang='ar-EG';
    const voices=speech.getVoices();
    const arabic=voices.find(item=>item.lang.toLowerCase()==='ar-eg')||voices.find(item=>item.lang.toLowerCase().startsWith('ar'));
    if(arabic) utterance.voice=arabic;
    utterance.rate=0.92;
    utterance.onstart=()=>{if(version===speechVersion) guide.classList.add('talking');};
    utterance.onend=()=>{if(version===speechVersion) guide.classList.remove('talking');};
    utterance.onerror=event=>{
      if(version!==speechVersion) return;
      guide.classList.remove('talking');
      if(event.error==='canceled'||event.error==='interrupted') return;
      setVoice(false);
      voice.textContent='جرّب تشغيل الصوت تاني';
    };
    speech.speak(utterance);
  }
  function speak(text) {
    if(!voiceOn || !expanded) return;
    stopVoice();
    const version=speechVersion;
    const clip=descriptions.findIndex(([,message])=>message===text)+1;
    if(descriptions[clip-1]?.[2]===false){voiceFallback(text,version);return;}
    recording.src='./assets/guide-audio-v2/'+clip+'.mp3';
    recording.onended=()=>{if(version===speechVersion) guide.classList.remove('talking');};
    recording.play().then(()=>{
      if(version===speechVersion) guide.classList.add('talking');
    }).catch(()=>{
      if(version===speechVersion) voiceFallback(text,version);
    });
  }
  function walkTo(element) {
    if(reduced.matches||innerWidth<=640) return;
    const box=element.getBoundingClientRect();
    const rightLimit=Math.max(0,Math.min(innerWidth-110,innerWidth*0.55));
    const next=Math.min(rightLimit,Math.max(0,Math.round(box.left+box.width/2-84)));
    if(Math.abs(position-next)<20)return;
    walker.classList.toggle('faces-left',next<position);
    position=next;
    walker.classList.add('walking');
    walker.style.transform='translateX('+position+'px)';
    clearTimeout(walkEnd);
    walkEnd=setTimeout(()=>walker.classList.remove('walking'),760);
  }
  function describe(event) {
    if(!expanded || !(event.target instanceof Element)) return;
    const target=event.target.closest(selector);
    if(!target || target===lastTarget) return;
    if(event.type==='pointerover' && event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    const key=descriptions.find(([match])=>target.matches(match))?.[0];
    if(!key) return;
    clearTimeout(delay);
    delay=setTimeout(()=>{
      if(!expanded||!target.isConnected) return;
      lastTarget=target;
      walkTo(target);
      const message=supported[key];
      if(hint.textContent!==message){hint.textContent=message;speak(message);}
    },event.type==='pointerover'?245:0);
  }
  document.addEventListener('pointerover',event=>{
    if(event.pointerType!=='touch') describe(event);
  });
  document.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch') describe(event);
  });
  document.addEventListener('focusin',describe);
  document.addEventListener('pointerout',event=>{
    if(!(event.target instanceof Element))return;
    const from=event.target.closest(selector);
    if(from && !(event.relatedTarget instanceof Node && from.contains(event.relatedTarget))) clearTimeout(delay);
  });
  toggle.addEventListener('click',()=>{
    expanded=!expanded;
    toggle.textContent=expanded?'إخفاء المساعد':'إظهار المساعد';
    toggle.setAttribute('aria-expanded',String(expanded));
    guide.classList.toggle('collapsed',!expanded);
    if(!expanded){clearTimeout(delay);stopVoice();}
    else {lastTarget=null;}
  });
  voice.addEventListener('click',()=>{
    setVoice(!voiceOn);
    if(voiceOn) speak(hint.textContent);
  });
  window.addEventListener('hashchange',()=>{
    lastTarget=null;
    clearTimeout(delay);
    stopVoice();
  });
  window.addEventListener('resize',()=>{
    position=0;
    walker.style.transform='';
  });
})();
