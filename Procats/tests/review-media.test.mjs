import test from 'node:test';
import assert from 'node:assert/strict';
import {imageKey} from '../public/review-media.js';
import '../public/knowledge-core.js';
const C=globalThis.ProcatsKnowledgeCore;
test('review media references identify the exact bytes and are restricted to study records',async()=>{
 const bytes=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ5kAAAAASUVORK5CYII=','base64'));
 const file=new Blob([bytes],{type:'image/png'}),image=await imageKey(file);
 assert.equal(image,await imageKey(file));
 assert.notEqual(image,await imageKey(new Blob([file,'1'],{type:'image/png'})));
 const row=C.make({id:1,source:'procats:study-review:v1',question:'Fizik',answer:'📷',image});
 assert.ok(C.valid([row]));
 assert.equal(C.valid([{...row,source:'procats:collection:v1:card'}]),false);
 for(const invalid of [image+'xx',image.replace(':png:',':svg:'),'file:///any','data:image/svg+xml,a'])assert.equal(C.valid([{...row,image:invalid}]),false);
 await assert.rejects(imageKey(new Blob([bytes],{type:'image/jpeg'})));
});

import {readImageSize} from '../public/image-limits.js';
test('review accepts high-resolution PNG headers while other image limits stay unchanged',async()=>{
 const png=(width,height)=>{
  const data=new Uint8Array(33);
  data.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const view=new DataView(data.buffer);
  view.setUint32(16,width);view.setUint32(20,height);
  return new Blob([data],{type:'image/png'});
 };
 const photo=png(4800,9660);
 await assert.rejects(readImageSize(photo),{code:'image-pixels'});
 assert.match(await imageKey(photo),/^photo:png:33:/);
 assert.match(await imageKey(png(8000,8000)),/^photo:png:33:/);
 await assert.rejects(imageKey(png(8001,8000)),{code:'image-pixels'});
 await assert.rejects(imageKey(png(0,8000)),{code:'invalid'});
 await assert.rejects(imageKey({type:'image/png',size:15*1024*1024+1}),{code:'image-bytes'});
});
