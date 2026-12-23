import {tr} from './locale.js';
// Store vector marks separately. Never flatten or re-encode the original image.
import {row,btn,dialog,small,save,check,toast} from './ui.js';
const ns='http://www.w3.org/2000/svg';
function svg(name,attrs={}){
 const node=document.createElementNS(ns,name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
 return node;
}
async function photoId(key){
 if(key.startsWith('photo:'))return key;
 const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('');
}
export function setupInk(db,review){
 const {preview,full}=review;
 const edit=btn(tr('Görselde çalış'),launch);
 edit.id='sxDraw';document.getElementById('rpCanvas').after(edit);
 async function launch(){
  const key=review.photo();
  if(!key||!full.complete||!full.naturalWidth){toast('Fotoğraf açılınca tekrar dene.');return}
  const src=full.src,id=await photoId(key);
  if(!preview.open||review.photo()!==key)return;
  const old=db.all('ink').find(x=>x.photo===id);
  const W=1000,H=Math.round(full.naturalHeight/full.naturalWidth*W);
  let state={photo:id,angle:0,crop:[0,0,W,H],marks:[]};
  if(old&&Array.isArray(old.marks)&&Array.isArray(old.crop))state={...state,angle:old.angle,crop:old.crop,marks:old.marks};
  const undo=[],shown=new Set(),d=dialog(tr('Görselde çalış'),true);
  const tools=row(),stage=svg('svg',{'aria-label':'Fotoğraf ve çalışma katmanı'}),hint=small('');
  d.classList.add('sx-ink');stage.classList.add('sx-board');
  const paper=svg('g'),image=svg('image',{href:src,width:W,height:H}),marks=svg('g');
  paper.append(image,marks);stage.append(paper);d.body.append(tools,stage,hint);
  let tool=old?'Oku':'Kalem',draft=null,pointer=null;
  const modes=['Oku','Kalem','Fosforlu','Gizle','Kırp'];
  function drawMark(m,index){
   const first=m.points[0],last=m.points.at(-1);
   if(['Kalem','Fosforlu'].includes(m.tool))return svg('polyline',{points:m.points.map(p=>p.join(',')).join(' '),fill:'none',stroke:m.tool==='Kalem'?'#ff5058':'#ffe33b','stroke-width':m.tool==='Kalem'?5:30,'stroke-linecap':'round','stroke-linejoin':'round',opacity:m.tool==='Kalem'?1:.52});
   const crop=m.tool==='Kırp',open=shown.has(index);
   const r=svg('rect',{x:Math.min(first[0],last[0]),y:Math.min(first[1],last[1]),width:Math.abs(first[0]-last[0]),height:Math.abs(first[1]-last[1]),fill:crop?'#43b4ff33':open?'transparent':'#263a51',stroke:'#59b9ff','stroke-width':3,rx:4});
   r.onclick=()=>{if(tool==='Oku'){open?shown.delete(index):shown.add(index);refresh()}};
   return r;
  }
  function refresh(){
   const [x,y,w,h]=state.crop,rotated=state.angle%180!==0;
   const a=rotated?h:w,b=rotated?w:h;
   stage.setAttribute('viewBox',[-a/2,-b/2,a,b].join(' '));
   paper.setAttribute('transform','rotate('+state.angle+') translate('+(-x-w/2)+' '+(-y-h/2)+')');
   marks.replaceChildren(...state.marks.map(drawMark));
   if(draft)marks.append(drawMark(draft,-1));
   [...tools.children].forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===tr(tool))));
   hint.textContent=tool==='Oku'?'Kapalı bir bölgeye dokunarak cevabı göster veya gizle.':tool==='Kırp'?'Tutmak istediğin alanı sürükleyerek seç. Orijinal korunur.':tool==='Gizle'?'Cevabın üstünde bir kutu çiz. Kontrol etmek için Oku’ya geç.':'Görselin üstüne çiz. Kaydettiğinde orijinal dosya korunur.';
  }
  function snapshot(){undo.push(structuredClone(state));if(undo.length>30)undo.shift()}
  for(const name of modes)tools.append(btn(tr(name),()=>{tool=name;shown.clear();refresh()}));
  tools.append(btn(tr('↻ Döndür'),()=>{snapshot();state.angle=(state.angle+90)%360;refresh()}),btn(tr('Geri al'),()=>{if(undo.length)state=undo.pop();shown.clear();refresh()}),btn(tr('Sıfırla'),()=>{snapshot();state={photo:id,angle:0,crop:[0,0,W,H],marks:[]};shown.clear();refresh()}));
  function point(e){
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(paper.getScreenCTM().inverse());
   return [Math.round(Math.max(0,Math.min(W,p.x))),Math.round(Math.max(0,Math.min(H,p.y)))];
  }
  stage.onpointerdown=e=>{
   if(tool==='Oku'||draft)return;
   pointer=e.pointerId;stage.setPointerCapture(pointer);
   draft={tool,points:[point(e)]};
  };
  stage.onpointermove=e=>{
   if(!draft||pointer!==e.pointerId)return;
   const p=point(e),last=draft.points.at(-1);
   if(['Gizle','Kırp'].includes(tool))draft.points[1]=p;
   else if(Math.hypot(p[0]-last[0],p[1]-last[1])>=4)draft.points.push(p);
   else return;
   if(marks.childElementCount>state.marks.length)marks.lastChild.remove();
   marks.append(drawMark(draft,-1));
  };
  stage.onpointerup=e=>{
   if(!draft||pointer!==e.pointerId)return;
   stage.onpointermove(e);const [x,y]=draft.points[0],[a,b]=draft.points.at(-1);
   const w=Math.abs(x-a),h=Math.abs(y-b);
   if(tool==='Kırp'&&w>25&&h>25){snapshot();state.crop=[Math.min(x,a),Math.min(y,b),w,h];tool='Oku'}
   else if(tool!=='Kırp'&&draft.points.length>1){snapshot();state.marks.push(draft)}
   draft=null;pointer=null;refresh();
  };
  stage.onpointercancel=()=>{pointer=null;draft=null;refresh()};
  save(d,()=>{check(JSON.stringify(state).length<=12000,'Çizim çok ayrıntılı. Birkaç çizgiyi geri al.');
   if(!state.marks.length&&!state.angle&&state.crop[2]===W&&state.crop[3]===H){if(old)db.remove(old)}
   else db.put('ink',state,old);
   toast('Çalışma katmanı kaydedildi.');
  });refresh();
 }
}
