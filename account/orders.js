// Only saved orders from the current sign-in. Never place a receipt, phone,
// tracking number or customer identifier in page markup, links or storage.
(() => {
  'use strict';
  window.lcWords?.([
    ['متابعة الطلبات','Track orders','بەدواداچوونی داواکارییەکان'],
    ['تابع طلبك','Track your order','داواکارییەکەت بەدوادا بچۆ'],
    ['تحديث','Refresh','نوێکردنەوە'],
    ['نحدّث الطلبات…','Refreshing orders…','داواکارییەکان نوێ دەکەینەوە…'],
    ['تم تحديث الطلبات.','Orders refreshed.','داواکارییەکان نوێ کرانەوە.'],
    ['تعذّر التحديث. جرّب مرة ثانية.','Couldn’t refresh. Try again.','نوێ نەکرایەوە. دووبارە هەوڵ بدە.'],
    ['وصلنا طلبك','Order received','داواکارییەکەت گەیشت'],
    ['الطلب','Order','داواکاری'],
    ['الوسيط','Al Waseet','ئەلوەسیت'],
    ['بتوقيت بغداد','Baghdad time','بە کاتی بەغدا'],
    ['سُجّلت الشحنة','Shipment registered','بارەکە تۆمار کرا'],
    ['استلم المندوب الشحنة','Collected by courier','گەیەنەر بارەکەی وەرگرت'],
    ['في مركز الفرز','At the sorting centre','لە ناوەندی پۆلێنکردن'],
    ['بالطريق إلك','Out for delivery','لە ڕێگادایە بۆ لات'],
    ['الوسيط أكّد التوصيل','Delivery reported by Al Waseet','ئەلوەسیت گەیاندنی پشتڕاست کردەوە'],
    ['التوصيل يحتاج متابعة','Delivery needs attention','گەیاندن بەدواداچوونی دەوێت'],
    ['الشحنة راجعة للمتجر','Returning to store','بارەکە دەگەڕێتەوە بۆ فرۆشگا'],
    ['رجعت الشحنة للمتجر','Returned to store','بارەکە گەڕایەوە بۆ فرۆشگا'],
    ['تظهر مراحل الشحن لما يوصلنا تحديث من شركة التوصيل.','Shipping updates will appear when the courier reports them.','کاتێک کۆمپانیای گەیاندن زانیاری بنێرێت، لێرە دەردەکەوێت.'],
    ['يتفعّل التقييم بعد تأكيد الاستلام بالمتجر.','Rating opens when the store confirms receipt.','هەڵسەنگاندن دوای پشتڕاستکردنەوەی وەرگرتن لەلایەن فرۆشگاوە دەکرێتەوە.'],
    ['قيّم مشترياتك','Rate your purchases','کڕینەکانت هەڵبسەنگێنە'],
    ['شلون كانت تجربتك؟','How was your experience?','ئەزموونەکەت چۆن بوو؟'],
    ['تذكير الخصم على واتساب','WhatsApp reward reminder','بیرخستنەوەی داشکاندن لە واتساپ'],
    ['رسالة واحدة على رقمك المربوط عند استحقاق خصم ٥٬٠٠٠ د.ع مقابل ٥٠٠ نقطة، بعد مراجعة المتجر. ينتهي الطلب بعد ٩٠ يومًا أو عند الإرسال. تقدر تلغيه قبل الإرسال.','One WhatsApp message to your linked number when you qualify for IQD 5,000 off with 500 points, after store approval. It expires after 90 days or once sent. You can cancel before sending.','کاتێک بە ٥٠٠ خاڵ شایستەی داشکاندنی ٥٬٠٠٠ دینار دەبیت، دوای پەسەندکردنی فرۆشگا یەک پەیام بۆ ژمارە بەستراوەکەت دەنێرین. داواکاری دوای ٩٠ ڕۆژ یان بە ناردنی پەیام کۆتایی دێت. پێش ناردن دەتوانیت هەڵیبەشێنیتەوە.'],
    ['فعّل تذكيرًا واحدًا','Enable one reminder','یەک بیرخستنەوە چالاک بکە'],
    ['إلغاء التذكير','Cancel reminder','بیرخستنەوە هەڵبوەشێنەوە'],
    ['التذكير مفعّل.','Reminder on.','بیرخستنەوە چالاکە.'],
    ['التذكير متوقف.','Reminder off.','بیرخستنەوە ناچالاکە.'],
    ['يتفعّل بعد أول بيع عادي برقمك المربوط.','Available after your first regular purchase with your linked number.','دوای یەکەم کڕینی ئاسایی بە ژمارە بەستراوەکەت بەردەست دەبێت.'],
    ['تحقّق من حالة التذكير','Check reminder status','دۆخی بیرخستنەوە بپشکنە'],
    ['تعذّر تأكيد حالة التذكير.','Couldn’t verify the reminder status.','دۆخی بیرخستنەوە پشتڕاست نەکرایەوە.']
  ]);
  const el=(tag,cls,text)=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text)e.textContent=text;
    return e;
  };
  const action=(cls,label)=>{
    const b=el('button',cls,label);b.type='button';return b;
  };
  const paths={
    box:'m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
    next:'m15 6-6 6 6 6',
    down:'m6 9 6 6 6-6',
    star:'m12 2 3 6.4 7 .9-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-.9Z',
    bell:'M4 17c4-5-1-12 8-13 9 1 4 8 8 13ZM10 21h4M12 2v2'
  };
  function icon(name){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[name]);svg.append(path);return svg;
  }
  // Read on expansion. A timeout never triggers an automatic write or retry.
  function rewardAlert(perks,update){
    const panel=el('details','reward-notice'),title=el('summary',''),report=el('small','');
    title.append(icon('bell'),el('span','','تذكير الخصم على واتساب'),icon('down'));
    report.setAttribute('role','status');
    const button=action('soft','');
    button.hidden=true;
    panel.append(title,el('p','','رسالة واحدة على رقمك المربوط عند استحقاق خصم ٥٬٠٠٠ د.ع مقابل ٥٠٠ نقطة، بعد مراجعة المتجر. ينتهي الطلب بعد ٩٠ يومًا أو عند الإرسال. تقدر تلغيه قبل الإرسال.'),report,button);
    perks.append(panel);
    let pending=false;
    async function check(desired){
      if(pending||!panel.isConnected)return;
      pending=true;button.disabled=true;report.textContent='لحظة من فضلك…';
      const result=await update(desired);
      if(!panel.isConnected)return;
      pending=false;button.disabled=false;
      if(result?.ok===true&&typeof result.enabled==='boolean'){
        const on=result.enabled;
        report.textContent=on?'التذكير مفعّل.':'التذكير متوقف.';
        button.textContent=on?'إلغاء التذكير':'فعّل تذكيرًا واحدًا';
        button.onclick=()=>check(!on);
      }else{
        report.textContent=desired===true&&result?.reason==='mobile'?'يتفعّل بعد أول بيع عادي برقمك المربوط.':'تعذّر تأكيد حالة التذكير.';
        button.textContent='تحقّق من حالة التذكير';
        button.onclick=()=>check();
      }
      button.hidden=false;
    }
    panel.ontoggle=()=>{if(panel.open)check();};
  }
  function dates(){
    const locale=window.lcLang==='en'?'en-GB':window.lcLang==='ckb'?'ckb-IQ':'ar-IQ';
    const settings={timeZone:'Asia/Baghdad',day:'numeric',month:'short',year:'numeric'};
    const date=new Intl.DateTimeFormat(locale,settings);
    const stamp=new Intl.DateTimeFormat(locale,{...settings,hour:'2-digit',minute:'2-digit'});
    document.querySelectorAll('#history time').forEach(t=>{
      t.textContent=(t.classList.contains('ship-date')?stamp:date).format(new Date(t.dateTime));
    });
  }
  function time(value,cls){
    if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return el('span','','الطلب');
    const t=el('time',cls);
    t.translate=false;t.dateTime=new Date(value).toISOString();return t;
  }
  document.addEventListener('lc-language',dates);
  const stages=new Map([
    ['registered','سُجّلت الشحنة'],['picked_up','استلم المندوب الشحنة'],['sorting','في مركز الفرز'],
    ['out_for_delivery','بالطريق إلك'],['delivered','الوسيط أكّد التوصيل'],
    ['issue','التوصيل يحتاج متابعة'],['returning','الشحنة راجعة للمتجر'],['returned','رجعت الشحنة للمتجر']
  ]);
  function history(root,shortcut,refresh,updated){
    const heading=el('div','order-tools'),refreshButton=action('',''),note=el('p','order-note');
    refreshButton.append(icon('refresh'),el('span','','تحديث'));
    heading.append(el('h2','','متابعة الطلبات'),refreshButton);
    note.setAttribute('role','status');
    root.append(heading,note);
    if(updated){
      note.textContent='تم تحديث الطلبات.';
      refreshButton.focus({preventScroll:true});
    }
    refreshButton.onclick=async()=>{
      refreshButton.disabled=true;note.textContent='نحدّث الطلبات…';
      await refresh(refreshButton);
      if(refreshButton.isConnected){
        refreshButton.disabled=false;note.textContent='تعذّر التحديث. جرّب مرة ثانية.';
      }
    };
    let current=false,review=false;
    queueMicrotask(dates);
    function jump(label,kind,target){
      const b=action('','');
      b.append(icon(kind),el('span','',label),icon('next'));
      b.onclick=()=>{
        if(!target.isConnected)return;
        if(kind==='box')target.open=true;
        const card=target.closest('article');
        card.scrollIntoView({block:'start'});
        if(kind==='box')target.querySelector('summary').focus({preventScroll:true});
        else {
          const next=Array.from(card.querySelectorAll('.stars')).find(group=>!group.querySelector('.on'));
          next?.querySelector('button')?.focus();
        }
      };
      shortcut.append(b);
    }
    return (card,order,state,received)=>{
      const confirmed=order.status==='bought',closed=order.status==='nobuy',s=order.shipment;
      const shipped=!closed&&s?.carrier==='alwaseet'&&stages.has(s.status);
      const label=received?'تم الاستلام':shipped?stages.get(s.status):state;
      const warning=closed||shipped&&['issue','returning','returned'].includes(s.status);
      const head=el('h2','order-date');head.append(time(order.date));
      const track=el('details','order-tracker'+(warning&&!received?' order-issue':''));
      const top=el('summary','');
      top.append(icon('box'),el('span','',label),icon('down'));
      const steps=el('ol','order-events');
      // No artificial milestones or delivery dates from order creation time.
      steps.append(el('li','','وصلنا طلبك'));
      if(confirmed||closed||!shipped)steps.append(el('li','',state));
      if(shipped&&(!received||s.status==='delivered')){
        const step=el('li','');
        step.append(el('small','','الوسيط'),el('span','',stages.get(s.status)));
        if(typeof s.updated_at==='string'&&/T.*(Z|[+-]\d\d:\d\d)$/.test(s.updated_at)&&Number.isFinite(Date.parse(s.updated_at))){
          step.append(time(s.updated_at,'ship-date'),el('small','','بتوقيت بغداد'));
        }
        steps.append(step);
      }
      if(received)steps.append(el('li','','تم الاستلام'));
      steps.lastElementChild.setAttribute('aria-current','step');
      track.append(top,steps);
      if(confirmed&&!received&&!shipped)track.append(el('p','','تظهر مراحل الشحن لما يوصلنا تحديث من شركة التوصيل.'));
      if(!received&&shipped&&s.status==='delivered')track.append(el('p','','يتفعّل التقييم بعد تأكيد الاستلام بالمتجر.'));
      card.append(head,track);
      if(!current&&!received&&!closed&&!(shipped&&s.status==='returned')){
        jump('تابع طلبك','box',track);current=true;
      }
      if(received&&order.items.some(i=>!i.rating)){
        const call=el('p','order-review','شلون كانت تجربتك؟');
        card.append(call);
        if(!review){jump('قيّم مشترياتك','star',card);review=true;}
      }
    };
  }
  window.LcareOrders={history,rewardAlert};
})();
