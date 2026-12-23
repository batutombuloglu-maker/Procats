import {tr} from './locale.js';
import {subjects,syllabus,formulas,fold,dateKey,reasons} from './core.js';
import {el,box,row,split,stack,small,title,btn,field,input,select,dialog,save,check,card,browse,toast} from './ui.js';
import {records} from './records.js';
import {math,formulaEdit,setupMath} from './math.js';
import {setupReports} from './reports.js';
import {setupNotes} from './notes.js';
import {setupInk} from './ink.js';
export function startStudy(archive,review,uid){
 setupMath();
 const db=records(archive),root=document.getElementById('view-study');
 const panel=box('sx sx-panel'),nav=box('sx-tabs'),body=stack();
 const pages=['Konular','Yanlış defteri','Formüller','Zaman çizelgesi','Analiz','Haftalık rapor'];
 const k=window.procatsStorage;
 let page=0,subject=k.getItem('study_subject')||'TYT Matematik',chosen='',reason='Tümü',pendingOnly=false;
 if(!subjects.includes(subject))subject=subjects[0];
 const searchButton=btn(tr('Tümünde ara'),()=>search(),'sx-search');searchButton.prepend(el('span','','⌕ '));searchButton.append(el('kbd','','Ctrl K'));
 const head=split(stack(small('PROCATS'),el('h1','',tr('Çalışma Merkezi'))),searchButton);
 panel.append(head,nav,body);root.append(panel);
 const refresh=()=>{if(root.classList.contains('active'))draw()};
 const notes=setupNotes(db,refresh,uid),reports=setupReports(db,review,refresh);
 setupInk(db,review);
 const list=()=>review.rows();
 const library=()=>[...db.all('formula'),...formulas];
 const topicNames=(s,topics=db.all('topic'),reviews=list(),formulae=db.all('formula'))=>[...new Set([...(syllabus[s]||'').split('|'),...topics.filter(x=>x.subject===s).map(x=>x.topic),...reviews.filter(r=>r.category[0]===s).map(r=>r.question),...formulae.filter(f=>f.subject===s).map(f=>f.topic)].filter(Boolean))];
 function setSubject(s){subject=s;k.setItem('study_subject',s);chosen=''}
 function go(i){page=i;chosen='';draw();root.scrollTop=0}
 function selectTopic(s,t){page=0;setSubject(s);chosen=t;draw();root.scrollTop=0}
 pages.forEach((name,i)=>nav.append(btn(tr(name),()=>go(i))));
 function draw(){
  [...nav.children].forEach((n,i)=>n.setAttribute('aria-pressed',String(i===page)));
  body.replaceChildren();
  if(page===0)chosen?detail():overview();
  else if(page===1)mistakes();
  else if(page===2)showFormulas();
  else reports.draw(page,body);
 }
 function overview(){
  const sel=select(subjects,subject);sel.setAttribute('aria-label','Ders');
  sel.onchange=()=>{setSubject(sel.value);draw()};
  const states=db.all('topic').filter(x=>x.subject===subject),studyRows=list(),names=topicNames(subject,states,studyRows);
  const items=names.map(t=>({title:t,state:states.find(x=>x.topic===t)}));
  const total=items.reduce((a,x)=>a+(x.state?.progress||0),0),done=items.filter(x=>x.state?.progress===100).length;
  const pct=Math.round(total/names.length),progress=el('progress');progress.max=100;progress.value=pct;
  const today=studyRows.filter(r=>review.due(r)<=Date.now());
  const summary=box('sx-hero',stack(split(title(subject),el('strong','sx-num','%'+pct)),progress,small(done+' / '+names.length+' konu tamamlandı')),box('sx-side',small(tr('BUGÜNÜN TEKRARLARI')),title(today.length?today.length+' konu bekliyor':tr('Bekleyen tekrar yok')),btn(tr('Tekrar planı →'),()=>switchView('review'),'sx-soft')));
  body.append(summary,split(sel,row(btn(tr('＋ Konu'),()=>topicEditor()),btn(tr('＋ Yanlış ekle'),()=>review.newMistake(subject,''),'sx-primary'))));
  const topics=box('sx-grid sx-topics');
  for(const {title:t,state} of items){
   const p=state?.progress||0,b=btn('',()=>selectTopic(subject,t),'sx-topic');
   const matches=studyRows.filter(r=>r.category[0]===subject&&r.question===t);
   const tag=el('span','sx-dot',p===100?'✓':p?'◐':'');tag.dataset.level=p===100?'done':p?'some':'';
   b.append(tag,stack(el('strong','',t),matches.length?small(matches.length+' tekrar kaydı'):null),small(p?'%'+p:'›'));topics.append(b);
  }
  body.append(topics,small('Başlangıç listesine kendi konularını ekleyebilirsin. İlerleme, konu yüzdelerinin ortalamasıdır.'));
 }
 function topicEditor(){
  const d=dialog(tr('Konu ekle')),name=input(tr('Konu adı'));name.maxLength=120;
  d.body.append(small(subject),field(tr('Konu adı'),name));name.focus();
  save(d,()=>{const t=name.value.trim();check(t&&!topicNames(subject).some(v=>fold(v)===fold(t)),'Yeni bir konu adı yaz.');db.put('topic',{subject,topic:t,progress:0});selectTopic(subject,t)});
 }
 function detail(){
  const state=db.all('topic').find(x=>x.subject===subject&&x.topic===chosen);
  const progress=select(['Başlamadım','%25','%50','%75','Tamamlandı']);progress.selectedIndex=(state?.progress||0)/25;
  progress.setAttribute('aria-label','İlerleme');
  progress.onchange=()=>{try{db.put('topic',{subject,topic:chosen,progress:progress.selectedIndex*25},state);draw()}catch{toast('İlerleme kaydedilemedi.');draw()}};
  body.append(split(btn('‹ '+subject,()=>go(0)),progress),el('h2','',chosen));
  body.append(row(btn(tr('＋ Tekrar'),()=>review.newTopic(subject,chosen),'sx-primary'),btn(tr('＋ Yanlış'),()=>review.newMistake(subject,chosen)),btn(tr('＋ Not'),()=>notes.add(chosen,subject)),btn(tr('＋ Formül'),()=>formulaEdit(db,refresh,subject,chosen)),btn(tr('＋ Görev'),()=>task(chosen,subject)),btn(tr('Süre tut'),()=>reports.time(subject,chosen))));
  const has=s=>fold(s).includes(fold(chosen));
  const rows=list().filter(r=>r.category[0]===subject&&has(r.question));
  const blocks=box('sx-grid sx-detail');
  function section(label,items){blocks.append(box('sx-block',title(label+' · '+items.length),...items.length?items:[small(tr('Henüz kayıt yok.'))]))}
  section(tr('Tekrar ve yanlışlar'),rows.map(r=>reviewCard(r)));
  section(tr('Formüller'),library().filter(x=>x.subject===subject&&has(x.topic)).map(f=>formulaCard(f)));
  section(tr('Serbest Plan'),obsNotes.filter(n=>has(n.name)||has(n.content)).map(n=>card(n.name,'Notu aç',()=>notes.open(n.id))));
  section(tr('Günlük görevler'),tasks.filter(t=>has(t.title)||has(t.desc)).map(taskCard));
  section(tr('Bilgi kartları'),cards().filter(c=>has(c.title)||has(c.answer)).map(collectionCard));
  const sessions=db.all('session').filter(x=>x.subject===subject&&has(x.topic));
  section(tr('Çalışma geçmişi'),sessions.map(x=>card(x.date,Math.round((x.end-x.start)/60000)+' dk',()=>reports.showDay(x.date,()=>go(3)))));
  body.append(blocks,small('Notlar, kartlar ve görevler konu adını içeren metinlerden eşleştirilir.'));
 }
 function task(t,s){switchView('tasks');ProcatsCalendar.select(dateKey());openModal('taskModal');document.getElementById('mTaskTitle').value=t;document.getElementById('mTaskDesc').value=s}
 function taskCard(t){
  const date=days.find(x=>x.id===t.dayId)?.date;
  return card(t.title,(date||'Görev')+(t.completed?' · Tamamlandı':''),()=>{switchView('tasks');if(date)ProcatsCalendar.select(date)});
 }
 function reviewCard(r){const due=review.due(r);return card(r.question,[r.category[0],r.work,due<=Date.now()?'Tekrar zamanı':new Date(due).toLocaleDateString('tr-TR')].filter(Boolean).join(' · '),()=>review.open(r.id))}
 function mistakes(){
  const wrong=list().filter(x=>x.work&&reasons.includes(x.work)).sort((a,b)=>review.due(a)-review.due(b));
  const sel=select(['Tümü',...reasons],reason);sel.onchange=()=>{reason=sel.value;draw()};
  body.append(split(title(tr('Yanlış defteri')+' · '+wrong.length),btn(tr('＋ Yanlış ekle'),()=>review.newMistake(subject,''),'sx-primary')),small('Soruyu kaydet. Çözümü açmadan tekrar dene. Tarihi geldiğinde Tekrar Planı’nda da görünecek.'),row(sel,btn(pendingOnly?'✓ Bugün':'Bugün',()=>{pendingOnly=!pendingOnly;draw()},pendingOnly?'sx-soft':'')));
  browse(body,wrong.filter(x=>(reason==='Tümü'||x.work===reason)&&(!pendingOnly||review.due(x)<=Date.now())),reviewCard,'Ders veya konu ara',r=>[r.category[0],r.question,r.answer,r.explanation].join(' '));
 }
 function formulaCard(f){
  const b=btn('',()=>{const d=dialog(f.title);d.body.append(small(f.subject+' · '+f.topic),math(f.tex),el('p','',f.note),row(btn(tr('Kopyala'),async()=>{try{await navigator.clipboard.writeText(f.tex);toast('Kopyalandı')}catch{d.body.append(input('',f.tex))}}),btn(tr('Tekrara ekle'),()=>{d.close();review.newTopic(f.subject,f.topic,'$'+f.tex+'$\n'+f.note)}),btn(f.id?'Düzenle':'Kopyasını düzenle',()=>{d.close();formulaEdit(db,refresh,f.subject,f.topic,f)})));
   if(f.id)d.body.append(btn(tr('Sil'),()=>{if(confirm('Formül silinsin mi?')){db.remove(f);d.close();draw()}}));
  },'sx-formula');
  b.append(small(f.subject+' · '+f.topic),title(f.title),math(f.tex));return b;
 }
 function showFormulas(){
  body.append(split(title(tr('Formül kütüphanesi')),btn(tr('＋ Formül ekle'),()=>formulaEdit(db,refresh,subject,''),'sx-primary')));
  browse(body,library(),formulaCard,'Formül, ders veya konu ara',f=>[f.subject,f.topic,f.title,f.tex,f.note].join(' '));
 }
 const cards=()=>db.rows().filter(r=>r.source==='procats:collection:v1:card').map(r=>({...r,title:r.question}));
 function collectionCard(c){return card(c.title,'Bilgi Koleksiyonu',()=>{switchView('collection');window.ProcatsOpenCard?.(c.id)})}
 function search(){
  const d=dialog(tr('Tümünde ara'),true),topics=db.all('topic'),reviews=list(),formulae=db.all('formula');
  const data=[...obsNotes.map(n=>[n.name,n.content,'Serbest Plan',()=>notes.open(n.id)]),...list().map(r=>[r.question,r.answer+' '+r.category.join(' '),r.work?'Yanlış defteri':'Tekrar Planı',()=>review.open(r.id)]),...cards().map(c=>[c.title,c.answer,'Bilgi kartı',()=>collectionCard(c).click()]),...tasks.map(t=>[t.title,t.desc,'Görev',()=>taskCard(t).click()]),...library().map(f=>[f.title,f.topic+' '+f.subject,'Formül',()=>formulaCard(f).click()]),...subjects.flatMap(s=>topicNames(s,topics,reviews,formulae).map(t=>[t,s,s,()=>{switchView('study');selectTopic(s,t)}]))];
  browse(d.body,data,x=>card(x[0],x[2],()=>{d.close();x[3]()}),'Konu, not, görev, kart veya formül',x=>x.slice(0,3).join(' ')).focus();
 }
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open],.modal-overlay.active')&&!document.body.classList.contains('auth-locked')){e.preventDefault();search()}});
 let previous='';
 window.addEventListener('procats-collection-change',()=>{
  if(!root.classList.contains('active'))return;
  const signature=db.rows().map(r=>r.id+'.'+r.updatedAt).join(',');
  if(signature===previous)return;
  previous=signature;
  if(root.contains(document.activeElement)&&document.activeElement.matches('input,select'))return;
  refresh();
 });
 new MutationObserver(()=>{
  [...nav.children].forEach((n,i)=>n.textContent=tr(pages[i]));
  head.querySelector('h1').textContent=tr('Çalışma Merkezi');
  searchButton.childNodes[1].textContent=tr('Tümünde ara');
  reports.update();
  document.getElementById('sxDraw').textContent=tr('Görselde çalış');
  refresh();
 }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
 for(const node of [document.getElementById('rpReader'),document.getElementById('rpEditor')])node.addEventListener('close',refresh);
 window.ProcatsStudy={go:i=>{switchView('study');go(i)},search};
}
