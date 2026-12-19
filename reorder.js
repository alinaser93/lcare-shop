// WhatsApp handoff. Fragments are untrusted lists of public products only.
// Never accept a price, an order identifier or a customer field from a link.
(() => {
  'use strict';
  // The shopper can arrive through WhatsApp before translation packs are ready.
  // Use the selected language for the loading state, too.
  let initial=window.lcInitialLanguage;
  const lang=()=>initial||window.lcLang;
  const t=(ar,en,ckb)=>lang()==='en'?en:lang()==='ckb'?ckb:ar;
  const count=n=>lang()==='en'?String(n):arq(n);
  document.addEventListener('lc-language',()=>{initial=null});
  const money=n=>t(fmt(n)+' د.ع','IQD '+fmt(n),fmt(n)+' دینار');
  const validPrice=n=>Number.isSafeInteger(n)&&n>0;
  function parse(raw){
    if(raw.length>767)return;
    const parts=raw.split(','),items=new Map();
    if(parts.length>12)return;
    for(const part of parts){
      const m=/^([a-z0-9][a-z0-9_-]{0,59}):([1-9]\d?)$/.exec(part);
      if(!m||items.has(m[1]))return;
      items.set(m[1],Number(m[2]));
    }
    return Array.from(items,([id,qty])=>({id,qty}));
  }
  function node(tag,cls,copy){
    const el=document.createElement(tag);
    el.className=cls;
    if(copy)el.textContent=copy;
    return el;
  }
  function button(cls,label,onClick){
    const b=node('button',cls,label);
    b.type='button';b.onclick=onClick;
    return b;
  }
  function quote(items){
    // A repeat link describes target quantities. Reopening it never stacks
    // another copy of a product the shopper has already put in the basket.
    const blocked=cart.length>0&&(!validOrderItems()||cart.some(i=>
      isShopSensor(i.id)&&!(window.lcReorderStock?.available(i.id)>=i.qty)));
    let subtotal=cartSub();
    const rows=items.map(({id,qty})=>{
      const p=PRODUCTS.find(x=>x.id===id);
      if(!p||p.hideGrid||p.gift||p.giftWith||p.bundle||!validPrice(p.price)||
        /(?:^|-)(?:combo|trial|addon|gift|bundle|plan)(?:-|$)/.test(id))return {id,qty,reason:'missing'};
      const current=itemQty(id);
      const row={id,qty,p,current};
      const stock=isShopSensor(id)?window.lcReorderStock?.available(id):null;
      if(isShopSensor(id)&&(!Number.isSafeInteger(stock)||submitOrder===submitBeforeStockGuard))
        return {...row,reason:'unknown'};
      if(stock===0||p.soon||p.outOfStock)return {...row,reason:'sold'};
      const cap=isSaudiLibreReader(id)?6:isClearPatch(id)?current+clearPatchRemaining():stock??qty;
      const finalQty=Math.max(current,Math.min(cap,qty));
      const price=unitPrice(p,finalQty);
      if(!validPrice(price)||!validPrice(price*finalQty))return {...row,reason:'missing'};
      const add=finalQty-current;
      subtotal+=price*finalQty-unitPrice(p,current)*current;
      return {...row,price,add,finalQty,reason:finalQty<qty?'limited':''};
    });
    const changes=rows.filter(r=>r.add>0);
    const key=JSON.stringify([blocked,subtotal,cart.map(i=>[i.id,i.qty]),rows.map(r=>[r.id,r.reason,r.add,r.price])]);
    return {rows,changes,subtotal,key,blocked};
  }
  function open(items){
    const sheet=node('dialog','reorder');
    if(!sheet.showModal)return;
    sheet.id='reorder';sheet.setAttribute('translate','no');
    sheet.setAttribute('aria-labelledby','reorderTitle');
    const header=node('div','ro-head');
    const title=node('h2','');
    title.id='reorderTitle';
    const close=button('ro-close','×',()=>sheet.close());
    function localize(){
      sheet.dir=lang()==='en'?'ltr':'rtl';
      sheet.lang=lang()||'ar';
      title.textContent=t('اطلبها مجددًا','Order again','دووبارە داوا بکە');
      close.setAttribute('aria-label',t('إغلاق','Close','داخستن'));
      // Language packs can arrive after the public catalogue and stock.
      if(!items)return invalidLink();
      if(body.querySelector('.ro-row')&&!body.inert)preview(quote(items));
    }
    header.append(title,close);
    const body=node('div','ro-body'),footer=node('div','ro-bottom');
    body.setAttribute('aria-live','polite');
    sheet.append(header,body,footer);
    const dismiss=()=>sheet.close();
    sheet.onclose=()=>{
      window.removeEventListener('popstate',dismiss);
      document.removeEventListener('lc-language',localize);
      sheet.remove();
    };
    window.addEventListener('popstate',dismiss);
    const error=message=>{
      body.replaceChildren(node('p','ro-lead',message));
      footer.replaceChildren(button('ro-main',t('تصفّح المتجر','Browse store','فرۆشگا ببینە'),dismiss));
    };
    function invalidLink(){
      error(t('رابط إعادة الطلب غير مكتمل. افتح الرابط الأصلي من واتساب.','This link is incomplete. Open the original link in WhatsApp.','بەستەرەکە ناتەواوە. بەستەرە ڕەسەنەکە لە واتساپ بکەرەوە.'));
    }
    document.addEventListener('lc-language',localize);
    localize();
    document.body.append(sheet);sheet.showModal();
    if(!items)return;
    function renderRow(r){
      const row=node('div','ro-row');
      const thumb=node('div','ro-photo'),info=node('div','ro-info');
      cartProductThumb(thumb,r.p);
      info.append(node('bdi','ro-name',r.p?window.lcText?.(r.p.name)||r.p.name:
        t('منتج غير مدرج','Unlisted product','کاڵای لیستنەکراو')));
      row.append(thumb,info);
      if(r.price){
        info.append(node('bdi','ro-unit',count(r.finalQty)+' × '+money(r.price)));
        if(r.current)info.append(node('small','',t('بالسلة حاليًا ','Already in cart ','لە سەبەتەدایە ')+count(r.current)));
        if(r.reason==='limited')info.append(node('small','ro-warning',
          t('طلبت '+count(r.qty)+'، المتاح للطلب '+count(r.finalQty),
            'Requested '+count(r.qty)+', limit '+count(r.finalQty),
            'داواکراو '+count(r.qty)+'، سنوور '+count(r.finalQty))));
        row.append(node('bdi','ro-price',money(r.finalQty*r.price)));
      }else{
        const unavailable=r.reason==='sold'?t('نفدت الكمية','Out of stock','نەماوە'):
          r.reason==='unknown'?t('تعذّر التحقق من المخزون','Stock check failed','پشکنینی کۆگا سەرکەوتوو نەبوو'):
          t('غير متاح لإعادة الطلب','Unavailable for reorder','بۆ دووبارە داواکردن بەردەست نییە');
        info.append(node('small','ro-warning',unavailable+' · '+count(r.qty)));
        if(r.reason==='sold')row.append(button('ro-alert',t('نبّهني','Notify me','ئاگادارم بکە'),()=>{
          sheet.close();notifyMe(r.id);
        }));
      }
      return row;
    }
    function amount(label,value,total=false){
      const line=node('div',total?'ro-sum ro-total':'ro-sum');
      line.append(node('span','',label),node('bdi','',value));return line;
    }
    const checkoutReview=()=>{sheet.close();openCart()};
    function preview(q,changed=false){
      if(!sheet.open)return;
      const partial=q.rows.some(r=>r.reason);
      const note=changed?t('تغيّر التوفّر. راجع الكميات من جديد.','Availability changed. Review the quantities again.','بەردەستبوون گۆڕا. ژمارەکان دیسان ببینە.'):
        cart.length?t('نكمّل الكميات الناقصة ونخلي باقي سلّتك مثل ما هي.','We’ll top up missing quantities and keep the rest of your cart.','ژمارە کەمەکان تەواو دەکەین و ئەوانی تری سەبەتەکەت وەک خۆیان دەمێننەوە.'):
        t('هاي أسعار اليوم. تقدر تعدّل الكميات بالسلة قبل إرسال الطلب.','Today’s prices. You can edit quantities in the cart before ordering.','نرخەکانی ئەمڕۆ. پێش ناردنی داواکاری دەتوانیت ژمارەکان لە سەبەتەدا بگۆڕیت.');
      body.replaceChildren(node('p','ro-lead',note),...q.rows.map(renderRow));
      footer.replaceChildren();
      if(q.blocked){
        footer.append(node('p','ro-lead',t('راجع المنتجات الموجودة بسلّتك أولاً.','Review the items already in your cart first.','سەرەتا کاڵاکانی سەبەتەکەت بپشکنە.')));
      }else if(validPrice(q.subtotal)){
        const otherItems=q.subtotal-q.rows.reduce((sum,r)=>sum+(r.price?r.finalQty*r.price:0),0);
        if(otherItems>0)body.append(amount(t('باقي منتجات سلّتك','Other items in your cart','کاڵاکانی تری سەبەتەکەت'),money(otherItems)));
        const fee=shipFee(q.subtotal);
        footer.append(amount(t('كل المنتجات بالسلة','All cart items','هەموو کاڵاکانی سەبەتە'),money(q.subtotal)),
          amount(t('التوصيل','Delivery','گەیاندن'),fee?money(fee):t('مجاني','Free','بەخۆڕایی')),
          amount(t('إجمالي السلّة','Cart total','کۆی سەبەتە'),money(q.subtotal+fee),true));
      }
      if(q.rows.some(r=>r.reason==='unknown'))footer.append(button('ro-retry',
        t('أعد فحص التوفّر','Check stock again','دیسان بپشکنە'),()=>load(true)));
      if(q.changes.length&&!q.blocked&&validPrice(q.subtotal)){
        const label=partial?t('أضف المتاح وراجع السلة','Add available items and review','بەردەستەکان زیاد بکە و سەبەتە ببینە'):
          t('أضف وراجع السلة','Add and review cart','زیاد بکە و سەبەتە ببینە');
        footer.append(button('ro-main',label,()=>apply(q)));
      }else if(cart.length){
        footer.append(button('ro-main',t('راجع السلّة','Review cart','سەبەتە ببینە'),checkoutReview));
      }else footer.append(button('ro-main',t('تصفّح المتجر','Browse store','فرۆشگا ببینە'),dismiss));
    }
    const needsStock=()=>items.some(i=>isShopSensor(i.id))||cart.some(i=>isShopSensor(i.id));
    const checking=()=>t('نتحقّق من الأسعار والتوفّر…','Checking prices and availability…','نرخ و بەردەستبوون دەپشکنین…');
    const unavailable=()=>error(t('تعذّر تأكيد الأسعار. تحقّق من الاتصال وافتح الرابط مجددًا.','Couldn’t verify prices. Check your connection and reopen the link.','نرخەکان پشتڕاست نەکرانەوە. هێڵی ئینتەرنێت بپشکنە و بەستەرەکە دووبارە بکەرەوە.'));
    async function load(force=false){
      body.replaceChildren(node('p','ro-lead',checking()));footer.replaceChildren();
      const deadline=Date.now()+10500;
      while(!catalogueLoaded&&sheet.open&&Date.now()<deadline)await new Promise(r=>setTimeout(r,60));
      if(!sheet.open)return;
      if(!catalogueLoaded||!catalogueVerified)return unavailable();
      if(needsStock())await window.lcReorderStock?.refresh(force);
      if(initial&&initial!==window.lcLang&&window.lcLocaleReady){
        await Promise.race([window.lcLocaleReady,new Promise(resolve=>setTimeout(resolve,1800))]);
        if(!sheet.open)return;
      }
      preview(quote(items));
    }
    async function apply(shown){
      footer.replaceChildren(node('p','ro-lead',checking()));body.inert=true;
      try{
        const mustVerify=cart.some(i=>isShopSensor(i.id))||shown.changes.some(i=>isShopSensor(i.id));
        if(mustVerify&&!await window.lcReorderStock?.refresh(true)){
          if(sheet.open){
            body.replaceChildren(node('p','ro-lead',t('تعذّر تأكيد الكمية. لم تتغيّر سلّتك.','Stock could not be verified. Your cart is unchanged.','ژمارەکە پشتڕاست نەکرایەوە. سەبەتەکەت نەگۆڕا.')));
            footer.replaceChildren(button('ro-main',t('أعد فحص التوفّر','Check stock again','دیسان بپشکنە'),()=>load(true)));
          }
          return;
        }
        if(!sheet.open||sensorSending)return;
        const next=quote(items);
        if(next.key!==shown.key)return preview(next,true);
        for(const r of next.changes){
          if(!addCart(r.id,r.add,null,true))return preview(quote(items),true);
        }
        checkoutReview();
      }finally{body.inert=false}
    }
    load();
  }
  function takeLink(){
    if(!location.hash.startsWith('#again='))return;
    const items=parse(location.hash.slice(7));
    privateSensorVisit();
    history.replaceState(history.state,'',location.pathname+location.search);
    if(sensorSending||lcPushed||document.querySelector('#ov.on,dialog[open]'))return;
    open(items);
  }
  window.addEventListener('hashchange',takeLink);
  document.addEventListener('DOMContentLoaded',takeLink);
})();
