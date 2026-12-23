import {REVIEW_MAX_PIXELS,MAX_FILE_BYTES} from './image-limits.js';
import {isMistake,marker,mistakeDue,mistakeLabel} from './study/mistakes.js';
import {pickedPhoto} from './review-media.js';
import {attachZoom} from './review-zoom.js';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Capacitor} from '@capacitor/core';

const source='procats:study-review:v1';
// Retain the original cover on the topic. Extra photos use the same bounded
// image format and travel with the topic in a single archive commit.
const photoSource='procats:study-photo:v1';
const attachedTo=(row,id)=>row.source===photoSource && row.related[0]===id;
const attachments=(all,id)=>all.filter(row=>attachedTo(row,id)).sort((a,b)=>Number(a.origin)-Number(b.origin));
export function reviewImages(all,topic){
 if(!topic)return [];
 return [topic.image,...attachments(all,topic.id).map(row=>row.image)].filter(Boolean);
}
export function withReviewImages(all,topic,images){
 const extra=attachments(all,topic.id);
 const used=new Set(all.map(row=>row.id));
 used.add(topic.id);
 const records=images.slice(1).map((image,index)=>{
  const prior=extra[index];
  if(prior?.image===image)return prior;
  let id=prior?.id;
  if(!id){
   id=Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000;
   while(used.has(id))id++;
   used.add(id);
  }
  return ProcatsKnowledgeCore.make({id,source:photoSource,question:'Fotoğraf',answer:'📷',
   origin:String(index+1),image,related:[topic.id]},Date.now(),prior);
 });
 const next=all.filter(row=>!attachedTo(row,topic.id));
 const index=next.findIndex(row=>row.id===topic.id);
 next.splice(Math.max(0,index),index<0?0:1,{...topic,image:images[0]||''},...records);
 return next;
}
const milestones=[1,3,7,14,30];
import {subjects,grades,intervals,scoreReview,dateKey} from './study/core.js';
const day=(timestamp,plus=0)=>{const d=new Date(timestamp);d.setHours(0,0,0,0);d.setDate(d.getDate()+plus);return +d;};

