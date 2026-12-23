import {prepareKnowledgeImage} from './knowledge-image.js';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Capacitor} from '@capacitor/core';

const source='procats:study-review:v1';
const milestones=[3,7,14,30];
const subjects=['TYT Matematik','TYT Fizik','TYT Kimya','TYT Biyoloji','TYT Türkçe','TYT Sosyal Bilimler','AYT Matematik','AYT Fizik','AYT Kimya','AYT Biyoloji','AYT Edebiyat','AYT Sosyal Bilimler','Diğer'];
const day=(timestamp,plus=0)=>{const d=new Date(timestamp);d.setHours(0,0,0,0);d.setDate(d.getDate()+plus);return +d;};
const stage=r=>Math.max(0,Number(r.origin)||0);
const label=r=>milestones[Math.min(3,stage(r))]+'. gün';
export function due(r){
 const step=stage(r),last=Number(r.example)||r.createdAt;
 return step<4?Math.max(day(r.createdAt,milestones[step]),step?day(last,1):0):day(last,30);
}
const notificationBase=218000000;
function hash(value){let result=2166136261;for(const c of value)result=Math.imul(result^c.charCodeAt(0),16777619);return result>>>0;}
export function reminders(rows,uid,now=Date.now()){
 const list=[];
 for(let i=0;i<30;i++){
  const date=day(now,i),available=rows.filter(r=>due(r)<=date).sort((a,b)=>due(a)-due(b)||a.id-b.id);
  if(!available.length)continue;
  const key=new Date(date).toLocaleDateString('sv-SE');
  for(let j=0;j<2;j++){
   const seed=hash(uid+key+j),at=new Date(date);at.setHours(7+7*j,seed%420,0,0);
   if(+at<=now)continue;
   const r=available[(hash(key)+j)%available.length];
   list.push({id:notificationBase+i*2+j,title:r.category[0]+' · '+label(r),body:r.question+' konusunu tekrar etme zamanı.',schedule:{at},extra:{reviewId:r.id}});
  }
 }
 return list;
}
export function startReview(store,uid){
 const $=id=>document.getElementById(id), native=Capacitor.getPlatform()==='android';
 const form=$('rpForm'),reader=$('rpReader'),editor=$('rpEditor'),status=$('rpStatus');
 let current=null,editing=null,image='',loading=false,signature=null,queue=Promise.resolve(),pendingOpen=null;
 const commit=all=>{const state=store.getState();if(state.invalid||state.conflict)throw Error('archive-locked');ProcatsKnowledgeCore.pack(all);store.commit(all);};
 const rows=()=>store.get().filter(r=>r.source===source);
 const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;};
 let statusTimer;
 function say(text) {
  clearTimeout(statusTimer);
  status.textContent = text;
  statusTimer = setTimeout(() => {status.textContent = '';}, 5000);
 }
 const notices=$('rpNotices');
 notices.hidden=!native;
 let stopped=false;
 window.stopReviewAlerts=async()=>{stopped=true;await queue;if(!native)return;const old=(await LocalNotifications.getPending()).notifications.filter(n=>n.id>=notificationBase&&n.id<notificationBase+60);if(old.length)await LocalNotifications.cancel({notifications:old.map(({id})=>({id}))});};
 function schedule(){
  if(!native||stopped)return;
  queue=queue.then(async()=>{
   const all=rows(),enabled=localStorage.getItem('procats-cloud:'+uid+':review-alerts')==='yes';
   const plan=enabled?reminders(all,uid):[],sig=JSON.stringify(plan);
   if(sig===signature)return;
   const old=(await LocalNotifications.getPending()).notifications.filter(n=>n.id>=notificationBase&&n.id<notificationBase+60);
   if(old.length)await LocalNotifications.cancel({notifications:old.map(({id})=>({id}))});
   if(plan.length&&(await LocalNotifications.checkPermissions()).display==='granted')await LocalNotifications.schedule({notifications:plan});
   signature=sig;
  }).catch(()=>{signature=null;say('Telefon bildirimleri planlanamadı. Bildirim iznini kontrol et.');});
 }
 notices.onclick=async()=>{try{
  const key='procats-cloud:'+uid+':review-alerts',enable=localStorage.getItem(key)!=='yes';
  if(enable&&(await LocalNotifications.requestPermissions()).display!=='granted'){say('Hatırlatmalar için telefonun bildirim izni gerekiyor.');return;}
  localStorage.setItem(key,enable?'yes':'no');signature=null;render();
 }catch{say('Bildirim izni alınamadı.');}};
 const subjectsInput=$('rpSubject');
 for(const s of subjects)subjectsInput.add(new Option(s,s));
