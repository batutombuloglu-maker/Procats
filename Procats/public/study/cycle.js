import {validCycle,startAt,phaseAt,resumePlan,studyParts} from './cycle-core.js';
import {el,box,row,split,small,btn,field,input,dialog,toast} from './ui.js';
const tr=(tr,en,de)=>document.documentElement.lang.startsWith('de')?de:document.documentElement.lang.startsWith('tr')?tr:en;
const label=()=>tr('Ders ve mola','Study & break','Lernen & Pause');
const parts=()=>({wait:tr('Başlamasına','Starts in','Start in'),work:tr('Ders','Study','Lernen'),rest:tr('Mola','Break','Pause'),done:tr('Döngü tamamlandı','Cycle complete','Zyklus beendet')});
const labels=()=>({study:tr('Ders başladı','Study started','Lernzeit beginnt'),pause:tr('Mola başladı','Break started','Pause beginnt'),done:parts().done});
const min=()=>tr('dk','min','Min.');
const time=at=>new Date(at).toLocaleTimeString(document.documentElement.lang,{hour:'2-digit',minute:'2-digit',hour12:false});
function when(at){
 const d=new Date(at),today=new Date(),tomorrow=new Date();
 tomorrow.setDate(today.getDate()+1);
 if(d.toDateString()===today.toDateString())return time(at);
 const day=d.toDateString()===tomorrow.toDateString()?tr('Yarın','Tomorrow','Morgen'):d.toLocaleDateString(document.documentElement.lang,{day:'numeric',month:'short'});
 return day+' '+time(at);
}
const duration=p=>p.work+' '+min()+' '+parts().work.toLocaleLowerCase()+'  ·  '+p.rest+' '+min()+' '+parts().rest.toLocaleLowerCase();
const defaults={work:50,rest:10,rounds:4};
const roundWord=()=>tr('Tur','Round','Runde');
const endless=()=>tr('Sürekli','Continuous','Fortlaufend');
const key='procats_cycle_settings_v1';
function get(key){try{return JSON.parse(window.procatsStorage.getItem(key))}catch{return null}}
function setupForm(saved,begin){
 const d=dialog(label()),start=input('',time(Date.now()+60000),'time');
 d.classList.add('cy-dialog');
 const instant=btn(tr('Hemen','Now','Jetzt'),()=>choose(false)),later=btn(tr('Saat seç','Schedule','Startzeit'),()=>choose(true));
 start.setAttribute('aria-label',later.textContent);
 const a=input('',saved.work,'number'),b=input('',saved.rest,'number'),count=el('select','sx-input');
 for(const [n,max] of [[a,240],[b,120]]){
  n.min='1';n.max=String(max);n.step='1';n.required=true;n.inputMode='numeric';
 }
 for(let i=2;i<=12;i++)count.add(new Option(String(i),i));
 count.add(new Option(endless(),'0'));count.value=String(saved.rounds);
 const preview=box('cy-preview'),note=small(''),error=el('span','sx-error');
 error.setAttribute('role','alert');
 let scheduled=false,previewDay;
 function choose(on){
  scheduled=on;instant.setAttribute('aria-pressed',String(!on));later.setAttribute('aria-pressed',String(on));
  start.hidden=!on;draw();
 }
 function read(){
  if(!a.checkValidity()||!b.checkValidity()||(scheduled&&!start.value))return null;
  return {start:startAt(scheduled?start.value:''),work:+a.value,rest:+b.value,rounds:+count.value,paused:0};
 }
 function draw(){
  const p=read();preview.replaceChildren();submit.disabled=!p;
  submit.textContent=scheduled?tr('Planla','Schedule','Planen'):tr('Döngüyü başlat','Start cycle','Zyklus starten');
  error.textContent=p?'':tr('Ders 1–240, mola 1–120 dakika olmalı. Başlangıç saatini kontrol et.','Enter 1–240 study minutes, 1–120 break minutes and a valid start time.','Lernzeit 1–240, Pause 1–120 Minuten und gültige Startzeit eingeben.');
  if(!p)return;
  previewDay=new Date(p.start).toDateString();
  const w=p.work*60000,r=p.rest*60000;
  for(const [what,value] of [['work',p.start],['rest',p.start+w],['work',p.start+w+r]]){
   preview.append(box('cy-step '+what,small(parts()[what]),el('strong','',time(value))));
  }
  note.textContent=(scheduled?when(p.start):instant.textContent)+'  ·  '+(p.rounds?
   p.rounds*p.work+' '+min()+' '+parts().work.toLocaleLowerCase()+'  ·  '+tr('Bitiş ','End ','Ende ')+when(p.start+p.rounds*(w+r)-r):
   tr('Sen durdurana kadar','Until stopped','Bis zum Stoppen'));
 }
 const submit=btn('',()=>{
  const p=read();if(!p)return;
  if(scheduled&&previewDay!==new Date(p.start).toDateString()){draw();return}
  try{begin(p);d.close()}catch{error.textContent=tr('Başlatılamadı. Kayıt durumunu kontrol et.','Could not start. Check storage.','Start nicht möglich. Speicher prüfen.')}
 },'sx-primary');
 const lesson=field(parts().work+' ('+min()+')',a),pause=field(parts().rest+' ('+min()+')',b),rounds=field(roundWord(),count);
 a.setAttribute('aria-label',lesson.textContent);b.setAttribute('aria-label',pause.textContent);
 for(const n of [a,b,count,start])n.oninput=draw;
 d.body.append(box('cy-switch',instant,later),start,box('cy-fields',lesson,pause,rounds),
  box('cy-schedule',preview,note),error,small(tr('Ders ve mola kendiliğinden değişir. Geçiş uyarısı 3 saniye sürer. Son dersle birlikte döngü biter.','Automatic transitions with a 3-second alert. The cycle ends with the final study period.','Automatische Wechsel mit 3 Sekunden Signal. Der Zyklus endet nach der letzten Lernzeit.')));
 if(window.ProcatsTimerState().running||window.ProcatsCycle.state())d.body.append(small(tr('Başlatırsan mevcut sayacın yerini bu plan alır.','This plan will replace the current timer.','Dieser Plan ersetzt den laufenden Timer.')));
 d.body.append(submit);choose(false);
}
export function setupCycle(reports){
 const root=document.getElementById('view-timers'),area=root.querySelector('.timer-duration-controls');
 const alerts=window.ProcatsTimerAlerts,store=window.procatsStorage;
 const picker=area.querySelector('.sx-picker'),start=document.getElementById('btnTimerStart'),pause=document.getElementById('btnTimerPause');
 const help=root.querySelector('#timerHelp,.timer-help');
 let plan=null,timer=null,previous=null,tracking=get('cycle_log_v1');
 const open=btn(label(),()=>{
  const saved=get(key);setupForm(validCycle({...saved,start:1,paused:0})?saved:defaults,begin);
 },'cy-open');
 const tools=box('sx cy-tools',open,picker);
 const phase=el('strong','cy-phase'),info=small(''),progress=el('progress','cy-progress'),next=small('');
 const panel=box('sx cy-panel',split(phase,info),progress,next);
 phase.setAttribute('role','status');panel.hidden=true;
 area.append(tools,panel);
 const snapshot=()=>plan?{isRunning:false,endTime:0,remainingTime:0,duration:0,cycle:plan}:null;
 const persist=()=>store.setItem('procats_timer',JSON.stringify(snapshot()||{isRunning:false,endTime:0,remainingTime:0,duration:0}));
 const state=()=>{
  if(!plan)return null;
  const s=phaseAt(plan);s.phaseLabel=parts()[s.phase];return s;
 };
 function saveLog(){store.setItem('cycle_log_v1',JSON.stringify(tracking))}
 function record(now){
  if(!tracking||tracking.id!==plan?.id||now<=tracking.cursor)return;
  try{
   for(const segment of studyParts(plan,tracking.cursor,now)){
    reports.log({...tracking.subject,...segment,token:plan.id,questions:0});
   }
   tracking.cursor=now;saveLog();
  }catch{toast(tr('Ders süresi kaydedilemedi.','Could not save study time.','Lernzeit nicht gespeichert.'))}
 }
 function clear(){
  clearTimeout(timer);previous=null;plan=null;
  if(tracking){tracking=null;saveLog()}
  panel.hidden=true;tools.hidden=false;root.classList.remove('cy-active','cy-long');
  start.disabled=pause.disabled=false;
  if(help)help.hidden=false;
 }
 function arm(prompt=false){
  if(!plan||plan.paused||phaseAt(plan).phase==='done')return alerts.cancel();
  return alerts.cycleSchedule(plan,labels(),prompt);
 }
 function refresh(){
  open.textContent=label();
  if(!plan)return;
  clearTimeout(timer);
  const s=state(),p=plan,now=Date.now();
  const changed=previous!==null&&previous!==s.from;
  if(changed&&s.phase!=='wait'&&!p.paused&&now-s.from<3000){
   const msg=labels()[s.phase==='work'?'study':s.phase==='rest'?'pause':'done'];
   alerts.cycleCue(msg);toast(msg);
  }
  if(changed||s.phase==='done')record(p.paused||now);
  previous=s.from;
  if(s.phase==='done'){
   if(!changed)toast(parts().done);
   clear();persist();window.tUpdateDisplay();return;
  }
  panel.hidden=false;tools.hidden=true;root.classList.add('cy-active');
  if(help)help.hidden=true;
  start.disabled=!p.paused;pause.disabled=!!p.paused;
  root.classList.toggle('cy-long',s.remaining>=3600);
  phase.textContent=(p.paused?tr('Duraklatıldı · ','Paused · ','Pausiert · '):'')+s.phaseLabel;
  panel.dataset.phase=s.phase;
  info.textContent=roundWord()+' '+s.round+' / '+(p.rounds||'∞');
  progress.hidden=s.phase==='wait';progress.max=s.duration;progress.value=s.duration-s.remaining;
  const following=s.phase==='rest'?'work':s.phase==='wait'?'work':s.round===p.rounds?'done':'rest';
  next.textContent=p.paused?duration(p):s.phase==='wait'?when(p.start)+'  ·  '+duration(p):when(s.endTime)+'  ·  '+(following==='done'?tr('Döngü bitişi','End of cycle','Zyklusende'):parts()[following])+(following==='done'?'':'  '+(following==='rest'?p.rest:p.work)+' '+min());
  window.tUpdateDisplay();
  if(!p.paused)timer=setTimeout(refresh,Math.max(20,Math.min(1000,s.endTime-Date.now()-(s.remaining-1)*1000+5)));
 }
 function restore(saved){
  clearTimeout(timer);previous=null;
  plan=validCycle(saved?.cycle)&&!saved.isRunning?saved.cycle:null;
  if(!plan){clear();return}
  refresh();
 }
 function begin(p){
  if(plan)record(plan.paused||Date.now());
  window.resetTimer();
  plan={...p,id:crypto.randomUUID()};
  store.setItem(key,JSON.stringify({work:p.work,rest:p.rest,rounds:p.rounds}));
  if(reports.selected()&&reports.selected().subject!=='Mola'){
   tracking={id:plan.id,subject:reports.selected(),cursor:p.start};saveLog();
  }
  persist();void arm(true);refresh();
 }
 function pauseCycle(){
  if(!plan)return false;
  if(!plan.paused){
   refresh();if(!plan)return true;
   plan={...plan,paused:Date.now()};record(plan.paused);persist();void arm();refresh();
  }
  return true;
 }
 function resume(){
  if(!plan)return false;
  if(plan.paused){
   const now=Date.now();plan=resumePlan(plan,now);previous=null;
   if(tracking){tracking.cursor=Math.max(now,plan.start);saveLog()}
   persist();void arm(true);refresh();
  }
  return true;
 }
 window.ProcatsCycle={state,snapshot,arm,restore,pause:pauseCycle,resume,clear:()=>{
  if(plan)record(plan.paused||Date.now());clear();
 }};
 const saved=get('procats_timer');
 restore(saved);
 if(plan)void arm();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
