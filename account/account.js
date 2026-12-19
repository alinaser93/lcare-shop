// The signed-in schedule stays in memory. Calendar exports remain local and optional.
(() => {
  'use strict';
  const $=id=>document.getElementById(id), embedded=window.parent!==window;
  const endpoint='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/rpc/lc_member', apiKey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
  const send=(type,extra={})=>window.parent.postMessage({type,...extra},location.origin);
  let receipt=null,creating=false,auth=null,busy=false,serial=0,blobURL;
  let planRev=0,plan={mode:'signed-out'},lastPlan=0,returnToSensors=false,savedSensors=[];
  const show=(id,visible)=>{$(id).hidden=!visible;};
  const useGoogle=true;
  const portrait=window.lcPortraitFor?.(document.querySelector('#profile .account-portrait'));
  let hasPhoto=false;
  let session='',method='',started=false,attempt=0,sessionTimer,sessionEnd=0;
  async function provider(payload){
    const res=await fetch('/.netlify/functions/lcare-auth',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},cache:'no-store',referrerPolicy:'origin',
      redirect:'error',signal:AbortSignal.timeout(payload.op==='pair'||payload.op.startsWith('sensor-')?23000:payload.op.startsWith('wa-')?16000:12000),body:JSON.stringify(payload)});
    if(!res.ok&&payload.op.startsWith('wa-')){
      const error=await res.json().catch(()=>null);
      return {ok:false,reason:res.status===429?'limit':error?.reason||'unavailable',retry:error?.retry};
    }
    if(res.status===401)throw Error('expired');
    if(!res.ok)throw Error('unavailable');
    return res.json();
  }
  function useSession(tag,via='google',expiresIn=20*60,photo=false){
    if(!tag||auth||busy)return;
    session=tag;method=via;
    hasPhoto=via==='google'&&photo===true;
    if(hasPhoto)portrait?.load(tag);
    // Use the remaining server lifetime on re-open, including older sessions.
    const remaining=Math.max(0,Math.min(expiresIn,via==='google'?7200:1200))*1000;
    sessionEnd=Date.now()+remaining;
    clearTimeout(sessionTimer);
    sessionTimer=setTimeout(expireSession,remaining);
    resetWhatsApp();
    const isWA=method==='whatsapp';
    show('provider',false);
    $('key').value='';$('code').textContent='';$('phone').value='';
    if(!receipt){request('login',{session});return;}
    show('key-entry',false);show('new-key',false);show('change-mode',false);
    show('skip-attach',false);show('leave-google',true);
    $('key').required=$('saved').required=false;
    show('phone-entry',!isWA);$('phone').required=!isWA;
    $('title').textContent=isWA?'ربط الطلب بحساب واتساب':'ربط الطلب بحساب Google';
    $('intro').textContent=isWA?
      'تأكدنا من رقم واتساب. اختَر ربط هذا الطلب إذا طلبت بنفس الرقم. الربط اختياري قبل تأكيد الشراء وخلال ٤٨ ساعة.':
      'أكد رقم الموبايل اللي طلبت بيه حتى ينضاف هذا الطلب لحسابك. الربط اختياري ومتاح قبل تأكيد الشراء وخلال ٤٨ ساعة.';
    $('submit').textContent='اربط الطلب واجمع نقاطي';status('');
  }
  async function startProvider(){
    if(!useGoogle||started||auth||busy||$('auth').hidden)return;
    started=true;
    const version=++attempt, rev=serial;
    const current=()=>version===attempt&&serial===rev&&!auth&&!busy&&!session;
    try{
      const cfg=await provider({op:'start',whatsapp:true});
      if(!current()||!cfg?.ok)return;
      if(cfg.active){useSession(cfg.session,cfg.method,cfg.expiresIn,cfg.hasPhoto);return;}
      show('wa-area',cfg.whatsapp===true);
      if(!cfg.clientId||!cfg.nonce)return;
      if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
        // GIS checks the embedding origin for its stylesheet and button frame.
        // Never send an account path, query or order information as a referrer.
        document.querySelector('meta[name="referrer"]').content='strict-origin';
        const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
        script.referrerPolicy='origin';script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
      if(!current())return;
      const api=window.google.accounts.id;
      api.initialize({client_id:cfg.clientId,nonce:cfg.nonce,auto_select:false,use_fedcm_for_button:false,ux_mode:'popup',
        callback:async result=>{
          if(!current()||!result?.credential||$('auth').hidden||!$('wa-flow').hidden)return;
          busy=true;$('auth').inert=true;status('نتحقق من حساب Google…');
          let verified;
          try{verified=await provider({op:'verify',credential:result.credential});}
          catch{}finally{busy=false;$('auth').inert=false;}
          if(!current())return;
          if(verified?.ok&&verified.session)useSession(verified.session,'google',verified.expiresIn,verified.hasPhoto);
          else{status('ما اكتمل دخول Google. جرّب من جديد أو استخدم مفتاحك.');restart();}
        }});
      show('provider',true);
      api.renderButton($('google-signin'),{type:'standard',shape:'pill',size:'large',
        theme:'outline',text:'continue_with',locale:window.lcLang==='en'?'en':'ar',width:Math.min(320,Math.max(200,window.innerWidth-90))});
    }catch{if(current())show('provider',false);}
  }
  function restart(){
    started=false;resetWhatsApp();show('provider',false);$('google-signin').replaceChildren();startProvider();
  }
  // Clear a second tab immediately without automatically reopening its session.
  try{
    const channel=new BroadcastChannel('lc-member');
    channel.onmessage=e=>{
      if(e.data!=='logout'||!session)return;
      clean();started=false;
      if(embedded)send('lc-close');
      else location.replace('/');
    };
    window.addEventListener('pagehide',()=>channel.close(),{once:true});
  }catch{/* Per-tab logout and session expiry still work. */}
  function signedOut(){
    if(embedded)send('lc-member-state',{active:false});
    try{
      const channel=new BroadcastChannel('lc-member');
      channel.postMessage('logout');channel.close();
    }catch{/* Browsers without cross-tab messaging still clear this page. */}
  }
  async function logout(){
    signedOut();
    const tag=session,disableGoogle=method==='google';
    const original=receipt;
    clean();receipt=original;mode(!!receipt);
    if(tag){
      try{if(disableGoogle)window.google?.accounts?.id?.disableAutoSelect();await provider({op:'logout',session:tag});}
      catch{status('تعذّر تأكيد تسجيل الخروج. أعد المحاولة من طلباتي أو أغلق المتصفح على الجهاز المشترك.');return;}
    }
    restart();
  }
  function status(note){
    $('message').textContent=note;show('message',!!note);
    if(note)$('message').scrollIntoView?.({block:'nearest'});
  }
  function switchTo(calendar){
    status('');
    show('calendar',calendar);show('profile',!calendar&&!!auth);show('auth',!calendar&&!auth);
    $('orders-tab').setAttribute('aria-pressed',String(!calendar));
    $('calendar-tab').setAttribute('aria-pressed',String(calendar));
    if(calendar){
      paintSensors();
      if(auth&&plan.mode!=='loading'&&Date.now()-lastPlan>60000)loadSensors();
    }
  }
  function mode(create){
    creating=!!(create&&receipt);
    show('phone-entry',true);$('phone').required=true;
    $('intro').textContent=receipt?'اربط الطلب قبل تأكيده وخلال ٤٨ ساعة. إذا عندك حساب اختَر «عندي مفتاح سابق» حتى تتجمّع نقاطك بمكان واحد.':'إذا حفظت طلبًا سابقًا، اكتب رقم الموبايل ومفتاحك. تحصل على المفتاح عند اختيار حفظ الطلب بعد إتمامه.';
    $('title').textContent=creating?'حفظ طلبك للمرة الجاية':'الدخول إلى طلباتي';
    $('submit').textContent=creating?'إنشاء حساب وحفظ الطلب':receipt?'دخول وربط طلبك':'تسجيل الدخول';
    show('key-entry',!creating);show('new-key',creating);
    $('key').required=!creating;$('saved').required=creating;
    show('change-mode',!!receipt);show('skip-attach',!!receipt&&!creating);
    $('change-mode').textContent=creating?'عندي مفتاح سابق':'أريد مفتاحًا جديدًا';
    if(creating&&!$('code').textContent){
      const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      $('code').textContent=key.match(/.{4}/g).join('-');
    }
    status('');
  }
  function clean(){
    ++planRev;plan={mode:'signed-out'};lastPlan=0;savedSensors=[];returnToSensors=false;
    $('sensor-plan').replaceChildren();$('sensor-compact').replaceChildren();
    $('event').reset();show('manual-plan',false);
    $('google').href='https://calendar.google.com/calendar/render';
    clearTimeout(sessionTimer);sessionEnd=0;
    portrait?.clear();hasPhoto=false;
    stopPair();
    ++serial;++attempt;session='';method='';resetWhatsApp();
    show('provider',false);show('leave-google',false);show('google-state',false);show('wa-state',false);
    auth=null;receipt=null;
    $('login').reset();$('code').textContent='';$('key').value='';$('phone').value='';
    $('history').replaceChildren();$('track-shortcut').replaceChildren();
    $('loyalty').replaceChildren();show('loyalty',false);
    show('confirm',false);show('delete',true);mode(false);switchTo(false);
    if(blobURL)URL.revokeObjectURL(blobURL);
  }
  function exit(){
    clean();if(embedded)send('lc-close');else location.replace('/');
  }
  $('exit').onclick=exit;
  window.addEventListener('keydown',event=>{if(event.key==='Escape')exit();});
  window.addEventListener('pagehide',clean);
  $('orders-tab').onclick=()=>{returnToSensors=false;switchTo(false);startProvider();};
  $('calendar-tab').onclick=()=>switchTo(true);
  $('change-mode').onclick=()=>mode(!creating);
  $('skip-attach').onclick=()=>{receipt=null;mode(false);};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('code').textContent);status('نسخت المفتاح. احفظه في مكان آمن قبل المتابعة.');}
    catch{status('اضغط مطولًا على المفتاح وحدد «نسخ».');}
  };
  $('logout').onclick=logout;$('leave-google').onclick=logout;
  $('delete').onclick=()=>{show('confirm',true);show('delete',false);};
  $('cancel-delete').onclick=()=>{show('confirm',false);show('delete',true);};
  $('erase').onclick=()=>request('delete',auth);
  function digits(str){
    return str.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)&15)).replace(/[\s\u200e\u200f()\-]/g,'');
  }
  function normalizeMobile(value){
    return digits(value).replace(/^(?:(?:\+|00)?964|0)?(?=7\d{9}$)/,'964');
  }

  // Keep a single challenge in this document. Only the server can validate
  // the code, enforce limits and bind a receipt to the verified phone.
  let challenge='',waMobile='',waPending=false,waVersion=0,ticker,retryAt=0,retryPhone='';
  function waStatus(text,error=false){
    $('wa-status').textContent=text;
    $('wa-status').classList.toggle('error',error);
    show('wa-status',!!text);
  }
  function refreshWait(){
    const remaining=Math.max(0,Math.ceil((retryAt-Date.now())/1000));
    const wait=remaining?' ('+remaining.toLocaleString('ar-IQ')+' ث)':'';
    const same=retryPhone===normalizeMobile($('wa-phone').value);
    $('wa-resend').textContent='إعادة الإرسال'+wait;
    $('wa-send').textContent='أرسل رمز الدخول'+(same?wait:'');
    $('wa-resend').disabled=remaining>0;
    $('wa-send').disabled=same&&remaining>0;
    if(!remaining){clearInterval(ticker);retryPhone='';}
  }
  function retryAfter(seconds,mobile=''){
    clearInterval(ticker);retryPhone=mobile;
    retryAt=Date.now()+seconds*1000;
    refreshWait();
    if(seconds>0)ticker=setInterval(refreshWait,1000);
  }
  $('wa-phone').oninput=refreshWait;
  function phoneStep(){
    challenge='';waMobile='';$('wa-code').value='';$('wa-where').textContent='';
    show('wa-number-form',true);show('wa-code-form',false);waStatus('');
  }
  function resetWhatsApp(hide=true){
    ++waVersion;waPending=false;$('wa-flow').inert=false;
    $('wa-phone').value='';phoneStep();
    if(hide)retryAfter(0);else refreshWait();
    show('wa-choice',true);show('wa-flow',false);show('other-methods',true);
    if(hide)show('wa-area',false);
  }
  $('wa-open').onclick=()=>{
    if(busy||session||auth||$('wa-area').hidden)return;
    status('');show('wa-choice',false);show('wa-flow',true);show('other-methods',false);
    $('wa-phone').focus();
  };
  $('wa-back').onclick=()=>{
    if(waPending)return;
    resetWhatsApp(false);$('wa-open').focus();
  };
  $('wa-change').onclick=()=>{
    if(waPending)return;
    phoneStep();refreshWait();$('wa-phone').focus();
  };
  async function waSubmit(verify){
    if(waPending||busy||session||auth||$('auth').hidden||$('wa-area').hidden||$('wa-flow').hidden)return;
    const mobile=waMobile||normalizeMobile($('wa-phone').value);
    const code=digits($('wa-code').value);
    if(verify){
      if(!challenge)return;
      if(!/^\d{6}$/.test(code)){waStatus('اكتب رمز واتساب من ٦ أرقام.',true);return;}
    }else{
      if(Date.now()<retryAt&&mobile===retryPhone){refreshWait();return;}
      if(!/^9647\d{9}$/.test(mobile)){waStatus('اكتب رقم واتساب عراقي مثل 07XX XXX XXXX.',true);return;}
    }
    const version=++waVersion;
    waPending=true;$('wa-flow').inert=true;
    waStatus(verify?'نتحقّق من الرمز…':'نرسل الرمز على واتساب…');
    let data;
    try{
      data=await provider(verify?{op:'wa-verify',challenge,code}:{op:'wa-send',mobile});
    }catch{/* Keep the other sign-in methods available on network failures. */}
    if(version!==waVersion)return;
    waPending=false;$('wa-flow').inert=false;$('wa-code').value='';waStatus('');
    const retry=Number.isInteger(data?.retry)&&data.retry>0?Math.min(data.retry,86400):60;
    if(data?.ok&&verify&&data.session&&data.method==='whatsapp'){
      useSession(data.session,'whatsapp');return;
    }
    if(data?.ok&&!verify&&/^[0-9a-f]{64}$/.test(data.challenge)){
      challenge=data.challenge;waMobile=mobile;
      $('wa-where').textContent='أرسلنا الرمز للرقم اللي ينتهي بـ '+mobile.slice(-4)+'.';
      show('wa-number-form',false);show('wa-code-form',true);retryAfter(retry,mobile);
      if(!$('auth').hidden)$('wa-code').focus();
      return;
    }
    if(data?.reason==='invalid'&&verify){
      waStatus('الرمز غير صحيح. جرّب آخر رمز وصلك.',true);
      if(!$('auth').hidden)$('wa-code').focus();
      return;
    }
    if(data?.reason==='expired'){
      phoneStep();retryAfter(0);waStatus('انتهت صلاحية الرمز. اطلب رمزًا جديدًا.',true);
    }else if(data?.reason==='limit'){
      phoneStep();retryAfter(retry,mobile);waStatus('وصلت حد المحاولات. انتظر قبل طلب رمز جديد أو اختَر طريقة ثانية.',true);
    }else{
      if(!verify)retryAfter(retry,mobile);
      waStatus(verify?'تعذّر التحقّق. حاول مرة ثانية أو اختَر طريقة دخول ثانية.':'تعذّر إرسال الرمز. جرّب لاحقًا أو اختَر طريقة دخول ثانية.',true);
    }
  }
  $('wa-number-form').onsubmit=e=>{e.preventDefault();if(!challenge)waSubmit(false);};
  $('wa-code-form').onsubmit=e=>{e.preventDefault();waSubmit(true);};
  $('wa-resend').onclick=()=>{if(challenge)waSubmit(false);};
  $('login').onsubmit=e=>{
    e.preventDefault();
    if(!$('wa-flow').hidden)return;
    if(session&&receipt&&method==='whatsapp'){
      request('create',{session},{receipt:receipt.ref});return;
    }
    const mobile=normalizeMobile($('phone').value);
    const access_key=digits(creating?$('code').textContent:$('key').value).toLowerCase();
    if(!/^9647\d{9}$/.test(mobile)){status('أدخل رقم موبايل عراقي مثل 07XX XXX XXXX.');return;}
    if(session&&receipt){request('create',{session,mobile},{receipt:receipt.ref});return;}
    if(!/^[a-f0-9]{32}$/.test(access_key)){status('انسخ مفتاح الدخول كاملًا مثل ما ظهر بعد الطلب.');return;}
    request(creating?'create':receipt?'attach':'login',{mobile,access_key},receipt?{receipt:receipt.ref}:{});
  };
  async function request(op,credentials,extra={}){
    if(busy||!credentials)return;
    const rev=++serial;
    busy=true;$('auth').inert=true;$('profile').inert=true;
    status('لحظة من فضلك…');
    try{
      let data;
      if(credentials.session)data=await provider({op,session:credentials.session,...(op==='create'&&method!=='whatsapp'?{mobile:credentials.mobile}:{}),...extra});
      else{
      const res=await fetch(endpoint,{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(12000),body:JSON.stringify({op,...credentials,...extra})});
      if(!res.ok)throw Error('network');
      data=await res.json();
      }
      if(serial!==rev)return;
      if(!data?.ok){
        if(credentials.session&&op==='create'){status('ما تم الربط. تأكد من رقم الموبايل وأن الطلب قيد المراجعة وغير مربوط بحساب آخر. لا تعيد إرسال الطلب.');return;}
        status(op==='rate'?'تأكّد من حالة الشراء وحاول مجددًا.':receipt?'ما تم الربط. تحقّق من الرقم والمفتاح، وأن الطلب مسجّل وقيد المراجعة. لا تعيد إرسال الطلب.':'تعذّر الدخول. تأكد من رقم الموبايل ومفتاحك.');
        return;
      }
      if(op==='delete'){signedOut();clean();setTimeout(restart,0);status('تم حذف حسابك وتقييماتك.');return;}
      auth=credentials.session?{session:credentials.session}:credentials;
      if(embedded&&credentials.session)send('lc-member-state',{active:true,hasPhoto,expiresIn:Math.max(0,sessionEnd-Date.now())/1000});
      show('google-state',method==='google');show('wa-state',method==='whatsapp');show('provider',false);
      resetWhatsApp();
      receipt=null;$('key').value='';$('code').textContent='';$('phone').value='';
      draw(data);switchTo(returnToSensors||!$('calendar').hidden);returnToSensors=false;
      if(op==='rate')status(extra.stars?'تم حفظ تقييمك.':'تم حذف تقييمك.');
      if(op==='create'||op==='attach')status(credentials.session?'ربطنا الطلب بحسابك. تُضاف النقاط بعد تأكيد الشراء.':'حفظنا الطلب. للدخول مجددًا استخدم رقمك ومفتاحك الخاص.');
    }catch(err){
      if(serial===rev&&credentials.session&&(err.message==='expired'||op==='login')){
        if(embedded&&err.message==='expired')send('lc-member-state',{active:false});
        const original=receipt;clean();receipt=original;mode(!!receipt);
        status(err.message==='expired'?'انتهت الجلسة. سجّل دخول من جديد.':'تعذّر تحميل الحساب. أعد فتح طلباتي أو استخدم المفتاح.');
        if(err.message==='expired')setTimeout(restart,0);
        return;
      }
      if(serial===rev)status('تعذّر الاتصال. جرّب مرة ثانية بدون إعادة إرسال الطلب.');
    }finally{busy=false;$('auth').inert=false;$('profile').inert=false;
      if(serial===rev&&!credentials.session&&!auth&&['login','create','attach'].includes(op))restart();
    }
  }
  const node=(tag,text,cls='')=>{
    const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;
  };
  const shopMobile='9647748600445';
  let stopPair=()=>{};
  function expireSession(){
    if(!session)return;
    if(busy){sessionTimer=setTimeout(expireSession,500);return;}
    if(embedded)send('lc-member-state',{active:false});
    const original=receipt;
    clean();receipt=original;mode(!!receipt);
    status('انتهت الجلسة. سجّل دخول من جديد.');restart();
  }
  function watchPair(section,form,tag,proof,deadline,review){
    const clock=node('div','','pair-clock'),remaining=node('time',''),code=node('output',proof);
    remaining.dir=code.dir='ltr';remaining.translate=false;
    clock.append(node('span','ينتهي رقم المطابقة خلال'),remaining);
    const copy=node('button','نسخ رقم المطابقة','pair-copy'),open=node('a','افتح محادثة المتجر','primary');
    copy.type='button';
    open.href='https://wa.me/'+shopMobile;open.target='_blank';open.rel='noopener noreferrer';
    const notice=node('p','بانتظار موافقة المتجر. نحدّث الرصيد تلقائياً وأنت هنا.','pair-status');
    notice.setAttribute('role','status');
    const reload=node('button','تحديث الرصيد','pair-refresh');
    reload.type='button';
    const panel=node('div','');
    panel.append(clock,code,copy,node('p','أرسل رقم المطابقة من واتساب الرقم اللي أدخلته خلال ١٥ دقيقة. إذا ظهر «مراسلة نفسك» بدّل الحساب. لا ترسل أي رمز دخول أو تحقق.'),open,notice,reload);
    form.hidden=true;section.append(panel);
    let lastCheck=Date.now(),checking=false;
    const current=()=>panel.isConnected&&auth?.session===tag;
    function tick(){
      const seconds=Math.ceil((deadline-Date.now())/1000);
      if(seconds<=0){
        stopPair();form.hidden=false;
        form.querySelector('[role=status]').textContent='انتهت صلاحية رقم المطابقة. إذا ما تم الربط، أنشئ رقماً جديداً.';
        return false;
      }
      remaining.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      return true;
    }
    copy.onclick=async()=>{
      if(!tick())return;
      try{
        await navigator.clipboard.writeText((review?'LCARE ':'')+code.textContent);
        notice.textContent='تم النسخ. الصق الرسالة وأرسلها إلى واتساب المتجر.';
      }catch{
        if(current())window.getSelection()?.selectAllChildren?.(code);
        notice.textContent='اضغط مطوّلاً على الرقم واختر نسخ، ثم أرسله إلى واتساب المتجر.';
      }
    };
    // A chat launch is not proof of a message. Only trust the signed-in
    // account's balance after staff approval. Keep the proof in this DOM only.
    async function check(manual=false){
      if(!current()||!tick()||busy||checking)return;
      const rev=serial;
      checking=reload.disabled=true;lastCheck=Date.now();
      if(manual)notice.textContent='لحظة…';
      try{
        const fresh=await provider({op:'login',session:tag});
        if(!current()||rev!==serial||!tick())return;
        if(!fresh?.ok||!fresh.loyalty||!Array.isArray(fresh.orders))throw Error();
        if(fresh.loyalty.paired||fresh.loyalty.pair_declined){
          draw(fresh);
          $('loyalty').scrollIntoView?.({block:'nearest'});
        }else{
          notice.textContent='بعده بانتظار الموافقة. إذا أرسلت الرقم، انتظر مراجعة المتجر. ما تحتاج شراء أو إعادة إرسال.';
        }
      }catch(err){
        if(!current()||rev!==serial)return;
        if(err.message==='expired'){expireSession();return;}
        notice.textContent='تعذّر تحديث الرصيد. جرّب التحديث مرة ثانية.';
      }finally{checking=reload.disabled=false;}
    }
    reload.onclick=()=>check(true);
    const visible=()=>!document.hidden&&section.open&&!$('profile').hidden;
    const onReturn=()=>{if(tick()&&visible()&&Date.now()-lastCheck>2500)check();};
    const timer=setInterval(()=>{
      if(tick()&&visible()&&Date.now()-lastCheck>=45000)check();
    },1000);
    document.addEventListener('visibilitychange',onReturn);
    stopPair=()=>{
      clearInterval(timer);document.removeEventListener('visibilitychange',onReturn);
      code.textContent='';panel.remove();stopPair=()=>{};
    };
    tick();
  }
  function mobilePoints(perks,balance){
    if(!auth?.session)return;
    if(balance.linked_elsewhere){
      perks.append(node('p','نقاط مبيعات واتساب مرتبطة بحساب Google. سجّل الدخول به لعرضها.'));
      return;
    }
    if(method==='whatsapp'||balance.paired){
      if(balance.paired)perks.append(node('strong','تم ربط نقاط واتساب بحسابك.','pair-status'));
      perks.append(node('p',balance.paired?'رقمك مربوط حتى لو رصيدك صفر. تنضاف النقاط تلقائياً بعد تأكيد طلب الموقع أو مزامنة بيع واتساب بنفس الرقم. المزامنة قد تستغرق ١٠ دقائق.':'نقاط مشتريات واتساب الجديدة تدخل بهذا الرصيد بعد تسجيل البيع والمزامنة. التعويض والمرتجع ما يضيفون نقاط.'));
      if(balance.paired){
        const refresh=node('button','تحديث الرصيد','soft');
        refresh.type='button';
        refresh.onclick=()=>request('login',auth);
        perks.append(refresh);
      }
      return;
    }
    if(method!=='google')return;
    const section=node('details','','mobile-points');
    section.open=location.hash==='#points';
    const heading=node('summary','اربط رقم واتساب بنقاطك');
    const form=node('form',''),label=node('label','رقم واتساب الخاص بك'),input=node('input','');
    input.type='tel';input.dir='ltr';input.placeholder='07XX XXX XXXX';input.autocomplete='off';input.required=true;
    label.append(input);
    const start=node('button','إنشاء رقم مطابقة','primary'),result=node('div','','pair-status');
    result.setAttribute('role','status');
    if(balance.pair_declined){
      section.open=true;
      result.textContent='لم يوافق المتجر على الربط. تأكّد من رقم واتساب مع الفريق قبل المحاولة مجدداً.';
    }
    form.append(label,start,result);
    section.append(heading,node('p','تقدر تربط رقمك قبل أول شراء. بعد موافقة المتجر، تتجمع نقاط مشترياتك المؤكدة من واتساب والموقع بنفس الرقم تلقائياً. تفاصيل طلبات الموقع تنحفظ باختيارك فقط.'),
      node('p','بعد نجاح الربط نرسل على واتساب رسالة تأكيد واحدة فيها رصيد نقاطك ورابط حسابك.'),form);
    perks.append(section);
    form.onsubmit=async e=>{
      e.preventDefault();
      const mobile=normalizeMobile(input.value),tag=auth?.session;
      if(!tag||start.disabled||form.hidden)return;
      if(!/^9647\d{9}$/.test(mobile)){result.textContent='اكتب رقم عراقي يبدأ بـ 07.';return;}
      if(mobile===shopMobile){result.textContent='هذا رقم المتجر. استخدم رقم واتساب الخاص بك. «مراسلة نفسك» ما تربط النقاط.';return;}
      const deadline=Date.now()+15*60*1000;
      start.disabled=true;result.textContent='لحظة…';
      try{
        const data=await provider({op:'pair',session:tag,mobile,language:window.lcLang||'ar'});
        if(!section.isConnected||auth?.session!==tag)return;
        if(!data?.ok||!/^\d{10}$/.test(data.code)){result.textContent='تعذّر إنشاء رقم المطابقة. انتظر دقيقة وحاول مجدداً.';return;}
        input.value='';result.textContent='';
        watchPair(section,form,tag,data.code,deadline,data.review===true);
      }catch(err){
        if(!section.isConnected||auth?.session!==tag)return;
        if(err.message==='expired'){expireSession();return;}
        result.textContent='تعذّر الاتصال. تأكد من الإنترنت وحاول مجدداً.';
      }
      finally{start.disabled=false;}
    };
  }
  function draw(data){
    stopPair();
    savedSensors=(data.orders||[]).filter(o=>o.status==='bought')
      .flatMap(o=>(o.items||[]).filter(i=>['libre3','dexcom7'].includes(i.id))
        .map(i=>({created:Date.parse(o.date),sku:i.id,quantity:i.qty})));
    loadSensors();
    const perks=$('loyalty'), balance=data.loyalty;
    perks.replaceChildren();
    show('loyalty',!!balance);
    if(balance){
      const cash=balance.plan==='points', ready=balance.units>=balance.target;
      perks.className='card';
      perks.append(node('h2',cash?'نقاطي':'مكافأة التوصيل'));
      const label=cash?' نقطة':' طلبات مؤكدة';
      const progress=node('progress','');
      progress.max=balance.target;progress.value=Math.min(balance.units,balance.target);
      progress.setAttribute('aria-label','رصيد المكافآت');
      const number=n=>n.toLocaleString('ar-IQ');
      perks.append(node('strong',number(balance.units)+label),progress);
      if(!ready&&cash)perks.append(node('small','باقي '+number(balance.target-balance.units)+' نقطة على الخصم.'));
      if(cash)mobilePoints(perks,balance);
      perks.append(node('p',cash?'لكل ١٠٠٠ د.ع من قيمة المنتجات المؤكدة نقطة. استبدل ٥٠٠ نقطة بخصم ٥٠٠٠ د.ع على طلبك التالي.':'لكل ٥ طلبات مؤكدة تحصل على توصيل مجاني مرّة واحدة لطلبك التالي.'));
      if(ready)perks.append(node('p','مكافأتك جاهزة. اربط الطلب التالي بنفس الحساب واطلب تطبيقها من الفريق قبل تأكيده. الخصم مرة واحدة عند المراجعة، على منتجات بقيمة ٥٬٠٠٠ د.ع أو أكثر.'));
      if(cash&&balance.target===500&&balance.paired===true&&auth?.session){
        const tag=auth.session;
        window.LcareOrders?.rewardAlert(perks,async enabled=>{
          if(busy||tag!==auth?.session||sessionEnd<=Date.now())return;
          try{
            const result=await provider({op:'reward-alert',session:tag,...(typeof enabled==='boolean'?{enabled}:{}),
              ...(enabled===true?{language:window.lcLang||'ar'}:{})});
            if(tag===auth?.session&&sessionEnd>Date.now())return result;
          }catch(error){
            if(error.message==='expired'&&tag===auth?.session)expireSession();
          }
        });
      }
    }
    drawOrders(data.orders);
  }
  // Fetch only from the authenticated account. A refresh must not cancel an
  // ongoing points link or use credentials from a previous sign-in.
  async function refreshOrders(button){
    if(!auth||busy||!button.isConnected)return;
    if(!auth.session)return request('login',auth);
    const tag=auth.session,rev=serial;
    try{
      const fresh=await provider({op:'login',session:tag});
      if(!button.isConnected||busy||serial!==rev||tag!==auth?.session)return;
      if(sessionEnd<=Date.now()){expireSession();return;}
      if(fresh?.ok&&Array.isArray(fresh.orders))drawOrders(fresh.orders,true);
    }catch(error){
      if(error.message==='expired'&&tag===auth?.session)expireSession();
    }
  }
  function drawOrders(orders,refreshed=false){
    $('history').replaceChildren();
    $('track-shortcut').replaceChildren();
    if(!orders.length)$('history').append(node('p','ماكو طلبات موقع محفوظة هنا. إذا تحب تشوف تفاصيل طلبك، اختَر حفظ الطلب بعد إتمامه.','card'));
    const tracker=orders.length&&window.LcareOrders?.history($('history'),$('track-shortcut'),refreshOrders,refreshed);
    for(const order of orders){
      const card=node('article','','card');
      const received=order.status==='bought'&&order.delivered===true;
      const state={bought:'شراء مؤكّد',nobuy:'لم يكتمل',pending_payment:'بانتظار الدفع',pending:'قيد المراجعة'}[order.status]||'قيد المراجعة';
      if(tracker)tracker(card,order,state,received);
      else card.append(node('h2',new Date(order.date).toLocaleDateString('ar-IQ')),node('p',received?'تم الاستلام':state));
      for(const item of order.items){
        const row=node('div','','line');
        row.append(node('strong',item.name),node('small','الكمية '+item.qty));
        if(received){
          const group=node('div','','stars');
          group.setAttribute('role','group');group.setAttribute('aria-label','تقييم '+item.name);
          const rate=stars=>request('rate',auth,{receipt:order.ref,sku:item.id,stars});
          for(let n=1;n<=5;n++){
            const b=node('button',n<=item.rating?'★':'☆',n<=item.rating?'on':'');
            b.setAttribute('aria-label',n+' من 5');b.setAttribute('aria-pressed',String(n===item.rating));
            b.onclick=()=>rate(n);group.append(b);
          }
          row.append(node('small','قيّم المنتج. يظهر المتوسط والعدد فقط.'),group);
          if(item.rating){const clear=node('button','حذف تقييمي');clear.onclick=()=>rate(0);row.append(clear);}
        }
        card.append(row);
      }
      if(order.items.length){
        if(embedded){
          const again=node('button','أضف المنتجات للسلة','primary');
          again.onclick=()=>send('lc-repeat',{items:order.items.map(({id,qty})=>({id,qty}))});
          card.append(again);
        }else{
          const back=node('a','افتح «طلباتي» من قائمة المتجر لتكرار الطلب');back.href='/';card.append(back);
        }
      }else card.append(node('p','ماكو منتجات متاحة من هذا الطلب حاليًا.'));
      $('history').append(card);
    }
  }

  function paintSensors(){
    if(!window.LcareSensors){show('manual-plan',true);return;}
    if($('event').dataset.estimate)resetEstimate();
    const render=window.LcareSensors.render;
    const options={...plan,language:window.lcLang||'ar',
      onOpen:()=>{switchTo(true);$('switcher').scrollIntoView({block:'start'});},
      onRefresh:()=>loadSensors(),onManual:()=>manualPlan(),onSelect:resetEstimate,
      onCalendar:end=>manualPlan(end),
      onActivation:auth?.session?recordActivation:null,
      onBundles:sku=>{
        if(!['libre3','dexcom7'].includes(sku))return;
        if(embedded)send('lc-sensor-bundles',{sku});else location.assign('/#bundles');
      },
      onSignIn:()=>{returnToSensors=true;switchTo(false);startProvider();},
      onReorder:sku=>{
        if(!['libre3','dexcom7'].includes(sku))return;
        if(embedded)send('lc-sensor-open',{sku});else location.assign('/#'+sku);
      }
    };
    if(auth?.session&&method==='google')options.onLink=()=>{
      switchTo(false);
      const link=$('loyalty').querySelector('details.mobile-points');
      if(link){link.open=true;link.scrollIntoView({block:'start'});}
      else $('loyalty').scrollIntoView({block:'nearest'});
    };
    render($('sensor-compact'),{...options,compact:true});
    render($('sensor-plan'),options);
  }
  document.addEventListener('lc-language',()=>paintSensors());
  let saving=false;
  async function recordActivation(token,undo){
    const tag=auth?.session;
    if(!tag||saving||busy||!/^[a-f0-9]{64}$/.test(token))return false;
    const rev=++planRev;
    saving=true;
    const root=$('sensor-plan');
    root.inert=true;
    try{
      const next=await provider({op:undo?'sensor-undo':'sensor-today',session:tag,token});
      if(rev!==planRev||tag!==auth?.session||!next?.ok||!Array.isArray(next.items))return false;
      plan={mode:'ready',items:next.items,paired:next.paired===true};
      lastPlan=Date.now();paintSensors();return true;
    }catch(error){
      if(error.message==='expired'&&tag===auth?.session)expireSession();
      return false;
    }finally{saving=false;root.inert=false;}
  }
  // An open account can see a new sale after the scheduled sync, including
  // when the customer returns from WhatsApp. Never interrupt a calendar edit.
  function refreshWhenVisible(){
    if(!auth?.session||document.hidden||busy||saving||plan.mode==='loading'||
      !$('manual-plan').hidden||Date.now()-lastPlan<60000)return;
    if(sessionEnd<=Date.now()){expireSession();return;}
    loadSensors();
  }
  document.addEventListener('visibilitychange',refreshWhenVisible);
  setInterval(refreshWhenVisible,10*60000);
  async function loadSensors(){
    if(!auth)return;
    const rev=++planRev,tag=auth.session;
    const valid=()=>rev===planRev&&auth&&tag===auth.session;
    plan={mode:'loading'};paintSensors();
    try{
      let next;
      if(tag)next=await provider({op:'sensors',session:tag});
      else{
        const {cycles}=await import('./timeline.mjs');
        next={ok:true,items:cycles(savedSensors),paired:false};
      }
      if(!valid())return;
      if(!next?.ok||!Array.isArray(next.items))throw Error('unavailable');
      plan={mode:'ready',paired:next.paired===true,items:next.items};
    }catch(err){
      if(!valid())return;
      if(err.message==='expired'){expireSession();return;}
      plan={mode:'unavailable'};
    }
    lastPlan=Date.now();paintSensors();
  }
  async function openAccount(calendar){
    switchTo(calendar);
    if(!calendar){startProvider();return;}
    // Opening the reminder tab never creates a sign-in challenge for guests.
    const rev=planRev;
    try{
      const cfg=await provider({op:'resume'});
      if(rev!==planRev||session||auth||busy||!cfg?.active||$('calendar').hidden)return;
      useSession(cfg.session,cfg.method,cfg.expiresIn,cfg.hasPhoto);
    }catch{/* Manual calendar remains available offline. */}
  }
  // A single, private calendar event at a time explicitly chosen by the customer.
  const isoDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  $('due').min=isoDay(new Date());
  function resetEstimate(){
    if(!$('event').dataset.estimate)return;
    delete $('event').dataset.estimate;
    $('event').reset();show('manual-plan',false);
    $('google').href='https://calendar.google.com/calendar/render';
  }
  function manualPlan(end){
    resetEstimate();
    const now=Date.now();
    show('manual-plan',true);
    $('due').min=isoDay(new Date(now));
    if(Number.isSafeInteger(end)&&end>now){
      $('event').dataset.estimate='1';
      // Prepare a local reminder before the estimate, and never export automatically.
      const date=new Date(end-86400000);
      date.setHours(10,0,0,0);
      if(+date<=now||+date>=end)date.setTime(now+Math.min(3600000,(end-now)/2));
      $('due').value=isoDay(date);
      $('hour').value=String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
    }
    $('manual-plan').scrollIntoView({block:'start'});
  }
  const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  function calendarDates(){
    const at=new Date($('due').value+'T'+$('hour').value);
    if(!Number.isFinite(at.getTime())||at<=new Date()){status('اختَر يومًا ووقتًا بالمستقبل.');return;}
    return [stamp(at),stamp(new Date(at.getTime()+900000))];
  }
  $('google').onclick=e=>{
    const dates=calendarDates();if(!dates){e.preventDefault();return;}
    $('google').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:window.lcText?.('تذكير شخصي')||'تذكير شخصي',dates:dates.join('/')});
  };
  $('event').onsubmit=e=>{
    e.preventDefault();
    const dates=calendarDates();if(!dates)return;
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LCARE//Calendar//AR','BEGIN:VEVENT',
      'UID:'+crypto.randomUUID()+'@store.lcareiq.com','DTSTAMP:'+stamp(new Date()),'DTSTART:'+dates[0],'DTEND:'+dates[1],
      'SUMMARY:'+(window.lcText?.('تذكير شخصي')||'تذكير شخصي'),'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+(window.lcText?.('تذكير شخصي')||'تذكير شخصي'),
      'END:VALARM','END:VEVENT','END:VCALENDAR',''];
    if(blobURL)URL.revokeObjectURL(blobURL);
    blobURL=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    const file=document.createElement('a');file.download='reminder.ics';file.href=blobURL;
    document.body.append(file);file.click();file.remove();
    status('افتح ملف التذكير واحفظ الموعد في تقويمك حتى يصلك الإشعار.');
  };
  mode(false);
  if(embedded){
    window.addEventListener('message',event=>{
      if(event.source!==window.parent||event.origin!==location.origin)return;
      if(event.data?.type==='lc-unavailable'){status('ما اكتمل تحديث الأسعار. انتظر لحظة وجرّب مرة ثانية.');return;}
      if(event.data?.type!=='lc-init')return;
      const data=event.data;
      if(data.lang)window.lcLanguage?.(data.lang);
      document.documentElement.dataset.theme=data.theme==='dark'?'dark':'light';
      receipt=data.mode==='save'?data.receipt:null;
      mode(!!receipt);openAccount(data.mode==='reminder');
    });
    send('lc-ready');
  }else{
    if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';
    show('purchase-note',location.hash==='#points');
    openAccount(location.hash==='#reminder');
  }
})();
