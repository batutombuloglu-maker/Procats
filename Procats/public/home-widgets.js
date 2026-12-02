(() => {
  const key = 'procats-home-widgets-v1';
  const labels = {
    tr: ['Ana ekran sayaçları','Geri sayımı göster','Kronometreyi göster','Etkinlik adı','Hedef tarih ve saat','Hedef zamanı geldi'],
    en: ['Home timers','Show countdown','Show stopwatch','Event name','Target date and time','Target reached'],
    de: ['Uhren auf der Startseite','Countdown anzeigen','Stoppuhr anzeigen','Ereignisname','Zieldatum und Uhrzeit','Ziel erreicht'],
    es: ['Temporizadores de inicio','Mostrar cuenta atrás','Mostrar cronómetro','Evento','Fecha y hora','Ha llegado el momento'],
    fr: ['Minuteurs d’accueil','Afficher le compte à rebours','Afficher le chronomètre','Événement','Date et heure','Échéance atteinte'],
    it: ['Timer della schermata iniziale','Mostra conto alla rovescia','Mostra cronometro','Evento','Data e ora','È arrivato il momento'],
    ar: ['مؤقتات الشاشة الرئيسية','عرض العد التنازلي','عرض ساعة الإيقاف','اسم الحدث','التاريخ والوقت','حان الموعد'],
    pt: ['Temporizadores da tela inicial','Mostrar contagem regressiva','Mostrar cronômetro','Evento','Data e hora','Chegou a hora'],
    hi: ['मुख्य स्क्रीन के टाइमर','उलटी गिनती दिखाएँ','स्टॉपवॉच दिखाएँ','कार्यक्रम का नाम','तारीख और समय','समय हो गया'],
    ru: ['Таймеры главного экрана','Показывать обратный отсчёт','Показывать секундомер','Событие','Дата и время','Время наступило'],
    'zh-CN': ['主页计时器','显示倒计时','显示秒表','活动名称','目标日期和时间','时间到了'],
    ja: ['ホームのタイマー','カウントダウンを表示','ストップウォッチを表示','イベント名','目標日時','予定の時刻になりました'],
    ko: ['홈 타이머','카운트다운 표시','스톱워치 표시','일정 이름','목표 날짜 및 시간','목표 시간 도달'],
    az:['Əsas ekran sayğacları','Geri sayımı göstər','Saniyəölçəni göstər','Tədbirin adı','Tarix və vaxt','Vaxt çatdı'],
    kk:['Басты экран таймерлері','Кері санақты көрсету','Секундомерді көрсету','Оқиға атауы','Күні мен уақыты','Уақыт келді'],
    ky:['Башкы экран таймерлери','Артка саноону көрсөтүү','Секундомерди көрсөтүү','Иш-чаранын аталышы','Күнү жана убактысы','Убакыт келди'],
    uz:['Bosh ekran taymerlari','Ortga sanashni koʻrsatish','Sekundomerni koʻrsatish','Tadbir nomi','Sana va vaqt','Vaqt keldi'],
    tk:['Baş ekranyň taýmerleri','Yza sanawy görkez','Sekundomeri görkez','Çäräniň ady','Senesi we wagty','Wagty geldi'],
    sv:['Tidtagning på hemskärmen','Visa nedräkning','Visa stoppur','Händelsens namn','Datum och tid','Tiden är inne'],
    da:['Tidtagning på startsiden','Vis nedtælling','Vis stopur','Begivenhedens navn','Dato og tid','Tiden er inde'],
    nb:['Tidtakere på startskjermen','Vis nedtelling','Vis stoppeklokke','Hendelse','Dato og klokkeslett','Tiden er inne'],
    fi:['Aloitusnäytön ajastimet','Näytä lähtölaskenta','Näytä sekuntikello','Tapahtuman nimi','Päivä ja aika','Aika koitti'],
    is:['Tímamælar á heimaskjá','Sýna niðurtalningu','Sýna skeiðklukku','Heiti viðburðar','Dagsetning og tími','Tíminn er kominn']
  };
  function store() { return window.procatsStorage || window.localStorage; }
  function read() {
    let saved;
    try { saved = JSON.parse(store().getItem(key)); } catch {}
    return { countdown: saved?.countdown === true, stopwatch: saved?.stopwatch !== false,
      name: typeof saved?.name === 'string' ? saved.name : '', target: Number(saved?.target) || 0 };
  }
  function save(change) {
    store().setItem(key, JSON.stringify({...read(), ...change}));
    render();
  }
  function remaining(target, now) {
    const seconds = Math.max(0, Math.ceil((target - now) / 1000));
    return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  }
  function localInput(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return new Date(timestamp - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  }
  function words() { return labels[document.documentElement.lang] || labels.en; }
  let timeout;
  let formatterLang, digits, units;
  function ensureFormats(lang) {
    if(lang===formatterLang)return;
    digits=[1,2].map(minimumIntegerDigits=>new Intl.NumberFormat(lang,{minimumIntegerDigits,useGrouping:false}));
    units=['day','hour','minute','second'].map(unit=>new Intl.NumberFormat(lang,{style:'unit',unit,unitDisplay:'short'}));
    formatterLang=lang;
  }
  function render() {
    clearTimeout(timeout);
    const panel = document.getElementById('homeCountdown');
    if (!panel) return;
    const value = read();
    document.querySelector('#homeTimers .stopwatch-widget').hidden = !value.stopwatch;
    panel.hidden = !(value.countdown && value.target);
    document.getElementById('homeTimers').hidden = panel.hidden && !value.stopwatch;
    if (panel.hidden || document.hidden || !document.getElementById('view-home').classList.contains('active')) return;
    const lang = document.documentElement.lang || 'en';
    ensureFormats(lang);
    const now = Date.now();
    const parts = remaining(value.target, now);
    panel.querySelector('h2').textContent = value.name || words()[3];
    panel.querySelector('small').hidden = value.target > now;
    panel.querySelector('small').textContent = words()[5];
    const trUnits = ['gün','saat','dk','sn'];
    panel.querySelectorAll('.home-unit').forEach((node,i) => {
      const unit = ['day','hour','minute','second'][i];
      const number = digits[i?1:0].format(parts[i]);
      const text = units[i].formatToParts(parts[i]).find(p=>p.type==='unit')?.value || unit;
      if (node.firstElementChild.textContent !== number) node.firstElementChild.textContent = number;
      node.lastElementChild.textContent = lang === 'tr' ? trUnits[i] : text;
    });
    if (value.target > now) timeout = setTimeout(render,(value.target-now-1)%1000+1);
  }
  function settings(section,toggle) {
    const strings=words(), parent=section(strings[0]), value=read();
    toggle(parent,'homeStopwatchSwitch',strings[2],value.stopwatch,stopwatch=>save({stopwatch}));
    toggle(parent,'homeCountdownSwitch',strings[1],value.countdown,countdown=>{
      save({countdown}); fields.hidden=!countdown;
      if(countdown && !read().target) date.focus();
    });
    const fields=document.createElement('div');
    fields.className='home-date-fields'; fields.hidden=!value.countdown;
    parent.append(fields);
    function input(title,type,initial) {
      const label=document.createElement('label'), control=document.createElement('input');
      label.textContent=title;control.type=type;control.value=initial;
      label.append(control);fields.append(label);return control;
    }
    const name=input(strings[3],'text',value.name);
    name.maxLength=100;name.dir='auto';name.addEventListener('input',()=>save({name:name.value}));
    const date=input(strings[4],'datetime-local',localInput(value.target));
    date.required=true;
    date.addEventListener('change',()=>{
      if(!date.value) save({target:0});
      else if(date.validity.valid && Number.isFinite(Date.parse(date.value))) save({target:Date.parse(date.value)});
    });
  }
  window.ProcatsHomeWidgets={render,settings,remaining};
  window.addEventListener('pageshow',render);
  window.addEventListener('storage',render);
  document.addEventListener('visibilitychange',render);
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(render).observe(document.getElementById('view-home'),{attributes:true,attributeFilter:['class']});
  render();
})();
