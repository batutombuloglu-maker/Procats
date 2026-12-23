import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const c=vm.createContext({});for(const file of ['calendar-core','planning-core','daily-quote'])vm.runInContext(await readFile(new URL('../public/'+file+'.js',import.meta.url),'utf8'),c);
const P=c.ProcatsPlanning,Q=c.ProcatsDailyQuote,plain=v=>JSON.parse(JSON.stringify(v));
test('pasting replaces destination tasks, preserves source details and never duplicates activity history',()=>{const days=[{id:1,date:'2026-09-30'},{id:2,date:'2026-10-01'}],tasks=[{id:10,dayId:1,title:'A',desc:'B',completed:true,missed:false,rating:8,isExempt:true,isLinkedToNext:true,activityDate:'2026-09-30',completedDate:'2026-09-30'},{id:11,dayId:2,title:'Existing'}],original=JSON.stringify({days,tasks});let id=10;const result=P.paste(days,tasks,[tasks[0]],'2026-10-01',()=>id++);assert.equal(result.tasks.length,2);assert.equal(result.tasks.some(t=>t.id===11),false);assert.equal(result.tasks[0],tasks[0]);const added=result.tasks[1];assert.equal(added.id,12);assert.equal(added.dayId,2);for(const k of ['title','desc','completed','missed','rating','isExempt','isLinkedToNext'])assert.equal(added[k],tasks[0][k]);assert.equal(added.activityDate,null);assert.equal(added.completedDate,null);assert.equal(result.days[1].completed,true);assert.equal(JSON.stringify({days,tasks}),original);});
test('paste creates a dated day only when needed and preserves clipboard order',()=>{let id=20;const items=[{id:1,title:'First'},{id:2,title:'Second'}],result=P.paste([],[],items,'2027-01-01',()=>id++);assert.equal(result.days.length,1);assert.equal(result.days[0].date,'2027-01-01');assert.deepEqual(plain(result.tasks.map(t=>t.title)),['First','Second']);assert.ok(result.tasks.every(t=>t.dayId===result.dayId));assert.equal(P.paste([],[],items,'2026-02-30',()=>id++),null);assert.equal(P.paste([],[],[],'2027-01-01',()=>id++),null);});
test('reordering moves in both directions without changing other days or record fields',()=>{const tasks=[{id:1,dayId:1,title:'A'},{id:8,dayId:2,title:'Other'},{id:2,dayId:1,title:'B'},{id:3,dayId:1,title:'C'}],result=P.reorder(tasks,1,1,3);assert.deepEqual(plain(result.map(t=>t.id)),[2,8,3,1]);assert.equal(result[1],tasks[1]);assert.deepEqual(plain(P.reorder(result,1,1,2).map(t=>t.id)),[1,8,2,3]);assert.equal(P.reorder(tasks,1,8,2),tasks);assert.equal(P.reorder(tasks,1,1,999),tasks);assert.deepEqual(tasks.map(t=>t.id),[1,8,2,3]);});
test('launches exhaust the mixed catalog once per round and persist across restarts',async()=>{
  const context=vm.createContext({window:{}});
  vm.runInContext(await readFile(new URL('../public/quotes.js',import.meta.url),'utf8'),context);
  const keys=Array.from(context.window.ProcatsQuotes,q=>q.text);
  assert.equal(new Set(keys.map(k=>k.replace(/[^\p{L}\p{N}]/gu,'').toLowerCase())).size,97);
  let state=null, last;
  for(let round=0;round<10;round++){
    const seen=new Set();
    for(let i=0;i<keys.length;i++){
      state=plain(Q.next(state,keys));
      const current=state.seen.at(-1);
      assert.notEqual(current,last);
      assert.ok(keys.includes(current));
      seen.add(current);
      assert.equal(seen.size,i+1);
      last=current;
    }
  }
});
test('fresh draws are random and upgrades avoid repeating the previous daily quote',()=>{
  const keys=['a','b','c'];
  assert.deepEqual(plain(Q.next(null,keys,()=>0)).seen,['a']);
  assert.deepEqual(plain(Q.next(null,keys,()=>0.999)).seen,['c']);
  assert.deepEqual(plain(Q.next({version:2,selected:'a'},keys,()=>0)).seen,['b']);
  assert.throws(()=>Q.next(null,[]));
});
test('reordering, duplicate text, removed entries and a single remaining quote',()=>{
  const previous={version:3,seen:['a','x','b','b']};
  assert.deepEqual(plain(Q.next(previous,['b','c','a','b'])).seen,['a','b','c']);
  assert.deepEqual(plain(Q.next(previous,['a'])).seen,['a']);
  assert.deepEqual(plain(Q.next({version:3,seen:null},['a'])).seen,['a']);
});
