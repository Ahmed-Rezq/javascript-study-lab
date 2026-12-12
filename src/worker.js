const encoder = new TextEncoder();
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const cookie = '__Host-lab_session';
const index = new Map(COURSE.map(lesson => [lesson.id, lesson]));
const visible = COURSE.map(({quiz,...lesson}) => ({...lesson,quiz:{prompt:quiz.prompt,choices:quiz.choices}}));
const publicCourse = JSON.stringify({tracks:TRACKS,lessons:visible,challenges:CHALLENGES});
const hex = data => Array.from(new Uint8Array(data), b=>b.toString(16).padStart(2,'0')).join('');
const digest = async value => hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const json = (data,status=200,headers={}) => Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
const fail = (message,status=400) => json({error:message},status);
const iso = () => new Date().toISOString();
const cookieHeader = (value,age) => cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const cleanName = value => typeof value==='string' ? value.trim().replace(/\s+/g,' ').normalize('NFC') : '';
const sessionToken = req => req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-lab_session=([a-f0-9]{64})(?:;|$)/)?.[1];

async function credentialHash(env,value) {
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.LAB_CODE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)));
}
async function limit(req,db) {
  const now=Date.now();
  const local=await digest('login:'+ (req.headers.get('CF-Connecting-IP') || 'unknown'));
  const hit=(key,cap)=>db.prepare('INSERT INTO limits VALUES (?,?,?) ON CONFLICT(bucket) DO UPDATE SET count=MIN(limits.count+1,?) RETURNING count').bind(key,1,now+600000,cap+1);
  const [,ip,total]=await db.batch([
    db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),hit(local,25),hit('course-total',500),
  ]);
  return ip.results[0].count<=25 && total.results[0].count<=500;
}
async function startSession(db,student) {
  const token=hex(crypto.getRandomValues(new Uint8Array(32)));
  const age=60*60*24*30;
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(token),student.id,Date.now()+age*1000),
  ]);
  return { 'Set-Cookie':cookieHeader(token,age) };
}
async function auth(req,env,body,register) {
  if(!env.LAB_CODE_SECRET) return fail('تسجيل الدخول غير متاح مؤقتًا.',503);
  const db=env.DB;
  if(!await limit(req,db)) return fail('محاولات كثيرة. جرّب بعد دقائق.',429);
  const name=cleanName(body.name);
  if(name.length<2 || name.length>70) return fail('اكتب اسمًا من حرفين إلى ٧٠ حرفًا.');
  if(register) {
    for(let attempt=0;attempt<3;attempt++){
      const raw=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>alphabet[b&31]).join('');
      const student={id:crypto.randomUUID(),name,created:iso()};
      const saved=await db.prepare('INSERT INTO students VALUES (?,?,?,?) ON CONFLICT(code) DO NOTHING')
        .bind(student.id,name,await credentialHash(env,raw),student.created).run();
      if(!saved.meta.changes) continue;
      return json({name,created:student.created,code:raw.slice(0,4)+'-'+raw.slice(4)},201,await startSession(db,student));
    }
    return fail('تعذّر إنشاء الحساب دلوقتي. جرّب مرة تانية.',503);
  }
  const raw=typeof body.code==='string' && body.code.length<=24 ? body.code.replace(/[\s-]/g,'').toUpperCase() : '';
  if(raw.length!==8 || [...raw].some(c=>!alphabet.includes(c))) return fail('اكتب الكود من ٨ حروف أو أرقام.');
  const student=await db.prepare('SELECT id,name,created FROM students WHERE code=?').bind(await credentialHash(env,raw)).first();
  if(!student || student.name.toLocaleLowerCase('ar')!==name.toLocaleLowerCase('ar')) return fail('الاسم أو الكود غير صحيح.',401);
  return json({name:student.name,created:student.created},200,await startSession(db,student));
}
async function studentOf(req,db) {
  const token=sessionToken(req);
  if(!token) return null;
  return db.prepare('SELECT students.id,name,created FROM students JOIN sessions ON sessions.student=students.id WHERE sessions.token=? AND expires>?')
    .bind(await digest(token),Date.now()).first();
}
async function bodyOf(req) {
  if(!req.headers.get('Content-Type')?.startsWith('application/json')) return null;
  const reader=req.body?.getReader();
  if(!reader) return null;
  const decoder=new TextDecoder();
  let value='',size=0;
  for(;;){
    const {value:chunk,done}=await reader.read();
    if(done) break;
    size+=chunk.byteLength;
    if(size>4096){await reader.cancel();return null;}
    value+=decoder.decode(chunk,{stream:true});
  }
  try{const body=JSON.parse(value+decoder.decode());return body && typeof body==='object' && !Array.isArray(body) ? body :null;}
  catch{return null;}
}
async function api(req,env,url) {
  const {pathname:path}=url;
  if(req.method==='GET' && path==='/api/course') return new Response(publicCourse,{headers:{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache',
  }});
  if(req.method!=='GET' && req.method!=='POST') return fail('الطلب غير مدعوم.',405);
  if(req.method==='POST' && req.headers.get('Origin')!==url.origin) return fail('الطلب من مصدر غير مسموح.',403);
  const body=req.method==='POST' ? await bodyOf(req) : null;
  if(req.method==='POST' && !body) return fail('الطلب غير صالح.');
  if(path==='/api/register' && body) return auth(req,env,body,true);
  if(path==='/api/login' && body) return auth(req,env,body,false);
  const db=env.DB;
  const student=await studentOf(req,db);
  if(path==='/api/me' && !body) return json(student ? {name:student.name,created:student.created} : null);
  if(!student) return fail('سجّل دخولك عشان تحفظ التقدّم.',401);
  if(path==='/api/logout' && body) {
    await db.prepare('DELETE FROM sessions WHERE token=?').bind(await digest(sessionToken(req))).run();
    return json({ok:true},200,{'Set-Cookie':cookieHeader('',0)});
  }
  if(path==='/api/progress' && !body){
    const [progress,quizzes]=await db.batch([
      db.prepare('SELECT lesson,seconds,watched,updated FROM progress WHERE student=? ORDER BY updated DESC').bind(student.id),
      db.prepare('SELECT id,lesson,selected,score,attempted FROM quiz_attempts WHERE student=? ORDER BY attempted DESC, rowid DESC').bind(student.id),
    ]);
    return json({progress:progress.results,quizzes:quizzes.results});
  }
  const lesson=index.get(body?.lesson);
  if(!lesson) return fail('الدرس غير موجود.',404);
  if(path==='/api/progress' && body) {
    if(!Number.isInteger(body.seconds) || body.seconds<0 || body.seconds>14400 || typeof body.watched!=='boolean') return fail('حالة الدرس غير صالحة.');
    const data=await db.prepare(
      'INSERT INTO progress VALUES (?,?,?,?,?) ON CONFLICT(student,lesson) DO UPDATE SET seconds=excluded.seconds,watched=MAX(progress.watched,excluded.watched),updated=excluded.updated RETURNING lesson,seconds,watched,updated'
    ).bind(student.id,lesson.id,body.seconds,Number(body.watched),iso()).first();
    return json(data);
  }
  if(path==='/api/quiz' && body) {
    if(typeof body.id!=='string'||!/^[a-f0-9-]{36}$/.test(body.id) ||
      !Number.isInteger(body.selected)||body.selected<0||body.selected>=lesson.quiz.choices.length) return fail('اختار إجابة قبل التسليم.');
    const score=Number(body.selected===lesson.quiz.correct);
    const [,saved]=await db.batch([
      db.prepare('INSERT INTO quiz_attempts VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(body.id,student.id,lesson.id,body.selected,score,iso()),
      db.prepare('SELECT id, lesson, selected, score, attempted FROM quiz_attempts WHERE id=? AND student=? AND lesson=?').bind(body.id,student.id,lesson.id),
    ]);
    return saved.results[0] ? json({...saved.results[0],correct:lesson.quiz.correct}) : fail('تعذّر حفظ المحاولة.',409);
  }
  return fail('الصفحة غير موجودة.',404);
}
function audioRange(req, bytes, headers) {
  headers['Accept-Ranges']='bytes';
  headers['Content-Length']=String(bytes.length);
  const match=req.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/);
  if(req.method==='HEAD'||!match||(!match[1]&&!match[2]))
    return new Response(req.method==='HEAD'?null:bytes,{headers});
  const start=match[1]?Number(match[1]):Math.max(0,bytes.length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
  if(start>=bytes.length||end<start)
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.length}});
  headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length;
  headers['Content-Length']=String(end-start+1);
  return new Response(bytes.subarray(start,end+1),{status:206,headers});
}
export default {
  async fetch(req,env){
    const url=new URL(req.url);
    try{
      if(url.pathname.startsWith('/api/')) return await api(req,env,url);
      if(req.method!=='GET'&&req.method!=='HEAD') return fail('الطلب غير مدعوم.',405);
      const asset=ASSETS[url.pathname==='/'?'/index.html':url.pathname];
      if(!asset) return new Response('الصفحة غير موجودة.',{status:404});
      const headers={
        'Content-Type':asset[0], 'Cache-Control':url.pathname.startsWith('/assets/')?'public, max-age=86400':'no-cache',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
        'Content-Security-Policy':"default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; img-src 'self' data:; style-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
      };
      if(asset[0]==='audio/mpeg') return audioRange(req,Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)),headers);
      return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)),{headers});
    }catch(error){console.error('Course request failed',error.name);return fail('تعذّر تنفيذ الطلب. جرّب تاني.',503);}
  }
};
