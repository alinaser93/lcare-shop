// Only the production store may establish a session. The browser receives an
// encrypted, HTTP-only cookie and a per-session anti-confusion tag, never an
// account key, Google subject, profile or order data in a URL.
import {createHmac, randomBytes, randomInt} from 'node:crypto';
import {ownerOf,phoneOwner,hash,submit,registerReview,sealNotice,mySensors,myStock,myRewardAlert,linkedAlertCleanup} from '../lib/pos.mjs';
import {validStockRequest} from '../lib/restock.mjs';
import {enrichShipments} from '../lib/waseet.mjs';
import {validRewardRequest} from '../lib/reward-alert.mjs';
import {createRemoteJWKSet, jwtVerify, EncryptJWT, jwtDecrypt} from 'jose';

export const config={rateLimit:{windowLimit:90,windowSize:60,aggregateBy:['ip','domain']}};
const site='https://store.lcareiq.com';
const member='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/rpc/lc_member';
const publicKey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
const google=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),
  {timeoutDuration:4500,cacheMaxAge:600000,cooldownDuration:30000});
const cookieName='__Host-lcareMember';
// Only a verified Google login gets two hours. Challenges and WhatsApp
// sessions retain their original lifetime. Reading a session never renews it.
const defaultLifetime=20*60,googleLifetime=2*60*60;
const instant=()=>Math.floor(Date.now()/1000);
const random=()=>randomBytes(24).toString('base64url');
const fail=(status=401)=>send({ok:false},status);
function send(value,status=200,cookie){
  const headers={
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'private, no-store, max-age=0',
    'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Referrer-Policy':'no-referrer'
  };
  if(cookie!==undefined)headers['Set-Cookie']=cookieName+'='+(cookie?cookie.value:'')+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(cookie?cookie.maxAge:0);
  return new Response(JSON.stringify(value),{status,headers});
}
// The profile URL is optional, never an identity or an authorization claim.
// Accept only a verified Google profile path. Keep it inside the sealed session.
function picturePath(value){
  if(typeof value!=='string'||value.length>512)return;
  return /^https:\/\/lh3\.googleusercontent\.com(\/a-?\/[A-Za-z0-9_=-]+)$/.exec(value)?.[1];
}
async function portrait(state,tag){
  const authenticated=state.key&&state.tag&&(!tag||tag===state.tag);
  const headers={
    'Cache-Control':'private, no-store, max-age=0','Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
  };
  const respond=(bytes=null)=>{
    const remaining=authenticated?Math.max(0,state.exp-instant()):0;
    headers['X-Lcare-Seconds']=String(remaining);
    return bytes&&remaining?new Response(bytes,{headers}):new Response(null,{status:204,headers});
  };
  if(!authenticated||state.waMobile||!state.photo)return respond();
  const url='https://lh3.googleusercontent.com'+state.photo;
  if(!picturePath(url))return respond();
  try{
    const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',
      signal:AbortSignal.timeout(3000),headers:{Accept:'image/jpeg,image/png,image/webp'}});
    const type=response.headers.get('content-type')?.split(';')[0].toLowerCase();
    const limit=128*1024;
    if(!response.ok||!['image/jpeg','image/png','image/webp'].includes(type)||
       Number(response.headers.get('content-length'))>limit){
      await response.body?.cancel();
      return respond();
    }
    const parts=[];
    let size=0;
    for await(const chunk of response.body){
      size+=chunk.byteLength;
      if(size>limit)return respond();
      parts.push(chunk);
    }
    headers['Content-Type']=type;
    return respond(size?Buffer.concat(parts):null);
  }catch{return respond();}
}
// Dedicated, prepaid LCARE sender only. No automatic route, shared sender,
// SMS fallback, raw codes in storage or forwarding client hints to OTPIQ.
const gateway='https://api.otpiq.com/api';
const rpc=member.replace(/lc_member$/,'lc_otp');
const iraqi=mobile=>typeof mobile==='string'&&/^9647[0-9]{9}$/.test(mobile);
const unavailable=()=>send({ok:false,reason:'unavailable'});
const actionDenied=()=>send({ok:false,reason:'invalid'});
let readiness;
async function gatewayCall(path,payload){
  const res=await fetch(gateway+path,{method:payload?'POST':'GET',
    headers:{Authorization:'Bearer '+process.env.LCARE_OTPIQ_API_KEY,
      Accept:'application/json',...(payload?{'Content-Type':'application/json'}:{})},
    ...(payload?{body:JSON.stringify(payload)}:{}),redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(payload?5500:2500)});
  if(!res.ok)throw Error('gateway');
  return res.json();
}
async function senderReady(){
  const {LCARE_OTPIQ_SENDER:sender,LCARE_OTPIQ_TEMPLATE:template,LCARE_OTPIQ_API_KEY:key,
    LCARE_OTP_CAPABILITY:capability}=process.env;
  if(!iraqi(sender)||!/^sk_live\S{12,}$/.test(key||'')||!/^[0-9a-f]{64}$/.test(capability||'')||
     !/^[a-z0-9_]{1,128}$/.test(template||''))return null;
  const id=sender+':'+template;
  if(readiness?.id===id&&readiness.until>instant())return readiness.value;
  const resolve=async()=>{
    const [info,result]=await Promise.all([gatewayCall('/info'),gatewayCall('/whatsapp/resources')]);
    const data=result.data;
    if(info?.projectName!=='LCARE IQ Store'||!Number.isFinite(info.credit)||info.credit<=0||
       result.success!==true||data?.project?.slug!=='lcare-iq-store')return null;
    const matches=[];
    for(const business of data.businesses||[])for(const account of business.whatsappAccounts||[]){
      if(account.accountReviewStatus!=='APPROVED'||account.businessVerificationStatus!=='verified'||
         account.banState||!account.templates?.some(t=>t.name===template&&t.category==='AUTHENTICATION'&&t.status==='APPROVED'))continue;
      for(const phone of account.phoneNumbers||[]){
        if(phone.status!=='CONNECTED'||phone.codeVerificationStatus!=='VERIFIED'||
           (phone.phoneNumber||phone.displayPhoneNumber||'').replace(/\D/g,'')!==sender)continue;
        if(!/^[0-9a-f]{24}$/i.test(account.id)||!/^[0-9a-f]{24}$/i.test(phone.id))continue;
        matches.push({whatsappAccountId:account.id,whatsappPhoneId:phone.id,templateName:template});
      }
    }
    return matches.length===1?matches[0]:null;
  };
  readiness={id,until:instant()+120,value:resolve().catch(()=>null)};
  return readiness.value;
}
async function attempt(op,challenge,mobile,derive,{ip,code}={}){
  const tag=label=>derive('otp:'+label).toString('hex');
  const record={op,challenge,capability:process.env.LCARE_OTP_CAPABILITY,
    phone_tag:tag('number:'+mobile),ip_tag:ip?tag('ip:'+ip):null,
    code_tag:code?tag('proof:'+challenge+':'+mobile+':'+code):null};
  const res=await fetch(rpc,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},
    body:JSON.stringify(record),redirect:'error',signal:AbortSignal.timeout(2700)});
  if(!res.ok)throw Error('otp');
  return res.json();
}
async function whatsapp(body,state,ip,derive,pack){
  const {op}=body;
  if(op==='wa-verify'){
    const {wa}=state;
    if(!wa||body.challenge!==wa.challenge||wa.until<=instant())return send({ok:false,reason:'expired'});
    if(typeof body.code!=='string'||!/^[0-9]{6}$/.test(body.code))return actionDenied();
    const used=await attempt('consume',wa.challenge,wa.mobile,derive,{code:body.code});
    if(used?.ok!==true)return used?.reason==='invalid'?actionDenied():unavailable();
    const key=derive('whatsapp:'+wa.mobile).toString('hex'),tag=random();
    return send({ok:true,session:tag,method:'whatsapp'},200,await pack({key,tag,waMobile:wa.mobile}));
  }
  const mobile=body.mobile;
  if(!ip||!iraqi(mobile)||mobile===process.env.LCARE_OTPIQ_SENDER)return unavailable();
  const route=await senderReady();
  if(!route)return unavailable();
  const challenge=randomBytes(32).toString('hex'),code=String(randomInt(100000,1000000));
  const result=await attempt('reserve',challenge,mobile,derive,{ip,code});
  if(result?.reason==='throttled')return send({ok:false,reason:'limit',retry:result.retry});
  if(result?.ok!==true)return unavailable();
  const wa={challenge,mobile,until:instant()+300};
  try{
    const sent=await gatewayCall('/sms',{phoneNumber:mobile,smsType:'verification',
      verificationCode:code,provider:'whatsapp',...route});
    if(!sent?.smsId||sent.canCover===false)throw Error('delivery');
    if((await attempt('sent',challenge,mobile,derive))?.ok!==true)throw Error('confirmation');
    return send({ok:true,challenge,retry:60},200,await pack({nonce:state.nonce,wa}));
  }catch{
    readiness=null;
    await attempt('cancel',challenge,mobile,derive).catch(()=>{});
    return unavailable();
  }
}

