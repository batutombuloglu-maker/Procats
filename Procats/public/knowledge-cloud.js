import './knowledge-core.js';
export const knowledgeDocuments=['knowledge','knowledge_0','knowledge_1','knowledge_2','knowledge_3'];
export const reviewDocuments=Array.from({length:6},(_,i)=>'review_part_'+i);
export function createKnowledgeCloud({media,sdk,db,auth,user,cached}){
 const C=globalThis.ProcatsKnowledgeCore,refs=knowledgeDocuments.map(id=>sdk.doc(db,'users',user.uid,'state',id));let latest=null,observedRevision=null,active=true,unsubscribe=null,subscribed=false,changed=()=>{},onError=()=>{},seen=cached?.revision??0;
 const check=()=>{if(!active||auth.currentUser?.uid!==user.uid||!auth.currentUser.emailVerified)throw Object.assign(Error('Account changed'),{code:'account-changed'});};
 const invalid=()=>Object.assign(Error('Invalid knowledge archive'),{code:'invalid-data'});
 // Only extended archives use the extra six documents. The revision and
 // every payload change in the same transaction, including a downgrade to v1.
 function manifest(payload){
  let v;
  try{v=JSON.parse(payload);}catch{throw invalid();}
  if(v?.version===1&&v.shards===4)return 1;
  if(v?.version===2&&v.shards===10)return 2;
  throw invalid();
 }
 function encode(cards){
  const packed=C.pack(cards);
  if(Array.isArray(packed))return [JSON.stringify({version:1,shards:4}),...packed.map(part=>JSON.stringify(part))];
  return [JSON.stringify({version:2,shards:10}),...packed.parts];
 }
 function expand(){
  if(refs.length===knowledgeDocuments.length)refs.push(...reviewDocuments.map(id=>sdk.doc(db,'users',user.uid,'state',id)));
 }
 async function readArchive(tx){
  const docs=await Promise.all(refs.slice(0,knowledgeDocuments.length).map(r=>tx.get(r)));
  check();
  if(docs[0].exists()&&manifest(docs[0].data().payload)===2){
   expand();
   docs.push(...await Promise.all(refs.slice(knowledgeDocuments.length).map(r=>tx.get(r))));
   check();
  }
  return docs;
 }
 function decode(docs){
  if(!docs[0].exists()){if(docs.slice(1).some(d=>d.exists()))throw invalid();return {data:{[C.key]:[]},revision:0};}
  const root=docs[0].data(),version=manifest(root.payload);
  if(!Number.isSafeInteger(root.revision)||root.revision<1)throw invalid();
  const parts=docs.slice(1).map(doc=>{
   if(!doc.exists())throw invalid();
   const v=doc.data();
   if(v.revision!==root.revision||typeof v.payload!=='string')throw invalid();
   return v.payload;
  });
  try{
   if(version===2){
    const data=JSON.parse(parts.join(''));
    if(!C.snapshot(data))throw invalid();
    return {data,revision:root.revision};
   }
   const cards=[];
   for(const raw of parts){
    const part=JSON.parse(raw);
    if(!C.snapshot(part))throw invalid();
    cards.push(...part[C.key]);
   }
   C.check(cards);
   return {data:{[C.key]:cards},revision:root.revision};
  }catch{throw invalid();}
 }
 function watch(){if(unsubscribe||!subscribed||!active)return;unsubscribe=sdk.onSnapshot(refs[0],{includeMetadataChanges:true},d=>{if(d.metadata.hasPendingWrites||d.metadata.fromCache)return;try{check();const rev=d.exists()?d.data().revision:0;if(!Number.isSafeInteger(rev)||rev<0)throw invalid();if(d.exists()){manifest(d.data().payload);}observedRevision=rev;if(rev>seen){seen=rev;changed();}}catch(e){observedRevision=null;onError(e);}},e=>{observedRevision=null;unsubscribe=null;onError(e);});}
 return {
  async request(method,payload){check();
   if(method==='GET'){if(unsubscribe&&latest&&observedRevision===latest.revision)return structuredClone(latest);const result=await sdk.runTransaction(db,async tx=>{check();const docs=await readArchive(tx);check();return decode(docs);});seen=Math.max(seen,result.revision);latest=structuredClone(result);watch();return result;}
   if(method!=='PUT'||!C.snapshot(payload?.data)||!Number.isSafeInteger(payload.revision)||payload.revision<0)throw invalid();
   const previous=latest?.data[C.key]||cached?.base?.[C.key]||[];
   const documents=encode(payload.data[C.key]);
   if(media){await media.upload(payload.data[C.key],previous);check();}
   if(documents.length>knowledgeDocuments.length)expand();
   return sdk.runTransaction(db,async tx=>{check();const docs=await readArchive(tx);check();const remote=decode(docs);if(remote.revision!==payload.revision)return {conflict:true,...remote};const revision=remote.revision+1;
    for(let i=0;i<documents.length;i++)tx.set(refs[i],{payload:documents[i],revision,updatedAt:sdk.serverTimestamp()});
    for(let i=documents.length;i<docs.length;i++)tx.delete(refs[i]);
    return {revision};}).then(async result=>{
     if(!result.conflict){
      latest={data:structuredClone(payload.data),revision:result.revision};
      if(media)await media.removeUnused(previous,payload.data[C.key],result.revision).catch(()=>{});
     }
     return result;
    });
  },
  subscribe(listener,errorListener){changed=listener;onError=errorListener||(()=>{});subscribed=true;watch();},
  stop(){active=false;unsubscribe?.();unsubscribe=null;}
 };
}
