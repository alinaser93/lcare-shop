import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {EncryptJWT,jwtDecrypt} from 'jose';
import {sensorPlan} from './sensors.mjs';
import {restock} from './restock.mjs';
import {rewardAlert,rewardCheck} from './reward-alert.mjs';
import {catalog} from './availability.mjs';
const db='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/rpc/lc_shop_sync';
const gateway='https://n8n-m4fm.srv2059868.hstgr.cloud/webhook/lcare-store-points-v1';
const publicKey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
export const hash=v=>createHash('sha256').update(v,'utf8').digest('hex');
export const ownerOf=key=>hash('provider:v1:'+key);
function mac(key,value){
  if(!/^[a-f0-9]{64}$/.test(key||''))throw Error('Unavailable');
  return createHmac('sha256',Buffer.from(key,'hex')).update(value).digest('hex');
}
const proof=kind=>mac(process.env.LCARE_POS_BRIDGE,'LCARE:pos-v1:'+kind);
export function phoneOwner(mobile){
  if(!/^9647[0-9]{9}$/.test(mobile))throw Error('Invalid mobile');
  return ownerOf(mac(process.env.LCARE_LOGIN_SECRET,'LCARE:v1:whatsapp:'+mobile));
}
async function post(url,headers,body){
  const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...headers},
    body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8500)});
  if(!res.ok)throw Error('Bridge unavailable');
  const data=await res.json();
  if(data?.ok!==true)throw Error('Not acknowledged');
  return data;
}
export const submit=entries=>post(db,{apikey:publicKey},{capability:proof('write'),entries});
const bot=body=>post(gateway,{'x-lcare-proof':proof('read')},body);
export const mySensors=(owner,change)=>sensorPlan(owner,{submit,bot,phoneOwner},change);
export const myStock=(body,state)=>restock(body,{
  owner:ownerOf(state.key),waMobile:state.waMobile,expires:state.exp*1000
},{submit,bot,phoneOwner,catalog});
// Capture only the approved number's opaque identifier before account deletion
// drops the link. Optional alert cleanup can never prevent deleting the account.
export async function linkedAlertCleanup(state){
  if(state.waMobile)return;
  let timer;
  try{
    const grant=await Promise.race([
      submit({op:'sensor-access',owner:ownerOf(state.key)}),
      new Promise(resolve=>{timer=setTimeout(resolve,2200);})
    ]);
    const owner=grant?.mobileOwner;
    if(typeof owner!=='string'||!/^[a-f0-9]{64}$/.test(owner)||owner===phoneOwner('9647748600445'))return;
    return ()=>bot({mode:'restock',op:'clear',owner}).then(()=>{},()=>{});
  }catch{/* Deletion remains available when the optional lookup fails. */}
  finally{clearTimeout(timer);}
}
function normalizeSales(sales){
  if(!Array.isArray(sales))throw Error('Invalid response');
  const seen=new Set();
  return sales.map(({id,version,created,phone,units})=>{
    if(![id,version,created,units].every(Number.isSafeInteger)||id<=0||units<0||version<created||seen.has(id))
      throw Error('Invalid entry');
    seen.add(id);
    return {id,version,created,units,owner:units>0?phoneOwner(phone):null};
  });
}
async function ledger(){
  return normalizeSales((await bot({mode:'pull'})).sales);
}

// Only a short-lived, single-use ticket from the confirmation workflow can
// request a balance. Neither the customer nor the caller supplies a phone,
// account, sale, or amount. Bind the authenticated ledger to that exact chat.
export async function purchaseSummary(ticket){
  if(typeof ticket!=='string'||!/^[0-9a-f]{64}$/.test(ticket))throw Error('Invalid ticket');
  const {id,version,binding,until_ms}=await bot({mode:'purchase-summary',digest:hash(ticket)});
  const now=Date.now();
  if(![id,version,until_ms].every(Number.isSafeInteger)||id<=0||version<=0||
     until_ms<=now||until_ms>now+60000||typeof binding!=='string'||!/^[0-9a-f]{64}$/.test(binding))
    throw Error('Invalid lookup');
  const {sales:raw}=await bot({mode:'pull'});
  const sales=normalizeSales(raw);
  const index=sales.findIndex(s=>s.id===id&&s.version===version&&s.units>0&&
    s.created>=Date.parse('2026-12-19T00:00:00+03:00'));
  if(index<0||until_ms<=Date.now()||!timingSafeEqual(Buffer.from(binding),
    Buffer.from(hash([ticket,id,version,raw[index].phone].join(':')))))throw Error('Sale changed');
  const sale=sales[index];
  const {earned,points,target,paired}=await submit({
    op:'purchase-summary',id,version,owner:sale.owner,sales
  });
  if(earned!==sale.units||!Number.isSafeInteger(points)||points<0||target!==500||
     typeof paired!=='boolean'||until_ms<=Date.now())throw Error('Balance unavailable');
  return {ok:true,earned,points,target,paired};
}

