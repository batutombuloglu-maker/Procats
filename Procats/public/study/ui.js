import {tr} from './locale.js';
import {fold} from './core.js';
export function el(tag,cls='',text){
 const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
}
export function box(cls,...kids){const n=el('div',cls);n.append(...kids.filter(Boolean));return n}
export const small=t=>el('small','sx-muted',t);
export const title=t=>el('h3','',t);
export const row=(...items)=>box('sx-row',...items);
export const stack=(...items)=>box('sx-stack',...items);
export const split=(...items)=>box('sx-row sx-split',...items);
export function btn(label,fn,cls=''){const n=el('button','sx-btn '+cls,label);n.type='button';n.onclick=fn;return n}
export function field(label,input){const n=el('label','sx-field',label);n.append(input);return n}
export function input(placeholder='',value='',type='text'){const n=el(type==='area'?'textarea':'input','sx-input');if(type!=='area')n.type=type;n.value=value;n.placeholder=placeholder;n.setAttribute('aria-label',placeholder||type);return n}
export function select(items,value){const n=el('select','sx-input');for(const i of items)n.add(new Option(i,i));if(items.includes(value))n.value=value;return n}
export function dialog(label,wide=false){
 const d=el('dialog','sx sx-modal'+(wide?' sx-wide':''));d.setAttribute('aria-label',label);
 const head=split(title(label),btn('×',()=>d.close(),'sx-x'));
 head.lastChild.setAttribute('aria-label','Kapat');const body=stack();d.append(head,body);document.body.append(d);
 d.addEventListener('close',()=>d.remove());d.showModal();d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();d.close()}});d.body=body;return d;
}
export function toast(text){let n=el('div','sx-toast',text);n.setAttribute('role','status');(Array.from(document.querySelectorAll('dialog[open]')).at(-1)||document.body).append(n);setTimeout(()=>n.remove(),3100)}
export function save(d,fn,label='Kaydet'){
 const error=el('div','sx-error');error.setAttribute('role','alert');
 const b=btn(tr(label),async()=>{if(b.disabled)return;b.disabled=true;try{await fn();d.close()}catch(e){error.textContent=e.user||'Kaydedilemedi. Eşitleme ve arşiv durumunu kontrol et.';error.scrollIntoView({block:'nearest'})}finally{b.disabled=false}},'sx-primary');
 d.body.append(error,box('sx-row sx-end',btn(tr('Vazgeç'),()=>d.close()),b));
}
export function check(ok,user){if(!ok)throw Object.assign(Error(user),{user})}
export function card(name,meta,action){const b=btn('',action,'sx-link');b.append(stack(el('strong','',name),small(meta)),el('span','','›'));return b}
export function browse(parent,list,render,placeholder='Ara',key=x=>x.title){
 const search=input(placeholder,'','search'),grid=box('sx-grid');parent.append(search,grid);
 let limit=40;
 function draw(){
  const term=fold(search.value),matches=list.filter(x=>fold(key(x)).includes(term));
  grid.replaceChildren(...matches.slice(0,limit).map(render));
  if(!matches.length)grid.append(small(tr('Kayıt bulunamadı.')));
  if(matches.length>limit)grid.append(btn('Daha fazla göster',()=>{limit+=40;draw()}));
 }
 search.oninput=()=>{limit=40;draw()};draw();return search;
}
export function download(name,data,type='text/plain'){
 const a=document.createElement('a');const url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
