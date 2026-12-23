// Pure study logic, shared with the review queue and tests.
export const syllabus={
'TYT Matematik':'Temel Kavramlar|Sayı Basamakları|Bölme ve Bölünebilme|EBOB ve EKOK|Rasyonel Sayılar|Basit Eşitsizlikler|Mutlak Değer|Üslü Sayılar|Köklü Sayılar|Çarpanlara Ayırma|Oran Orantı|Denklemler|Problemler|Kümeler|Mantık|Fonksiyonlar|Polinomlar|İkinci Dereceden Denklemler|Permütasyon ve Kombinasyon|Olasılık|Veri ve İstatistik',
'AYT Matematik':'Fonksiyonlar|Polinomlar|İkinci Dereceden Denklemler|Karmaşık Sayılar|Parabol|Eşitsizlikler|Permütasyon ve Kombinasyon|Binom|Olasılık|Trigonometri|Logaritma|Diziler|Limit ve Süreklilik|Türev|İntegral',
'TYT Geometri':'Doğruda Açılar|Üçgenler|Benzerlik|Çokgenler|Dörtgenler|Çember ve Daire|Analitik Geometri|Katı Cisimler',
'AYT Geometri':'Üçgenler|Dörtgenler|Çember ve Daire|Doğrunun Analitiği|Çemberin Analitiği|Dönüşümler|Katı Cisimler',
'TYT Fizik':'Fizik Bilimine Giriş|Madde ve Özellikleri|Hareket ve Kuvvet|Enerji|Isı ve Sıcaklık|Elektrostatik|Elektrik ve Manyetizma|Basınç|Kaldırma Kuvveti|Dalgalar|Optik',
'AYT Fizik':'Vektörler|Bağıl Hareket|Newton Yasaları|Sabit İvmeli Hareket|Atışlar|İş ve Enerji|İtme ve Momentum|Tork ve Denge|Kütle Merkezi|Basit Makineler|Elektrik Alanı|Elektriksel Potansiyel|Sığa|Manyetizma ve İndüksiyon|Alternatif Akım|Transformatörler|Çembersel Hareket|Kütle Çekimi|Basit Harmonik Hareket|Dalga Mekaniği|Atom Fiziği|Radyoaktivite|Modern Fizik|Modern Fiziğin Uygulamaları',
'TYT Kimya':'Kimya Bilimi|Atom ve Periyodik Sistem|Kimyasal Türler Arası Etkileşimler|Maddenin Hâlleri|Doğa ve Kimya|Kimyasal Hesaplamalar|Karışımlar|Asitler, Bazlar ve Tuzlar|Kimya Her Yerde',
'AYT Kimya':'Modern Atom Teorisi|Gazlar|Çözeltiler|Kimyasal Tepkimelerde Enerji|Tepkime Hızı|Kimyasal Denge|Asit Baz Dengesi|Çözünürlük Dengesi|Kimya ve Elektrik|Karbon Kimyasına Giriş|Organik Kimya|Enerji Kaynakları',
'TYT Biyoloji':'Canlıların Ortak Özellikleri|Temel Bileşenler|Hücre|Sınıflandırma|Hücre Bölünmeleri|Kalıtım|Ekosistem|Çevre Sorunları',
'AYT Biyoloji':'Sinir Sistemi|Endokrin Sistem|Duyu Organları|Destek ve Hareket|Sindirim|Dolaşım ve Bağışıklık|Solunum|Üriner Sistem|Üreme ve Gelişme|Komünite ve Popülasyon|Genden Proteine|Fotosentez|Hücresel Solunum|Bitki Biyolojisi|Canlılar ve Çevre',
'TYT Türkçe':'Sözcükte Anlam|Cümlede Anlam|Paragraf|Ses Bilgisi|Yazım Kuralları|Noktalama|Sözcükte Yapı|Sözcük Türleri|Fiilimsiler|Cümlenin Ögeleri|Cümle Türleri|Anlatım Bozuklukları',
'AYT Edebiyat':'Şiir Bilgisi|Edebî Sanatlar|İslamiyet Öncesi|Halk Edebiyatı|Divan Edebiyatı|Tanzimat|Servetifünun|Fecriati|Millî Edebiyat|Cumhuriyet Dönemi|Dünya Edebiyatı|Edebî Akımlar',
'TYT Tarih':'Tarih Bilimi|İlk Çağ|Orta Çağ|İlk Türk Devletleri|İslam Tarihi|Türk İslam Devletleri|Osmanlı Tarihi|Millî Mücadele|Atatürk İlkeleri ve İnkılapları',
'AYT Tarih':'İlk Uygarlıklar|Türk Tarihi|İslam Tarihi|Selçuklular|Osmanlı Siyaseti|Osmanlı Kültürü|Dünya Savaşları|Millî Mücadele|Cumhuriyet Tarihi|Soğuk Savaş|Küreselleşen Dünya',
'TYT Coğrafya':'Doğa ve İnsan|Harita Bilgisi|Dünya ve İklim|Yer Şekilleri|Nüfus|Göç|Yerleşme|Ekonomik Faaliyetler|Bölgeler|Doğal Afetler',
'AYT Coğrafya':'Ekosistemler|Nüfus Politikaları|Şehirler|Türkiye Ekonomisi|Tarım|Sanayi|Ulaşım|Turizm|Küresel Ortam|Çevre ve Toplum',
'TYT Sosyal Bilimler':'Tarih|Coğrafya|Felsefe|Din Kültürü',
'AYT Sosyal Bilimler':'Tarih|Coğrafya|Felsefe|Psikoloji|Sosyoloji|Mantık|Din Kültürü',
'Diğer':'Genel'};
export const subjects=Object.keys(syllabus);
export const fold=s=>String(s??'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').trim();
export const reasons=['Bilgi eksikliği','Dikkatsizlik','İşlem hatası','Süre eksikliği','Yorum hatası'];
export const grades=['Unuttum','Zorlandım','Hatırladım','Çok kolaydı'];
export function intervals(review){
 const i=review.interval||0;
 return [1,Math.max(2,Math.min(7,Math.ceil(i*.55)||3)),Math.min(90,Math.max(7,Math.round(i*1.7))),Math.min(180,Math.max(14,Math.round(i*2.5)))];
}
export function scoreReview(r,grade,now){
 if(!Number.isInteger(grade)||grade<0||grade>3)throw Error('grade');
 const interval=intervals(r)[grade],d=new Date(now);
 d.setDate(d.getDate()+interval);d.setHours(0,0,0,0);
 return {interval,dueAt:+d,at:now,count:r.count+1,lapses:r.lapses+Number(grade===0),grade:['again','hard','knew','knew'][grade]};
}
export function dateKey(n=Date.now()){const d=new Date(n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function week(offset=0,now=Date.now()){
 const monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7+offset*7);
 return Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return dateKey(d)});
}
export const average=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null;
export const links=text=>[...String(text||'').matchAll(/\[\[([^\]\n]{1,150})\]\]/g)].map(m=>m[1].trim());
export function timeSlices(start,end){
 const result=[];
 if(!Number.isFinite(start)||!Number.isFinite(end)||end-start>7*86400000)return result;
 while(start<end){const d=new Date(start);d.setHours(24,0,0,0);const until=Math.min(+d,end);result.push({date:dateKey(start),start,end:until});start=until;}
 return result;
}
export const formulas=[
 ['AYT Fizik','Basit Harmonik Hareket','Yaylı sarkacın periyodu','T=2\\pi\\sqrt{\\frac{m}{k}}','m kütle, k yay sabiti.'],
 ['AYT Fizik','Basit Harmonik Hareket','İvme','a=-\\omega^2 x','x denge noktasından uzaklık.'],
 ['AYT Fizik','Basit Harmonik Hareket','En büyük hız','v_{max}=\\omega A','A genlik.'],
 ['AYT Fizik','Çembersel Hareket','Merkezcil ivme','a=\\frac{v^2}{r}','r yarıçap, v çizgisel hız.'],
 ['TYT Fizik','Enerji','Kinetik enerji','E_k=\\frac{1}{2}mv^2',''],
 ['TYT Fizik','Elektrik ve Manyetizma','Ohm yasası','V=I R',''],
 ['AYT Matematik','Trigonometri','Temel özdeşlik','\\sin^2 x+\\cos^2 x=1',''],
 ['AYT Matematik','Türev','Kuvvet kuralı','\\frac{d}{dx} x^n=n x^{n-1}',''],
 ['AYT Matematik','İntegral','Kuvvet integrali','\\int x^n dx=\\frac{x^{n+1}}{n+1}+C','n ≠ −1'],
 ['TYT Matematik','İkinci Dereceden Denklemler','Kökler','x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}','a ≠ 0'],
 ['AYT Kimya','Gazlar','İdeal gaz denklemi','PV=nRT','T mutlak sıcaklık.'],
 ['TYT Kimya','Kimyasal Hesaplamalar','Mol sayısı','n=\\frac{m}{M}','M mol kütlesi.']
].map(([subject,topic,title,tex,note])=>({subject,topic,title,tex,note}));
