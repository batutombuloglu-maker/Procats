import {el,box,btn,small,input,stack,split,row,field,toast} from './ui.js';
import {dateKey} from './core.js';
import {configured,entryId,openJournal} from './journal-store.js';

const lang=()=>document.documentElement.lang||'tr';
const t=(tr,en,de)=>lang().startsWith('tr')?tr:lang().startsWith('de')?de:en;
const label=()=>t('Günlük','Journal','Tagebuch');
const paths={
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 15v2',
 book:'M19 15v6H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7M4 18.5Q4 17 6 17h13M8 3v14M12 13l.7-3 6.6-6.6a1.7 1.7 0 0 1 2.4 2.4L15 12.4Z',
 list:'M3 5h18v14H3z M10 5v14 M6 9h1 M6 12h1',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
 trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 back:'M14 6l-6 6 6 6',next:'M10 6l6 6-6 6'
};
function icon(type){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[type]);svg.append(path);return svg;
}
function control(type,name,fn,show=false){
 const b=btn(show?name:'',fn,'jr-control');b.prepend(icon(type));b.title=name;b.setAttribute('aria-label',name);return b;
}
function privateField(hint,type='text'){
 const n=input(hint,'',type);n.spellcheck=false;n.autocomplete='off';n.setAttribute('autocorrect','off');n.setAttribute('data-private','true');return n;
}
const idleMs=300000;
const format=(date,options)=>new Date(date+'T12:00:00').toLocaleDateString(lang(),options);
function errorText(e){
 if(e.message==='changed')return t('Günlük başka bir yerde değişti. Yazını koruyup kilidi yeniden aç.','Journal changed elsewhere. Keep your text and reopen.','Tagebuch geändert. Text sichern und erneut öffnen.');
 if(e.message==='knowledge-limit')return t('Arşiv dolu. Yazı kaydedilemedi.','Archive full. Entry not saved.','Archiv voll. Nicht gespeichert.');
 return t('Kaydedilemedi. Depolama ve eşitlemeyi kontrol et.','Could not save. Check storage and sync.','Speichern fehlgeschlagen. Speicher und Sync prüfen.');
}
export function setupDiary(db,archive){
 const root=document.getElementById('view-diary');
 root.classList.add('sx');root.setAttribute('translate','no');
 const active=()=>root.classList.contains('active')&&!document.body.classList.contains('auth-locked');
 let epoch=0,session=null,idle,last=0,opening=false,mode,warning='';
 async function durable(){
  await window.ProcatsSync.flush();
  if(window.ProcatsSync.getState().status==='storage')throw Error('storage');
 }
 function touch(){
  if(!session)return;
  last=Date.now();clearTimeout(idle);idle=setTimeout(lock,idleMs);
 }
 for(const type of ['pointerdown','keydown','input','wheel','touchmove'])root.addEventListener(type,touch,{passive:true});
 function lock(){
  const editing=session;
  ++epoch;session=null;opening=false;clearTimeout(idle);
  if(editing)void editing.flush().then(ok=>{if(!ok){warning=editing.failure;toast(warning);if(active()&&!session&&!opening)gate()}});
  for(const n of root.querySelectorAll('input,textarea'))n.value='';
  root.replaceChildren();
  if(active())gate();
 }
 function gate(){
  if(session||opening||!active())return;
  mode=configured(db);
  root.setAttribute('aria-label',label());
  const form=el('form','jr-gate'),mark=box('jr-mark',icon('book'));
  const pass=privateField(t('Günlük parolası','Journal password','Tagebuchpasswort'),'password');
  const repeat=privateField(t('Parolayı tekrar yaz','Confirm password','Passwort bestätigen'),'password');
  const show=control('eye',t('Parolayı göster','Show password','Passwort anzeigen'),()=>{
   pass.type=repeat.type=pass.type==='password'?'text':'password';show.setAttribute('aria-pressed',String(pass.type==='text'));
  });
  show.setAttribute('aria-pressed','false');
  const action=btn(mode?t('Kilidi aç','Unlock','Entsperren'):t('Günlüğü oluştur','Create journal','Tagebuch erstellen'),null,'sx-primary');
  action.type='submit';
  const msg=el('p','sx-error',warning);msg.setAttribute('role','alert');
  const hint=mode?t('Yazılarını görmek için günlük parolanı gir.','Enter your journal password to read your entries.','Gib dein Tagebuchpasswort ein.'):t('Sadece sana ait bir yazı alanı. Hesabından farklı, en az 12 karakterlik bir parola seç.','Choose a separate password of at least 12 characters.','Wähle ein eigenes Passwort mit mindestens 12 Zeichen.');
  form.append(mark,el('h1','',label()),el('p','jr-hint',hint),box('jr-pass',pass,show));
  if(!mode)form.append(repeat);
  form.append(msg,action,small(mode?t('5 dakika işlem yapmazsan veya bu bölümden ayrılırsan kilitlenir.','Locks after 5 minutes of inactivity or when you leave.','Sperrt nach 5 Minuten Inaktivität oder beim Verlassen.'):t('Yazılar cihazında şifrelenir. Parolanı unutursan yazıların kurtarılamaz.','Entries are encrypted on this device. If you lose the password they cannot be recovered.','Einträge werden hier verschlüsselt. Ohne Passwort ist keine Wiederherstellung möglich.')));
  root.replaceChildren(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(opening)return;
   if(!globalThis.crypto?.subtle){msg.textContent=t('Şifreleme kullanılamıyor.','Encryption unavailable.','Verschlüsselung nicht verfügbar.');return}
   if(!mode&&pass.value.trim().length<12){msg.textContent=t('En az 12 karakter kullan.','Use 12 or more characters.','Mindestens 12 Zeichen.');return}
   if(!mode&&pass.value!==repeat.value){msg.textContent=t('Parolalar eşleşmiyor.','Passwords do not match.','Passwörter stimmen nicht überein.');return}
   const ticket=++epoch;
   opening=true;action.disabled=true;msg.textContent='';show.disabled=true;
   try{
    if(!mode){
     await archive.sync();
     if(ticket!==epoch||!active())return;
     if(configured(db)){opening=false;gate();return}
     if(!['synced','device'].includes(archive.getState().status)){
      action.disabled=show.disabled=false;
      msg.textContent=t('İlk kurulum için eşitlemeyi tamamlayıp tekrar dene.','Complete sync before setup and retry.','Vor der Einrichtung synchronisieren.');return;
     }
    }
    const promise=openJournal(db,pass.value,!mode);
    pass.value=repeat.value='';pass.disabled=repeat.disabled=true;
    const journal=await promise;await durable();
    if(ticket!==epoch||!active())return;
    warning='';session=editor(journal,ticket);touch();
   }catch(err){
    if(ticket!==epoch)return;
    msg.textContent=err.message==='password'?t('Parola eşleşmedi.','Password did not match.','Passwort stimmt nicht.'):mode?t('Günlük açılamadı. Eşitlemeyi kontrol et.','Cannot open journal. Check sync.','Öffnen fehlgeschlagen. Sync prüfen.'):errorText(err);
    pass.disabled=repeat.disabled=action.disabled=show.disabled=false;pass.type=repeat.type='password';show.setAttribute('aria-pressed','false');pass.focus();
   }finally{if(ticket===epoch)opening=false}
  };
 }
 function editor(journal,ticket){
  const alive=()=>ticket===epoch;
  const pane=box('jr-pane'),side=box('jr-side'),paper=box('jr-paper'),layout=box('jr-layout',side,paper);
  const list=box('jr-list'),search=privateField(t('Yazılarda ara','Search entries','Einträge suchen'),'search');
  const heading=el('h1','',label()),state=small(''),words=small('');
  state.setAttribute('role','status');
  const date=privateField(t('Tarih','Date','Datum'),'date');
  const title=privateField(t('Başlık ekle','Add a title','Titel hinzufügen'));
  const body=privateField(t('Bugün neler oldu?','What happened today?','Was ist heute passiert?'),'area');
  title.classList.add('jr-title');body.classList.add('jr-text');title.dir=body.dir='auto';
  const day=el('strong','jr-day'),today=btn(t('Bugün','Today','Heute'),()=>selectDay(dateKey()),'jr-today');
  const previous=control('back',t('Önceki gün','Previous day','Vorheriger Tag'),()=>move(-1));
  const next=control('next',t('Sonraki gün','Next day','Nächster Tag'),()=>move(1));
  const toggle=control('list',t('Yazılar','Entries','Einträge'),()=>{pane.classList.toggle('jr-toggle');expanded()});
  const narrow=matchMedia('(max-width: 720px)');
  function expanded(){toggle.setAttribute('aria-expanded',String(narrow.matches===pane.classList.contains('jr-toggle')))}
  expanded();
  let ref,selected,dirty=false,delay,pending=Promise.resolve(true),seq=0,swapping=false;
  const save=btn(t('Kaydet','Save','Speichern'),()=>flush(),'jr-save');
  const close=control('lock',t('Kilitle','Lock','Sperren'),async()=>{if(await flush()&&alive())lock()},true);
  const remove=control('trash',t('Yazıyı sil','Delete entry','Eintrag löschen'),async()=>{
   if(!confirm(t('Bu yazı silinsin mi?','Delete this entry?','Diesen Eintrag löschen?')))return;
   if((await flush()||(!title.value.trim()&&!body.value.trim()))&&alive()){
    try{journal.remove(ref);load(selected);await durable()}catch(e){fail(e)}
   }
  });
  const toolbar=split(row(toggle,heading),close),dates=box('jr-dates',previous,date,next,today);
  const subtitle=split(day,words);
  const bottom=box('jr-bottom',remove,state,save);
  side.append(search,list);
  paper.append(dates,subtitle,title,body,bottom);
  pane.append(toolbar,layout);root.replaceChildren(pane);
  const api={flush,changed:journal.changed,busy:()=>dirty||!save.disabled,failure:''};
  function render(){
   const q=search.value.trim().toLocaleLowerCase(lang());
   list.replaceChildren();
   for(const [id,e] of [...journal.entries].sort((a,b)=>b[1].date.localeCompare(a[1].date))){
    if(q&&!(e.title+' '+e.body).toLocaleLowerCase(lang()).includes(q))continue;
    const b=btn('',()=>selectDay(e.date,id),'jr-item');
    b.setAttribute('aria-pressed',String(id===ref));
    b.append(small(format(e.date,{dateStyle:'medium'})),el('strong','',e.title.trim()||e.body.trim().split('\n')[0].slice(0,90)));
    list.append(b);
   }
   if(!list.childElementCount)list.append(small(q?t('Sonuç yok.','No matches.','Keine Treffer.'):t('İlk yazın burada görünecek.','Your first entry will appear here.','Hier erscheint dein erster Eintrag.')));
  }
  search.oninput=render;
  function count(){
   const n=body.value.match(/\S+/gu)?.length||0;
   words.textContent=n+' '+t('kelime',n===1?'word':'words',n===1?'Wort':'Wörter');
  }
  function load(d,id){
   selected=date.value=d;date.max=dateKey();
   ref=id||[...journal.entries].find(([,e])=>e.date===d)?.[0]||entryId();
   const item=journal.entries.get(ref);
   next.disabled=today.disabled=d>=date.max;
   title.value=item?.title||'';body.value=item?.body||'';body.scrollTop=0;
   day.textContent=format(d,{weekday:'long',day:'numeric',month:'long'});
   dirty=false;pending=Promise.resolve(true);remove.disabled=!item;save.disabled=true;
   state.textContent=item?t('Kaydedildi','Saved','Gespeichert'):t('Yeni yazı','New entry','Neuer Eintrag');
   state.classList.remove('sx-error');count();render();
   if(narrow.matches)pane.classList.remove('jr-toggle');expanded();
  }
  async function selectDay(d,id){
   if(!/^\d{4}-\d\d-\d\d$/.test(d)||d>dateKey()||swapping){date.value=selected;return}
   swapping=true;title.readOnly=body.readOnly=true;
   if(await flush()&&alive())load(d,id);else date.value=selected;
   title.readOnly=body.readOnly=swapping=false;
  }
  function move(offset){
   const d=new Date(selected+'T12:00:00');d.setDate(d.getDate()+offset);selectDay(dateKey(d));
  }
  date.onchange=()=>selectDay(date.value);
  function fail(e){
   api.failure=errorText(e);state.textContent=api.failure;state.classList.add('sx-error');save.disabled=false;
  }
  function flush(){
   clearTimeout(delay);
   if(!dirty)return pending;
   const id=ref,value={date:selected,title:title.value,body:body.value},revision=seq;
   dirty=false;
   pending=pending.then(async()=>{
    try{
     if(value.title.trim()||value.body.trim())await journal.write(id,value);
     else if(journal.entries.has(id))throw Error('empty');
     await durable();
     if(alive()&&revision===seq){
      remove.disabled=!journal.entries.has(id);save.disabled=true;render();
      state.textContent=remove.disabled?t('Yeni yazı','New entry','Neuer Eintrag'):t('Kaydedildi','Saved','Gespeichert');
      state.classList.remove('sx-error');
     }
     return true;
    }catch(e){
     if(revision===seq){dirty=true;fail(e);if(e.message==='empty')api.failure=state.textContent=t('Silmek için çöp kutusunu kullan.','Use the bin to delete.','Zum Löschen Papierkorb nutzen.')}
     return false;
    }
   });
   return pending;
  }
  title.oninput=body.oninput=()=>{
   dirty=true;seq++;count();save.disabled=false;state.textContent=t('Kaydediliyor…','Saving…','Speichern…');
   clearTimeout(delay);delay=setTimeout(flush,500);
  };
  pane.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void flush()}};
  load(dateKey());return api;
 }

 new MutationObserver(()=>{if(!active())lock();else if(!session&&!opening)gate()}).observe(root,{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{if(!active()&&root.childElementCount)lock()}).observe(document.body,{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{if(active())lock()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)lock();else if(active()&&!session&&!opening)gate()});
 window.addEventListener('pagehide',lock);
 window.addEventListener('beforeunload',e=>{if(session?.busy()){void session.flush();e.preventDefault();e.returnValue=''}});
 window.addEventListener('focus',()=>{if(session&&Date.now()-last>=idleMs)lock()});
 window.addEventListener('procats-collection-change',()=>{
  if(!active()||opening)return;
  if(!session){if(mode!==configured(db))gate();return}
  queueMicrotask(()=>{if(session&&!session.busy()&&session.changed())lock()});
 });
 if(active())gate();
}
