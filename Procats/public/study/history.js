import {tr} from './locale.js';
import {localHistory} from '../review-media.js';
import {dateKey} from './core.js';
import {toast,btn,dialog,small,card,stack,split,title} from './ui.js';
// Keep a short local revision history. Large originals are stored once by content hash.
export function history(uid,restore){
 const storage=localHistory(uid);
 let pending=Promise.resolve(),closed=false;
 const lastEdit=new Map();
 const read=async()=>await storage.read()||{versions:[],trash:[],backups:[]};
 const change=fn=>{
  pending=pending.then(async()=>{
   if(closed)return;
   const state=await read();if(closed||!fn(state))return;
   await storage.write(state);
  }).catch(()=>toast('Yerel geçmiş kaydedilemedi. Cihaz alanını kontrol et.'));
  return pending;
 };
 window.ProcatsNoteTrash=notes=>{if(notes.length)change(s=>{
   s.trash=[...notes.map(note=>({note,at:Date.now()})),...s.trash].slice(0,100);return true;
 })};
 window.ProcatsNoteHistory=note=>{
  if(!note?.content||(Date.now()-(lastEdit.get(note.id)||0)<60000&&document.getElementById('obsEditorArea').value.length>0))return;
  lastEdit.set(note.id,Date.now());
  change(s=>{
   const previous=s.versions.find(x=>x.note.id===note.id);
   if(previous?.note.content===note.content)return false;
   s.versions.unshift({note,at:Date.now()});s.versions.length=Math.min(60,s.versions.length);return true;
  });
 };
 async function snapshot(force){
  return change(s=>{
   const now=Date.now(),prev=s.backups[0];
   if(!force&&prev&&dateKey(prev.at)===dateKey(now))return false;
   const data=createBackupData();
   if(!force&&!['procats_obs_notes','procats_exams_v1','yks_v3_tasks','procats_knowledge_v1','yks_v5_notes'].some(k=>data[k]?.length>2))return false;
   s.backups=[{at:now,data},...s.backups].slice(0,5);
   return true;
  });
 }
 const auto=()=>{if(!document.hidden&&!closed)void snapshot(false)};
 const first=setTimeout(auto,5000),interval=setInterval(auto,30*60000);
 
 window.addEventListener('procats-history-end',event=>{if(event.detail!==uid)return;closed=true;clearTimeout(first);clearInterval(interval);lastEdit.clear()});
 async function show(type,id){
  await pending;const state=await read();
  const d=dialog(tr(type==='trash'?'Çöp kutusu':type==='versions'?'Not geçmişi':'Yerel yedekler'));
  if(type==='backups'){
   d.body.append(small('Uygulama açıkken günlük kayıt alınır. Bu cihazda son 5 sürüm tutulur. Fotoğrafların ayrı kopyası tutulmaz. Silmeden önce şifreli yedek indir.'),btn(tr('Şimdi yedekle'),async()=>{await snapshot(true);d.close();show(type)}));
   for(const item of state.backups)d.body.append(card(new Date(item.at).toLocaleString('tr-TR'),'Şifreli yedek indir',async()=>{
    d.close();const password=await ProcatsBackupUI.password('create');if(password===null)return;
    try{
     const data=await ProcatsReviewMedia.backup(item.data),encrypted=await ProcatsBackupCrypto.encryptBackup(data,password);
     await ProcatsFiles.save(new Blob([JSON.stringify(encrypted)],{type:'application/json'}),'Procats_'+item.at+'.procats.json');
    }catch{toast('Yedek oluşturulamadı. Eski fotoğrafların erişimini ve boyutunu kontrol et.')}
   }));
  }else{
   const items=state[type].filter(x=>type==='trash'||x.note.id===id);
   d.body.append(small(type==='trash'?'Son 100 silinen not bu cihazda tutulur.':'Son değişikliklerden önceki hâller. Geri yükleme ayrı bir kopya oluşturur.'));
   for(const x of items){
    const copy=btn(tr('Kopyasını aç'),()=>{if(restore(x.note))d.close()});
    const controls=split(title(x.note.name),copy);
    if(type==='trash'){
     const remove=()=>change(s=>{s.trash=s.trash.filter(v=>v.note.id!==x.note.id||v.at!==x.at);return true});
     copy.textContent=tr('Geri yükle');copy.onclick=async()=>{if(restore(x.note)){await remove();d.close()}};
     controls.append(btn(tr('Sil'),async()=>{if(confirm('Bu kopya kalıcı olarak silinsin mi?')){await remove();d.close();show(type)}}));
    }
    d.body.append(stack(controls,small(new Date(x.at).toLocaleString('tr-TR')),small(x.note.content?.slice(0,190))));
   }
   if(!items.length)d.body.append(small('Kayıt yok.'));
  }
 }
 return show;
}
