// Private UI only. The account controls authentication and calendar creation.
(() => {
  'use strict';
  const products=new Map([
    ['libre3',['FreeStyle Libre 3 Plus','libre3']],
    ['dexcom7',['SIBIONICS GS1 · EU','sibionics-gs1']]
  ]);
  const day=86400000;
  const icons={
    refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
    calendar:'M7 3v4m10-4v4M4 10h16M6 5h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V7q0-2 2-2M9 15h6m-3-3v6',
    bag:'M4 7h16l1 12q0 2-2 2H5q-2 0-2-2L4 7Zm4 1V6a4 4 0 0 1 8 0v2m-7 4a3 3 0 0 0 6 0',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
    chevron:'m6 9 6 6 6-6',
    arrow:'m15 6-6 6 6 6',
    edit:'m15 5 4 4M4 20l5-1L21 7a1 1 0 0 0 0-2l-2-2a1.5 1.5 0 0 0-2 0L5 15l-1 5Z',
    check:'m5 12 4 4L19 6'
  };
  function node(tag,cls,text){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text)e.textContent=text;
    return e;
  }
  function svg(tag,attrs){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
    return el;
  }
  function icon(name){
    const el=svg('svg',{width:20,height:20,viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'});
    el.append(svg('path',{d:icons[name]}));
    return el;
  }
  function button(cls,label,run,symbol){
    const el=node('button',cls);
    el.type='button';el.onclick=run;
    if(symbol)el.append(icon(symbol));
    el.append(node('span','',label));
    return el;
  }
  function thumb(item){
    const image=node('img');
    image.alt='';image.decoding='async';image.width=image.height=84;
    image.src='/images/products/'+products.get(item.sku)[1]+'.webp';
    image.onerror=()=>image.replaceWith(icon('clock'));
    return image;
  }
  function product(item){
    const name=node('bdi','ls-name',products.get(item.sku)[0]);
    name.dir='ltr';name.lang='en';return name;
  }
  function dial(item,now){
    const el=node('div','ls-dial');
    const remaining=Math.max(0,Math.min(1,(item.end-now)/(item.end-item.start)));
    const ring=svg('svg',{viewBox:'0 0 100 100',fill:'none','aria-hidden':'true'});
    const base={cx:50,cy:50,r:46,pathLength:100,'stroke-width':4};
    ring.append(svg('circle',{...base,'class':'ls-path'}));
    if(remaining>0){
      ring.append(svg('circle',{...base,transform:'rotate(-90 50 50)',stroke:'currentColor','stroke-dasharray':'100 100','stroke-dashoffset':100-remaining*100,'stroke-linecap':'round'}));
      const a=remaining*2*Math.PI;
      ring.append(svg('circle',{cx:50+46*Math.sin(a),cy:50-46*Math.cos(a),r:3.5,fill:'currentColor',stroke:'var(--page)','stroke-width':1.6}));
    }
    el.append(ring,thumb(item));return el;
  }
  function render(container,options){
    const {language,mode,items,compact,paired,onReorder,onCalendar,onManual,onRefresh,onOpen,onSignIn,onLink}=options;
    const lang=['ar','ckb','en'].includes(language)?language:'ar';
    const t=(ar,en,ku)=>lang==='en'?en:lang==='ckb'?ku:ar;
    // Some mobile browsers do not ship the Sorani Intl locale.
    const locale=lang==='en'?'en-GB':'ar-IQ-u-nu-arab';
    const root=node('div','lc-sensors');
    root.setAttribute('translate','no');root.dir=lang==='en'?'ltr':'rtl';root.lang=lang;
    const now=Date.now();
    const list=mode==='ready'&&Array.isArray(items)?items.filter(x=>x&&products.has(x.sku)&&
      Number.isSafeInteger(x.start)&&Number.isSafeInteger(x.end)&&x.start>0&&x.end>x.start&&x.end<8640000000000000
    ).sort((a,b)=>a.start-b.start):[];
    container.replaceChildren();
    if(compact&&(!list.length||!onOpen))return;
    const label=t('موعد انتهاء الحسّاس المتوقع','Estimated sensor end','کۆتایی خەمڵێنراوی سێنسەر');
    const refresh=t('تحديث المواعيد','Refresh schedule','نوێکردنەوەی کاتەکان');
    const manual=t('أختار موعد بنفسي','Choose a date myself','خۆم کات هەڵدەبژێرم');
    const actions=node('div','ls-tools');
    if(onManual)actions.append(button('ls-manual',manual,onManual,'edit'));
    if(!list.length){
      const box=node('div','ls-panel ls-empty');
      const heading=node('h2');
      heading.append(icon('clock'));
      let title,content,action;
      if(mode==='loading'){
        title=t('نحدّث مواعيدك…','Updating your schedule…','کاتەکانت نوێ دەکرێنەوە…');
        box.setAttribute('role','status');
      }else if(mode==='signed-out'){
        title=t('موعدك من مشترياتك','Your purchases, on a timeline','کاتی سێنسەر لەسەر بنەمای کڕینەکانت');
        content=t('سجّل دخولك حتى تشوف الموعد المتوقع للحسّاسات المرتبطة بحسابك. وتگدر تضيف تذكير يدوي بدون حساب.','Sign in for estimates from linked sensor purchases, or set a reminder without an account.','بچۆ ژوورەوە بۆ بینینی کاتی خەمڵێنراوی سێنسەرە بەستراوەکانت، یان بەبێ هەژمار بیرهێنانەوە دابنێ.');
        if(onSignIn)action=button('ls-primary',t('تسجيل الدخول','Sign in','چوونەژوورەوە'),onSignIn);
      }else if(mode!=='ready'){
        title=t('تعذّر تحديث المواعيد','Couldn’t refresh your schedule','نوێکردنەوەی کاتەکان سەرکەوتوو نەبوو');
        content=t('جرّب مرّة ثانية أو اختَر موعدك يدويًا.','Try again or set a reminder manually.','دووبارە هەوڵ بدە یان خۆت کات هەڵبژێرە.');
        if(onRefresh)action=button('ls-secondary',refresh,onRefresh,'refresh');
      }else{
        title=t('بعد ما عندك موعد محسوب','No estimate yet','هێشتا کاتێک خەمڵێنراو نییە');
        content=t('يظهر الموعد بعد تأكيد شراء ليبرا ٣ بلس أو سيبايونكس GS1 الأوروبي وربطه بحسابك.','An estimate appears after a confirmed Libre 3 Plus or SIBIONICS GS1 EU purchase is linked to your account.','کاتەکە دوای پشتڕاستکردنەوەی کڕینی Libre 3 Plus یان SIBIONICS GS1 ئەورووپی و بەستنەوەی بە هەژمارەکەت دەردەکەوێت.');
        if(!paired&&onLink)action=button('ls-primary',t('اربط مشتريات واتساب','Link WhatsApp purchases','کڕینەکانی واتساپ ببەستەوە'),onLink);
        if(onRefresh)actions.append(button('ls-update',refresh,onRefresh,'refresh'));
      }
      heading.append(title);box.append(heading);
      if(content)box.append(node('p','',content));
      if(action)box.append(action);
      root.append(box,actions);container.append(root);return;
    }
    const fmt=new Intl.DateTimeFormat(locale,{timeZone:'Asia/Baghdad',day:'numeric',month:'long',year:'numeric'});
    const hm=new Intl.DateTimeFormat(locale,{timeZone:'Asia/Baghdad',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const num=new Intl.NumberFormat(locale,{useGrouping:false}).format;
    const months=['کانوونی دووەم','شوبات','ئازار','نیسان','ئایار','حوزەیران','تەمووز','ئاب','ئەیلوول','تشرینی یەکەم','تشرینی دووەم','کانونی یەکەم'];
    const numeric=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baghdad',day:'numeric',month:'numeric',year:'numeric'});
    function date(ms){
      let value=fmt.format(ms);
      if(lang==='ckb'){
        const parts=Object.fromEntries(numeric.formatToParts(ms).map(v=>[v.type,v.value]));
        value=num(parts.day)+'ی '+months[Number(parts.month)-1]+'ی '+num(parts.year);
      }
      const el=node('time','',value);el.dateTime=new Date(ms).toISOString();return el;
    }
    const first=list.findIndex(x=>x.end>now);
    const main=first<0?list.length-1:first;
    const status=item=>{
      if(item.end<=now)return t('انقضى الموعد المتوقع','Estimated date passed','کاتی خەمڵێنراو تێپەڕیوە');
      if(item.start>now)return t('استخدام لاحق','Upcoming','دواتر');
      const left=(item.end-now)/day;
      if(left<1)return t('باقي أقل من يوم تقريبًا','Under a day left, approx.','نزیکەی کەمتر لە ڕۆژێک ماوە');
      const n=Math.round(left);
      return t(n===1?'باقي يوم تقريبًا':n===2?'باقي يومين تقريبًا':'باقي '+num(n)+(n<11?' أيام':' يوم')+' تقريبًا',
        'About '+num(n)+(n===1?' day':' days')+' left','نزیکەی '+num(n)+' ڕۆژ ماوە');
    };
    if(compact){
      const item=list[main],summary=node('button','ls-summary');
      summary.type='button';summary.onclick=onOpen;
      const text=node('span');
      text.append(node('small','',label),date(item.end),node('span','ls-caption',status(item)));
      summary.append(thumb(item),text,icon('arrow'));root.append(summary);container.append(root);return;
    }
    const box=node('article','ls-panel'),face=node('div','ls-face'),schedule=node('details','ls-plan');
    let selected=main;
    const rows=new Map();
    function select(index,focus=false){
      if(focus&&index!==selected)options.onSelect?.();
      const item=list[index],past=item.end<=now;
      selected=index;
      const top=node('div','ls-top'),heading=node('h2','',status(item));
      heading.tabIndex=-1;top.append(heading);
      if(onRefresh){
        const update=button('ls-icon',refresh,onRefresh,'refresh');
        update.title=refresh;top.append(update);
      }
      const info=node('div','ls-info'),details=node('div','ls-copy');
      details.append(product(item),node('span','ls-label',label),date(item.end));
      if(item.personal||(item.basis==='activation'&&item.index===1)){
        details.append(node('span','ls-zone',hm.format(item.end)+t(' بتوقيت بغداد',' Baghdad time',' بە کاتی بەغدا')));
      }
      info.append(dial(item,now),details);
      const strip=node('div','ls-source');
      const origin=item.personal?t('سجّلت التركيب','You logged activation','کاتی دانانت تۆمار کرد'):
        item.index>1||item.basis==='continuation'?t('بداية متوقعة','Estimated start','دەستپێکی خەمڵێنراو'):
        item.basis==='activation'?t('تاريخ التركيب','Activation','کاتی دانان'):
        item.basis==='delivery'?t('حسب الاستلام','From delivery','لە ڕۆژی وەرگرتنەوە'):
        t('حسب الشراء','From purchase','لە ڕۆژی کڕینەوە');
      const from=node('span');from.append(origin+' · ',date(item.start));strip.append(from);
      if(item.quantity>1&&item.index){
        const unit=item.people>1?t('الفترة ','Period ','ماوەی '):t('الحسّاس ','Sensor ','سێنسەری ');
        strip.append(node('span','ls-batch',unit+num(item.index)+t(' من ',' of ',' لە ')+num(item.quantity)));
      }
      const buttons=node('div','ls-actions');
      if(!past&&onCalendar)buttons.append(button('ls-primary',t('حضّر تذكيرًا','Set reminder','بیرهێنانەوە'),()=>onCalendar(item.end),'calendar'));
      if(onReorder)buttons.append(button(past?'ls-primary':'ls-secondary',t('اطلبه مجددًا','Order again','دووبارە داوا بکە'),()=>onReorder(item.sku),'bag'));
      face.replaceChildren(top,info,strip);
      if(options.onActivation&&/^[a-f0-9]{64}$/.test(item.token||'')){
        const undo=item.personal===true;
        const label=undo?t('تراجع عن تسجيل التركيب','Undo activation','گەڕانەوە لە تۆمارکردن'):
          t('ركّبت الحسّاس اليوم','I started this sensor today','ئەمڕۆ سێنسەرەکەم دانا');
        const action=button('ls-today',label,async()=>{
          action.disabled=true;action.setAttribute('aria-busy','true');
          action.querySelector('span').textContent=t('نحدّث الموعد…','Saving…','نوێ دەکرێتەوە…');
          const saved=await options.onActivation(item.token,undo);
          if(!action.isConnected||saved)return;
          action.disabled=false;action.removeAttribute('aria-busy');
          action.querySelector('span').textContent=label;
          hint.textContent=t('ما تمّ الحفظ. حدّث المواعيد وجرّب مرة ثانية.','Could not save. Refresh your schedule and try again.','پاشەکەوت نەکرا. کاتەکان نوێ بکەرەوە و دووبارە هەوڵ بدەرەوە.');
        },undo?'refresh':'check');
        const hint=node('small','ls-today-hint',undo?
          t('حدّثنا التقدير من وقت تسجيلك.','Estimate updated from your tap.','خەمڵاندنەکە بەپێی کاتی تۆمارکردن نوێ کرایەوە.'):
          t('نحسب من هسّه بحسابك فقط. تقدر تتراجع.','Estimate from now in your account only. You can undo.','لە ئێستاوە تەنها لە هەژمارەکەت دەژمێرین. دەتوانیت هەڵیبەشێنیتەوە.'));
        hint.setAttribute('role','status');
        face.append(action,hint);
      }
      face.append(buttons);
      if(options.onBundles)face.append(button('ls-bundle-link',t('قارن باقات هذا الحسّاس','Compare packs for this sensor','پاکێجەکانی ئەم سێنسەرە بەراورد بکە'),()=>options.onBundles(item.sku),'arrow'));
      if(index!==main)face.append(button('ls-back',t('رجوع لأقرب موعد','Back to nearest date','گەڕانەوە بۆ نزیکترین کات'),()=>select(main,true),'clock'));
      rows.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      if(focus){
        schedule.open=false;heading.focus({preventScroll:true});box.scrollIntoView({block:'nearest'});
      }
    }
    box.append(face);
    if(list.length>1){
      const summary=node('summary'),caption=node('span'),last=list.reduce((a,b)=>a.end>b.end?a:b);
      const total=node('small');total.append(t('آخر موعد متوقع','Last estimated end','دوا کاتی خەمڵێنراو')+' · ',date(last.end));
      caption.append(node('strong','',t('جدول المواعيد','Sensor timeline','خشتەی کاتەکان')+' ('+num(list.length)+')'),total);
      summary.append(caption,icon('chevron'));
      const options=node('div','ls-list');
      // Keep a long sequence of refills from creating a large hidden DOM.
      const size=12,pages=Math.ceil(list.length/size),paging=node('div','ls-pagination');
      function draw(page,focus=false){
        rows.clear();options.replaceChildren();paging.replaceChildren();
        const from=page*size;
        for(let i=from;i<Math.min(list.length,from+size);i++){
          const item=list[i],row=node('button','ls-row'),info=node('span');
          row.type='button';row.onclick=()=>select(i,true);
          row.setAttribute('aria-pressed',String(i===selected));
          const interval=node('small');interval.append(date(item.start),' – ',date(item.end));
          info.append(product(item),interval);row.append(info,icon('check'));
          options.append(row);rows.set(i,row);
        }
        if(pages>1){
          const prev=button('',t('السابق','Previous','پێشوو'),()=>draw(page-1,true));
          const next=button('',t('التالي','Next','دواتر'),()=>draw(page+1,true));
          prev.disabled=page===0;next.disabled=page===pages-1;
          paging.append(prev,node('bdi','',num(page+1)+' / '+num(pages)),next);
        }
        options.scrollTop=rows.get(selected)?.offsetTop||0;
        if(focus)rows.get(from).focus();
      }
      schedule.ontoggle=()=>{
        if(schedule.open)draw(Math.floor(selected/size));
      };
      schedule.append(summary,options,paging);box.append(schedule);
    }
    select(main);
    let note=t('الموعد تقديري. اعتمد على تطبيق الحسّاس لمعرفة وقت الانتهاء الفعلي.','This is an estimate. Check the sensor app for the actual end time.','کاتەکە خەمڵێنراوە. کاتی ڕاستەقینەی کۆتایی لە ئەپی سێنسەر ببینە.');
    if(list.length>1)note=t('نحسب فترات الاستخدام بالتتابع. ','We count consecutive wear periods. ','ماوەکانی بەکارهێنان یەک لەدوای یەک هەژمار دەکەین. ')+note;
    root.append(box,node('p','ls-note',note),actions);container.append(root);
  }
  window.LcareSensors={render};
})();
