// The cart previews an existing reward. Only staff can redeem it on a linked order.
(() => {
  const byId=id=>document.getElementById(id);
  const box=byId('cartReward'),drawer=byId('cart'),portal=byId('carePortal');
  if(!box||!drawer)return;
  const title=byId('rewardHeading'),hint=byId('rewardHint'),info=byId('rewardInfo');
  const account=box.querySelector('[data-care]');
  let balance,request,expiry,timeout,checked=false;
  const visible=()=>!document.hidden&&drawer.classList.contains('on')&&!portal?.open&&cartSub()>0;
  function clear(){
    request?.abort();request=null;
    clearTimeout(expiry);clearTimeout(timeout);
    balance=null;checked=false;
    box.hidden=true;box.open=false;
    title.textContent=hint.textContent=info.textContent=account.textContent='';
  }
  function paint(){
    if(!balance||!visible())return;
    const pick=(ar,en,ckb)=>window.lcLang==='en'?en:window.lcLang==='ckb'?ckb:ar;
    const number=new Intl.NumberFormat(pick('ar-IQ-u-nu-arab','en-US','ckb-IQ-u-nu-arab')).format;
    const money=n=>pick(number(n)+' د.ع','IQD '+number(n),number(n)+' د.ع');
    const {units,target}=balance,discount=money(5000),points=number(units);
    const missing=5000-cartSub(),needed=number(target-units);
    if(units<target){
      title.textContent=pick('رصيدك '+points+' نقطة',points+' points',points+' خاڵت هەیە');
      hint.textContent=pick('باقيلك '+needed+' نقطة على خصم '+discount,
        needed+' more points for '+discount+' off',
        needed+' خاڵی تر بۆ داشکاندنی '+discount);
    }else if(missing>0){
      title.textContent=pick('رصيدك يكفي لخصم '+discount,'You have enough points for '+discount+' off',
        'خاڵەکانت بەسن بۆ داشکاندنی '+discount);
      hint.textContent=pick('باقي '+money(missing)+' من قيمة المنتجات لطلب الخصم',
        'Products are '+money(missing)+' below the minimum',
        money(missing)+' لە بەهای کاڵاکان کەمە بۆ داواکردنی داشکاندن');
    }else{
      title.textContent=pick('خصم '+discount+' متاح بنقاطك',discount+' off with your points',
        'داشکاندنی '+discount+' بە خاڵەکانت');
      hint.textContent=pick('بعده ما انخصم من المجموع. شلون أطلبه؟','Not deducted yet. How do I claim it?',
        'هێشتا لە کۆی گشتی کەم نەکراوەتەوە. چۆن دایبکەم؟');
    }
    info.textContent=pick(
      'استبدل ٥٠٠ نقطة بخصم ٥٬٠٠٠ د.ع مرة واحدة للطلب إذا بلغت قيمة المنتجات ٥٬٠٠٠ د.ع قبل التوصيل. بعد إرسال الطلب، احفظه بنفس حسابك واطلب الخصم من الفريق قبل تأكيده.',
      'Use 500 points for IQD 5,000 off once per order. Products must total at least IQD 5,000 before delivery. After submitting, save the order to this account and ask the team for the discount before confirmation.',
      'بە ٥٠٠ خاڵ جارێک بۆ هەر داواکارییەک ٥٬٠٠٠ د.ع داشکاندن وەربگرە. بەهای کاڵاکان بەبێ گەیاندن دەبێت لانی کەم ٥٬٠٠٠ د.ع بێت. دوای ناردن، داواکارییەکەت لەم هەژمارە پاشەکەوت بکە و پێش پشتڕاستکردنەوە داوای داشکاندن لە تیمەکە بکە.');
    account.textContent=pick('طلباتي ونقاطي','My orders and points','داواکاری و خاڵەکانم');
    box.hidden=false;
  }
  async function read(){
    checked=true;
    const controller=request=new AbortController();
    const current=()=>request===controller&&visible();
    timeout=setTimeout(()=>controller.abort(),9500);
    async function post(body){
      const res=await fetch('/.netlify/functions/lcare-auth',{
        method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',
        cache:'no-store',redirect:'error',referrerPolicy:'origin',signal:controller.signal,
        body:JSON.stringify(body)
      });
      return res.ok?res.json():null;
    }
    try{
      const started=Date.now(),state=await post({op:'resume'});
      if(!current()||!state?.ok||!state.active||!state.session||
         !Number.isInteger(state.expiresIn)||state.expiresIn<=0||state.expiresIn>7200)return;
      const until=started+state.expiresIn*1000;
      const b=await post({op:'cart-reward',session:state.session});
      if(!current()||Date.now()>=until||!b?.ok||b.target!==500||!Number.isSafeInteger(b.units)||b.units<0)return;
      expiry=setTimeout(clear,until-Date.now());
      balance={units:b.units,target:b.target};paint();
    }catch{/* Optional, never block guest checkout. */}
    finally{if(request===controller){clearTimeout(timeout);request=null;}}
  }
  function update(){
    if(!visible()){clear();return;}
    if(!checked)read();else paint();
  }
  box.addEventListener('toggle',()=>{
    if(box.open&&visible())box.scrollIntoView({block:'start',inline:'nearest'});
  });
  const changes=new MutationObserver(update);
  changes.observe(drawer,{attributes:true,attributeFilter:['class']});
  if(portal)changes.observe(portal,{attributes:true,attributeFilter:['open']});
  for(const id of ['drawerCartCount','cSub'])changes.observe(byId(id),{childList:true,subtree:true,characterData:true});
  document.addEventListener('visibilitychange',update);
  document.addEventListener('lc-language',paint);
  document.addEventListener('lc-signed',()=>{clear();update();});
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',update);
  try{
    const channel=new BroadcastChannel('lc-member');
    channel.onmessage=event=>{if(event.data==='logout')clear();};
  }catch{/* Account modal close, tab visibility and expiry also invalidate the preview. */}
  update();
})();
