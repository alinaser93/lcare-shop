import {createHash,createHmac} from 'node:crypto';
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
export async function sync(){
  const {sales}=await bot({mode:'pull'});
  if(!Array.isArray(sales))throw Error('Invalid response');
  const seen=new Set();
  const entries=sales.map(({id,version,created,phone,units})=>{
    if(![id,version,created,units].every(Number.isSafeInteger)||id<=0||units<0||version<created||seen.has(id))
      throw Error('Invalid entry');
    seen.add(id);
    return {id,version,created,units,owner:units>0?phoneOwner(phone):null};
  });
  const {refs}=await submit(entries);
  if(!Array.isArray(refs)||refs.length>8||refs.some(x=>typeof x!=='string'||!/^[a-f0-9]{8}$/.test(x)))throw Error('Invalid review');
  if(refs.length && (await bot({mode:'preview',refs})).preview!==true)throw Error('Review not acknowledged');
  return {checked:entries.length,previews:refs.length};
}
