// Shopping preferences stay in this panel. No model lookup, telemetry or storage.
(() => {
  'use strict';
  const panel = document.getElementById('sensorPicker');
  const toggle = document.getElementById('pickerOpen');
  if (!panel || !toggle) return;
  const host = panel.parentElement;
  const phoneGuide = '/cgm/phone-compatibility/';
  const deviceHints = {
    ios: 'تلقى اسم الموديل وإصدار iOS بالإعدادات، عام، حول.',
    android: 'تلقى الموديل وإصدار أندرويد بالإعدادات، حول الهاتف.',
    reader: 'طابق موديل قارئ ليبرا ٣ وسوقه مع نسخة الحسّاس قبل الطلب. سعر القارئ منفصل.'
  };
  const models = [
    {id:'libre3', title:'ليبرا ٣ بلس', guide:phoneGuide+'#libre', label:'أدلة أبوت حسب البلد'},
    {id:'dexcom7', title:'سيبيونكس GS1 الأوروبي', guide:'https://www.sibionicscgm.com/pages/mobile-device-compatibility', label:'أجهزة GS1 المدعومة'}
  ];
  const readerId = 'libre3-plus-reader-sa';
  let device = '', nfc = 'unknown', available = () => null;
  const at = id => panel.querySelector('#'+id);
  const radios = (group, value) => {
    for (const button of panel.querySelectorAll('[data-'+group+']')) {
      button.setAttribute('aria-pressed', String(button.dataset[group] === value));
    }
  };
  function mount() {
    panel.innerHTML = `
      <div class="sp-form">
        <div id="spTitle" class="sp-heading">شلون تحب تشوف القراءات؟</div>
        <div class="sp-switch sp-devices" role="group" aria-labelledby="spTitle">
          <button type="button" data-device="ios" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="1.8" width="14" height="20.4" rx="3.8"/><path d="M10 5h4M10 19h4"/></svg>آيفون
          </button>
          <button type="button" data-device="android" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="1.8" width="14" height="20.4" rx="2.6"/><path d="M12 4.8h.01M5 17.8h14"/></svg>أندرويد
          </button>
          <button type="button" data-device="reader" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="2" width="18" height="20" rx="5"/><rect x="6.5" y="5.5" width="11" height="9" rx="1.5"/><circle cx="12" cy="18" r="1"/></svg>قارئ ليبرا
          </button>
        </div>
        <div id="spFilters" hidden>
          <p class="sp-note" id="spHint"></p>
          <div id="spPhone">
            <div class="sp-field">
              <label for="spModel">الموديل</label>
              <input type="text" id="spModel" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="48" dir="auto" aria-describedby="spPrivacy">
              <button id="spCopy" type="button" disabled>نسخ</button>
            </div>
            <p id="spPrivacy" class="sp-note" role="status"></p>
            <div id="spNfc" hidden>
              <div id="spNfcTitle" class="sp-heading">موبايلك يدعم <bdi>NFC</bdi>؟</div>
              <div class="sp-switch" role="group" aria-labelledby="spNfcTitle">
                <button type="button" data-nfc="unknown">ما أعرف</button>
                <button type="button" data-nfc="yes">نعم</button>
                <button type="button" data-nfc="no">لا</button>
              </div>
            </div>
          </div>
          <div class="sp-field">
            <label for="spBudget">أقصى ميزانية</label>
            <input id="spBudget" type="text" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="بدون حد" dir="ltr" aria-describedby="spBudgetHint">
            <span>د.ع</span>
          </div>
          <p id="spBudgetHint" class="sp-note">لحسّاس واحد ويّا التوصيل، بدون إضافات. اتركها فارغة لعرض كل الأسعار.</p>
        </div>
      </div>
      <div id="spResults" hidden>
        <p id="spSummary" class="sp-heading" role="status"></p>
        <p id="spCheck" class="sp-note"></p>
        <div id="spCards"></div>
        <div id="spReader" hidden></div>
        <div class="sp-actions">
          <a id="spHelp" target="_blank" rel="noopener noreferrer">شلون أتأكد؟</a>
          <button type="button" id="spReset">ابدأ من جديد</button>
        </div>
      </div>`;
    at('spModel').addEventListener('input', syncCopy);
    at('spCopy').addEventListener('click', async () => {
      const input = at('spModel');
      const model = input.value.trim();
      if (!model) return;
      try {
        await navigator.clipboard.writeText(model);
        if (input.isConnected && input.value.trim() === model) at('spCopy').textContent = 'تم النسخ';
      } catch {
        if (!input.isConnected || input.value.trim() !== model) return;
        input.focus();
        input.select();
        at('spPrivacy').textContent = 'حدّدنا الموديل. اضغط عليه مطوّلاً واختَر نسخ.';
      }
    });
    at('spBudget').addEventListener('input', render);
    at('spReset').addEventListener('click', () => {
      device = rendered = '';
      mount();
      panel.querySelector('[data-device]').focus();
    });
  }
  function syncCopy() {
    at('spCopy').disabled = !at('spModel').value.trim();
    at('spCopy').textContent = 'نسخ';
    at('spPrivacy').textContent = 'اختياري. انسخ الموديل لتبحث عنه بدليل الشركة. ما نخزّنه.';
  }
  function choose(value) {
    if (device === value) return;
    device = value;
    nfc = 'unknown';
    radios('device', value);
    radios('nfc', nfc);
    at('spModel').value = '';
    syncCopy();
    at('spModel').placeholder = value === 'ios' ? 'iPhone 15' : 'Galaxy A55';
    at('spPhone').hidden = value === 'reader';
    at('spNfc').hidden = value !== 'android';
    at('spHint').textContent = deviceHints[value];
    at('spHelp').href = phoneGuide + ({ios:'#q-iphone',android:'#q-android',reader:'#q-reader'})[value];
    at('spFilters').hidden = at('spResults').hidden = false;
    render();
  }
  function budget() {
    const raw = at('spBudget').value.trim().replace(/[٠-٩۰-۹]/g,d => String(d.charCodeAt(0)&15));
    if (!raw) return Infinity;
    if (!/^(?:[0-9]{1,9}|[0-9]{1,3}(?:[,٬ ][0-9]{3}){1,2})$/.test(raw)) return NaN;
    return Number(raw.replace(/[,٬ ]/g,''));
  }
  function listed(id) {
    if (!catalogueVerified) return null;
    const p = PRODUCTS.find(x => x.id === id && !x.gift && !x.soon && !x.hideGrid);
    if (!p || (id !== readerId && !(available(id)>0))) return null;
    const price = unitPrice(p,1);
    if (!Number.isSafeInteger(price) || price <= 0) return null;
    const fee = shipFee(price);
    return {p,price,fee,total:price+fee};
  }
  function card({p,price,fee,total,title,label,guide}) {
    const row = document.createElement('article');
    row.className = 'sp-card';
    row.innerHTML = `<div class="sp-photo"></div>
      <div><h3>${title}</h3>
      <b>${fmt(total)} د.ع</b>
      <small>${fmt(price)} للقطعة · ${fee?'توصيل&nbsp;'+fmt(fee):'توصيل&nbsp;مجاني'}</small></div>
      <a href="${guide}" target="_blank" rel="noopener noreferrer">${label} ↗</a>
      <button type="button" data-details="${p.id}">شوف التفاصيل</button>`;
    row.querySelector('button').setAttribute('aria-label','شوف تفاصيل '+title);
    cartProductThumb(row.querySelector('.sp-photo'),p);
    return row;
  }
  let rendered = '';
  function render() {
    if (!device || panel.hidden) return;
    const max = budget();
    const noNfc = device === 'android' && nfc === 'no';
    const reader = device === 'reader';
    const wanted = models.filter(m => reader ? m.id==='libre3' : !noNfc || m.id==='dexcom7');
    const options = wanted.map(m => ({...m,...listed(m.id)})).filter(x => x.p).sort((a,b)=>a.total-b.total);
    const matches = options.filter(x => x.total<=max);
    const waiting = !catalogueVerified || wanted.some(m=>available(m.id)==null);
    const invalid = !(max>0);
    const key = JSON.stringify([device,nfc,waiting,invalid,options.length,matches.map(x=>[x.id,x.price,x.fee]),reader&&listed(readerId)?.price]);
    if (key === rendered) return;
    rendered = key;
    at('spBudget').setAttribute('aria-invalid',String(invalid));
    at('spSummary').textContent = invalid ? 'اكتب مبلغاً بالدينار، مثلاً ٧٥٠٠٠' :
      matches.length ? 'المتاح حسب الميزانية، ويّا التوصيل' :
      waiting ? 'ما تأكّدنا من السعر والتوفّر بعد.' :
      options.length ? 'ماكو خيار ضمن ميزانيتك. جرّب تغيّر المبلغ.' :
      'ماكو حسّاس متوفّر لهالاختيار حالياً.';
    at('spCheck').textContent = reader ? 'تأكّد من توافق القارئ والعلبة قبل الشراء.' :
      (noNfc ? 'استبعدنا ليبرا ٣ بلس لأن تفعيله بالموبايل يحتاج NFC. ' :
       device === 'android' && nfc === 'unknown' ? 'تأكّد من دعم NFC قبل اختيار ليبرا. ' : '')+
      'التوافق مو مؤكّد. طابق الموديل وإصدار النظام وتطبيق نسخة الحسّاس مع دليل الشركة.';
    at('spCards').replaceChildren(...matches.map(candidate => card(reader ?
       {...candidate,guide:phoneGuide+'#q-reader',label:'توافق القارئ'} : candidate)));
    const extra = reader && matches.length && listed(readerId);
    at('spReader').hidden = !extra;
    if (extra) {
      at('spReader').innerHTML = `القارئ السعودي وحده بـ${fmt(extra.price)} د.ع قبل التوصيل.
        <button type="button" data-details="${readerId}">شوف القارئ</button>`;
    }
  }
  function expand(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.querySelector('span').textContent = open ? 'إغلاق' : 'ساعدني أختار';
    device = rendered = '';
    if (open) {
      privateSensorVisit();
      mount();
      host.scrollIntoView({block:'start'});
    } else panel.replaceChildren();
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {device:value,nfc:choice,details:id} = button.dataset;
    if (value) choose(value);
    if (choice) { nfc=choice; radios('nfc', choice); render(); }
    if (id) {
      if (!listed(id)) { render(); return; }
      openModal(id);
    }
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { expand(false); toggle.focus(); }
  });
  toggle.addEventListener('click',()=>expand(panel.hidden));
  // The store hides this strip while searching, filtering or browsing favourites.
  new MutationObserver(() => {
    if (host.hidden && !panel.hidden) expand(false);
  }).observe(host,{attributes:true,attributeFilter:['hidden']});
  toggle.hidden = false;
  host.classList.add('has-picker');
  window.lcPicker = { stock(read) { available = read; render(); } };
})();