// Only study topics use this reserved string field. Keep the strict archive
// schema, photo identifiers and original creation time intact across resets.
function plan(r){
 const saved=/^rp2:(\d{1,15}):(\d{1,15})$/.exec(r.meaning||'');
 const index=Math.max(0,Number(r.origin)||0);
 if(saved)return {step:index,start:Number(saved[1]),extra:Number(saved[2])};
 // v1 started at day 3. Preserve the next milestone of completed cards.
 return {step:index?index+1:0,start:r.createdAt,extra:0};
}
function scheduled(r,p){
 if(r.review?.dueAt)return r.review.dueAt;
 const last=Number(r.example)||p.start;
 if(p.step>=milestones.length)return day(last,30);
 return Math.max(day(p.start,milestones[p.step]),p.step?day(last,1):0);
}
export function due(r){
 if(isMistake(r))return mistakeDue(r);
 const p=plan(r);
 return Math.min(scheduled(r,p),p.extra||Infinity);
}
function label(r,now=Date.now()){
 if(isMistake(r))return mistakeLabel(r);
 const p=plan(r),regular=scheduled(r,p);
 if(p.extra&&p.extra<regular&&regular>now)return 'Ek tekrar';
 return r.review?.dueAt?'Tekrar':p.step>=milestones.length?'Aylık tekrar':milestones[p.step]+'. gün';
}
function rescheduled(r,p,now){
 return {...r,origin:String(p.step),meaning:'rp2:'+p.start+':'+p.extra,updatedAt:Math.max(now,r.updatedAt+1)};
}
export function resetTopic(r,now=Date.now()){
 if(isMistake(r))throw Error('separate-queue');
 const next=rescheduled(r,{start:now,step:0,extra:0},now);
 next.example='';
 next.review={dueAt:0,interval:0,count:0,lapses:0,at:0,grade:''};
 return next;
}
export function toggleTomorrow(r,now=Date.now()){
 if(isMistake(r))throw Error('separate-queue');
 const p=plan(r),tomorrow=day(now,1);
 if(scheduled(r,p)===tomorrow||p.extra&&p.extra<=now)return r;
 return rescheduled(r,{...p,extra:p.extra===tomorrow?0:tomorrow},now);
}
export function completeTopic(r,grade=null,now=Date.now()){
 if(isMistake(r)||due(r)>now)throw Error('not-due');
 const p=plan(r),regular=scheduled(r,p)<=now;
 // One completion covers both if they coincide. An early extra review
 // never shifts the next date or changes the smart review score.
 const next=rescheduled(r,{...p,step:p.step+Number(regular),extra:p.extra>now?p.extra:0},now);
 if(regular){
  next.example=String(day(now));
  next.review=grade===null?{...r.review,at:now,count:r.review.count+1,dueAt:0}:scoreReview(r.review,grade,now);
  const following=plan(next);
  if(following.extra&&following.extra===scheduled(next,following))next.meaning='rp2:'+p.start+':0';
 }
 return next;
}
const notificationBase=218000000;
function hash(value){let result=2166136261;for(const c of value)result=Math.imul(result^c.charCodeAt(0),16777619);return result>>>0;}
export function reminders(rows,uid,now=Date.now()){
 const list=[];
 for(let i=0;i<30;i++){
  const date=day(now,i),available=rows.filter(r=>!isMistake(r)&&due(r)<=date).sort((a,b)=>due(a)-due(b)||a.id-b.id);
  if(!available.length)continue;
  const key=new Date(date).toLocaleDateString('sv-SE');
  for(let j=0;j<2;j++){
   const seed=hash(uid+key+j),at=new Date(date);at.setHours(7+7*j,seed%420,0,0);
   if(+at<=now)continue;
   const r=available[(hash(key)+j)%available.length];
   list.push({id:notificationBase+i*2+j,title:r.category[0]+' · '+label(r,date),body:r.question+' konusunu tekrar etme zamanı.',schedule:{at},extra:{reviewId:r.id}});
  }
 }
 return list;
}
export function startReview(store,uid){
 const $=id=>document.getElementById(id), native=Capacitor.getPlatform()==='android';
 const form=$('rpForm'),reader=$('rpReader'),editor=$('rpEditor'),status=$('rpStatus');
 let current=null,editing=null,images=[],loading=false,signature=null,queue=Promise.resolve(),pendingOpen=null;
 const commit=all=>{const state=store.getState();if(state.invalid||state.conflict)throw Error('archive-locked');ProcatsKnowledgeCore.pack(all);store.commit(all);};
 const rows=()=>store.get().filter(r=>r.source===source);
 const normal=()=>rows().filter(r=>!isMistake(r));
 const layer=document.createElement('div');
 layer.className='rp-dialog-layer';
 layer.append(editor,reader,$('rpPreview'));
 document.body.append(layer);
 let wrongMode=false;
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
   const all=normal(),enabled=localStorage.getItem('procats-cloud:'+uid+':review-alerts')==='yes';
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

 const preview=$('rpPreview'),canvas=$('rpCanvas'),full=$('rpFull');
 let slides=[],position=0,editSession=0;
 const resetZoom=attachZoom(canvas,full,preview);
 const media=window.ProcatsReviewMedia,drafts=new Map(),assets=new WeakMap();
 function clearImage(img){
  const previous=assets.get(img);
  if(previous?.url)URL.revokeObjectURL(previous.url);
  assets.delete(img);img.removeAttribute('src');
 }
 async function display(img,key){
  clearImage(img);
  const token={};assets.set(img,token);
  const loading=img===full?$('rpLoading'):null;
  if(loading)loading.textContent='';
  if(!key.startsWith('photo:')){img.src=key;return;}
  if(loading)loading.textContent='Fotoğraf açılıyor…';
  try{
   const blob=drafts.get(key)||await media.resolve(key);
   if(assets.get(img)!==token)return;
   token.url=URL.createObjectURL(blob);
   img.src=token.url;
   if(loading)loading.textContent='';
  }catch{
   if(assets.get(img)!==token)return;
   img.alt='Fotoğraf yüklenemedi';
   if(loading)loading.textContent='Fotoğraf açılmadı. Bağlantını kontrol edip yeniden dene.';
  }
 }
 function slide(index){
  position=(index+slides.length)%slides.length;
  resetZoom();display(full,slides[position]);
  full.alt='Konu fotoğrafı '+(position+1);
  $('rpPosition').textContent=(position+1)+' / '+slides.length;
  $('rpPrev').parentElement.hidden=slides.length===1;

 }
 function showPhoto(list,index){
  slides=list.slice();
  slide(index);
  preview.showModal();
 }
 $('rpDismiss').onclick=()=>preview.close();
 $('rpPrev').onclick=()=>slide(position-1);
 $('rpNext').onclick=()=>slide(position+1);
 preview.onkeydown=e=>{
  if(slides.length<2 || canvas.classList.contains('zoomed'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();slide(position+(e.key==='ArrowRight'?1:-1));
  }
 };
 preview.onclose=()=>{if(!preview.open){slides=[];clearImage(full);resetZoom();}};
 reader.onclose=()=>{if(!reader.open)gallery($('rpPhotos'),[]);};
 function gallery(root,list,editable=false){
  root.querySelectorAll("img").forEach(clearImage);
  root.replaceChildren();
  list.forEach((uri,index)=>{
   const frame=document.createElement('div');
   const show=button('',()=>showPhoto(list,index));
   show.className='rp-photo';
   show.setAttribute('aria-label','Fotoğrafı önizle · '+(index+1)+' / '+list.length);
   const img=new Image();
   img.alt='Konu fotoğrafı '+(index+1);img.loading='lazy';display(img,uri);
   if(!editable && !index)img.id='rpPicture';
   show.append(img);
   frame.append(show);
   if(editable){
    const remove=button('×',()=>{
     images.splice(index,1);refreshPhotos();
     $('rpImgStatus').textContent='';
    });
    remove.className='rp-remove';
    remove.setAttribute('aria-label',(index+1)+'. fotoğrafı kaldır');
    frame.append(remove);
   }
   root.append(frame);
  });
 }
 function refreshPhotos(){gallery($('rpThumbs'),images,true);}
 function busy(value){
  loading=value;
  for(const id of ['rpSave','rpFile','rpCamera'])$(id).disabled=value;
 }
 const adaptive=$('sxAdaptive');
 adaptive.checked=window.procatsStorage.getItem('study_smart')==='1';
 const explain=()=>$('sxExplain').textContent=adaptive.checked?'Hatırlama düzeyine göre yeni tarihi sen seç.':'1, 3, 7, 14 ve 30. günlerde, ardından her 30 günde bir.';
 explain();adaptive.onchange=()=>{window.procatsStorage.setItem('study_smart',adaptive.checked?'1':'0');explain()};
 function edit(r,wrong=false){
  wrongMode=r?isMistake(r):wrong;
  editSession++;drafts.clear();busy(false);
  editing=r;images=reviewImages(store.get(),r);form.reset();setupSelection(r);
  $('sxSolution').value=r?.explanation||'';
  $('sxSolutionBox').hidden=$('sxSchedule').hidden=!wrongMode;
  categorySelect.closest('label').hidden=wrongMode;
  if(wrongMode)categorySelect.value='';
  $('rpTitle').closest('label').firstChild.textContent=wrongMode?'Soru başlığı':'Konu başlığı';
  $('rpNote').closest('label').firstChild.textContent=wrongMode?'Soru veya not':'Hatırlamak istediğin bilgi';
  $('rpTitle').value=r?.question||'';$('rpNote').value=r?.answer==='📷'?'':r?.answer||'';
  $('rpEditHeading').textContent=wrongMode?(r?'Yanlışı düzenle':'Yanlış ekle'):(r?'Konuyu düzenle':'Konu ekle');
  $('rpImgStatus').textContent='';refreshPhotos();
  editor.showModal();editor.scrollTop=0;
 }
 editor.onclose=()=>{
  if(editor.open)return;
  editSession++;drafts.clear();images=[];editing=null;refreshPhotos();busy(false);
 };
 async function fileChanged(e){
  const files=Array.from(e.target.files);
  e.target.value='';
  if(!files.length||loading)return;
  const token=editSession,status=$('rpImgStatus');
  const reasons=new Set();
  let added=0,failed=0,limit=false;
  busy(true);
  try{
   for(const file of files){
    status.textContent='Hazırlanıyor · '+(added+failed+1)+' / '+files.length;
    let image;
    try{const photo=await pickedPhoto(file);if(token!==editSession||!editor.open)return;image=photo.key;drafts.set(image,photo.blob);}
    catch(err){
     failed++;
     if(err.code==='image-pixels')reasons.add('Çözünürlük en fazla '+REVIEW_MAX_PIXELS/1000000+' megapiksel olabilir.');
     else if(err.code==='image-bytes')reasons.add('Her dosya en fazla '+MAX_FILE_BYTES/1048576+' MB olabilir.');
     else if(err.code==='image-decode')reasons.add('Cihaz görseli okuyamadı. Dosyayı kontrol et veya daha küçük bir kopya dene.');
     else reasons.add('Geçerli bir JPG, PNG veya WebP dosyası seç.');
    }
    if(token!==editSession||!editor.open)return;
    if(!image)continue;
    if(images.reduce((n,src)=>n+src.length,image.length)>ProcatsKnowledgeCore.reviewMaxBytes){
     limit=true;break;
    }
    images.push(image);added++;
   }
   refreshPhotos();
   status.textContent=[
    added===1?'Fotoğraf eklendi':added?added+' fotoğraf eklendi.':'',
    failed?failed+' fotoğraf açılamadı. '+[...reasons].join(' '):'',
    limit?'Arşiv sınırına ulaşıldı. Kalan fotoğraflar eklenmedi.':''
   ].filter(Boolean).join(' ');
  }finally{if(token===editSession)busy(false);}
 }
 $('rpFile').onchange=fileChanged;$('rpCamera').onchange=fileChanged;
 $('rpAdd').onclick=()=>edit(null);
 $('rpCancel').onclick=()=>editor.close();
 form.onsubmit=async e=>{e.preventDefault();if(loading)return;
  const note=$('rpNote').value.trim(),title=$('rpTitle').value.trim();
  if(!title||(!note&&!images.length)){ $('rpImgStatus').textContent='Başlık ve bir not veya fotoğraf ekle.';return;}
  const token=editSession;
  busy(true);
  try{
   for(const key of new Set(images)){
    if(drafts.has(key))await media.save(key,drafts.get(key));
    if(token!==editSession||!editor.open)return;
   }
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
   const card=ProcatsKnowledgeCore.make({...prior,id:prior?.id??(Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000),source,kind:'fact',question:title,answer:note||'📷',image:images[0]||'',category:[subjectsInput.value],tags,origin:prior?.origin||'0',example:prior?.example||''},Date.now(),prior);
   card.work=wrongMode?marker:'';
   card.explanation=wrongMode?$('sxSolution').value.trim():'';
   if(prior)card.review={...prior.review};
   if(wrongMode)card.review.dueAt=mistakeDue(card);
   if(!prior&&all.some(r=>r.id===card.id))throw Error('changed');
   const next=withReviewImages(all,card,images);commit(next);
   if(window.PROCATS_DEMO)void media.removeUnused(all,next).catch(()=>{});
   editor.close();say('Konu kaydedildi.');render();
  }catch(error){if(token===editSession)$('rpImgStatus').textContent=error.name==='QuotaExceededError'?'Cihazda fotoğraf için yeterli alan yok.':error.message==='knowledge-limit'?'Tekrar Planı ve Bilgi Koleksiyonu toplam 8 MB sınırına ulaştı. Not kaydedilmedi. Daha az fotoğrafla yeniden dene.':'Kayıt tamamlanamadı. Arşiv boyutunu veya diğer cihazdaki değişiklikleri kontrol et.';}
  finally{if(token===editSession)busy(false);}
 };
 function open(r){
  $('rpProgress').textContent = session.length > 1 ? (session.indexOf(r.id)+1) + ' / ' + session.length : '';
  current=r;$('rpReadingTitle').textContent=r.question;$('rpMeta').textContent=r.category[0]+' · '+label(r);
  $('rpText').textContent=r.answer==='📷'?'':r.answer;
  gallery($('rpPhotos'),reviewImages(store.get(),r));
  $('sxAnswer').hidden=!r.explanation;$('sxAnswer').open=false;$('sxAnswer').querySelector('p').textContent=r.explanation;
  if(isMistake(r))$('rpMeta').textContent+=' · '+new Date(due(r)).toLocaleDateString('tr-TR');
  window.ProcatsStudyMath?.($('rpText'));
  const topic=!isMistake(r),now=Date.now();
  $('rpActions').hidden=!topic;
  if(topic){
   const p=plan(r),tomorrow=day(now,1),regular=scheduled(r,p);
   const button=$('rpTomorrow'),marked=p.extra===tomorrow;
   button.disabled=regular===tomorrow||!!(p.extra&&p.extra<=now);
   button.textContent=regular===tomorrow?'Yarın zaten planlı':marked?'✓ Yarın · İptal et':button.disabled?'Ek tekrar bekliyor':'Yarın tekrar et';
   button.setAttribute('aria-pressed',String(marked));
   $('rpScheduleHint').textContent=p.extra?'Normal tekrar · '+new Date(regular).toLocaleDateString('tr-TR'):'';
  }
  const smart=topic&&adaptive.checked&&scheduled(r,plan(r))<=now;
  $('sxGrades').replaceChildren();$('sxGrades').hidden=!smart;$('rpDone').hidden=smart;
  if(smart)intervals(r.review).forEach((days,i)=>{const b=button(grades[i]+' · '+days+' gün',()=>complete(i));b.className='sx-btn';$('sxGrades').append(b)});
  $('rpDone').disabled=due(r)>Date.now();$('rpDone').textContent=$('rpDone').disabled?'Sonraki tekrar · '+new Date(due(r)).toLocaleDateString('tr-TR'):'Tekrar ettim';
  if(!reader.open){reader.classList.remove('focused');reader.showModal();$('rpScroll').scrollTop=0;}
 }
 $('rpScroll').onscroll=()=>{if($('rpScroll').scrollTop>24)reader.classList.add('focused');};
 $('rpClose').onclick=()=>reader.close();$('rpExpand').onclick=()=>reader.classList.toggle('focused');
 $('rpEdit').onclick=()=>{reader.close();edit(current);};
 $('rpDelete').onclick=()=>{if(!confirm(isMistake(current)?'Bu soru yanlış defterinden silinsin mi?':'Bu konuyu tekrar planından silmek istiyor musun?'))return;
  try{const all=store.get(),next=all.filter(r=>r.id!==current.id&&!attachedTo(r,current.id));commit(next);if(window.PROCATS_DEMO)void media.removeUnused(all,next).catch(()=>{});reader.close();render();}catch{say('Konu silinemedi.');}};
 function updatePlan(change){
  const all=store.get(),prior=all.find(r=>r.id===current.id);
  if(!prior||prior.updatedAt!==current.updatedAt||isMistake(prior)){render();return;}
  try{
   const next=change(prior);
   if(next===prior)return;
   commit(all.map(row=>row.id===next.id?next:row));
   render();
   if(change===resetTopic)$('rpScheduleHint').textContent='Seri sıfırlandı. İlk tekrar yarın.';
  }catch{$('rpScheduleHint').textContent='Plan kaydedilemedi. Eşitlemeyi kontrol et.';}
 }
 $('rpTomorrow').onclick=()=>updatePlan(toggleTomorrow);
 $('rpReset').onclick=()=>{
  if(confirm('Bu konunun tekrar serisi sıfırlansın mı? İlk tekrar yarın olacak. Notlar ve fotoğraflar korunacak.'))updatePlan(resetTopic);
 };
 $('rpDone').onclick=()=>complete(null);
 function complete(grade){const all=store.get(),prior=all.find(r=>r.id===current.id);
  if(!prior||prior.updatedAt!==current.updatedAt||due(prior)>Date.now())return;
  const now=Date.now();
  try {
   let next;
   if(isMistake(prior)){
    next={...prior,origin:String((Number(prior.origin)||0)+1),example:String(day(now)),updatedAt:Math.max(now,prior.updatedAt+1),
     review:{...prior.review,at:now,count:prior.review.count+1,dueAt:0}};
    next.review.dueAt=mistakeDue(next);
   }else next=completeTopic(prior,grade,now);
   commit(all.map(row => row.id === prior.id ? next : row));
   window.ProcatsLogReview?.(next,now);
   reader.close();
   say('Sonraki tekrar · ' + new Date(due(next)).toLocaleDateString('tr-TR'));
   render();
   const pending = new Map(rows().filter(row => isMistake(row)===isMistake(prior)&&due(row) <= now).map(row => [row.id,row]));
   const nextId = session.slice(session.indexOf(prior.id)+1).find(id => pending.has(id));
   if (nextId) open(pending.get(nextId));
  } catch {
   $('rpProgress').textContent = 'Tekrar kaydedilemedi.';
  }
 };
 function render(){
  const all=normal().sort((a,b)=>due(a)-due(b)||a.id-b.id),today=all.filter(r=>due(r)<=Date.now());
  renderAgenda(today);
  renderLibrary(all);
  if(native)notices.textContent=localStorage.getItem('procats-cloud:'+uid+':review-alerts')==='yes'?'Bildirimleri kapat':'Telefon bildirimlerini aç';
  if(reader.open){const fresh=rows().find(r=>r.id===current?.id);if(!fresh)reader.close();else open(fresh);}
  schedule();
  if(pendingOpen){const r=all.find(r=>r.id===pendingOpen);if(r){pendingOpen=null;window.switchView('review');begin([r]);}}
 }
 if(native)LocalNotifications.addListener('localNotificationActionPerformed',({notification})=>{if(notification.extra?.reviewId){pendingOpen=notification.extra.reviewId;render();}});
 let lastRows='';window.addEventListener('procats-collection-change',()=>{const fingerprint=store.get().filter(r=>r.source===source||r.source===categorySource||r.source===photoSource).map(r=>[r.id,r.updatedAt,r.origin,...r.tags].join('-')).join(',');if(fingerprint!==lastRows){lastRows=fingerprint;render();}});window.addEventListener('focus',render);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
 let lastDay=day(Date.now());setInterval(()=>{const next=day(Date.now());if(next!==lastDay){lastDay=next;render();}},30000);
 function create(subject,title,note='',wrong=false){
  if(!wrong&&!document.getElementById('view-review').classList.contains('active'))window.switchView('review');
  edit(null,wrong);subjectsInput.value=subject;$('rpTitle').value=title;$('rpNote').value=note;

 }
 render();
 return {rows,due,open(id){const r=rows().find(x=>x.id===id);if(!r)return;if(!isMistake(r))window.switchView('review');else if(!$('view-study').classList.contains('active'))window.ProcatsStudy.go(0);begin([r])},newMistake:(s,t)=>create(s,t,'',true),newTopic:create,photo:()=>slides[position],full,preview};
}
