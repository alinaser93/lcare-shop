// The optional account runs in its own document. Only item IDs and quantities
// can come back to the cart. Sign-in keys never enter store analytics or storage.
(() => {
  const portal=document.getElementById('carePortal');
  if(!portal?.showModal)return;
  let receipt=null, frame=null, mode='', ratings=null;
  window.lcReceipt=(ref,items)=>{
    receipt=/^ord_[a-f0-9]{24}$/.test(ref)?{ref,ids:(items||[]).map(x=>x.id)}:null;
    document.getElementById('careAfter').hidden=!receipt;
  };
  window.lcRating=id=>{
    const box=document.getElementById('verifiedRating');
    if(!box)return;
    if(!ratings)ratings=fetch(SUPA_URL+'/rest/v1/rpc/lc_member',{
      method:'POST',headers:{apikey:SUPA_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({op:'ratings'}),signal:AbortSignal.timeout(6500),cache:'no-store'
    }).then(r=>r.ok?r.json():null).then(data=>data?.ratings||{}).catch(()=>{ratings=null;return {};});
    ratings.then(all=>{
      const [n,mean]=all[id]||[];
      if(!box.isConnected||!Number.isInteger(n)||n<1||!(mean>=1&&mean<=5))return;
      box.textContent=Number(mean).toFixed(1)+' من 5 · '+n+' تقييم من شراء موثّق';
      box.hidden=false;
    });
  };
  function close(){
    if(!frame)return;
    if(portal.open)portal.close();
    frame?.remove();frame=null;ratings=null;
  }
  portal.addEventListener('cancel',close);
  portal.addEventListener('click',e=>{if(e.target===portal)close();});
  window.addEventListener('pagehide',close);
  window.addEventListener('popstate',close);
  for(const open of document.querySelectorAll('[data-care]')){
    open.addEventListener('click',e=>{
      e.preventDefault();
      if(frame)return;
      mode=open.dataset.care;
      frame=document.createElement('iframe');
      frame.title=mode==='reminder'?'تذكير بالتقويم':'طلباتي';
      frame.allow="clipboard-write";
      frame.referrerPolicy='no-referrer';
      frame.src='/account/';
      portal.replaceChildren(frame);
      portal.showModal();
    });
  }
  window.addEventListener('message',event=>{
    if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow)return;
    const message=event.data;
    if(message?.type==='lc-ready'){
      frame.contentWindow.postMessage({type:'lc-init',mode,theme:document.documentElement.dataset.theme,
        receipt:mode==='save'||mode==='reminder'?receipt:null},location.origin);
    }else if(message?.type==='lc-close')close();
    else if(message?.type==='lc-repeat'){
      const items=message.items;
      if(!Array.isArray(items)||!items.length||items.length>100||sensorSending)return;
      if(!catalogueVerified){frame.contentWindow.postMessage({type:'lc-unavailable'},location.origin);return;}
      close();
      let skipped=false;
      for(const entry of items){
        const id=entry?.id,qty=entry?.qty,p=PRODUCTS.find(x=>x.id===id);
        if(!p||p.soon||p.hideGrid||p.gift||p.giftWith||p.outOfStock||!(p.price>0)||
          !Number.isSafeInteger(qty)||qty<1||qty>9999||(isShopSensor(id)&&submitOrder===submitBeforeStockGuard)){
          skipped=true;continue;
        }
        const missing=qty-itemQty(id);
        if(missing>0&&!addCart(id,missing,null,true))skipped=true;
      }
      document.getElementById('okModal').classList.remove('on');
      openCart();
      toast(skipped?'بعض المنتجات غير متاحة بالكمية المطلوبة. راجع السلة.':'راجع الكميات والأسعار الحالية. لم يُرسل طلب جديد.');
    }
  });
})();
