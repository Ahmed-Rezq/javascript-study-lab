import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
const read = path => readFile(path,'utf8');
const official = JSON.parse(await read('content/catalog.json'));
const notes = (await read('content/lessons.txt')).trim().split('\n');
if(official.length!==188 || notes.length!==188 || new Set(official.map(item=>item.video)).size!==188) throw Error('Unexpected course length or duplicate video');
const tracks=[
 [1,'البداية'],[10,'القيم والمتغيرات'],[18,'الأرقام والمعاملات'],[27,'النصوص'],[31,'الشروط والقرارات'],
 [40,'المصفوفات'],[48,'الحلقات'],[57,'الدوال والنطاق'],[71,'دوال المصفوفات'],[79,'الكائنات'],
 [86,'DOM'],[102,'BOM والتخزين'],[115,'التفكيك'],[123,'المجموعات والخرائط'],[134,'التعبيرات النمطية'],
 [147,'البرمجة الكائنية'],[159,'الوقت والوحدات'],[169,'البيانات وواجهات API'],[179,'Promises وAsync'],
];
const challenges=(await read('content/challenges.txt')).trim().split('\n').map(line=>line.split('|'));
if(challenges.length!==tracks.length || challenges.some(item=>item.length!==4||item.some(part=>!part.trim()))) throw Error('Missing chapter challenges');
const pdfs=(await readdir('assets/notes').catch(error=>{if(error.code==='ENOENT')return [];throw error;}));
const course=official.map((lesson,i)=>{
 const [title,note,example,practice,prompt,correct,wrong,other]=notes[i].split('|');
 if(Object.values({title,note,example,practice,prompt,correct,wrong,other}).some(x=>!x)||lesson.id!==i+1||!/^[a-zA-Z0-9_-]{11}$/.test(lesson.video)) throw Error('Lesson '+(i+1)+' is incomplete');
 const options=[correct,wrong,other];
 const rotate=lesson.id%3;
 const choices=options.slice(rotate).concat(options.slice(0,rotate));
 const track=tracks.findLastIndex(group=>group[0]<=lesson.id);
 return {id:lesson.id,video:lesson.video,source:lesson.source,title,note,example,practice,track,day:Math.ceil(lesson.id/3),
  quiz:{prompt,choices,correct:choices.indexOf(correct)},
  pdf:pdfs.includes('lesson-'+String(lesson.id).padStart(3,'0')+'.pdf')?'/assets/notes/lesson-'+String(lesson.id).padStart(3,'0')+'.pdf':null};
});
const assets={};
for(const [path,mime] of Object.entries({'src/index.html':'text/html; charset=utf-8','src/app.js':'application/javascript; charset=utf-8','src/guide.js':'application/javascript; charset=utf-8','src/styles.css':'text/css; charset=utf-8','assets/exam-mascot-hero.webp':'image/webp','assets/exam-mascot-poses.webp':'image/webp','assets/ahmed-walk-v1.webp':'image/webp'})){
 assets['/'+path.replace('src/','')]=[mime,await readFile(path,'base64')];
}
for(const name of pdfs.filter(name=>/^lesson-\d{3}\.pdf$/.test(name))){
 const bytes=await readFile('assets/notes/'+name);
 if(bytes.subarray(0,5).toString()!=='%PDF-') throw Error('Invalid PDF '+name);
 assets['/assets/notes/'+name]=['application/pdf',bytes.toString('base64')];
}
const clips=(await readdir('assets/guide-audio-v2')).filter(name=>/^\d+\.mp3$/.test(name));
const guide=await read('src/guide.js');
const hints=guide.split('const descriptions = [')[1].split('];')[0].match(/^\s*\['/gm).length;
for(let i=0;i<=hints;i++){
 const name=i+'.mp3';
 if(!clips.includes(name)) throw Error('Missing narrator audio '+name);
 assets['/assets/guide-audio-v2/'+name]=['audio/mpeg',await readFile('assets/guide-audio-v2/'+name,'base64')];
}
await mkdir('dist/server',{recursive:true});
await writeFile('dist/server/index.js','const COURSE='+JSON.stringify(course)+';\nconst TRACKS='+JSON.stringify(tracks)+';\nconst CHALLENGES='+JSON.stringify(challenges)+';\nconst ASSETS='+JSON.stringify(assets)+';\n'+await read('src/worker.js'));
try {
 const hosting=await readFile('.openai/hosting.json');
 await mkdir('dist/.openai',{recursive:true});
 await writeFile('dist/.openai/hosting.json',hosting);
} catch (error) {
 if(error.code!=='ENOENT') throw error;
}
await cp('drizzle','dist/drizzle',{recursive:true});
