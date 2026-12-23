// The shared archive only receives sealed envelopes, including in offline mode.
const codec=new TextEncoder(), reader=new TextDecoder('utf-8',{fatal:true});
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
function encode(arr){
 let raw='';
 for(let i=0;i<arr.length;i+=16384)raw+=String.fromCharCode(...arr.subarray(i,i+16384));
 return btoa(raw);
}
const decode=value=>Uint8Array.from(atob(value),x=>x.charCodeAt(0));
async function derive(password,salt){
 const secret=await crypto.subtle.importKey('raw',codec.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:decode(salt),iterations:600000},
  secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function params(salt,ref,iv){
 return {name:'AES-GCM',iv:decode(iv),additionalData:codec.encode('procats:journal:1:'+salt+':'+ref)};
}
async function seal(key,salt,ref,value){
 const iv=encode(bytes(12));
 const raw=await crypto.subtle.encrypt(params(salt,ref,iv),key,codec.encode(JSON.stringify(value)));
 return {v:1,salt,ref,iv,data:encode(new Uint8Array(raw))};
}
async function read(key,item){
 if(item.v!==1)throw Error('format');
 const plain=await crypto.subtle.decrypt(params(item.salt,item.ref,item.iv),key,decode(item.data));
 return JSON.parse(reader.decode(plain));
}
const source='procats:studio:v1',kind='journal',header='journal-key';
const owned=r=>r.source===source&&(r.author===kind||r.author===header);
function signature(rows){return rows.filter(owned).map(r=>r.id+':'+r.answer).sort().join('|')}
export const configured=db=>db.rows().some(owned);
export async function openJournal(db,password,create=false){
 let rows=db.rows(),stamp=signature(rows);
 const headers=db.all(header);
 let key,salt;
 if(create){
  if(stamp||password.trim().length<12)throw Error('setup');
  salt=encode(bytes(16));key=await derive(password,salt);
  const marker=await seal(key,salt,'check','journal');
  if(configured(db))throw Error('changed');
  db.put(header,marker);
  stamp=signature(db.rows());
 }else{
  if(!headers.length||headers.length>5)throw Error('format');
  for(const h of headers){
   if(h.ref!=='check'||decode(h.salt).length!==16)throw Error('format');
   const candidate=await derive(password,h.salt);
   try{if(await read(candidate,h)==='journal'){key=candidate;salt=h.salt;break}}catch{}
  }
  if(!key)throw Error('password');
 }
 const current=()=>{
  const list=db.rows();
  if(signature(list)!==stamp)throw Error('changed');
  return list;
 };
 current();
 const groups=new Map(),entries=new Map(),saved=new Map();
 for(const r of db.all(kind)){
  if(r.salt!==salt)continue;
  if(!groups.has(r.ref))groups.set(r.ref,[]);
  groups.get(r.ref).push(r);
 }
 // Authenticate the entire entry before making even its title visible.
 for(const [ref,parts] of groups){
  parts.sort((a,b)=>a.index-b.index);
  const first=parts[0];
  if(ref==='check'||!parts.every((p,i)=>p.v===1&&p.index===i&&p.total===parts.length&&p.iv===first.iv))throw Error('format');
  const entry=await read(key,{...first,data:parts.map(p=>p.data).join('')});
  if(!/^\d{4}-\d\d-\d\d$/.test(entry.date)||typeof entry.title!=='string'||typeof entry.body!=='string')throw Error('format');
  entries.set(ref,entry);saved.set(ref,parts);
 }
 current();
 // Split after encryption so large entries fit the legacy record schema.
 function replace(ref,envelope){
  const list=current(),old=saved.get(ref)||[],ids=new Set(old.map(p=>p.id));
  const next=list.filter(r=>!ids.has(r.id)),parts=[];
  if(envelope){
   const total=Math.ceil(envelope.data.length/10800),now=Date.now();
   let id=now*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000;
   for(let index=0;index<total;index++){
    const prev=old[index]&&list.find(r=>r.id===old[index].id);
    while(next.some(r=>r.id===id)||ids.has(id))id++;
    const data=envelope.data.slice(index*10800,(index+1)*10800);
    const answer=JSON.stringify({...envelope,index,total,data});
    const card=ProcatsKnowledgeCore.make({id:prev?.id??id++,source,question:kind,author:kind,answer},Math.max(now,(prev?.updatedAt||0)+1),prev);
    parts.push(card);next.push(card);
   }
  }
  db.commit(next);stamp=signature(next);
  if(envelope)saved.set(ref,parts);else saved.delete(ref);
 }
 return {entries,
  changed:()=>stamp!==signature(db.rows()),
  async write(ref,value){
   const entry={date:value.date,title:value.title,body:value.body};
   const envelope=await seal(key,salt,ref,entry);
   replace(ref,envelope);entries.set(ref,entry);
  },
  remove(ref){replace(ref,null);entries.delete(ref)}
 };
}
export const entryId=()=>encode(bytes(16));
