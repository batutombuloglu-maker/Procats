import {tr} from './locale.js';
import {links,fold} from './core.js';
import {formulaEdit,marked} from './math.js';
import {history} from './history.js';
import {el,box,stack,row,btn,dialog,card,title,small,browse,toast} from './ui.js';
export function setupNotes(db,refresh,uid){
 const editor=document.getElementById('obsEditorArea'),bar=box('sx sx-tools'),tabs=box('sx sx-note-tabs'),preview=box('sx sx-document');
 const k=window.procatsStorage,read=key=>{try{const v=JSON.parse(k.getItem(key)||'[]');return Array.isArray(v)?v:[]}catch{return []}};
 const pins=new Set(read('plan_pins')),recent=read('plan_recent');let opened=read('plan_tabs'),reading=false;
 const remember=(key,v)=>k.setItem(key,JSON.stringify(v));
 const byId=id=>obsNotes.find(n=>n.id===id);
 const find=name=>obsNotes.find(n=>fold(n.name)===fold(name));
 const restore=note=>{
  const n={name:note.name,content:note.content||'',folderId:obsFolders.some(f=>f.id===note.folderId)?note.folderId:null,id:createId()};
  if(!commitAppSections({procats_obs_notes:[...obsNotes,n]}))return false;
  obsNotes=[...obsNotes,n];open(n.id);return true;
 };
 const past=history(uid,restore);
 const add=(name,subject='')=>restore({name,content:subject?'# '+name+'\n'+subject+'\n\n':''});
 function open(id){
  if(!byId(id))return;
  switchView('obsidian');activeObsNoteId=id;renderObsEditor();renderObsidian();
  document.getElementById('view-obsidian').classList.remove('mobile-list-open');
  window.procatsMobileRefresh?.();
 }
 const follow=name=>{const n=find(name);if(n)open(n.id);else if(confirm('“'+name+'” adlı not oluşturulsun mu?'))add(name)};
 function insert(str){editor.setRangeText(str,editor.selectionStart,editor.selectionEnd,'end');saveObsNoteContent();editor.focus()}
 function readPage(n){
  preview.replaceChildren();
  for(const line of (n.content||'').split('\n')){
   const prefix=line.match(/^(#{1,3}|[-*]|>)\s+/);
   const tag=prefix?.[1]||'',node=el(tag.startsWith('#')?'h'+(tag.length+1):tag==='>'?'blockquote':'p');
   if(tag==='-'||tag==='*')node.append('• ');
   node.append(marked(line.slice(prefix?.[0].length||0)||' ',follow));preview.append(node);
  }
  const incoming=obsNotes.filter(x=>x.id!==n.id&&links(x.content).some(l=>fold(l)===fold(n.name)));
  if(incoming.length)preview.append(title('Bu nota bağlantı verenler'),row(...incoming.map(x=>btn(x.name,()=>open(x.id)))));
  preview.scrollTop=0;
 }
 function map(){
  const d=dialog(tr('Not bağlantıları'),true),current=byId(activeObsNoteId);
  if(!current){d.body.append(small('Grafiği görmek için bir not aç.'));return}
  const to=links(current.content).map(find).filter(Boolean),from=obsNotes.filter(n=>links(n.content).some(l=>fold(l)===fold(current.name)));
  const around=[...new Set([...to,...from])].filter(n=>n.id!==current.id);
  if(!around.length){d.body.append(small('Başka bir nota bağlanmak için metne [[Not adı]] yaz.'));return}
  const scene=box('sx-map'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  scene.append(svg);
  const node=(n,x,y)=>{const b=btn(n.name,()=>{d.close();open(n.id)},'sx-node');b.style.left=x+'%';b.style.top=y+'%';scene.append(b)};
  if(around.length<=2)scene.style.height='155px';
  const visible=around.slice(0,8);visible.forEach((n,i)=>{
   const a=i*2*Math.PI/visible.length,x=50+34*Math.cos(a),y=50+38*Math.sin(a);
   const l=document.createElementNS(svg.namespaceURI,'line');for(const [key,value]of Object.entries({x1:50,y1:50,x2:x,y2:y}))l.setAttribute(key,value+'%');svg.append(l);node(n,x,y);
  });node(current,50,50);d.body.append(scene);
  for(const n of around)d.body.append(card(n.name,[to.includes(n)?'Giden':'',from.includes(n)?'Gelen':''].filter(Boolean).join(' · '),()=>{d.close();open(n.id)}));
 }
 function menu(){
  const d=dialog(tr('Not araçları')),n=byId(activeObsNoteId);
  const act=(t,fn)=>btn(t,()=>{d.close();fn()});
  if(n)d.body.append(row(act(tr(pins.has(n.id)?'Sabitlemeyi kaldır':'Sabitle'),()=>{if(pins.has(n.id))pins.delete(n.id);else pins.add(n.id);remember('plan_pins',[...pins]);renderObsidian();draw()}),act(tr('Bağlantı grafiği'),map),act(tr('Geçmiş'),()=>past('versions',n.id))));
  d.body.append(row(act(tr('Çöp kutusu'),()=>past('trash')),act(tr('Yerel yedekler'),()=>past('backups'))));
  for(const [label,list]of [['Sabitlenenler',[...pins]],['Son açılanlar',recent]]){
   const items=list.map(byId).filter(Boolean);if(items.length)d.body.append(title(label),...items.map(x=>act(x.name,()=>open(x.id))));
  }
 }
 function draw(){
  const n=byId(activeObsNoteId);bar.replaceChildren();tabs.replaceChildren();
  preview.hidden=!reading||!n;bar.hidden=!n;tabs.hidden=!n;
  if(!n)return;
  if(!opened.includes(n.id))opened.push(n.id);opened=opened.filter(byId).slice(-6);remember('plan_tabs',opened);
  if(recent[0]!==n.id){const index=recent.indexOf(n.id);if(index>=0)recent.splice(index,1);recent.unshift(n.id);recent.splice(12);remember('plan_recent',recent)}
  for(const id of opened){
   const tab=btn((pins.has(id)?'★ ':'')+byId(id).name,()=>open(id));tab.setAttribute('aria-pressed',String(id===n.id));
   const close=btn('×',()=>{opened=opened.filter(x=>x!==id);remember('plan_tabs',opened);if(id!==activeObsNoteId)return draw();if(opened.length)open(opened.at(-1));else{activeObsNoteId=null;renderObsEditor();renderObsidian()}});
   close.setAttribute('aria-label','Sekmeyi kapat');tabs.append(row(tab,close));
  }
  editor.style.display=reading?'none':'block';
  if(reading)readPage(n);
  bar.append(btn(tr(reading?'Düzenle':'Önizle'),()=>{reading=!reading;draw()},'sx-soft'));
  if(!reading)bar.append(btn(tr('Bağla'),()=>{
   const d=dialog('Not bağla');browse(d.body,obsNotes.filter(x=>x.id!==n.id),x=>card(x.name,'Bağlantı ekle',()=>{d.close();insert('[['+x.name+']]')}),'Not ara',x=>x.name).focus();
  }),btn('ƒx',()=>formulaEdit(db,refresh,null,null,null,insert)));
  bar.append(btn('⋯',menu));bar.lastChild.setAttribute('aria-label','Not araçları');
 }
 const original=window.renderObsEditor;
 window.renderObsEditor=()=>{original();draw()};
 window.ProcatsNoteSort=items=>items.sort((a,b)=>Number(pins.has(b.id))-Number(pins.has(a.id)));
 const tools=btn(tr('Not araçları'),menu);
 document.querySelector('.plan-controls').append(box('sx sx-menu',tools));
 editor.before(tabs,bar,preview);draw();renderObsidian();
 return {open,add};
}
