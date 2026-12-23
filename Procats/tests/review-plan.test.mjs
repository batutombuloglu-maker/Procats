import test from 'node:test';
import assert from 'node:assert/strict';
import {due,reminders} from '../public/review-plan.js';
const stamp=(month,date,hour=0)=>+new Date(2026,month-1,date,hour);
const topic={id:1,createdAt:stamp(3,1,16),origin:'0',example:'',category:['TYT Fizik'],question:'Enerji'};
test('study milestones use local calendar days, then repeat monthly in 30-day intervals',()=>{
 let row={...topic};
 for(const [stage,expected] of [[0,stamp(3,4)],[1,stamp(3,8)],[2,stamp(3,15)],[3,stamp(3,31)],[4,stamp(4,30)],[5,stamp(5,30)]]){
  row.origin=String(stage);assert.equal(due(row),expected);row.example=String(expected);
 }
 assert.equal(due({...topic,origin:'1',example:String(stamp(3,20))}),stamp(3,21));
});
test('only due topics get two stable daily slots within 07:00 and 21:00',()=>{
 const now=stamp(3,5),result=reminders([topic],'demo',now);
 assert.equal(result.length,60);assert.deepEqual(result,reminders([topic],'demo',now));
 assert.equal(new Set(result.map(n=>n.id)).size,60);
 for(let i=0;i<60;i+=2){const a=result[i].schedule.at,b=result[i+1].schedule.at;assert.equal(a.getDate(),b.getDate());assert.ok(a.getHours()>=7&&a.getHours()<14&&b.getHours()>=14&&b.getHours()<21);}
 assert.deepEqual(reminders([],'demo',now),[]);
 assert.ok(reminders([{...topic,createdAt:stamp(3,25)}],'demo',now).every(n=>+n.schedule.at>=stamp(3,28)));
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

