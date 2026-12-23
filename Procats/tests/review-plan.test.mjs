import test from 'node:test';
import assert from 'node:assert/strict';
import {due,reminders,resetTopic,toggleTomorrow,completeTopic} from '../public/review-plan.js';
const stamp=(month,date,hour=0)=>+new Date(2026,month-1,date,hour);
const topic={id:1,createdAt:stamp(3,1,16),origin:'0',example:'',category:['TYT Fizik'],question:'Enerji'};
test('study milestones use local calendar days, then repeat monthly in 30-day intervals',()=>{
 let row=makeTopic();
 for(const expected of [stamp(3,2),stamp(3,4),stamp(3,8),stamp(3,15),stamp(3,31),stamp(4,30),stamp(5,30)]){
  assert.equal(due(row),expected);
  row=completeTopic(row,null,expected);
 }
 assert.equal(due({...topic,origin:'1',example:String(stamp(3,20))}),stamp(3,21));
});
function makeTopic(){
 return ProcatsKnowledgeCore.make({...topic,source:'procats:study-review:v1',answer:'Note'},topic.createdAt);
}
test('upgrading preserves the remaining milestones of old topics',()=>{
 for(const [index,expected] of [[1,8],[2,15],[3,31]]){
  assert.equal(due({...topic,origin:String(index),example:String(stamp(3,4))}),stamp(3,expected));
 }
 assert.equal(due({...topic,origin:'4',example:String(stamp(3,31))}),stamp(4,30));
});
test('an extra review persists, can be cancelled, and leaves the normal schedule untouched',()=>{
 const row={...makeTopic(),origin:'2',example:String(stamp(3,8))};
 const planned=toggleTomorrow(row,stamp(3,9,23));
 assert.equal(due(planned),stamp(3,10));
 assert.equal(due(toggleTomorrow(planned,stamp(3,9,23))),stamp(3,15));
 ProcatsKnowledgeCore.pack([planned]);
 const reloaded=ProcatsKnowledgeCore.make(JSON.parse(JSON.stringify(planned)),stamp(3,10),planned);
 const done=completeTopic(reloaded,null,stamp(3,10,11));
 assert.equal(due(done),stamp(3,15));
 assert.equal(done.example,row.example);assert.deepEqual(done.review,row.review);
 assert.equal(due(completeTopic(done,null,stamp(3,15))),stamp(3,31));
 assert.match(reminders([planned],'demo',stamp(3,9))[0].title,/Ek tekrar/);
});
test('an extra review does not shift a smart deadline or a monthly interval',()=>{
 const smart=completeTopic(makeTopic(),2,stamp(3,2));
 for(const row of [smart,{...makeTopic(),origin:'4',example:String(stamp(3,2))}]){
  const done=completeTopic(toggleTomorrow(row,stamp(3,3)),null,stamp(3,4));
  assert.equal(due(done),due(row));assert.deepEqual(done.review,row.review);
 }
});
test('tomorrow on a due day retains today and merges with the next regular date',()=>{
 const row=makeTopic();
 assert.equal(toggleTomorrow(row,stamp(3,1)),row);
 const late=toggleTomorrow(row,stamp(3,3));
 assert.equal(due(late),stamp(3,2));
 const done=completeTopic(late,null,stamp(3,3));
 assert.equal(due(done),stamp(3,4));
 assert.equal(due(completeTopic(done,null,stamp(3,4))),stamp(3,8));
 assert.throws(()=>completeTopic(done,null,stamp(3,3)),/not-due/);
});
test('reset is scoped to one topic and starts a new day one without deleting content',()=>{
 const row={...makeTopic(),origin:'2',example:String(stamp(3,8)),tags:['c:123'],image:'data:image/jpeg;base64,/9j/AAAA'};
 const edited=resetTopic(toggleTomorrow(row,stamp(3,9)),stamp(3,10,18));
 for(const key of ['id','question','answer','createdAt','tags','image'])assert.deepEqual(edited[key],row[key]);
 assert.equal(due(edited),stamp(3,11));
 assert.equal(due(completeTopic(edited,null,stamp(3,11))),stamp(3,13));
 assert.equal(due(row),stamp(3,15));
 assert.throws(()=>resetTopic({...row,work:'procats:mistake:v1'}));
 ProcatsKnowledgeCore.pack([edited]);
});
test('only due topics get two stable daily slots within 07:00 and 21:00',()=>{
 const now=stamp(3,5),result=reminders([topic],'demo',now);
 assert.equal(result.length,60);assert.deepEqual(result,reminders([topic],'demo',now));
 assert.equal(new Set(result.map(n=>n.id)).size,60);
 for(let i=0;i<60;i+=2){const a=result[i].schedule.at,b=result[i+1].schedule.at;assert.equal(a.getDate(),b.getDate());assert.ok(a.getHours()>=7&&a.getHours()<14&&b.getHours()>=14&&b.getHours()<21);}
 assert.deepEqual(reminders([],'demo',now),[]);
 assert.ok(reminders([{...topic,createdAt:stamp(3,25)}],'demo',now).every(n=>+n.schedule.at>=stamp(3,26)));
});

import '../public/knowledge-core.js';
import {reviewImages,withReviewImages} from '../public/review-plan.js';

test('a legacy cover, added photos and other topics survive the archive round trip',()=>{
 const images=['A','B','C'].map(ch=>'data:image/jpeg;base64,/9j/'+ch+'AAA');
 const row=ProcatsKnowledgeCore.make({...topic,source:'procats:study-review:v1',answer:'Note',image:images[0]});
 const other={...row,id:2};
 assert.deepEqual(reviewImages([row],row),[images[0]]);
 const all=withReviewImages([row,other],row,images);
 ProcatsKnowledgeCore.pack(all);
 const saved=JSON.parse(JSON.stringify(all)).reverse();
 assert.deepEqual(reviewImages(saved,row),images);
 assert.deepEqual(reviewImages(saved,other),[images[0]]);
 const changed=withReviewImages(saved,row,images.slice(1));
 ProcatsKnowledgeCore.pack(changed);
 assert.deepEqual(reviewImages(changed,changed.find(r=>r.id===1)),images.slice(1));
 assert.equal(changed.length,3);
 const cleared=withReviewImages(changed,row,[]);
 assert.deepEqual(cleared.find(r=>r.id===2),other);
 assert.equal(cleared.length,2);
 assert.deepEqual(reviewImages(cleared,cleared.find(r=>r.id===1)),[]);
});

