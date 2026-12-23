// Keep study records inside the account's existing synchronized, versioned archive.
import {check} from './ui.js';
const source='procats:studio:v1';
export function records(archive){
 const rows=()=>archive.get();
 function commit(next){
  const s=archive.getState();check(!s.invalid&&!s.conflict,'Önce arşiv eşitlemesini tamamla.');
  ProcatsKnowledgeCore.pack(next);archive.commit(next);
 }
 function parse(r){try{const v=JSON.parse(r.answer);if(v&&typeof v==='object'&&!Array.isArray(v))return {...v,id:r.id,rev:r.updatedAt}}catch{}return null}
 function all(kind){return rows().filter(r=>r.source===source&&r.author===kind).map(parse).filter(Boolean)}
 function put(kind,data,existing=null){
  const list=rows(),old=existing&&list.find(r=>r.id===existing.id&&r.source===source&&r.author===kind);
  if(existing)check(old&&old.updatedAt===existing.rev,'Kayıt değişti. Yeniden açıp dene.');
  const answer=JSON.stringify(data);check(answer.length<=12000,'Bu kayıt çok uzun. İki parçaya ayırabilirsin.');
  let id=old?.id??Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000;
  if(!old)while(list.some(r=>r.id===id))id++;
  const r=ProcatsKnowledgeCore.make({id,source,question:kind,author:kind,answer},Date.now(),old);
  commit(old?list.map(x=>x.id===id?r:x):[...list,r]);return parse(r);
 }
 function remove(item){
  const list=rows();check(list.some(r=>r.id===item.id&&r.source===source&&r.updatedAt===item.rev),'Kayıt değişti. Tekrar aç.');commit(list.filter(r=>r.id!==item.id));
 }
 return {all,put,remove,rows,commit};
}
