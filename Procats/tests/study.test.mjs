import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import '../public/knowledge-core.js';
import {records} from '../public/study/records.js';
import {scoreReview,intervals,week,links,timeSlices,dateKey,average,syllabus,fold} from '../public/study/core.js';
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
test('inline math in notes still renders offline',()=>{
 assert.match(katex.renderToString('x^2',{strict:'error',trust:false}),/katex/);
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

import {isMistake,marker} from '../public/study/mistakes.js';
import {due,reminders} from '../public/review-plan.js';
import '../public/planning-core.js';
test('mistakes have independent milestones even with an old manual date or an adaptive review',()=>{
 const start=+new Date(2026,11,1,18);
 const r={createdAt:start,work:marker,origin:'0',review:{dueAt:start,interval:55}};
 assert.ok(isMistake(r));assert.ok(isMistake({work:'İşlem hatası'}));assert.ok(!isMistake({work:''}));
 for(const [i,n] of [3,7,14,30,60,90,120].entries()){
  r.origin=String(i);
  assert.equal(due(r),+new Date(2026,11,1+n));
  r.example=String(due(r));
 }
 assert.deepEqual(reminders([r],'demo',+new Date(2027,5,1)),[]);
});
test('a late mistake never repeats on the same date',()=>{
 const r={createdAt:+new Date(2026,10,1),work:marker,origin:'1',example:String(+new Date(2026,11,3,13))};
 assert.equal(due(r),+new Date(2026,11,4));
});
test('daily task entries preserve order and only count recorded time once',()=>{
 const days=[{id:1,date:'2026-11-30'},{id:2,date:'2026-12-01'}];
 const work=[{id:1,dayId:1,studyMinutes:75,studyQuestions:35},{id:2,dayId:2},{id:3,dayId:1,studyMinutes:45,studyQuestions:15}];
 const P=globalThis.ProcatsPlanning,entries=P.dayEntries(days,P.reorder(work,1,3,1)).filter(x=>x.date===days[0].date);
 assert.deepEqual(entries.map(x=>x.task.id),[3,1]);assert.equal(entries.reduce((sum,x)=>sum+x.minutes,0),120);
 assert.equal(entries.reduce((sum,x)=>sum+x.questions,0),50);assert.equal(P.duration(75),'1 sa 15 dk');
 assert.equal(P.dayEntries(days,work.slice(1))[0].minutes,0);
});

import '../public/sync-merge.js';
import '../public/calendar-core.js';
test('task completion on one device and study data on another merge into one task',()=>{
 const task={dayId:100,id:24,title:'Test',completed:false,missed:false};
 const data=t=>({yks_v3_tasks:[t]});
 const a={...task,studyMinutes:105,studyQuestions:36};
 const b={...task,completed:true,completedDate:'2026-12-15',activityDate:'2026-12-15'};
 const merged=ProcatsMerge.mergeDocuments(data(task),data(a),data(b));
 assert.deepEqual(merged.conflicts,[]);
 const [item]=merged.data.yks_v3_tasks;
 assert.equal(item.studyMinutes,105);assert.equal(item.studyQuestions,36);assert.equal(item.completed,true);
});
test('pasting a plan resets recorded work without modifying the source task',()=>{
 const task={dayId:100,id:24,title:'Test',studyMinutes:105,studyQuestions:36};
 const days=[{id:100,date:'2026-12-14'}];
 const result=ProcatsPlanning.paste(days,[task],[task],'2026-12-15',()=>99);
 assert.deepEqual(result.tasks.map(t=>[t.studyMinutes,t.studyQuestions]),[[105,36],[0,0]]);
});

import {openJournal,configured,entryId} from '../public/study/journal-store.js';
test('journal encrypts dates, titles and long text, checks passwords and detects stale or altered data',async()=>{
 let data=[],conflict=false;
 const db=records({get:()=>structuredClone(data),commit:next=>data=next,getState:()=>({conflict})});
 db.put('formula',{tex:'untouched'});
 const pass='journal test key 123',ref=entryId();
 assert.equal(configured(db),false);
 await assert.rejects(openJournal(db,'123',true));
 const a=await openJournal(db,pass,true);
 assert.equal(configured(db),true);
 const e={date:'2026-12-15',title:'Saklı başlık',body:'Bugün yazdım. 🌱\n'.repeat(1600)};
 await a.write(ref,e);assert.ok(data.length>4);
 for(const s of [pass,e.date,e.title,'Bugün'])assert.ok(!JSON.stringify(data).includes(s));
 await assert.rejects(openJournal(db,'definitely wrong'),/password/);
 const b=await openJournal(db,pass);
 assert.deepEqual(b.entries.get(ref),e);
 const prev=JSON.parse(data[2].answer);
 await b.write(ref,{...e,body:'Daha kısa'});assert.equal(data.length,3);
 assert.notEqual(JSON.parse(data[2].answer).iv,prev.iv);
 await assert.rejects(a.write(ref,e),/changed/);
 const last=data[2].answer;
 const t=JSON.parse(last);t.data=(t.data.startsWith('A')?'B':'A')+t.data.slice(1);
 data[2].answer=JSON.stringify(t);await assert.rejects(openJournal(db,pass));
 data[2].answer=last;
 conflict=true;assert.throws(()=>b.remove(ref));assert.equal(data.length,3);
 conflict=false;b.remove(ref);assert.equal(data.length,2);assert.equal(db.all('formula')[0].tex,'untouched');
 assert.equal((await openJournal(db,pass)).entries.size,0);
});

import {phaseAt,validCycle,startAt,resumePlan,studyParts} from '../public/study/cycle-core.js';
const base=+new Date(2026,11,18,18,0),minute=60000,cycle={start:base,work:50,rest:10,rounds:4,paused:0};
test('study and breaks begin at exact boundaries, with no trailing break',()=>{
 assert.ok(validCycle(cycle));
 assert.equal(phaseAt(cycle,base-1000).phase,'wait');
 for(let i=0;i<4;i++){
  const start=base+i*60*minute;
  assert.equal(phaseAt(cycle,start).remaining,3000);
  assert.equal(phaseAt(cycle,start+50*minute-1).remaining,1);
  assert.equal(phaseAt(cycle,start+50*minute).phase,i===3?'done':'rest');
 }
 assert.equal(phaseAt(cycle,base+60*minute+3000).remaining,2997);
 assert.equal(phaseAt(cycle,base+240*minute).phase,'done');
});
test('cycles handle pause, skipping missed ticks, overnight plans and malformed data',()=>{
 const held={...cycle,paused:base+55*minute},now=base+85*minute;
 assert.equal(phaseAt(held,now).remaining,300);
 assert.equal(phaseAt(resumePlan(held,now),now+5*minute).phase,'work');
 assert.equal(phaseAt({...cycle,rounds:0},base+500*60*minute).round,501);
 assert.equal(startAt('18:00',base+123),base+123);
 assert.equal(startAt('17:00',base),+new Date(2026,11,19,17,0));
 assert.throws(()=>startAt('25:00',base));
 for(const bad of [{work:0},{rest:0},{rounds:-1},{rest:1.5},{work:241},{start:NaN}])assert.ok(!validCycle({...cycle,...bad}));
});
test('only study time contributes to the linked subject',()=>{
 const items=studyParts(cycle,base-5000,base+260*minute);
 assert.equal(items.length,4);assert.equal(items.reduce((acc,s)=>acc+s.end-s.start,0),200*minute);
 assert.deepEqual(studyParts(cycle,base+51*minute,base+57*minute),[]);
});
