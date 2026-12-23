export const KEY='procats-device-settings-v1';
const sidebarItems=['home','obsidian','diary','tasks','lists','collection','study','review','timers','notes','bookmarks','vault','language'];
export function normalize(value={}){
 const hidden=Array.isArray(value?.sidebarHidden)?sidebarItems.filter(id=>value.sidebarHidden.includes(id)):[];
 return {...(hidden.length?{sidebarHidden:hidden}:{}),examsVisible:value?.examsVisible!==false,timerMode:['sound','vibrate','silent'].includes(value?.timerMode)?value.timerMode:'sound',wakeScreen:value?.wakeScreen===true};}
export function sectionVisible(view,value={}){return !(view==='exams'&&value?.examsVisible===false);}
const preferred=()=>globalThis.window?.procatsStorage||localStorage;
export function read(storage=preferred()){try{let raw=storage.getItem(KEY);if(!raw&&storage!==localStorage)raw=localStorage.getItem(KEY);return normalize(JSON.parse(raw||'{}'));}catch{return normalize();}}
export function write(patch,storage=preferred()){const value=normalize({...read(storage),...patch});storage.setItem(KEY,JSON.stringify(value));return value;}
