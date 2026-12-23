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
