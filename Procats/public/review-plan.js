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
 const say=text=>{status.textContent=text;};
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
 function edit(r){
  editing=r;image=r?.image||'';form.reset();subjectsInput.value=r?.category[0]||subjects[0];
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
   const card=ProcatsKnowledgeCore.make({...prior,id:prior?.id??(Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000),source,kind:'fact',question:title,answer:note||'📷',image,category:[subjectsInput.value],origin:prior?.origin||'0',example:prior?.example||''},Date.now(),prior);
   if(!prior&&all.some(r=>r.id===card.id))throw Error('changed');
   commit(prior?all.map(r=>r.id===card.id?card:r):[card,...all]);editor.close();say('Konu kaydedildi.');render();
  }catch{$('rpImgStatus').textContent='Kayıt tamamlanamadı. Arşiv boyutunu veya diğer cihazdaki değişiklikleri kontrol et.';}
 };
 function open(r){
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
  try{commit(all.map(r=>r.id===prior.id?next:r));reader.close();say('Sonraki tekrar · '+new Date(due(next)).toLocaleDateString('tr-TR'));render();}catch{say('Tekrar kaydedilemedi.');}
 };
 function render(){
  const all=rows().sort((a,b)=>due(a)-due(b)||a.id-b.id),today=all.filter(r=>due(r)<=Date.now());
  const list=$('rpList'),agenda=$('rpToday');list.replaceChildren();agenda.replaceChildren();
  for(const r of all){const b=button('',()=>open(r));const tag=document.createElement('small'),title=document.createElement('strong'),date=document.createElement('span');
   tag.textContent=r.category[0];title.textContent=r.question;date.textContent=label(r)+' · '+new Date(due(r)).toLocaleDateString('tr-TR');b.append(tag,title,date);list.append(b);}
  if(!all.length)list.textContent='İlk konunu eklediğinde burada görünecek.';
  for(const r of today)agenda.append(button(r.category[0]+' · '+r.question,()=>open(r)));
  if(!today.length)agenda.textContent='Bugün için bekleyen tekrar yok.';
  if(native)notices.textContent=localStorage.getItem('procats-cloud:'+uid+':review-alerts')==='yes'?'Bildirimleri kapat':'Telefon bildirimlerini aç';
  if(reader.open){const fresh=all.find(r=>r.id===current?.id);if(!fresh)reader.close();else open(fresh);}
  schedule();
  if(pendingOpen){const r=all.find(r=>r.id===pendingOpen);if(r){pendingOpen=null;window.switchView('review');open(r);}}
 }
 if(native)LocalNotifications.addListener('localNotificationActionPerformed',({notification})=>{if(notification.extra?.reviewId){pendingOpen=notification.extra.reviewId;render();}});
 let lastRows='';window.addEventListener('procats-collection-change',()=>{const fingerprint=rows().map(r=>r.id+'-'+r.updatedAt).join(',');if(fingerprint!==lastRows){lastRows=fingerprint;render();}});window.addEventListener('focus',render);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
 let lastDay=day(Date.now());setInterval(()=>{const next=day(Date.now());if(next!==lastDay){lastDay=next;render();}},30000);
 render();
}
