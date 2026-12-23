import {readImageSize} from './image-limits.js';

// Keep the journal small. Full resolution bytes are held in IndexedDB and
// synchronized separately, scoped to the signed-in account.
const partSize=700000;
const prefix='photo:';
const keys=rows=>new Set(rows.map(r=>r.image).filter(v=>v?.startsWith(prefix)));
function info(key){
 const match=/^photo:(jpeg|png|webp):([1-9]\d{0,7}):([0-9a-f]{64})$/.exec(key);
 if(!match||+match[2]>15*1024*1024)throw Error('photo-invalid');
 return {type:'image/'+match[1],size:+match[2],hash:match[3]};
}
export async function imageKey(blob){
 await readImageSize(blob,{review:true});
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
 return prefix+blob.type.slice(6)+':'+blob.size+':'+Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
}
export async function pickedPhoto(file){
 const key=await imageKey(file);
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw Error('photo-invalid');
 }catch{throw Object.assign(Error('photo-invalid'),{code:'image-decode'});}
 finally{URL.revokeObjectURL(url);}
 return {key,blob:file.slice(0,file.size,file.type)};
}
let opening;
function database(){
 return opening??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('procats-review-originals',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('images');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>{opening=null;reject(req.error);};
 });
}
async function local(mode,action){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('images',mode),request=action(tx.objectStore('images'));
  tx.oncomplete=()=>resolve(request?.result);
  tx.onabort=()=>reject(tx.error||Error('photo-storage'));
 });
}
// Local restore points share the account's deletion boundary, never photo keys.
export function localHistory(uid){
 const key=[uid,'local-versions:v1'];
 return {read:()=>local('readonly',s=>s.get(key)),write:value=>local('readwrite',s=>s.put(value,key))};
}
export async function clearImages(uid){
 if(typeof window!=='undefined')window.dispatchEvent?.(new CustomEvent('procats-history-end',{detail:uid}));
 if(typeof indexedDB==='undefined')return;
 await local('readwrite',store=>store.delete(IDBKeyRange.bound([uid,''],[uid,'\uffff'])));
}
export async function deleteCloudImages(sdk,db,uid){
 if(!sdk.getDocsFromServer)return;
 const collection=sdk.collection(db,'users',uid,'reviewImages');
 for(;;){
  const docs=await sdk.getDocsFromServer(sdk.query(collection,sdk.limit(8)));
  if(docs.empty)break;
  const batch=sdk.writeBatch(db);
  docs.forEach(doc=>batch.delete(doc.ref));
  await batch.commit();
 }
}
export function reviewMedia({uid,sdk,db,auth,demo=false}){
 const pending=new Map();
 const check=()=>{if(!demo&&auth.currentUser?.uid!==uid)throw Error('account-changed');};
 const save=(key,blob)=>local('readwrite',store=>store.put(blob,[uid,key]));
 const get=key=>local('readonly',store=>store.get([uid,key]));
 const refs=key=>{
  const {size,hash}=info(key);
  return Array.from({length:Math.ceil(size/partSize)},(_,i)=>sdk.doc(db,'users',uid,'reviewImages',hash+'_'+i));
 };
 async function load(key){
  check();
  const cached=await get(key);
  if(cached)return cached;
  if(demo)throw Error('photo-missing');
  const {type}=info(key),parts=[];
  for(const ref of refs(key)){
   check();
   const doc=await sdk.getDocFromServer(ref);
   if(!doc.exists())throw Error('photo-missing');
   parts.push(doc.data().bytes.toUint8Array());
  }
  const blob=new Blob(parts,{type});
  if(await imageKey(blob)!==key)throw Error('photo-invalid');
  check();await save(key,blob).catch(()=>{});
  return blob;
 }
 function resolve(key){
  if(!pending.has(key))pending.set(key,load(key).finally(()=>pending.delete(key)));
  return pending.get(key);
 }
 async function upload(rows,previous){
  const known=keys(previous);
  for(const key of keys(rows)){
   if(known.has(key))continue;
   const blob=await get(key);
   if(!blob||await imageKey(blob)!==key)throw Error('photo-missing');
   const documents=refs(key);
   for(let i=0;i<documents.length;i+=6){
    check();
    const batch=sdk.writeBatch(db);
    for(let j=i;j<Math.min(documents.length,i+6);j++){
     const part=await blob.slice(j*partSize,(j+1)*partSize).arrayBuffer();
     batch.set(documents[j],{bytes:sdk.Bytes.fromUint8Array(new Uint8Array(part))});
    }
    check();await batch.commit();
   }
  }
 }
 async function removeUnused(previous,rows,revision){
  const keep=keys(rows);
  for(const key of keys(previous)){
   if(keep.has(key))continue;
   if(!demo){
    const root=sdk.doc(db,'users',uid,'state','knowledge'),chunks=refs(key);
    for(let i=0;i<chunks.length;i+=6){
     const removed=await sdk.runTransaction(db,async tx=>{
      check();
      if((await tx.get(root)).data()?.revision!==revision)return false;
      for(const ref of chunks.slice(i,i+6))tx.delete(ref);
      return true;
     });
     if(!removed)return;
    }
   }
   await local('readwrite',store=>store.delete([uid,key]));
  }
 }
 async function backup(data){
  const rows=JSON.parse(data.procats_knowledge_v1||'[]'),images={};
  let size=0;
  for(const key of keys(rows)){
   const blob=await resolve(key);
   size+=blob.size;
   if(size>60*1024*1024)throw Error('backup-size');
   images[key]=await new Promise((ok,fail)=>{
    const reader=new FileReader();
    reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>fail(reader.error);
    reader.readAsDataURL(blob);
   });
  }
  if(size)data.reviewOriginals=images;
  return data;
 }
 async function restore(data,updates){
  const needed=keys(JSON.parse(updates.get('procats_knowledge_v1')||'[]'));
  for(const key of needed){
   const {size,type}=info(key),value=data.reviewOriginals?.[key];
   if(typeof value!=='string'||value.length!==Math.ceil(size/3)*4)throw Error('photo-missing');
   const raw=atob(value),bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   const blob=new Blob([bytes],{type});
   if(await imageKey(blob)!==key)throw Error('photo-invalid');
   check();await save(key,blob);
  }
 }
 return {save,resolve,upload,removeUnused,backup,restore};
}
