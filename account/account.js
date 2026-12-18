// Loaded only when requested. No tracking, storage, or network requests for calendar reminders.
(() => {
  'use strict';
  const $=id=>document.getElementById(id), embedded=window.parent!==window;
  const endpoint='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/rpc/lc_member', apiKey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
  const send=(type,extra={})=>window.parent.postMessage({type,...extra},location.origin);
  let receipt=null,creating=false,auth=null,busy=false,serial=0,blobURL;
  const show=(id,visible)=>{$(id).hidden=!visible;};
  const useGoogle=true;
  let session='',started=false,attempt=0;
  async function provider(payload){
    const res=await fetch('/.netlify/functions/lcare-auth',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},cache:'no-store',referrerPolicy:'origin',
      redirect:'error',signal:AbortSignal.timeout(12000),body:JSON.stringify(payload)});
    if(res.status===401)throw Error('expired');
    if(!res.ok)throw Error('unavailable');
    return res.json();
  }
  function useSession(tag){
    if(!tag||auth||busy)return;
    session=tag;
    show('provider',false);
    $('key').value='';$('code').textContent='';
    if(!receipt){request('login',{session});return;}
    show('key-entry',false);show('new-key',false);show('change-mode',false);
    show('skip-attach',false);show('leave-google',true);
    $('key').required=$('saved').required=false;
    $('title').textContent='ربط الطلب بحساب Google';
    $('intro').textContent='أكد رقم الموبايل اللي طلبت بيه حتى ينضاف هذا الطلب لحسابك. الربط اختياري ومتاح قبل تأكيد الشراء وخلال ٤٨ ساعة.';
    $('submit').textContent='اربط الطلب واجمع نقاطي';status('');
  }
  async function startProvider(){
    if(!useGoogle||started||auth||busy||$('auth').hidden)return;
    started=true;
    const version=++attempt, rev=serial;
    const current=()=>version===attempt&&serial===rev&&!auth&&!busy&&!session;
    try{
      const cfg=await provider({op:'start'});
      if(!current()||!cfg?.ok)return;
      if(cfg.active){useSession(cfg.session);return;}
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
          if(!current()||!result?.credential||$('auth').hidden)return;
          busy=true;$('auth').inert=true;status('نتحقق من حساب Google…');
          let verified;
          try{verified=await provider({op:'verify',credential:result.credential});}
          catch{}finally{busy=false;$('auth').inert=false;}
          if(!current())return;
          if(verified?.ok&&verified.session)useSession(verified.session);
          else{status('ما اكتمل دخول Google. جرّب من جديد أو استخدم مفتاحك.');restart();}
        }});
      show('provider',true);
      api.renderButton($('google-signin'),{type:'standard',shape:'pill',size:'large',
        theme:'outline',text:'continue_with',locale:'ar',width:Math.min(320,Math.max(200,window.innerWidth-90))});
    }catch{if(current())show('provider',false);}
  }
  function restart(){
    started=false;show('provider',false);$('google-signin').replaceChildren();startProvider();
  }
  async function logout(){
    const tag=session;
    const original=receipt;
    clean();receipt=original;mode(!!receipt);
    if(tag){
      try{window.google?.accounts?.id?.disableAutoSelect();await provider({op:'logout',session:tag});}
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
  }
  function mode(create){
    creating=!!(create&&receipt);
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
    ++serial;++attempt;session='';show('provider',false);show('leave-google',false);show('google-state',false);
    auth=null;receipt=null;
    $('login').reset();$('code').textContent='';$('key').value='';$('phone').value='';
    $('history').replaceChildren();$('loyalty').replaceChildren();show('loyalty',false);
    show('confirm',false);show('delete',true);mode(false);switchTo(false);
    if(blobURL)URL.revokeObjectURL(blobURL);
  }
  function exit(){
    clean();if(embedded)send('lc-close');else location.replace('/');
  }
  $('exit').onclick=exit;
  window.addEventListener('keydown',event=>{if(event.key==='Escape')exit();});
  window.addEventListener('pagehide',clean);
  $('orders-tab').onclick=()=>{switchTo(false);startProvider();};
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
  $('login').onsubmit=e=>{
    e.preventDefault();
    const raw=digits($('phone').value), mobile=raw.replace(/^(?:(?:\+|00)?964|0)?(?=7\d{9}$)/,'964');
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
      if(credentials.session)data=await provider({op,session:credentials.session,...(op==='create'?{mobile:credentials.mobile}:{}),...extra});
      else{
      const res=await fetch(endpoint,{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(12000),body:JSON.stringify({op,...credentials,...extra})});
      if(!res.ok)throw Error('network');
      data=await res.json();
      }
      if(serial!==rev)return;
      if(!data?.ok){
        if(credentials.session&&op==='create'){status('ما تم الربط. تأكد من رقم الطلب وأنه قيد المراجعة وغير مربوط بحساب آخر. لا تعيد إرسال الطلب.');return;}
        status(op==='rate'?'تأكّد من حالة الشراء وحاول مجددًا.':receipt?'ما تم الربط. تحقّق من الرقم والمفتاح، وأن الطلب مسجّل وقيد المراجعة. لا تعيد إرسال الطلب.':'تعذّر الدخول. تأكد من رقم الموبايل ومفتاحك.');
        return;
      }
      if(op==='delete'){clean();setTimeout(restart,0);status('تم حذف حسابك وتقييماتك.');return;}
      auth=credentials.session?{session:credentials.session}:credentials;
      show('google-state',!!credentials.session);show('provider',false);
      receipt=null;$('key').value='';$('code').textContent='';$('phone').value='';
      draw(data);switchTo(!$('calendar').hidden);
      if(op==='rate')status(extra.stars?'تم حفظ تقييمك.':'تم حذف تقييمك.');
      if(op==='create'||op==='attach')status(credentials.session?'ربطنا الطلب بحسابك. تُضاف النقاط بعد تأكيد الشراء.':'حفظنا الطلب. للدخول مجددًا استخدم رقمك ومفتاحك الخاص.');
    }catch(err){
      if(serial===rev&&credentials.session&&(err.message==='expired'||op==='login')){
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
  function draw(data){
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
      perks.append(node('p',cash?'لكل ١٠٠٠ د.ع من قيمة المنتجات المؤكدة نقطة. استبدل ٥٠٠ نقطة بخصم ٥٠٠٠ د.ع على طلبك التالي.':'لكل ٥ طلبات مؤكدة تحصل على توصيل مجاني مرّة واحدة لطلبك التالي.'));
      if(ready)perks.append(node('p','مكافأتك جاهزة. اربط الطلب التالي بنفس الحساب واطلب تطبيقها من الفريق قبل تأكيده. الخصم مرة واحدة عند المراجعة، على منتجات بقيمة ٥٬٠٠٠ د.ع أو أكثر.'));
    }
    $('history').replaceChildren();
    if(!data.orders.length)$('history').append(node('p','بعد ما تكمل أول طلب، اختَر حفظ الطلب واربطه بحساب Google حتى تتجمع نقاطك هنا.','card'));
    for(const order of data.orders){
      const card=node('article','','card');
      const state={bought:'شراء مؤكّد',nobuy:'لم يكتمل',pending_payment:'بانتظار الدفع',pending:'قيد المراجعة'}[order.status];
      const date=new Date(order.date).toLocaleDateString('ar-IQ',{day:'numeric',month:'long',year:'numeric'});
      card.append(node('h2',date),node('p',state));
      for(const item of order.items){
        const row=node('div','','line');
        row.append(node('strong',item.name),node('small','الكمية '+item.qty));
        if(order.status==='bought'){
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

  // A single, private calendar event at a time explicitly chosen by the customer.
  const isoDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  $('due').min=isoDay(new Date());
  const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  function calendarDates(){
    const at=new Date($('due').value+'T'+$('hour').value);
    if(!Number.isFinite(at.getTime())||at<=new Date()){status('اختَر يومًا ووقتًا بالمستقبل.');return;}
    return [stamp(at),stamp(new Date(at.getTime()+900000))];
  }
  $('google').onclick=e=>{
    const dates=calendarDates();if(!dates){e.preventDefault();return;}
    $('google').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'تذكير شخصي',dates:dates.join('/')});
  };
  $('event').onsubmit=e=>{
    e.preventDefault();
    const dates=calendarDates();if(!dates)return;
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LCARE//Calendar//AR','BEGIN:VEVENT',
      'UID:'+crypto.randomUUID()+'@store.lcareiq.com','DTSTAMP:'+stamp(new Date()),'DTSTART:'+dates[0],'DTEND:'+dates[1],
      'SUMMARY:تذكير شخصي','BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:تذكير شخصي',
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
      document.documentElement.dataset.theme=data.theme==='dark'?'dark':'light';
      receipt=data.mode==='save'?data.receipt:null;
      mode(!!receipt);switchTo(data.mode==='reminder');startProvider();
    });
    send('lc-ready');
  }else{
    if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';
    switchTo(location.hash==='#reminder');startProvider();
  }
})();
