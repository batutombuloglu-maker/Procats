import {limits} from './security-limits.js';
const iterations=600000, encoder=new TextEncoder();
// Bound temporary allocations for larger encrypted photo backups.
function encode(v){
 const bytes=new Uint8Array(v),chunks=[];
 for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
 return chunks.join('');
}
function decode(v,max){
 if(typeof v!=='string'||v.length>max||v.length%4||/[^A-Za-z0-9+/=]/.test(v))throw Error('backup-invalid');
 let binary;
 try{binary=atob(v);}catch{throw Error('backup-invalid');}
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
async function key(password,salt,usage){const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},material,{name:'AES-GCM',length:256},false,[usage]);}
const aad=encoder.encode('Procats encrypted backup v1');
export async function encryptBackup(data,password){
 if(typeof password!=='string'||password.length<12||password.length>256)throw Error('backup-password');
 const plain=encoder.encode(JSON.stringify(data));
 if(4*Math.ceil((plain.length+16)/3)>limits.backupBytes)throw Error('backup-size');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},await key(password,salt,'encrypt'),plain);
 const envelope={format:'procats-encrypted',version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:encode(salt),iv:encode(iv),data:encode(cipher)};
 if(JSON.stringify(envelope).length>limits.backupBytes)throw Error('backup-size');
 return envelope;
}
export async function decryptBackup(envelope,password){
 if(!envelope||envelope.format!=='procats-encrypted'||envelope.version!==1||envelope.iterations!==iterations||envelope.kdf!=='PBKDF2-SHA256'||envelope.cipher!=='AES-256-GCM'||typeof password!=='string'||password.length>256)throw Error('backup-invalid');
 const salt=decode(envelope.salt,24),iv=decode(envelope.iv,16),data=decode(envelope.data,limits.backupBytes);
 if(salt.length!==16||iv.length!==12||data.length<17)throw Error('backup-invalid');
 try {const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},await key(password,salt,'decrypt'),data);return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));}catch{throw Error('backup-unlock');}
}
if(typeof window!=='undefined')window.ProcatsBackupCrypto={encryptBackup,decryptBackup};
