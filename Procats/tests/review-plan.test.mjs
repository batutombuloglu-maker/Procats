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
