import {tr} from './locale.js';
import {subjects,formulas,dateKey} from './core.js';
import {el,box,row,split,stack,small,title,btn,field,input,select,dialog,save,check,card,browse,toast} from './ui.js';
import {isMistake,mistakeLabel} from './mistakes.js';
import {records} from './records.js';
import {math,formulaEdit,setupMath} from './math.js';
import {setupReports} from './reports.js';
import {setupNotes} from './notes.js';
import {setupInk} from './ink.js';
export function startStudy(archive,review,uid){
 setupMath();
 const db=records(archive),root=document.getElementById('view-study');
 const panel=box('sx sx-panel'),nav=box('sx-tabs'),body=stack();
 const pages=['Yanlış defteri','Formüller','Zaman çizelgesi','Analiz','Haftalık rapor'];
 let page=0,subject='Tümü',pendingOnly=false,query='';
 const searchButton=btn(tr('Tümünde ara'),()=>search(),'sx-search');searchButton.prepend(el('span','','⌕ '));searchButton.append(el('kbd','','Ctrl K'));
 const head=split(stack(small('PROCATS'),el('h1','',tr('Çalışma Merkezi'))),searchButton);
 panel.append(head,nav,body);root.append(panel);
 const refresh=()=>{if(root.classList.contains('active'))draw()};
 const notes=setupNotes(db,refresh,uid),reports=setupReports(db,review,refresh);
 setupInk(db,review);
 const list=()=>review.rows();
 const library=()=>[...db.all('formula'),...formulas];
 function go(i){page=i;draw();root.scrollTop=0}
 pages.forEach((name,i)=>nav.append(btn(tr(name),()=>go(i))));
 function draw(){
  [...nav.children].forEach((n,i)=>n.setAttribute('aria-pressed',String(i===page)));
  body.replaceChildren();
  if(page===0)mistakes();
  else if(page===1)showFormulas();
  else reports.draw(page,body);
 }
 function taskCard(t){
  const date=days.find(x=>x.id===t.dayId)?.date;
  return card(t.title,(date||'Görev')+(t.completed?' · Tamamlandı':''),()=>{switchView('tasks');if(date)ProcatsCalendar.select(date)});
 }
 function mistakes(){
  const now=Date.now(),wrong=list().filter(isMistake).sort((a,b)=>review.due(a)-review.due(b)||a.id-b.id);
  const sel=select(['Tümü',...subjects],subject);
  sel.setAttribute('aria-label','Derse göre filtrele');
  sel.options[0].textContent=tr('Tüm dersler');
  sel.onchange=()=>{subject=sel.value;query='';draw()};
  const matches=wrong.filter(x=>subject==='Tümü'||x.category[0]===subject);
  const today=matches.filter(x=>review.due(x)<=now);
  const toggle=btn(tr('Bugün')+' · '+today.length,()=>{pendingOnly=!pendingOnly;draw()},pendingOnly?'sx-soft':'');
  toggle.setAttribute('aria-pressed',String(pendingOnly));
  const add=btn(tr('＋ Yanlış ekle'),()=>{pendingOnly=false;query='';review.newMistake(subject==='Tümü'?subjects[0]:subject,'')},'sx-primary');
  const filters=box('sx-filter',sel,toggle);
  body.append(split(title(tr('Yanlış defteri')+' · '+matches.length),add),small(tr('3, 7, 14 ve 30. günlerde, ardından her 30 günde bir.')),filters);
  const show=r=>{
   const time=review.due(r),date=new Date(time).toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
   const b=btn('',()=>review.open(r.id),'sx-mistake');
   b.append(split(small(r.category[0]),el('span','sx-badge',time<=now?tr('Tekrar zamanı'):mistakeLabel(r))),title(r.question),small((time<=now?mistakeLabel(r)+' · ':'')+date));
   if(time<=now)b.classList.add('sx-due');
   return b;
  };
  const search=browse(body,pendingOnly?today:matches,show,tr('Ders veya konu ara'),r=>[r.category[0],r.question,r.answer,r.explanation].join(' '));
  filters.append(search);
  search.addEventListener('input',()=>{query=search.value});
  if(query){search.value=query;search.oninput()}
  if(!(pendingOnly?today:matches).length)body.lastChild.firstChild.textContent=pendingOnly?tr('Bugün bekleyen yanlış yok.'):tr('Tekrar çözmek istediğin soruyu fotoğraf veya not olarak ekle.');
 }
 function formulaCard(f){
  const b=btn('',()=>{const d=dialog(f.title);d.body.append(small(f.subject+' · '+f.topic),math(f.tex),el('p','',f.note),row(btn(tr('Kopyala'),async()=>{try{await navigator.clipboard.writeText(f.tex);toast('Kopyalandı')}catch{d.body.append(input('',f.tex))}}),btn(tr('Tekrara ekle'),()=>{d.close();review.newTopic(f.subject,f.topic,'$'+f.tex+'$\n'+f.note)}),btn(f.id?'Düzenle':'Kopyasını düzenle',()=>{d.close();formulaEdit(db,refresh,f.subject,f.topic,f)})));
   if(f.id)d.body.append(btn(tr('Sil'),()=>{if(confirm('Formül silinsin mi?')){db.remove(f);d.close();draw()}}));
  },'sx-formula');
  b.append(small(f.subject+' · '+f.topic),title(f.title),math(f.tex));return b;
 }
 function showFormulas(){
  body.append(split(title(tr('Formül kütüphanesi')),btn(tr('＋ Formül ekle'),()=>formulaEdit(db,refresh,subject==='Tümü'?subjects[0]:subject,''),'sx-primary')));
  browse(body,library(),formulaCard,'Formül, ders veya konu ara',f=>[f.subject,f.topic,f.title,f.tex,f.note].join(' '));
 }
 const cards=()=>db.rows().filter(r=>r.source==='procats:collection:v1:card').map(r=>({...r,title:r.question}));
 function collectionCard(c){return card(c.title,'Bilgi Koleksiyonu',()=>{switchView('collection');window.ProcatsOpenCard?.(c.id)})}
 function search(){
  const d=dialog(tr('Tümünde ara'),true);
  const data=[...obsNotes.map(n=>[n.name,n.content,'Serbest Plan',()=>notes.open(n.id)]),...list().map(r=>[r.question,r.answer+' '+r.category.join(' '),isMistake(r)?'Yanlış defteri':'Tekrar Planı',()=>review.open(r.id)]),...cards().map(c=>[c.title,c.answer,'Bilgi kartı',()=>collectionCard(c).click()]),...tasks.map(t=>[t.title,t.desc,'Görev',()=>taskCard(t).click()]),...library().map(f=>[f.title,f.topic+' '+f.subject,'Formül',()=>formulaCard(f).click()])];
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
 window.ProcatsStudy={go:i=>{switchView('study');go(i)},search,refresh};
 let lastDay=dateKey();
 const onDay=()=>{if(lastDay!==dateKey()){lastDay=dateKey();refresh()}};
 window.addEventListener('focus',onDay);setInterval(onDay,60000);
}
