// The optional account runs in its own document. Only item IDs and quantities
// can come back to the cart. Sign-in keys never enter store analytics or storage.
(() => {
  const portal=document.getElementById('carePortal');
  if(!portal?.showModal)return;
  let receipt=null, frame=null, mode='', ratings=null;
  const door=document.querySelector('.account-door');
  const portrait=window.lcPortraitFor?.(door);
  let badgeTimer;
  function badge(active,expiresIn=20*60){
    if(!door)return;
    clearTimeout(badgeTimer);
    door.setAttribute('aria-current',String(active));
    document.dispatchEvent(new CustomEvent('lc-stock-member',{detail:active}));
    door.setAttribute('aria-label',active?'طلباتي ونقاطي':'تسجيل الدخول إلى طلباتي ونقاطي');
    if(!active){portrait?.clear();window.lcClearBundles?.();}
    if(active)badgeTimer=setTimeout(()=>badge(false),Math.max(0,Math.min(expiresIn,7200))*1000);
  }
  const restore=()=>portrait?.load(undefined,seconds=>badge(seconds>0,seconds));
  function signedIn(state){
    badge(true,state?.expiresIn);
    if(state?.hasPhoto){
      if(!door?.querySelector('.member-photo'))restore();
    }else portrait?.clear();
  }
  document.addEventListener('lc-signed',event=>signedIn(event.detail));
  window.addEventListener('pagehide',()=>badge(false));
  window.addEventListener('pageshow',restore);
  try{
    const channel=new BroadcastChannel('lc-member');
    channel.onmessage=e=>{if(e.data==='logout')badge(false);};
  }catch{/* Same-frame logout and expiry remain available. */}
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
      frame.allow="clipboard-write; identity-credentials-get";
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
      frame.contentWindow.postMessage({type:'lc-init',mode,lang:window.lcLang,theme:document.documentElement.dataset.theme,
        receipt:mode==='save'||mode==='reminder'?receipt:null},location.origin);
    }else if(message?.type==='lc-member-state'){
      if(message.active===true)signedIn(message);
      else badge(false);
    }
    else if(message?.type==='lc-close')close();
    else if(message?.type==='lc-sensor-bundles'&&['libre3','dexcom7'].includes(message.sku)){
      if(typeof window.lcOpenBundles!=='function')return;
      close();window.lcOpenBundles(message.sku);
    }
    else if(message?.type==='lc-sensor-open'&&['libre3','dexcom7'].includes(message.sku)){
      const sku=message.sku;
      if(typeof openModal!=='function'||!PRODUCTS.some(item=>item.id===sku)){
        frame.contentWindow.postMessage({type:'lc-unavailable'},location.origin);
        return;
      }
      close();
      openModal(sku);
    }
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

// One Tap is optional. Never prompt over shopping, payment, sensor pages,
// reminders or the cookie decision. Keep a manual button in the account page.
(() => {
  if(location.origin!=='https://store.lcareiq.com'||window.top!==window||location.hash)return;
  const ready=()=>window.lcConsentState==='yes'&&!location.hash&&
    (typeof sensorVisit==='undefined'||!sensorVisit)&&!document.hidden&&
    !document.querySelector('dialog[open],.modal.on,#ov.on,#cookieBar.show,input:focus,textarea:focus');
  let stopped=false,prompted=false;
  const stop=()=>{
    stopped=true;
    if(prompted)window.google?.accounts?.id?.cancel();
  };
  function post(payload){
    return fetch('/.netlify/functions/lcare-auth',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),cache:'no-store',redirect:'error',referrerPolicy:'origin',
      credentials:'same-origin',signal:AbortSignal.timeout(10000)}).then(res=>res.ok?res.json():null);
  }
  async function offer(){
    if(stopped||!ready())return;
    try{
      if(sessionStorage.getItem('lc-prompted'))return;
      const cfg=await post({op:'start'});
      if(cfg?.active)document.dispatchEvent(new CustomEvent('lc-signed',{detail:{expiresIn:cfg.expiresIn,hasPhoto:cfg.hasPhoto}}));
      if(!cfg?.ok||cfg.active||!cfg.clientId||!cfg.nonce||stopped||!ready())return;
      const script=document.createElement('script');
      script.src='https://accounts.google.com/gsi/client';script.async=true;script.referrerPolicy='origin';
      await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script);});
      if(stopped||!ready())return;
      const api=window.google.accounts.id;
      api.initialize({client_id:cfg.clientId,nonce:cfg.nonce,use_fedcm_for_prompt:true,
        auto_select:false,cancel_on_tap_outside:true,context:'signin',callback:async response=>{
          if(stopped||!ready()||!response?.credential)return;
          prompted=false;
          try{
            const result=await post({op:'verify',credential:response.credential});
            if(result?.ok)document.dispatchEvent(new CustomEvent('lc-signed',{detail:{expiresIn:result.expiresIn,hasPhoto:result.hasPhoto}}));
            if(!stopped&&ready())toast(result?.ok?'تم الدخول. تلاكي نقاطك من القائمة ← طلباتي ونقاطي.':'جرّب الدخول من طلباتي ونقاطي.');
          }catch{/* Manual login remains available. */}
        }});
      sessionStorage.setItem('lc-prompted','1');
      prompted=true;api.prompt();
    }catch{/* Storage restrictions or unavailable Google must not interrupt shopping. */}
  }
  document.addEventListener('click',e=>{
    if(e.target.closest?.('#cookieBar .ck-yes')){setTimeout(offer,2600);return;}
    if(e.target.closest?.('button,a,input,textarea,select,[role="button"],.card'))stop();
  },true);
  window.addEventListener('hashchange',stop,{once:true});
  window.addEventListener('pagehide',stop,{once:true});
  if(window.lcConsentState==='yes')setTimeout(offer,2800);
})();
