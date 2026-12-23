(() => {
  'use strict';
  const sidebar = document.getElementById('obsSidebar');
  const section = document.getElementById('view-obsidian');
  const tree = document.getElementById('obsList');
  const editor = document.getElementById('obsEditorArea');
  const header = document.getElementById('obsEditorHeader');
  const copy = {
    tr:{notes:'Notlar',folders:'Klasörler',search:'Notlarda ara',root:'Klasörsüz',empty:'Henüz not yok.',none:'Eşleşen not bulunamadı.',add:'Yeni not',folder:'Klasör'},
    en:{notes:'Notes',folders:'Folders',search:'Search notes',root:'Unfiled',empty:'No notes yet.',none:'No matching notes.',add:'New note',folder:'Folder'},
    de:{notes:'Notizen',folders:'Ordner',search:'Notizen durchsuchen',root:'Ohne Ordner',empty:'Noch keine Notizen.',none:'Keine passenden Notizen.',add:'Neue Notiz',folder:'Ordner'}
  };
  const word = k => ProcatsLocale.message(copy,currentLang,k);
  function button(css, fn) {
    const element=document.createElement('button');
    element.type='button';element.className=css;element.onclick=fn;
    return element;
  }
  const controls=document.createElement('div');
  controls.className='plan-controls';
  const search=document.createElement('input');
  search.type='search';search.id='planSearch';
  const tabs=document.createElement('div');tabs.className='plan-tabs';
  const notesTab=button('',()=>{mode='notes';refresh();});
  const foldersTab=button('',()=>{mode='folders';search.value='';refresh();});
  tabs.append(notesTab,foldersTab);controls.append(search,tabs);tree.before(controls);
  const catalog=document.createElement('div');catalog.className='plan-index subject-list';tree.after(catalog);
  const add=button('btn-sidebar-add plan-add',()=>{activeObsFolderId=null;obsActionFolder('new_note');});
  controls.append(add);
  const moveLabel=document.createElement('label'),move=document.createElement('select'),caption=document.createElement('span');
  moveLabel.className='plan-location';moveLabel.append(caption,move);header.after(moveLabel);
  move.onchange=()=>{
    const folderId=move.value?Number(move.value):null;
    if(folderId!==null&&!obsFolders.some(f=>f.id===folderId))return;
    const updated=obsNotes.map(n=>n.id===activeObsNoteId?{...n,folderId}:n);
    if(commitAppSections({procats_obs_notes:updated}))obsNotes=updated;
    renderObsidian();
  };
  let mode='notes';
  const fold=s=>String(s||'').toLocaleLowerCase(currentLang).normalize('NFD').replace(/\p{M}/gu,'');
  function openNote(id){
    if(!obsNotes.some(n=>n.id===id))return;
    activeObsNoteId=id;renderObsEditor();renderObsidian();
    section.classList.remove('mobile-list-open');window.procatsMobileRefresh?.();
    editor.focus({preventScroll:true});
  }
  function refresh(){
    const names=new Map(obsFolders.map(f=>[f.id,f.name]));
    const term=fold(search.value.trim()),flat=mode==='notes'||!!term;
    tree.hidden=flat;catalog.hidden=!flat;
    notesTab.textContent=word('notes')+' · '+obsNotes.length;foldersTab.textContent=word('folders');
    notesTab.setAttribute('aria-pressed',String(flat));foldersTab.setAttribute('aria-pressed',String(!flat));
    search.placeholder=word('search');search.setAttribute('aria-label',search.placeholder);
    add.textContent='+ '+word('add');
    const active=obsNotes.find(n=>n.id===activeObsNoteId);
    moveLabel.hidden=!active;caption.textContent=word('folder');
    if(active){
      move.replaceChildren(new Option(word('root'),''),...obsFolders.map(f=>new Option(f.name,String(f.id))));
      move.value=names.has(active.folderId)?String(active.folderId):'';
    }
    catalog.replaceChildren();if(!flat)return;
    const fragment=document.createDocumentFragment();
    for(const note of (window.ProcatsNoteSort?.([...obsNotes].reverse())||[...obsNotes].reverse())){
      const folder=names.get(note.folderId)||word('root');
      if(term && ![note.name,folder,note.content].some(value=>fold(value).includes(term)))continue;
      const row=document.createElement('div');row.className='plan-entry';row.classList.toggle('selected',note.id===activeObsNoteId);
      const link=button('plan-open',()=>openNote(note.id));
      const title=document.createElement('strong'),meta=document.createElement('small');
      title.textContent=note.name;meta.textContent=folder;link.append(title,meta);
      const menu=button('plan-more',event=>handleObsNoteMenu(event,note.id));
      menu.textContent='⋯';menu.setAttribute('aria-label',note.name+' · '+ProcatsLocale.phrase('More',currentLang));
      row.append(link,menu);fragment.append(row);
    }
    if(!fragment.childElementCount){
      const empty=document.createElement('p');empty.className='plan-empty';empty.textContent=word(term?'none':'empty');fragment.append(empty);
    }
    catalog.append(fragment);
  }
  search.addEventListener('input',refresh);
  const previousRender=renderObsidian;
  renderObsidian=function(){previousRender();refresh();window.procatsMobileRefresh?.();};
  const previousEditor=renderObsEditor;
  renderObsEditor=function(){previousEditor();moveLabel.hidden=activeObsNoteId===null;};
  const previousSave=saveObsNote;
  saveObsNote=function(){
    const oldCount=obsNotes.length;previousSave();
    if(obsNotes.length>oldCount){search.value='';openNote(obsNotes.at(-1).id);}
  };
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  refresh();
})();
