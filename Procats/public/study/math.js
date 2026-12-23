import {tr} from './locale.js';
import katex from 'katex';
import {subjects,syllabus} from './core.js';
import {el,box,row,field,input,select,dialog,save,check,btn,small} from './ui.js';
export function math(tex,inline=false){
 const n=el(inline?'span':'div',inline?'sx-inline':'sx-math');
 try{
  if(!tex||tex.length>1600)throw Error();
  katex.render(tex,n,{displayMode:!inline,output:'htmlAndMathml',throwOnError:true,trust:false,strict:'error',maxExpand:300,maxSize:15});
 }catch{n.textContent=tex;n.classList.add('sx-invalid')}
 return n;
}
export function marked(text,go){
 const chunk=document.createDocumentFragment();
 for(const s of String(text).split(/(\[\[[^\]\n]{1,150}\]\]|\$[^$\n]{1,1600}\$|\*\*[^*\n]+\*\*|_[^_\n]+_)/g)){
  if(s.startsWith('[[')&&s.endsWith(']]')&&go)chunk.append(btn(s.slice(2,-2),()=>go(s.slice(2,-2)),'sx-wiki'));
  else if(s.length>2&&s.startsWith('$')&&s.endsWith('$'))chunk.append(math(s.slice(1,-1),true));
  else if(s.startsWith('**')&&s.endsWith('**'))chunk.append(el('strong','',s.slice(2,-2)));
  else if(s.startsWith('_')&&s.endsWith('_'))chunk.append(el('em','',s.slice(1,-1)));
  else chunk.append(s);
 }
 return chunk;
}
export function keypad(area){
 const keys=row();
 for(const [name,template] of [['Kesir','\\frac{#}{}'],['√','\\sqrt{#}'],['x²','^{2}'],['xⁿ','^{#}'],['x₁','_{#}'],['∫','\\int_{#}^{} '],['∑','\\sum_{#}^{} '],['π','\\pi '],['α','\\alpha '],['θ','\\theta '],['ω','\\omega '],['Δ','\\Delta '],['→','\\rightarrow '],['±','\\pm '],['×','\\times '],['∞','\\infty ']]){
  keys.append(btn(name,()=>{const start=area.selectionStart,selected=area.value.slice(start,area.selectionEnd);
   const str=template.replace('#',selected);area.setRangeText(str,start,area.selectionEnd,'end');
   const pos=start+(str.includes('{}')?str.indexOf('{}')+1:str.length);
   area.focus();area.setSelectionRange(pos,pos);area.dispatchEvent(new Event('input'));
  }));
 }
 keys.classList.add('sx-keys');return keys;
}
export function formulaEdit(db,refresh,subject,topic,prev,insert){
 const d=dialog(tr(insert?'Formül yaz':'Formül düzenleyici'),true);
 const sub=select(subjects,subject),name=input('Örn. Yaylı sarkaç',prev?.title),tag=input(tr('Konu'),topic),editor=input(tr('Formülü yaz veya yapıştır'),prev?.tex,'area'),note=input('Semboller ve açıklama',prev?.note);
 const choices=el('datalist');choices.id='sx-suggestions';tag.setAttribute('list',choices.id);
 const suggest=()=>choices.replaceChildren(...syllabus[sub.value].split('|').map(t=>new Option(t,t)));sub.onchange=()=>{tag.value='';suggest()};suggest();
 const out=box('sx-block');editor.maxLength=1600;editor.rows=2;
 editor.oninput=()=>{out.replaceChildren(editor.value?math(editor.value):small('Önizleme burada görünecek.'))};editor.oninput();
 if(!insert)d.body.append(box('sx-grid',field(tr('Ders'),sub),field(tr('Konu'),tag)),choices,field(tr('Formül adı'),name));
 d.body.append(keypad(editor),editor,out);
 if(!insert)d.body.append(field(tr('Not'),note));
 save(d,()=>{
  const tex=editor.value.trim().replace(/^\${1,2}|\${1,2}$/g,'').trim().replace(/\n/g,' ');
  check(tex&&!math(tex).classList.contains('sx-invalid'),'Formülü kontrol et. Parantezleri kapattığından emin ol.');
  if(insert)return insert('$'+tex+'$');
  check(name.value.trim()&&tag.value.trim(),'Konu ve formül adını doldur.');
  db.put('formula',{subject:sub.value,topic:tag.value.trim(),title:name.value.trim(),tex,note:note.value},prev?.id?prev:null);refresh();
 },insert?'Nota ekle':'Kaydet');
}
export function setupMath(){
 window.ProcatsStudyMath=node=>{if(node.textContent.includes('$'))node.replaceChildren(marked(node.textContent))};
}
