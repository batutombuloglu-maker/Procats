// Keep existing review rows and image links. The work discriminator selects a separate queue.
export const marker='procats:mistake:v1';
const legacy=new Set(['Bilgi eksikliği','Dikkatsizlik','İşlem hatası','Süre eksikliği','Yorum hatası']);
export function isMistake(r){return r?.work===marker||legacy.has(r?.work)}
function midnight(at,n){
 const d=new Date(at);d.setHours(0,0,0,0);d.setDate(d.getDate()+n);return +d;
}
export function mistakeDue(r){
 const stage=Math.max(0,Number(r.origin)||0),last=Number(r.example)||r.review?.at||r.createdAt;
 if(stage>=4)return midnight(last,30);
 const due=midnight(r.createdAt,[3,7,14,30][stage]);
 return stage?Math.max(due,midnight(last,1)):due;
}
export function mistakeLabel(r){
 return ['3. gün','7. gün','14. gün','30. gün'][Number(r.origin)||0]||'Aylık tekrar';
}