const categorySource = 'procats:study-category:v1';
 const categoryKey = row => 'c:' + row.id;
 const subjectKey = name => 's:' + name;
 const subjectOf = row => row.category[0] || 'Diğer';
 const namedCategories = () => store.get().filter(row => row.source === categorySource);
 const memberships = row => [subjectKey(subjectOf(row)), ...row.tags];
 const normalized = name => name.trim().normalize('NFC').toLocaleLowerCase('tr-TR');
 const categoryDialog = $('rpCategoryEditor');
 const categorySelect = $('rpCategory');
 let filter = '';
 let editingCategory = null;
 let session = [];

 function chooseCategory(row) {
  editingCategory = row;
  $('rpCategoryTitle').textContent = row ? 'Kategoriyi düzenle' : 'Yeni kategori';
  $('rpCategoryName').value = row?.question || '';
  $('rpCategoryDelete').hidden = !row;
  $('rpCategoryError').textContent = '';
  categoryDialog.showModal();
  $('rpCategoryName').focus();
 }
 $('rpNewCategory').onclick = () => chooseCategory(null);
 $('rpManage').onclick = () => chooseCategory(namedCategories().find(row => categoryKey(row) === filter));
 $('rpCategoryCancel').onclick = () => categoryDialog.close();

 function changeCategory(remove) {
  const error = $('rpCategoryError');
  const name = $('rpCategoryName').value.trim().replace(/\s+/g,' ');
  const all = store.get();
  const prior = editingCategory && all.find(row => row.id === editingCategory.id);
  if (editingCategory && prior?.updatedAt !== editingCategory.updatedAt) {
   error.textContent = 'Kategori başka bir cihazda değişti. Yeniden aç.';
   return;
  }
  try {
   if (remove) {
    if (!prior || !confirm('Kategori kaldırılsın mı? Konular kendi derslerinde kalacak.')) return;
    const key = categoryKey(prior);
    const next = all.filter(row => row.id !== prior.id).map(row => {
     if (row.source !== source || !row.tags.includes(key)) return row;
     return {...row, tags:row.tags.filter(tag => tag !== key), updatedAt:Math.max(Date.now(),row.updatedAt + 1)};
    });
    commit(next);
    filter = '';
   } else {
    if (!name || /[\p{Cc}\p{Cf}]/u.test(name)) {
     error.textContent = 'Bir kategori adı gir.';
     return;
    }
    const reserved = ['Tümü', ...namedCategories().filter(row => row.id !== prior?.id).map(row => row.question)];
    if (reserved.some(item => normalized(item) === normalized(name))) {
     error.textContent = 'Bu isim zaten kullanılıyor.';
     return;
    }
    const subject = subjects.find(item => normalized(item) === normalized(name));
    const id = prior?.id ?? Date.now()*1000 + crypto.getRandomValues(new Uint16Array(1))[0]%1000;
    if (!prior && all.some(row => row.id === id)) throw Error('duplicate-id');
    const category = ProcatsKnowledgeCore.make({
     id, question:subject || name, source:categorySource, answer:'Kategori', kind:'fact'
    },Date.now(),prior);
    commit(prior ? all.map(row => row.id === id ? category : row) : [category,...all]);
    filter = categoryKey(category);
   }
   categoryDialog.close();
   render();
  } catch {
   error.textContent = 'Kategori kaydedilemedi. Arşiv durumunu kontrol et.';
  }
 }
 $('rpCategoryDelete').onclick = () => changeCategory(true);
 $('rpCategoryForm').onsubmit = event => {event.preventDefault();changeCategory(false);};

 function setupSelection(row) {
  const custom = namedCategories();
  const selected = custom.find(group => categoryKey(group) === filter);
  const defaultSubject = subjects.find(item => subjectKey(item) === filter || item === selected?.question);
  subjectsInput.value = row ? subjectOf(row) : defaultSubject || subjects[0];
  categorySelect.replaceChildren(new Option('Derse göre otomatik',''));
  for (const group of custom) categorySelect.add(new Option(group.question,categoryKey(group)));
  categorySelect.value = row ? row.tags.find(tag => tag.startsWith('c:')) || '' : selected ? filter : '';
 }
 function renderCategories(all) {
  const custom = namedCategories();
  const groups = new Map([['','Tümü']]);
  for (const name of subjects) {
   if (all.some(row => subjectOf(row) === name) && !custom.some(row => row.question === name)) {
    groups.set(subjectKey(name),name);
   }
  }
  for (const group of custom) groups.set(categoryKey(group),group.question);
  if (!groups.has(filter)) filter = '';
  const matches = (row,key) => !key || memberships(row).includes(key) || subjectOf(row) === groups.get(key);
  const bar = $('rpCategories');
  const offset = bar.scrollTop;
  bar.replaceChildren();
  for (const [key,name] of groups) {
   const chip = button(name,() => {filter = key;render();});
   chip.setAttribute('aria-pressed',String(key === filter));
   const count = document.createElement('span');
   count.textContent = all.filter(row => matches(row,key)).length;
   chip.append(count);
   bar.append(chip);
  }
  bar.scrollTop = offset;
  const active = bar.querySelector('[aria-pressed="true"]');
  const top = active.getBoundingClientRect().top - bar.getBoundingClientRect().top;
  if (top < 0 || top + active.offsetHeight > bar.clientHeight) bar.scrollTop += top;
  $('rpManage').hidden = !filter.startsWith('c:');
  $('rpListHeading').textContent = filter ? groups.get(filter) : 'Tüm konular';
  return all.filter(row => matches(row,filter));
 }
 function begin(items) {
  session = items.map(row => row.id);
  if (items.length) open(items[0]);
 }
 function renderAgenda(today) {
  const agenda = $('rpToday');
  agenda.replaceChildren();
  $('rpCount').textContent = today.length ? today.length + ' konu' : '';
  $('rpBegin').hidden = !today.length;
  $('rpBegin').onclick = () => begin(today);
  if (!today.length) agenda.textContent = 'Bugün için bekleyen tekrar yok.';
  const bySubject = new Map();
  for (const row of today) {
   const name = subjectOf(row);
   if (!bySubject.has(name)) bySubject.set(name,[]);
   bySubject.get(name).push(row);
  }
  for (const [name,items] of bySubject) {
   const entry = button('',() => begin(items));
   const heading = document.createElement('strong');
   heading.textContent = name;
   const count = document.createElement('small');
   count.textContent = items.length + ' konu';
   const preview = document.createElement('span');
   preview.textContent = items[0].question + (items.length > 1 ? ' · +' + (items.length - 1) : '');
   entry.append(heading,count,preview);
   agenda.append(entry);
  }
 }
 function renderLibrary(all) {
  const list = $('rpList');
  list.replaceChildren();
  const visible = renderCategories(all);
  if (!visible.length) list.textContent = 'Bu bölüme ilk konunu ekleyebilirsin.';
  for (const row of visible) {
   const card = button('',() => begin([row]));
   const tag = document.createElement('small');
   const title = document.createElement('strong');
   const date = document.createElement('span');
   tag.textContent = subjectOf(row);
   title.textContent = row.question;
   const time = due(row);
   date.textContent = label(row) + ' · ' + (time <= Date.now() ? 'Tekrar zamanı' : new Date(time).toLocaleDateString('tr-TR'));
   card.append(tag,title,date);
   list.append(card);
  }
 }

 function edit(r){
  editing=r;image=r?.image||'';form.reset();setupSelection(r);
  $('rpTitle').value=r?.question||'';$('rpNote').value=r?.answer==='📷'?'':r?.answer||'';
  $('rpEditHeading').textContent=r?'Konuyu düzenle':'Konu ekle';$('rpImgStatus').textContent=image?'Fotoğraf eklendi':'';
  editor.showModal();
 }
 async function fileChanged(e){
  const file=e.target.files[0];if(!file)return;
  loading=true;$('rpSave').disabled=true;
  try{image=await prepareKnowledgeImage(file);$('rpImgStatus').textContent='Fotoğraf eklendi';}
  catch{$('rpImgStatus').textContent='Fotoğraf açılamadı. JPG, PNG veya WebP seç.';}
  finally{loading=false;$('rpSave').disabled=false;}
 }
 $('rpFile').onchange=fileChanged;$('rpCamera').onchange=fileChanged;
 $('rpRemoveImg').onclick=()=>{image='';$('rpImgStatus').textContent='';$('rpFile').value='';$('rpCamera').value='';};
 $('rpAdd').onclick=()=>edit(null);
 $('rpCancel').onclick=()=>editor.close();
 form.onsubmit=e=>{e.preventDefault();if(loading)return;
  const note=$('rpNote').value.trim(),title=$('rpTitle').value.trim();
  if(!title||(!note&&!image)){ $('rpImgStatus').textContent='Başlık ve bir not veya fotoğraf ekle.';return;}
  try{
   const all=store.get(),prior=editing&&all.find(r=>r.id===editing.id);
   if(editing&&(!prior||prior.updatedAt!==editing.updatedAt))throw Error('changed');
   const tags = (prior?.tags || []).filter(tag => !tag.startsWith('c:'));
   if (categorySelect.value) {
    if (!namedCategories().some(group => categoryKey(group) === categorySelect.value)) {
     $('rpImgStatus').textContent = 'Kategori kaldırılmış. Başka bir kategori seç.';
     setupSelection(prior);
     return;
    }
    tags.push(categorySelect.value);
   }
   const card=ProcatsKnowledgeCore.make({...prior,id:prior?.id??(Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000),source,kind:'fact',question:title,answer:note||'📷',image,category:[subjectsInput.value],tags,origin:prior?.origin||'0',example:prior?.example||''},Date.now(),prior);
   if(!prior&&all.some(r=>r.id===card.id))throw Error('changed');
   commit(prior?all.map(r=>r.id===card.id?card:r):[card,...all]);editor.close();say('Konu kaydedildi.');render();
  }catch{$('rpImgStatus').textContent='Kayıt tamamlanamadı. Arşiv boyutunu veya diğer cihazdaki değişiklikleri kontrol et.';}
 };
 function open(r){
  $('rpProgress').textContent = session.length > 1 ? (session.indexOf(r.id)+1) + ' / ' + session.length : '';
  current=r;$('rpReadingTitle').textContent=r.question;$('rpMeta').textContent=r.category[0]+' · '+label(r);
  $('rpText').textContent=r.answer==='📷'?'':r.answer;const img=$('rpPicture');img.hidden=!r.image;if(r.image)img.src=r.image;else img.removeAttribute('src');
  $('rpDone').disabled=due(r)>Date.now();$('rpDone').textContent=$('rpDone').disabled?'Sonraki tekrar · '+new Date(due(r)).toLocaleDateString('tr-TR'):'Tekrar ettim';
  if(!reader.open){reader.classList.remove('focused');reader.showModal();$('rpScroll').scrollTop=0;}
 }
 $('rpScroll').onscroll=()=>{if($('rpScroll').scrollTop>24)reader.classList.add('focused');};
 $('rpClose').onclick=()=>reader.close();$('rpExpand').onclick=()=>reader.classList.toggle('focused');
 $('rpEdit').onclick=()=>{reader.close();edit(current);};
 $('rpDelete').onclick=()=>{if(!confirm('Bu konuyu tekrar planından silmek istiyor musun?'))return;
  try{commit(store.get().filter(r=>r.id!==current.id));reader.close();render();}catch{say('Konu silinemedi.');}};
 $('rpDone').onclick=()=>{const all=store.get(),prior=all.find(r=>r.id===current.id);
  if(!prior||stage(prior)!==stage(current)||due(prior)>Date.now())return;
  const now=Date.now(),next={...prior,origin:String(stage(prior)+1),example:String(day(now)),updatedAt:Math.max(now,prior.updatedAt+1)};
  try {
   commit(all.map(row => row.id === prior.id ? next : row));
   reader.close();
   say('Sonraki tekrar · ' + new Date(due(next)).toLocaleDateString('tr-TR'));
   render();
   const pending = new Map(rows().filter(row => due(row) <= now).map(row => [row.id,row]));
   const nextId = session.slice(session.indexOf(prior.id)+1).find(id => pending.has(id));
   if (nextId) open(pending.get(nextId));
  } catch {
   $('rpProgress').textContent = 'Tekrar kaydedilemedi.';
  }
 };
 function render(){
  const all=rows().sort((a,b)=>due(a)-due(b)||a.id-b.id),today=all.filter(r=>due(r)<=Date.now());
  renderAgenda(today);
  renderLibrary(all);
  if(native)notices.textContent=localStorage.getItem('procats-cloud:'+uid+':review-alerts')==='yes'?'Bildirimleri kapat':'Telefon bildirimlerini aç';
  if(reader.open){const fresh=all.find(r=>r.id===current?.id);if(!fresh)reader.close();else open(fresh);}
  schedule();
  if(pendingOpen){const r=all.find(r=>r.id===pendingOpen);if(r){pendingOpen=null;window.switchView('review');begin([r]);}}
 }
 if(native)LocalNotifications.addListener('localNotificationActionPerformed',({notification})=>{if(notification.extra?.reviewId){pendingOpen=notification.extra.reviewId;render();}});
 let lastRows='';window.addEventListener('procats-collection-change',()=>{const fingerprint=store.get().filter(r=>r.source===source||r.source===categorySource).map(r=>[r.id,r.updatedAt,r.origin,...r.tags].join('-')).join(',');if(fingerprint!==lastRows){lastRows=fingerprint;render();}});window.addEventListener('focus',render);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
 let lastDay=day(Date.now());setInterval(()=>{const next=day(Date.now());if(next!==lastDay){lastDay=next;render();}},30000);
 render();
}
