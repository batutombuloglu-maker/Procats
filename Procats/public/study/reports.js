import {isMistake} from './mistakes.js';
import {tr} from './locale.js';
import {subjects,week,dateKey,timeSlices,average} from './core.js';
import {el,box,row,split,stack,small,title,btn,field,input,select,dialog,save,check,card,toast,download} from './ui.js';
const fmt=n=>n==null?'—':Number(n.toFixed(2)).toLocaleString('tr-TR');
const min=ms=>Math.round(ms/60000);
const hhmm=ms=>new Date(ms).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
const total=(items,get)=>items.reduce((a,b)=>a+get(b),0);
const stat=(label,val)=>box('sx-block',small(label),el('strong','sx-num',val));
function meter(name,num,max,suffix=''){
 const p=el('progress');p.max=Math.max(1,max);p.value=Math.max(0,num);
 return stack(split(el('span','',name),small(fmt(num)+suffix)),p);
}
export function setupReports(db,review,refresh){
 let date=dateKey(),offset=0,examFilter='tyt:',selected=null;
 const key='study_running_v1',k=window.procatsStorage;
 const timer=document.querySelector('#view-timers .timer-duration-controls');
 const choose=btn(tr('Ders seç · İsteğe bağlı'),()=>track());
 const picker=box('sx sx-picker',choose);timer.append(picker);
 let running;try{running=JSON.parse(k.getItem(key)||'null')}catch{}
 function update(){
  choose.textContent=selected?selected.subject+(selected.topic?' · '+selected.topic:''):tr('Ders seç · İsteğe bağlı');
  choose.disabled=Boolean(running);
 }
 function track(s,t){
  const d=dialog(tr('Süreyi derse bağla')),sub=select([...subjects,'Mola'],s||selected?.subject),topic=input('İsteğe bağlı',t||selected?.topic);
  d.body.append(field(tr('Ders'),sub),field(tr('Konu'),topic),small('Başlat ile takip başlar. Duraklatınca veya süre bitince çalışma zaman çizelgesine eklenir.'));
  if(selected)d.body.append(btn(tr('Dersi kaldır'),()=>{selected=null;update();d.close()}));
  save(d,()=>{selected={subject:sub.value,topic:topic.value.trim()};update();
   if(window.ProcatsTimerState().running&&!window.ProcatsCycle?.state())window.ProcatsTrackTimer('start')},'Seç');
 }
 function log(data){
  const slices=timeSlices(data.start,data.end);
  check(slices.length,'Süreyi kontrol et.');
  for(const part of slices){
   const nonce=data.token+'-'+part.start;
   if(data.token&&db.all('session').some(x=>x.nonce===nonce))continue;
   db.put('session',{...data,...part,nonce,questions:part.start===data.start?data.questions:0});
  }
 }
 window.ProcatsTrackTimer=action=>{
  try{
   const state=window.ProcatsTimerState();
   if(action==='start'&&selected&&!running){
    running={...selected,start:Date.now(),end:state.endTime,token:crypto.randomUUID(),questions:0};
    k.setItem(key,JSON.stringify(running));
   }else if(action!=='start'&&running){
    const end=action==='finish'?running.end:Math.min(Date.now(),running.end);
    if(end>running.start)log({...running,end});
    running=null;k.setItem(key,'null');
   }
   update();refresh();
  }catch{toast('Süre kaydı tamamlanamadı. Arşiv durumunu kontrol et.')}
 };
 if(running){
  selected={topic:running.topic,subject:running.subject};
  if(!window.ProcatsTimerState().running)window.ProcatsTrackTimer('stop');
 }
 update();
 window.ProcatsLogReview=(r,at)=>{
  try{
   const day=dateKey(at),prev=db.all('log').find(x=>x.date===day);
   db.put('log',{date:day,count:(prev?.count||0)+1},prev);
  }catch{toast('Tekrar kaydedildi. Haftalık sayı güncellenemedi.')}
 };
 function editSession(old){
  const d=dialog(old?'Çalışmayı düzenle':'Çalışma ekle'),sub=select([...subjects,'Mola'],old?.subject),topic=input(tr('Konu'),old?.topic),start=input(tr('Başlangıç'),old?hhmm(old.start):hhmm(Date.now()-45*60000),'time'),length=input(tr('Dakika'),old?Math.max(1,min(old.end-old.start)):45,'number'),count=input(tr('Soru sayısı'),old?.questions||0,'number'),day=input(tr('Tarih'),old?.date||date,'date');
  d.body.append(box('sx-grid',field(tr('Ders'),sub),field(tr('Konu'),topic)),field(tr('Tarih'),day),row(field(tr('Başlangıç'),start),field(tr('Dakika'),length),field(tr('Soru sayısı'),count)));
  if(old)d.body.append(btn('Kaydı sil',()=>{if(confirm('Bu çalışma kaydı silinsin mi?')){db.remove(old);d.close();refresh()}}));
  save(d,()=>{
   const a=+new Date(day.value+'T'+start.value),n=+length.value,q=+count.value;
   check(Number.isFinite(a)&&Number.isInteger(n)&&n>0&&n<=1440&&Number.isInteger(q)&&q>=0&&q<=100000,'Tarihi, dakikayı ve soru sayısını kontrol et.');
   const data={subject:sub.value,topic:topic.value.trim(),start:a,end:a+n*60000,date:day.value,questions:sub.value==='Mola'?0:q};
   if(old){check(timeSlices(a,data.end).length===1,'Gece yarısını geçen çalışmayı ayrı kaydet.');db.put('session',data,old)}
   else log(data);
   date=day.value;ProcatsCalendar.select(date);refresh();
  });
 }
 const entries=()=>ProcatsPlanning.dayEntries(days,tasks);
 const duration=n=>ProcatsPlanning.duration(n,document.documentElement.lang);
 function editTask(task){
  const d=dialog(tr('Çalışma kaydı'));
  const minutes=task.studyMinutes||0;
  const number=(label,value,max)=>{
   const n=input(tr(label),value||'','number');n.max=max;n.min=0;n.step=1;n.inputMode='numeric';n.placeholder='0';
   return n;
  };
  const hours=number('Saat',Math.floor(minutes/60),24),mins=number('Dakika',minutes%60,1440),qs=number('Soru sayısı',task.studyQuestions,100000);
  const totalTime=small('');
  const show=()=>{const t=+hours.value*60+ +mins.value;totalTime.textContent=t>0&&t<=1440?(t>=60?duration(t)+' · '+t+' dk':duration(t)):'0 dk'};
  hours.oninput=mins.oninput=show;show();
  const quick=row(...[15,30,45,60,90].map(n=>btn(duration(n),()=>{hours.value=Math.floor(n/60);mins.value=n%60;show()})));
  quick.classList.add('sx-quick');
  d.body.append(title(task.title),box('sx-duration',field(tr('Saat'),hours),field(tr('Dakika'),mins)),quick,totalTime,field(tr('Soru sayısı'),qs));
  save(d,()=>{
   const time=+hours.value*60+ +mins.value;
   check([hours,mins,qs].every(n=>n.validity.valid&&Number.isInteger(+n.value))&&time<=1440,'Süre en fazla 24 saat olabilir. Negatif veya kesirli sayı girme.');
   check(saveTaskStudy(task,time,+qs.value),'Görev değişti veya kaydedilemedi. Tekrar açıp dene.');
   refresh();
  });
 }
 window.ProcatsStudyTask=editTask;
 function taskList(items){
  const heading=split(title(tr('Görevler')+' · '+items.length),btn(tr('Görevleri aç'),()=>{switchView('tasks');ProcatsCalendar.select(date)}));
  const block=box('sx-block sx-task-list',heading);
  if(!items.length)block.append(small(tr('Bu gün için görev yok.')));
  items.forEach(({task,minutes,questions},i)=>{
   const line=btn('',()=>editTask(task),'sx-task-line');
   const badge=el('span','sx-order',task.completed?'✓':String(i+1).padStart(2,'0'));
   const status=task.completed?'Tamamlandı':task.missed?'Yapılmadı':'Başlanmadı';
   line.classList.toggle('sx-complete',task.completed);
   line.append(badge,stack(el('strong','',task.title),small([task.completed||task.missed?tr(status):'',questions?questions+' soru':''].filter(Boolean).join(' · ')||tr('Soru sayısı')+' · 0')),el('span','sx-time',duration(minutes)));
   block.append(line);
  });
  return block;
 }
 function timeline(body){
  date=ProcatsCalendar.selected||date;
  const assigned=entries().filter(x=>x.date===date);
  const day=input(tr('Tarih'),date,'date');day.onchange=()=>{if(day.value&&ProcatsCalendarCore.parse(day.value)){date=day.value;ProcatsCalendar.select(date);refresh()}};
  const data=db.all('session').filter(x=>x.date===date).sort((a,b)=>a.start-b.start);
  const work=data.filter(x=>x.subject!=='Mola');
  body.append(split(day,btn(tr('＋ Çalışma ekle'),()=>editSession(),'sx-primary')),box('sx-grid',stat(tr('Çalışma'),(min(total(work,x=>x.end-x.start))+total(assigned,x=>x.minutes))+' dk'),stat(tr('Çözülen soru'),total(work,x=>x.questions)+total(assigned,x=>x.questions)),stat(tr('Mola'),min(total(data.filter(x=>x.subject==='Mola'),x=>x.end-x.start))+' dk')));
  body.append(taskList(assigned));
  const list=box('sx-block',split(title(tr('Görevden bağımsız kayıtlar')),btn(tr('Sayacı aç'),()=>switchView('timers'))));
  data.forEach(x=>{
   const b=btn('',()=>editSession(x),'sx-line');b.append(el('strong','',hhmm(x.start)),stack(el('strong','',x.subject),small(x.topic||hhmm(x.end))),small(min(x.end-x.start)+' dk'+(x.questions?' · '+x.questions+' soru':'')));
   list.append(b);
  });
  if(!data.length)list.append(small('Sayaçlarda ders seçip süreyi başlat veya buradan elle kayıt ekle.'));
  body.append(list);
 }
 const typed=r=>r.type+':'+(ProcatsExamData.tracks(r.type).length?r.track||'':'');
 function analyses(body){
  const options=[...new Set(['tyt:',...examRecords.map(typed)])];
  if(!options.includes(examFilter))examFilter=options[0];
  const sel=select(options,examFilter);
  for(const op of sel.options)op.textContent=op.value.replace(':',' ').toLocaleUpperCase('tr');
  sel.onchange=()=>{examFilter=sel.value;refresh()};
  const data=examRecords.filter(r=>typed(r)===examFilter).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),last=data[0];
  const target=db.all('goal').find(x=>x.kind===examFilter);
  const manual=last&&ProcatsExamData.profile(last.type,last.track)?.manual;
  const unit=manual?'puan':'net';
  const nets=data.map(r=>getExamTotals(r).net),mean=n=>average(nets.slice(0,n));
  body.append(split(sel,row(btn(tr('Denemeler'),()=>switchView('exams')),btn(tr('Hedef belirle'),()=>{
   const d=dialog('Deneme hedefi'),v=input(tr('Hedef'),target?.goal,'number');v.step='.01';d.body.append(field(sel.selectedOptions[0].textContent+' · '+unit,v));
   save(d,()=>{check(v.value!==''&&+v.value>=0&&+v.value<=1000,'Hedefi kontrol et.');db.put('goal',{kind:examFilter,goal:+v.value},target);refresh()});
  }))));
  body.append(box('sx-grid',stat('Son 5 · ortalama '+unit,fmt(mean(5))),stat('Son 10 · ortalama '+unit,fmt(mean(10))),stat(target?'Hedef '+target.goal+' · kalan '+unit:'Hedef',target&&last?fmt(Math.max(0,target.goal-nets[0])):'—')));
  if(!last)body.append(small('Deneme eklediğinde ortalamalar ve ders değişimleri burada görünecek.'));
  if(last){
   body.append(small(data.length+' deneme · Ortalamalar mevcut kayıt sayısına göre hesaplanır.'));
   if(!manual){
    const changes=getExamSubjects(last.type,last.track).map(s=>{
     const val=getExamTotals(last,s.id).net,prior=data[1]?getExamTotals(data[1],s.id).net:null;
     return {name:examSubjectLabel(s),val,diff:prior===null?null:val-prior,max:s.count}
    }).sort((a,b)=>b.diff-a.diff);
    const block=box('sx-block',title('Son deneme · '+last.title),small('Ders netleri ve bir önceki denemeye göre değişim'));
    for(const x of changes)block.append(meter(x.name,x.val,x.max,x.diff==null?'':'  ('+(x.diff>0?'+':'')+fmt(x.diff)+')'));
    if(changes.some(x=>x.diff>0))block.append(small('En çok artan · '+changes[0].name));
    if(changes.some(x=>x.diff<0))block.append(small('En çok düşen · '+changes.at(-1).name));
    body.append(block);
   }
  }
  const wrong=review.rows().filter(isMistake);
  const block=box('sx-block',title('Yanlış defteri · ders dağılımı'));
  const counts=new Map();
  for(const r of wrong){const name=r.category[0];counts.set(name,(counts.get(name)||0)+1)}
  for(const [name,n] of [...counts].sort((a,b)=>b[1]-a[1]))block.append(meter(name,n,wrong.length,' yanlış'));
  if(!wrong.length)block.append(small('Yanlış eklediğinde ders dağılımı burada görünecek.'));
  const measured=[...db.all('session').filter(x=>x.subject!=='Mola').map(x=>({ms:x.end-x.start,questions:x.questions})),...entries().map(x=>({ms:x.minutes*60000,questions:x.questions}))].filter(x=>x.questions>0&&x.ms>0);
  block.append(small('Soru başına süre · '+(measured.length?fmt(total(measured,x=>x.ms)/1000/total(measured,x=>x.questions))+' sn · süre ve soru sayısı girilen çalışmalar':'Süre ve soru sayısı ekle.')));
  body.append(block);
 }
 function weekly(body){
  const dates=week(offset),prev=week(offset-1);
  const work=[...db.all('session').filter(s=>s.subject!=='Mola').map(x=>({...x,ms:x.end-x.start})),...entries().map(x=>({...x,ms:x.minutes*60000}))];
  const duration=ds=>min(total(work.filter(s=>ds.includes(s.date)),s=>s.ms));
  const ids=new Set(days.filter(d=>dates.includes(d.date)).map(d=>d.id)),assigned=tasks.filter(t=>ids.has(t.dayId)&&!t.isExempt);
  const delta=duration(dates)-duration(prev),tyt=examRecords.filter(x=>x.type==='tyt'&&dates.includes(x.date));
  const next=btn('Sonraki ›',()=>{offset++;refresh()});next.disabled=offset>=0;
  const earlier=btn('‹',()=>{offset--;refresh()});
  earlier.setAttribute('aria-label','Önceki hafta');next.setAttribute('aria-label','Sonraki hafta');next.textContent='›';
  const showDate=v=>new Date(v+'T12:00').toLocaleDateString('tr-TR',{day:'numeric',month:'short'});
  body.append(box('sx-week',earlier,title(showDate(dates[0])+' – '+showDate(dates[6])+' '+dates[6].slice(0,4)),next));
  const stats=[['Çalışma',duration(dates)+' dk'],['Tamamlanan görev',assigned.filter(t=>t.completed).length+' / '+assigned.length],['Çözülen soru',total(work.filter(s=>dates.includes(s.date)),x=>x.questions)],['Tekrar',total(db.all('log').filter(x=>dates.includes(x.date)),x=>x.count)],['TYT ortalaması',fmt(average(tyt.map(r=>getExamTotals(r).net)))],['Önceki haftaya göre',(delta>0?'+':'')+delta+' dk']];
  body.append(box('sx-grid',...stats.map(x=>stat(tr(x[0]),x[1]))));
  const series=dates.map(d=>duration([d])),block=box('sx-block',title(tr('Günlük çalışma')));
  dates.forEach((d,i)=>block.append(meter(new Date(d+'T12:00').toLocaleDateString('tr-TR',{weekday:'long'}),series[i],Math.max(...series),' dk')));
  body.append(block,btn(tr('Raporu indir'),()=>download('Procats-'+dates[0]+'.csv','\ufeff'+[...stats,...dates.map((d,i)=>[d,series[i]])].map(x=>x.join(';')).join('\r\n'),'text/csv')));
 }
 return {update,selected:()=>selected,log,draw:(page,body)=>[timeline,analyses,weekly][page-1](body)};
}
