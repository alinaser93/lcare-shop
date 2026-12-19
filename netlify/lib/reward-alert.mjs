import {EncryptJWT,jwtDecrypt} from 'jose';
import {salePhone} from './restock.mjs';

const audience='lcare:reward-check:v1',seconds=90*86400;
const store='9647748600445';
const language=value=>['ar','en','ckb'].includes(value);
const validOwner=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const mobile=value=>typeof value==='string'&&/^9647[0-9]{9}$/.test(value)&&value!==store;
const validGrant=(owner,mobileOwner,phoneOwner)=>validOwner(owner)&&validOwner(mobileOwner)&&
  owner!==mobileOwner&&mobileOwner!==phoneOwner(store);
const now=()=>Math.floor(Date.now()/1000);
const rejected=()=>({ok:false});

export function validRewardRequest(body){
  if(!body||body.op!=='reward-alert'||typeof body.session!=='string'||!body.session)return false;
  const keys=Object.keys(body).sort().join(',');
  if(keys==='op,session')return true;
  if(keys==='enabled,op,session')return typeof body.enabled==='boolean';
  return keys==='enabled,language,op,session'&&body.enabled===true&&language(body.language);
}

// This ticket is passed directly from the server to the private workflow.
// It authorizes an eligibility check only. It carries no balance or order data.
async function seal({owner,mobileOwner,phone,lang},key){
  const issued=now();
  return new EncryptJWT({owner,mobileOwner,phone,lang})
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).setAudience(audience)
    .setIssuedAt(issued).setExpirationTime(issued+seconds).encrypt(key());
}
export async function rewardAlert(body,account,{submit,bot,phoneOwner,key}){
  const live=()=>Number.isSafeInteger(account.expires)&&account.expires>Date.now();
  const {owner}=account;
  if(!validRewardRequest(body)||!live()||!validOwner(owner))return rejected();
  const grant=await submit({op:'sensor-access',owner});
  const mobileOwner=grant?.mobileOwner;
  if(!live()||grant?.ok!==true||!validGrant(owner,mobileOwner,phoneOwner))return rejected();
  const op=body.enabled===undefined?'list':body.enabled?'watch':'cancel';
  const payload={mode:'reward-alert',op,owner:mobileOwner};
  // Always support reading or cancelling without a new sale or phone lookup.
  if(op==='watch'){
    const matches=v=>mobile(v)&&phoneOwner(v)===mobileOwner;
    let phone=await salePhone(grant.sales,matches,bot);
    if(!live())return rejected();
    if(!phone){
      const list=await bot({mode:'restock',op:'list',owner:mobileOwner});
      if(!live()||list?.ok!==true||!Array.isArray(list.records))return rejected();
      phone=list.records.find(r=>r&&typeof r.sku==='string'&&/^[a-z0-9][a-z0-9_-]{0,59}$/.test(r.sku)&&matches(r.phone))?.phone;
    }
    if(!matches(phone))return {ok:false,reason:'mobile'};
    const lang=body.language||'ar';
    const ticket=await seal({owner,mobileOwner,phone,lang},key);
    Object.assign(payload,{phone,lang,ticket});
  }
  if(!live())return rejected();
  const reply=await bot(payload);
  if(!live()||reply?.ok!==true)return rejected();
  const enabled=op==='list'?reply.enabled:reply.watching;
  if(typeof enabled!=='boolean'||(op!=='list'&&enabled!==body.enabled))return rejected();
  return {ok:true,enabled};
}

export function validRewardCheck(body){
  return !!body&&Object.keys(body).sort().join(',')==='lang,phone,ticket'&&
    mobile(body.phone)&&language(body.lang)&&typeof body.ticket==='string'&&
    /^[\w-]{39}\.\.[\w-]{16}\.[\w-]{343,344}\.[\w-]{22}$/.test(body.ticket);
}
export async function rewardCheck(body,{submit,phoneOwner,key}){
  if(!validRewardCheck(body))return rejected();
  const {payload:p}=await jwtDecrypt(body.ticket,key(),{
    audience,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],
    requiredClaims:['exp','iat'],maxTokenAge:seconds
  });
  if(p.aud!==audience||!Number.isSafeInteger(p.iat)||p.iat>now()||p.exp!==p.iat+seconds||
     p.phone!==body.phone||p.lang!==body.lang||!validGrant(p.owner,p.mobileOwner,phoneOwner)||
     phoneOwner(body.phone)!==p.mobileOwner)return rejected();
  // Check the current mapping and current balance again at approval time.
  const response=await submit({op:'reward-check',owner:p.owner,mobileOwner:p.mobileOwner});
  if(response?.ok!==true||typeof response.eligible!=='boolean'||p.exp<=now())return rejected();
  return {ok:true,eligible:response.eligible};
}
