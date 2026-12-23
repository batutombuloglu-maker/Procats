import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import '../public/knowledge-core.js';
import {records} from '../public/study/records.js';
import {scoreReview,intervals,week,links,timeSlices,dateKey,average,formulas,syllabus,fold} from '../public/study/core.js';
test('adaptive grades map to local calendar days and count lapses',()=>{
 const at=+new Date(2026,11,30,17,35),r={interval:0,count:2,lapses:1};
 assert.deepEqual(intervals(r),[1,3,7,14]);
 const hard=scoreReview(r,1,at);
 assert.equal(dateKey(hard.dueAt),'2027-01-02');
 assert.equal(new Date(hard.dueAt).getHours(),0);
 assert.equal(scoreReview(r,0,at).lapses,2);
 assert.equal(scoreReview(hard,3,at).count,4);
 assert.equal(intervals({interval:180}).at(-1),180);
 assert.throws(()=>scoreReview(r,4,at));
});
test('weekly report is Monday through Sunday across two years',()=>{
 const t=new Date(2027,0,3,22);
 assert.equal(week(0,t)[0],'2026-12-28');
 assert.equal(week(0,t)[6],'2027-01-03');
 assert.equal(week(1,t)[0],'2027-01-04');
 assert.equal(average([]),null);assert.equal(average([10,20]),15);
});
test('timer splits at midnight with no extra or missing minutes',()=>{
 const t=+new Date(2026,0,1,23,45),s=timeSlices(t,t+45*60000);
 assert.deepEqual(s.map(x=>(x.end-x.start)/60000),[15,30]);
 assert.equal(s[0].end,s[1].start);
 assert.deepEqual(timeSlices(t,t-1),[]);assert.deepEqual(timeSlices(t,NaN),[]);
});
test('Turkish search and note links',()=>{
 assert.equal(fold(' İŞLEM '),'islem');
 assert.deepEqual(links('[[ Çember ]] ile [[Doğru]]\n[[eksik'),['Çember','Doğru']);
});
test('all sample formulae match starter topics and render offline',()=>{
 for(const f of formulas){
  assert.ok(syllabus[f.subject].split('|').includes(f.topic));
  assert.match(katex.renderToString(f.tex,{strict:'error',trust:false}),/katex/);
 }
});
test('study records preserve unrelated cards and reject stale edits',()=>{
 const C=globalThis.ProcatsKnowledgeCore;
 const card=C.make({id:1,question:'Example',answer:'Original'},Date.now());
 let data=[card],conflict=false;
 const db=records({get:()=>structuredClone(data),commit:next=>data=next,getState:()=>({conflict})});
 const one=db.put('topic',{topic:'Limit',progress:25});
 assert.equal(db.all('topic').length,1);assert.deepEqual(data[0],card);
 const two=db.put('topic',{topic:'Limit',progress:50},one);
 assert.equal(two.progress,50);
 data[1].updatedAt++;
 assert.throws(()=>db.remove(two));assert.throws(()=>db.put('topic',{},two));
 conflict=true;assert.throws(()=>db.put('formula',{tex:'a'}));
 conflict=false;assert.throws(()=>db.put('ink',{data:'x'.repeat(12001)}));
 db.remove(db.all('topic')[0]);assert.deepEqual(data,[card]);
});
