// Uses the existing product notification buttons. A favourite is not consent.
// Keep private watches and the input number in memory only.
(() => {
  'use strict';
  const $id=id=>document.getElementById(id);
  const panel=$id('stockAlerts'),body=$id('stockBody'),title=$id('stockHeading');
  if(!panel?.showModal)return;
  const exit=$id('stockClose'),menu=$id('stockMenu'),inbox=$id('stockInbox'),note=$id('stockNote');
  const lang=()=>['en','ckb'].includes(window.lcLang)?window.lcLang:'ar';
  const t=(ar,en,ckb)=>lang()==='ar'?ar:lang()==='ckb'?ckb:en;
  const clean=s=>String(s||'').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,120);
  const valid=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,59}$/.test(id);
  const publicProduct=p=>valid(p?.id)&&p.visible!==false&&!p.hideGrid&&!p.gift;
  const find=sku=>PRODUCTS.find(p=>p.id===sku&&publicProduct(p));
  const label=p=>clean(window.lcText?.(p.name)||p.name);
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);if(cls)el.className=cls;
    if(text)el.textContent=text;return el;
  };
  const button=(cls,text,fn)=>{
    const el=node('button',cls,text);el.type='button';el.onclick=fn;return el;
  };
  const heading=()=>t('تنبيهات التوفّر','Stock alerts','ئاگادارکردنەوەی بەردەستبوون');
  const cancelLabel=()=>t('إلغاء التنبيه','Cancel alert','هەڵوەشاندنەوەی ئاگادارکردنەوە');
  const waiting=()=>t('بانتظار التوفّر','Waiting for stock','چاوەڕوانی بەردەستبوون');
  const ready=()=>t('متوفر الآن','In stock now','ئێستا بەردەستە');
  const terms=()=>t('رسالة واتساب واحدة إذا توفّر المنتج خلال ٣٠ يومًا، بعد مراجعة فريق المتجر. تقدر تلغي التنبيه بأي وقت.',
    'One WhatsApp message if the item returns within 30 days, after the store team reviews it. Cancel anytime.',
    'ئەگەر لە ماوەی ٣٠ ڕۆژدا بەردەست بوو، دوای پێداچوونەوەی تیمەکە یەک پەیامی واتساپت بۆ دێت. هەر کاتێک بتەوێت دەتوانیت هەڵیبوەشێنیتەوە.');
  const close=()=>panel.close();
  const setNote=msg=>{note.hidden=!msg;note.textContent=msg||'';};
  function replace(...nodes){
    body.replaceChildren(...nodes);body.scrollTop=0;setNote('');
  }
  function productRow(p,status,available){
    const row=node('div','sa-product'),description=node('div');
    if(p){
      const src=prodImgs(p)[0];
      if(src&&/^(?:\/?images\/products\/|https:\/\/fzddljgjdzbeeunvxopi\.supabase\.co\/storage\/v1\/object\/public\/product-images\/)/.test(src)){
        const image=node('img');image.alt='';image.referrerPolicy='no-referrer';image.onerror=()=>image.remove();image.src=src;
        row.append(image);
      }
    }
    description.append(node('b','',p?label(p):t('منتج خارج الكتالوج','Item no longer listed','کاڵای لابراو')));
    if(status)description.append(node('small',available?'sa-available':'',status));
    row.append(description);return row;
  }
  function openProduct(p){
    return button('sa-main',t('عرض المنتج','View product','کاڵاکە ببینە'),()=>{
      close();$id('mobileMenu')?.classList.remove('on');openModal(p.id);
    });
  }
  function waLink(p,on){
    const prefix=on?t('نبّهني مرة واحدة عند توفّر','Notify me once when available:','جارێک ئاگادارم بکەرەوە کاتێک بەردەست بوو:'):
      t('إلغاء تنبيه التوفّر','Cancel availability alert:','هەڵوەشاندنەوەی ئاگادارکردنەوەی بەردەستبوون:');
    // Match the canonical catalogue name even when the UI has a translation.
    const text=prefix+' '+clean(p.name)+'\nLCARE-STOCK '+(on?'ON':'OFF')+' '+lang()+' '+p.id;
    // Do not include campaign or reel references in an exact two-line command.
    const url=new URL(lcShopWhatsApp(''));url.searchParams.set('text',text);
    const link=node('a',on?'sa-main':'sa-link',on?t('طلب التنبيه عبر واتساب','Request via WhatsApp','داواکردن لە واتساپ'):
      t('إلغاء من نفس رقم واتساب','Cancel from the same WhatsApp number','بە هەمان ژمارەی واتساپ هەڵیبەوەشێنەوە'));
    link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.dataset.requestProduct='';
    return link;
  }
  function phone(value){
    const s=value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[\s()+-]/g,'').replace(/^(00964|964|0)?(?=7\d{9}$)/,'964');
    return /^9647\d{9}$/.test(s)&&s!=='9647748600445'?s:'';
  }
  let list=[],session='',linked=false,canNotify=false,revision=0,active=false,busy=false,expiry,lastCheck=0;
  function badge(){
    const available=list.filter(x=>x.available).length;
    const saved=document.querySelector('[data-saved][aria-pressed="true"]');
    menu.hidden=false;menu.textContent=heading()+(list.length?' ('+list.length+')':'');
    inbox.hidden=!list.length&&!saved;
    const title=available?t('رجع للمخزون','Back in stock','دیسان بەردەستە'):list.length?waiting():heading();
    const count=available||list.length;
    inbox.textContent=title+(count?' ('+count+')':'');
    inbox.classList.toggle('sa-ready',available>0);
  }
  function reset(){
    ++revision;session='';list=[];linked=canNotify=busy=false;clearTimeout(expiry);
    if(panel.open)panel.close();
    body.replaceChildren();setNote('');badge();
  }
  async function post(payload){
    const res=await fetch('/.netlify/functions/lcare-auth',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),referrerPolicy:'origin',
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error('Unavailable');return res.json();
  }
  function guest(p){
    const items=[productRow(p),node('p','',terms()),
      node('p','sa-help',t('أرسل الرسالة الجاهزة في واتساب حتى نسجّل طلبك. فتح المحادثة وحده ما يفعّل التنبيه.',
        'Send the prepared message in WhatsApp to register. Opening the chat alone does not activate the alert.',
        'بۆ تۆمارکردن، پەیامە ئامادەکە لە واتساپ بنێرە. تەنها کردنەوەی چات بەس نییە.'))];
    if(p.soon||p.outOfStock)items.push(waLink(p,true));
    else items.push(openProduct(p));
    items.push(waLink(p,false));replace(...items);
  }
  function showAvailable(p){
    replace(productRow(p,ready(),true),node('p','',t('راجع التوفّر قبل الطلب.','Check availability before ordering.','پێش داواکردن بەردەستبوونی بپشکنە.')),openProduct(p));
  }
  async function change(id,on,mobile){
    if(busy||!panel.open||!valid(id)||!session||!linked)return;
    const rev=revision;
    busy=true;body.inert=true;
    setNote(t('لحظة…','One moment…','تکایە چاوەڕێ بکە…'));
    try{
      const data=await post({op:on?'stock-watch':'stock-cancel',session,sku:id,...(on?{language:lang()}:{}),...(mobile?{mobile}:{})});
      if(revision!==rev||!panel.open)return;
      if(data.ok!==true||data.watching!==on){
        if(data.reason==='mobile'){canNotify=false;choose(id);setNote(checkMobile());return;}
        if(data.reason==='available'&&find(id)){showAvailable(find(id));return;}
        throw Error();
      }
      list=list.filter(x=>x.sku!==id);if(on)list.unshift({sku:id,available:false});
      badge();
      replace(productRow(find(id),on?waiting():''),node('p','sa-success',on?
        t('تم تفعيل التنبيه لمرة واحدة.','One-time alert is on.','ئاگادارکردنەوەی یەکجارە چالاک کرا.'):
        t('ألغينا التنبيه.','Alert cancelled.','ئاگادارکردنەوە هەڵوەشایەوە.')),
        button('sa-main',t('تم','Done','تەواو'),close),button('sa-link',heading(),manager));
    }catch{
      if(revision!==rev||!panel.open)return;
      setNote(t('تعذّر تأكيد طلبك. راجع التنبيهات قبل إعادة المحاولة.','Request not confirmed. Check your alerts before retrying.',
        'داواکارییەکەت پشتڕاست نەکرایەوە. پێش دووبارەکردنەوە ئاگادارکردنەوەکانت بپشکنە.'));
      const p=find(id);
      if(p&&!body.querySelector('a'))body.append(waLink(p,on));
    }finally{
      if(revision===rev){busy=false;body.inert=false;}
    }
  }
  const checkMobile=()=>t('تأكّد من رقم واتساب المربوط بحسابك.','Check the WhatsApp number linked to your account.',
    'ژمارەی واتساپی بەستراو بە هەژمارەکەت بپشکنە.');
  function choose(id){
    const p=find(id),watch=list.find(x=>x.sku===id);
    if(linked&&watch){
      replace(productRow(p,watch.available?ready():waiting(),watch.available),node('p','',terms()));
      if(watch.available&&p)body.append(openProduct(p));
      body.append(button('sa-alt',cancelLabel(),()=>change(id,false)),button('sa-link',t('رجوع','Back','گەڕانەوە'),manager));return;
    }
    if(!p){manager();return;}
    if(!linked){guest(p);return;}
    if(!p.soon&&!p.outOfStock){showAvailable(p);return;}
    replace(productRow(p),node('p','',terms()));
    let input;
    if(!canNotify){
      const label=node('label','sa-label',t('رقم واتساب المربوط بحسابك','Linked WhatsApp number','ژمارەی واتساپی بەستراو'));
      input=node('input');input.type='tel';input.inputMode='tel';input.dir='ltr';input.maxLength=24;
      input.autocomplete='off';input.placeholder='07XX XXX XXXX';label.append(input);body.append(label);
    }
    const consent=button('sa-main',t('أوافق، نبّهني مرة واحدة','Yes, notify me once','ڕازیم، جارێک ئاگادارم بکەرەوە'),()=>{
      const mobile=input?phone(input.value):'';
      if(input&&!mobile){setNote(checkMobile());input.focus();return;}
      if(input)input.value='';
      change(id,true,mobile);
    });
    body.append(consent,button('sa-link',t('ليس الآن','Not now','ئێستا نا'),close));
  }
  function manager(){
    replace();
    if(linked&&list.length){
      for(const watch of list){
        const p=find(watch.sku);
        const card=node('section','sa-row');
        card.append(productRow(p,watch.available?ready():waiting(),watch.available));
        if(watch.available&&p)card.append(openProduct(p));
        card.append(button('sa-link',t('إدارة التنبيه','Manage alert','بەڕێوەبردنی ئاگادارکردنەوە'),()=>choose(watch.sku)));
        body.append(card);
      }
      return;
    }
    body.append(node('p','',linked?
      t('ما عندك تنبيهات حاليًا. اختَر «نبّهني» على المنتج غير المتوفر.','No active alerts. Select Notify me on an unavailable item.',
        'ئاگادارکردنەوەی چالاک نییە. «ئاگادارم بکەرەوە» لەسەر کاڵای نەماو هەڵبژێرە.'):
      t('تقدر تطلب أو تلغي تنبيه من نفس رقم واتساب.','Request or cancel an alert from the same WhatsApp number.',
        'بە هەمان ژمارەی واتساپ دەتوانیت داوای ئاگادارکردنەوە بکەیت یان هەڵیبەوەشێنیتەوە.')));
    const select=node('select'),prompt=t('اختَر المنتج','Choose an item','کاڵا هەڵبژێرە');
    select.setAttribute('aria-label',prompt);select.append(new Option(prompt,''));
    for(const p of PRODUCTS.filter(p=>publicProduct(p)&&(!linked||p.soon||p.outOfStock)).sort((a,b)=>Number(!!b.soon)-Number(!!a.soon))){
      select.append(new Option(label(p),p.id));
    }
    if(select.options.length>1){select.onchange=()=>{if(select.value)load(select.value,true)};body.append(select);}
    body.append(button('sa-link',t('إغلاق','Close','داخستن'),close));
  }
  async function load(id,interactive=false){
    if(busy||(!interactive&&panel.open))return;
    const rev=++revision;
    clearTimeout(expiry);session='';linked=canNotify=false;
    if(interactive){
      title.textContent=heading();exit.setAttribute('aria-label',t('إغلاق','Close','داخستن'));
      replace(node('p','',t('لحظة…','One moment…','تکایە چاوەڕێ بکە…')));
      if(!panel.open)panel.showModal();
    }
    let failed=false;
    try{
      const now=Date.now(),s=await post({op:'resume'});
      if(rev!==revision)return;
      list=[];
      if(s?.ok&&s.active&&s.session&&Number.isInteger(s.expiresIn)&&s.expiresIn>0&&s.expiresIn<=7200){
        const until=now+s.expiresIn*1000;
        const result=await post({op:'stock-list',session:s.session,...(id&&interactive?{probe:true}:{})});
        if(rev!==revision)return;
        if(!result?.ok||!Array.isArray(result.items)||until<=Date.now())throw Error();
        linked=result.linked===true;canNotify=linked&&result.canNotify===true;
        session=interactive&&linked?s.session:'';
        list=linked?result.items.filter(x=>x&&valid(x.sku)&&typeof x.available==='boolean'):[];
        expiry=setTimeout(reset,until-Date.now());
      }
      lastCheck=Date.now();
    }catch{if(rev!==revision)return;list=[];failed=true;}
    badge();
    if(!interactive||!panel.open)return;
    if(id)choose(id);else manager();
    if(failed)setNote(t('تعذّر جلب تنبيهات الحساب. واتساب متاح.','Could not load account alerts. WhatsApp is still available.',
      'ئاگادارکردنەوەکانی هەژمار نەهاتن. واتساپ بەردەستە.'));
  }
  window.notifyMe=sku=>{if(find(sku))load(sku,true)};
  menu.onclick=inbox.onclick=()=>load('',true);
  exit.onclick=close;
  panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
  panel.addEventListener('close',()=>{
    if(panel.open)return;
    ++revision;busy=false;body.inert=false;session='';body.replaceChildren();setNote('');
    if(active)load('');
  });
  document.addEventListener('lc-stock-member',e=>{
    const wasMember=active||!!session;
    active=e.detail===true;
    if(!active&&wasMember)reset();else if(active&&!panel.open)load('');
  });
  window.addEventListener('popstate',()=>{if(panel.open)close()});
  document.addEventListener('lc-language',badge);
  const sync=()=>{if(active&&!document.hidden&&!panel.open&&Date.now()-lastCheck>30000)load('')};
  document.addEventListener('visibilitychange',sync);
  setInterval(sync,120000);
  window.addEventListener('pagehide',()=>{active=false;reset()});
  const favorites=new MutationObserver(badge);
  document.querySelectorAll('[data-saved]').forEach(el=>favorites.observe(el,{attributes:true,attributeFilter:['aria-pressed']}));
  badge();
})();
