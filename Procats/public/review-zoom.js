// Coordinates are relative to the photo viewport. Anchor each change to
// the pixels under the midpoint of the fingers (or under the wheel).
export function attachZoom(view,img,dialog){
 const button=id=>document.getElementById(id);
 const zoomIn=button('rpPlus'),zoomOut=button('rpMinus'),reset=button('rpZoom');
 const pointers=new Map();
 let scale=1,x=0,y=0,fitW=0,fitH=0,max=8,previousTap=null,start=null;
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 function paint(){
  const w=fitW*scale,h=fitH*scale;
  const bound=(p,length,area)=>length<=area?(area-length)/2:clamp(p,area-length,0);
  x=bound(x,w,view.clientWidth);y=bound(y,h,view.clientHeight);
  img.style.width=w+'px';img.style.height=h+'px';
  img.style.transform='translate3d('+x+'px,'+y+'px,0)';
  view.classList.toggle('zoomed',scale>1);
  reset.textContent=Math.round(scale*100)+'%';
  zoomOut.disabled=scale<=1;zoomIn.disabled=scale>=max;
 }
 function fit(){
  if(!dialog.open||!img.naturalWidth||!view.clientWidth||!view.clientHeight)return;
  const ratio=Math.min(view.clientWidth/img.naturalWidth,view.clientHeight/img.naturalHeight,1);
  fitW=img.naturalWidth*ratio;fitH=img.naturalHeight*ratio;
  max=Math.max(8,2/ratio);scale=1;x=y=0;paint();
 }
 function center(){return {x:view.clientWidth/2,y:view.clientHeight/2};}
 function change(next,from=center(),to=from){
  const value=clamp(next,1,max);
  x=to.x-(from.x-x)*value/scale;
  y=to.y-(from.y-y)*value/scale;
  scale=value;paint();
 }
 const point=e=>{const rect=view.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top};};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function gesture(){
  const [a,b]=pointers.values();
  return b?{mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},span:Math.max(1,distance(a,b))}:{mid:a,span:1};
 }
 view.onpointerdown=e=>{
  if(e.button!==0||pointers.size>=2)return;
  view.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,point(e));
  start=pointers.size===1?point(e):null;
  if(!start)previousTap=null;
 };
 view.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const before=gesture(),p=point(e);
  if(start&&distance(start,p)>7)start=null;
  pointers.set(e.pointerId,p);
  const after=gesture();
  change(scale*after.span/before.span,before.mid,after.mid);
 };
 view.onpointerup=e=>{
  if(!pointers.delete(e.pointerId))return;
  if(start&&!pointers.size){
   const now=performance.now(),p=point(e);
   if(previousTap&&now-previousTap.time<350&&distance(p,previousTap.p)<28){
    change(scale>1?1:Math.min(3,max),p);previousTap=null;
   }else previousTap={time:now,p};
  }
  start=null;
 };
 view.onpointercancel=view.onlostpointercapture=e=>{if(pointers.delete(e.pointerId))start=null;};
 view.addEventListener('wheel',e=>{
  e.preventDefault();
  const units=e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1;
  change(scale*Math.exp(-clamp(e.deltaY*units,-240,240)*(e.ctrlKey ? .009 : .002)),point(e));
 },{passive:false});
 zoomIn.onclick=()=>change(scale*1.4);
 zoomOut.onclick=()=>change(scale/1.4);
 reset.onclick=fit;
 dialog.addEventListener('keydown',e=>{
  const shift={ArrowRight:[-60,0],ArrowLeft:[60,0],ArrowDown:[0,-60],ArrowUp:[0,60]}[e.key];
  if(e.key==='+'||e.key==='=')zoomIn.click();
  else if(e.key==='-')zoomOut.click();
  else if(e.key==='0')fit();
  else if(scale>1&&shift){x+=shift[0];y+=shift[1];paint();}
  else return;
  e.preventDefault();e.stopImmediatePropagation();
 });
 img.onload=fit;
 new ResizeObserver(fit).observe(view);
 return ()=>{pointers.clear();previousTap=start=null;scale=1;x=y=fitW=fitH=0;paint();};
}