// A short-lived receipt can wake the server but cannot choose an outcome.
// Read the actual decision back through the authenticated private gateway.
const receipt=(ref,until)=>mac(process.env.LCARE_POS_BRIDGE,'LCARE:review-v1:'+ref+':'+until);
const noticeKey=()=>Buffer.from(proof('link-notice-v1'),'hex');
const audience='lcare:linked-whatsapp';
// This destination comes from the same number that produced the WhatsApp
// proof. It is never a field on the public decision endpoint or Telegram card.
export function sealNotice({mobile,ref,digest,until,language}){
  if(!/^9647\d{9}$/.test(mobile)||mobile==='9647748600445')throw Error('Invalid destination');
  const lang=['en','ckb'].includes(language)?language:'ar';
  return new EncryptJWT({mobile,ref,digest,until,lang})
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).setAudience(audience)
    .setIssuedAt().setExpirationTime(Math.ceil(until/1000)).encrypt(noticeKey());
}
async function notifyLinked(result,decision){
  if(!result.notice_box||!Number.isSafeInteger(result.points)||result.points<0)return 'unavailable';
  const {payload:p}=await jwtDecrypt(result.notice_box,noticeKey(),{
    audience,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],
    requiredClaims:['exp','iat'],maxTokenAge:'15m'
  });
  if(p.ref!==decision.ref||p.digest!==decision.proof||p.until!==decision.until_ms||p.until<=Date.now()||
     !/^9647\d{9}$/.test(p.mobile)||p.mobile==='9647748600445')return 'unavailable';
  // The private workflow claims the approved row before a single send.
  // If an acknowledgement is lost, do not roll back membership or retry.
  const response=await bot({mode:'linked-confirmation',ref:p.ref,proof:p.digest,
    mobile:p.mobile,lang:p.lang,points:result.points});
  return ['sent','suppressed'].includes(response.notice)?response.notice:'unconfirmed';
}
export async function registerReview(ref,digest,until_ms){
  const data=await bot({mode:'register',ref,proof:digest,until_ms,ticket:receipt(ref,until_ms)});
  return data.registered===true;
}
export async function processReview({ref,until_ms,ticket},reportNotice=()=>{}){
  if(typeof ref!=='string'||!/^[0-9a-f]{32}$/.test(ref)||!Number.isSafeInteger(until_ms)
    ||until_ms<=Date.now()||until_ms>Date.now()+900000||typeof ticket!=='string'||!/^[0-9a-f]{64}$/.test(ticket)
    ||!timingSafeEqual(Buffer.from(ticket),Buffer.from(receipt(ref,until_ms))))return 'closed';
  const decision=await bot({mode:'verdict',ref});
  if(decision.ref!==ref||decision.until_ms!==until_ms||!['approve','reject'].includes(decision.state)
    ||typeof decision.proof!=='string'||!/^[0-9a-f]{64}$/.test(decision.proof))return 'closed';
  // A verified member can start at zero. The scheduled sync backfills an
  // existing sale if the optional immediate ledger read is unavailable.
  const sales=decision.state==='approve'?await ledger().catch(()=>[]):[];
  if(until_ms<=Date.now())return 'closed';
  const result=await submit({op:'pair-decision',ref,choice:decision.state,proof:decision.proof,sales});
  if(!['linked','declined','closed','conflict'].includes(result.state))throw Error('Missing result');
  if(result.state==='linked'&&decision.state==='approve'){
    const notice=await notifyLinked(result,decision).catch(()=>'unconfirmed');
    reportNotice(notice);
  }
  return result.state;
}
export async function sync(){
  const entries=await ledger();
  const {refs}=await submit(entries);
  if(!Array.isArray(refs)||refs.length>8||refs.some(x=>typeof x!=='string'||!/^[a-f0-9]{8}$/.test(x)))throw Error('Invalid review');
  if(refs.length && (await bot({mode:'preview',refs})).preview!==true)throw Error('Review not acknowledged');
  return {checked:entries.length,previews:refs.length};
}

const rewardKey=()=>Buffer.from(proof('reward-check-v1'),'hex');
export const myRewardAlert=(body,state)=>rewardAlert(body,{
  owner:ownerOf(state.key),expires:state.exp*1000
},{submit,bot,phoneOwner,key:rewardKey});
export const verifyRewardAlert=body=>rewardCheck(body,{submit,phoneOwner,key:rewardKey});