export default async function handler(req,context){
  if(req.method!=='POST')return fail(405);
  if(new URL(req.url).origin!==site||req.headers.get('origin')!==site||
     (req.headers.get('sec-fetch-site')||'same-origin')!=='same-origin')return fail(403);
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail(415);
  if(Number(req.headers.get('content-length'))>9000)return fail(413);
  const clientId=process.env.LCARE_GOOGLE_CLIENT_ID, secret=process.env.LCARE_LOGIN_SECRET;
  const googleEnabled=/^[0-9]+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId||'');
  if(!/^[\da-f]{64}$/.test(secret||''))return fail(503);
  const derive=label=>createHmac('sha256',Buffer.from(secret,'hex')).update('LCARE:v1:'+label).digest();
  const seal=derive('cookie');
  const pack=async (body,maxAge=defaultLifetime)=>{
    const now=instant();
    const value=await new EncryptJWT(body).setProtectedHeader({alg:'dir',enc:'A256GCM'})
      .setAudience(site).setIssuedAt(now).setExpirationTime(now+maxAge).encrypt(seal);
    return {value,maxAge};
  };
  let body;
  try{
    const raw=await req.text();
    if(raw.length>9000)return fail(413);
    body=JSON.parse(raw);
    if(!body||typeof body.op!=='string')return fail(400);
  }catch{return fail(400);}
  let state={};
  const cookie=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='));
  if(cookie)try{
    const {payload}=await jwtDecrypt(cookie.slice(cookieName.length+1),seal,
      {audience:site,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],requiredClaims:['exp','iat']});
    state=payload;
  }catch{/* expired or missing cookies can only start a fresh challenge */}
  const active=!!state.key&&!!state.tag;
  // Restoring the header neither creates an anonymous challenge nor renews a session.
  if(body.op==='portrait')return portrait(state,body.session);
  if(body.op==='start'||body.op==='resume'){
    if(active)return send({ok:true,active:true,session:state.tag,method:state.waMobile?'whatsapp':'google',
      hasPhoto:!!state.photo,expiresIn:Math.max(0,state.exp-instant())});
    if(body.op==='resume')return send({ok:true,active:false});
    const config={ok:true,active:false,clientId:googleEnabled?clientId:undefined,
      whatsapp:body.whatsapp===true&&!!(await senderReady())};
    // Reuse the current challenge across the homepage and the same-origin
    // account frame so that simultaneous openings cannot race each other.
    if(state.nonce&&state.exp>instant()+90)return send({...config,nonce:state.nonce});
    const nonce=random();
    return send({...config,nonce},200,await pack({nonce}));
  }
  if(body.op==='wa-send'||body.op==='wa-verify'){
    if(active||!state.nonce)return fail();
    try{return await whatsapp(body,state,context?.ip,derive,pack);}
    catch{return unavailable();}
  }
  if(body.op==='verify'){
    if(!googleEnabled||active||!state.nonce||typeof body.credential!=='string'||body.credential.length>8200)return fail();
    try{
      const {payload:p}=await jwtVerify(body.credential,google,{
        issuer:['https://accounts.google.com','accounts.google.com'],audience:clientId,algorithms:['RS256'],
        requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'5m',clockTolerance:5
      });
      if(p.aud!==clientId||(p.azp&&p.azp!==clientId)||p.nonce!==state.nonce||p.iat<state.iat-5||
         typeof p.sub!=='string'||!p.sub.length||p.sub.length>255)return fail();
      const key=derive('google:'+p.sub).toString('hex'),tag=random();
      const photo=picturePath(p.picture);
      return send({ok:true,session:tag,hasPhoto:!!photo,expiresIn:googleLifetime},200,await pack({key,tag,photo},googleLifetime));
    }catch{return fail();}
  }
  if(!active||state.tag!==body.session)return fail();
  if(body.op==='logout')return send({ok:true},200,'');
  if(body.op==='reward-alert'){
    if(!validRewardRequest(body))return fail(400);
    try{return send(await myRewardAlert(body,state));}
    catch{return send({ok:false});}
  }
  if(['stock-list','stock-watch','stock-cancel'].includes(body.op)){
    if(!validStockRequest(body))return fail(400);
    try{return send(await myStock(body,state));}
    catch{return unavailable();}
  }
  if(['sensors','sensor-today','sensor-undo'].includes(body.op)){
    const editing=body.op!=='sensors';
    if(Object.keys(body).sort().join(',')!==(editing?'op,session,token':'op,session')||
       editing&&(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token)))return fail(400);
    const change=editing?{op:body.op,token:body.token,expires:state.exp*1000}:undefined;
    try{return send(await mySensors(ownerOf(state.key),change));}
    catch{return send({ok:false});}
  }
  if(body.op==='pair'){
    // The inbox receiving a match cannot also be its customer sender.
    if(state.waMobile||!iraqi(body.mobile)||body.mobile==='9647748600445')return fail(400);
    try{
      const code=String(randomInt(10000000000)).padStart(10,'0');
      const ref=randomBytes(16).toString('hex'),proof=hash(body.mobile+':'+code),until=Date.now()+900000;
      // The private ledger salts this tag again. It can count future guest
      // website purchases without giving this account access to their receipts.
      const web_tag=hash('LCARE:web-points:v1:'+body.mobile);
      const notice_box=await sealNotice({mobile:body.mobile,ref,digest:proof,until,language:body.language});
      await submit({op:'pair',owner:ownerOf(state.key),mobile_owner:phoneOwner(body.mobile),proof,ref,web_tag,notice_box});
      // If the private bot is offline, the existing signed staff panel still works.
      const review=await registerReview(ref,proof,until).catch(()=>false);
      return send({ok:true,code,review});
    }catch{return send({ok:false});}
  }
  const cartReward=body.op==='cart-reward';
  if(cartReward){
    if(Object.keys(body).sort().join(',')!=='op,session')return fail(400);
  }else if(!['login','create','rate','delete'].includes(body.op))return fail(400);
  const input={op:cartReward?'login':body.op,access_key:state.key};
  if(body.op==='create'||body.op==='rate'){
    if(typeof body.receipt!=='string'||!/^ord_[a-f0-9]{24}$/.test(body.receipt))return fail(400);
    input.receipt=body.receipt;
    if(body.op==='create'){
      // A WhatsApp account can only bind a receipt made with the verified number.
      if(state.waMobile&&body.mobile!==undefined&&body.mobile!==state.waMobile)return fail(400);
      input.mobile=state.waMobile||body.mobile;
      if(!iraqi(input.mobile))return fail(400);
    }else{
      if(typeof body.sku!=='string'||!/^[\w-]{1,64}$/.test(body.sku)||!Number.isInteger(body.stars)||body.stars<0||body.stars>5)return fail(400);
      input.stars=body.stars;input.sku=body.sku;
    }
  }
  try{
    const clearAlerts=body.op==='delete'?await linkedAlertCleanup(state):undefined;
    const res=await fetch(member,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},
      body:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(7500)});
    if(!res.ok)return fail(502);
    const data=await res.json();
    if(!data?.ok)return send({ok:false});
    if(cartReward){
      // The storefront only needs a verified points balance. Never forward
      // account orders, linked numbers or review details to the cart.
      if(state.exp<=instant())return fail();
      const b=data.loyalty;
      if(b?.plan!=='points'||b.target!==500||!Number.isSafeInteger(b.units)||b.units<0)return send({ok:false});
      return send({ok:true,units:b.units,target:b.target});
    }
    if(body.op==='delete'){
      if(clearAlerts)try{
        const cleanup=clearAlerts();
        if(context?.waitUntil)context.waitUntil(cleanup);else await cleanup;
      }catch{/* Never retry a committed deletion. */}
      return send({ok:true},200,'');
    }
    if(!Array.isArray(data.orders))return fail(502);
    if(body.op==='login'){
      data.orders=await enrichShipments(data.orders).catch(()=>data.orders);
      if(state.exp<=instant())return fail();
    }
    return send({ok:true,orders:data.orders,loyalty:data.loyalty});
  }catch{return fail(502);}
}
