// All boundaries are anchored to the chosen instant. No accumulated tick or alarm drift.
export function validCycle(p){
 return !!p&&[p.start,p.work,p.rest,p.rounds,p.paused].every(Number.isSafeInteger)
  &&p.start>0&&p.start<8.63e15&&p.paused>=0&&p.paused<8.63e15&&p.work>=1&&p.work<=240
  &&p.rest>=1&&p.rest<=120&&p.rounds>=0&&p.rounds<=12;
}
export function startAt(hm,now=Date.now()){
 if(!hm)return now;
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hm))throw Error('time');
 const d=new Date(now),[h,m]=hm.split(':').map(Number);
 if(d.getHours()===h&&d.getMinutes()===m)return now;
 d.setHours(h,m,0,0);if(+d<now)d.setDate(d.getDate()+1);return +d;
}
export function phaseAt(p,now=Date.now()){
 const at=p.paused||now,elapsed=at-p.start,work=p.work*60000,period=work+p.rest*60000;
 const round=Math.floor(elapsed/period)+1,base=p.start+(round-1)*period;
 const last=p.rounds?p.start+p.rounds*period-p.rest*60000:Infinity;
 if(at>=last)return {phase:'done',round:p.rounds,from:last,endTime:last,running:false,duration:0,remaining:0};
 const waiting=elapsed<0,study=at<base+work;
 const phase=waiting?'wait':study?'work':'rest',endTime=waiting?p.start:base+(study?work:period);
 const remaining=Math.ceil((endTime-at)/1000);
 return {phase,round:waiting?1:round,from:waiting?0:study?base:base+work,endTime,
  remaining,running:!p.paused,duration:waiting?remaining:(study?p.work:p.rest)*60};
}
export function resumePlan(p,now=Date.now()){
 return p.paused?{...p,start:p.start+Math.max(0,now-p.paused),paused:0}:p;
}
export function studyParts(p,from,to){
 const work=p.work*60000,period=work+p.rest*60000;
 const out=[];
 for(let n=Math.max(0,Math.floor((from-p.start)/period));(!p.rounds||n<p.rounds)&&p.start+n*period<to;n++){
  const base=p.start+n*period,start=Math.max(from,base),end=Math.min(to,base+work);
  if(end>start)out.push({start,end});
 }
 return out;
}
