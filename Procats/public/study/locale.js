// Only UI strings go through this helper. User text and stored subject keys remain unchanged.
const labels={
'Çalışma Merkezi':['Study hub','Lernbereich'],'Tümünde ara':['Search all','Alles durchsuchen'],
'Konular':['Topics','Themen'],'Yanlış defteri':['Mistakes','Fehlerheft'],'Formüller':['Formulas','Formeln'],
'Zaman çizelgesi':['Timeline','Zeitachse'],'Analiz':['Analysis','Analyse'],'Haftalık rapor':['Weekly report','Wochenbericht'],
'BUGÜNÜN TEKRARLARI':['DUE TODAY','HEUTE FÄLLIG'],'Bekleyen tekrar yok':['All caught up','Alles erledigt'],
'Tekrar planı →':['Reviews →','Wiederholen →'],'＋ Konu':['＋ Topic','＋ Thema'],'＋ Yanlış ekle':['＋ Mistake','＋ Fehler'],
'Konu ekle':['Add topic','Thema hinzufügen'],'Konu adı':['Topic name','Themenname'],'Konu':['Topic','Thema'],
'＋ Tekrar':['＋ Review','＋ Wiederholung'],'＋ Yanlış':['＋ Mistake','＋ Fehler'],'＋ Not':['＋ Note','＋ Notiz'],
'＋ Formül':['＋ Formula','＋ Formel'],'＋ Görev':['＋ Task','＋ Aufgabe'],'Süre tut':['Start timer','Timer öffnen'],
'Tekrar ve yanlışlar':['Reviews and mistakes','Wiederholungen und Fehler'],'Serbest Plan':['Free Plan','Freier Plan'],
'Günlük görevler':['Daily tasks','Tagesaufgaben'],'Bilgi kartları':['Cards','Karten'],'Çalışma geçmişi':['Study history','Lernverlauf'],
'Henüz kayıt yok.':['No entries yet.','Noch keine Einträge.'],'Kayıt bulunamadı.':['No results.','Keine Treffer.'],
'Konu, not, görev, kart veya formül':['Topic, note, task, card or formula','Thema, Notiz, Aufgabe, Karte oder Formel'],
'Formül kütüphanesi':['Formula library','Formelsammlung'],'＋ Formül ekle':['＋ Formula','＋ Formel'],
'Formül, ders veya konu ara':['Find a formula, subject or topic','Formel, Fach oder Thema suchen'],
'Kopyala':['Copy','Kopieren'],'Tekrara ekle':['Add to reviews','Zur Wiederholung'],'Düzenle':['Edit','Bearbeiten'],
'Kopyasını düzenle':['Edit a copy','Kopie bearbeiten'],'Sil':['Delete','Löschen'],'Vazgeç':['Cancel','Abbrechen'],
'Kaydet':['Save','Speichern'],'Ders':['Subject','Fach'],'Bugün':['Today','Heute'],'Ders veya konu ara':['Search subjects or topics','Fach oder Thema suchen'],
'Formül yaz':['Write formula','Formel schreiben'],'Formül düzenleyici':['Formula editor','Formeleditor'],'Formül adı':['Formula name','Formelname'],
'Formülü yaz veya yapıştır':['Type or paste a formula','Formel eingeben oder einfügen'],'Not':['Note','Notiz'],'Nota ekle':['Insert','Einfügen'],
'＋ Çalışma ekle':['＋ Session','＋ Lerneinheit'],'Çalışma ekle':['Add session','Lerneinheit hinzufügen'],'Çalışma':['Study time','Lernzeit'],
'Çözülen soru':['Questions','Aufgaben'],'Mola':['Break','Pause'],'Günün akışı':['Today’s sessions','Tagesverlauf'],'Sayacı aç':['Open timer','Timer öffnen'],
'Ders seç · İsteğe bağlı':['Choose subject · Optional','Fach wählen · Optional'],'Süreyi derse bağla':['Track a subject','Fach erfassen'],
'Dersi kaldır':['Remove subject','Fach entfernen'],'Seç':['Select','Auswählen'],'Tarih':['Date','Datum'],'Başlangıç':['Start','Beginn'],
'Dakika':['Minutes','Minuten'],'Soru sayısı':['Questions','Aufgabenzahl'],'Denemeler':['Practice tests','Probetests'],
'Hedef belirle':['Set goal','Ziel festlegen'],'Hedef':['Goal','Ziel'],'Tamamlanan görev':['Tasks done','Erledigte Aufgaben'],
'Tekrar':['Reviews','Wiederholungen'],'TYT ortalaması':['TYT average','TYT-Durchschnitt'],'Önceki haftaya göre':['Change from last week','Zur Vorwoche'],
'Günlük çalışma':['Daily study','Lernzeit pro Tag'],'Raporu indir':['Download report','Bericht herunterladen'],
'Not araçları':['Note tools','Notizwerkzeuge'],'Bağlantı grafiği':['Link graph','Verknüpfungen'],'Not bağlantıları':['Note links','Notizlinks'],
'Önizle':['Preview','Vorschau'],'Bağla':['Link','Verlinken'],'Geçmiş':['History','Verlauf'],'Not geçmişi':['Note history','Notizverlauf'],
'Çöp kutusu':['Trash','Papierkorb'],'Yerel yedekler':['Local backups','Lokale Sicherungen'],'Şimdi yedekle':['Back up now','Jetzt sichern'],
'Sabitle':['Pin','Anheften'],'Sabitlemeyi kaldır':['Unpin','Lösen'],'Geri yükle':['Restore','Wiederherstellen'],
'Kopyasını aç':['Open copy','Kopie öffnen'],'Görselde çalış':['Annotate','Bild markieren'],'Geri al':['Undo','Rückgängig'],'Sıfırla':['Reset','Zurücksetzen'],
'Oku':['Read','Lesen'],'Kalem':['Pen','Stift'],'Fosforlu':['Highlight','Marker'],'Gizle':['Hide','Verdecken'],'Kırp':['Crop','Zuschneiden'],'↻ Döndür':['↻ Rotate','↻ Drehen']
};
export function tr(s){
 const lang=document.documentElement.lang.split('-')[0];
 return lang==='tr'||!lang?s:labels[s]?.[lang==='de'?1:0]??s;
}
