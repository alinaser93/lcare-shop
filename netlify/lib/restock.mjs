// Private WhatsApp opt-ins. The storefront only receives product ids,
// current availability and whether a verified contact can be used.
const skuOk=sku=>typeof sku==='string'&&/^[a-z0-9][a-z0-9_-]{0,59}$/.test(sku);
const mobileOk=phone=>typeof phone==='string'&&/^9647[0-9]{9}$/.test(phone)&&phone!=='9647748600445';
const ownerOk=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const denied=(reason='unavailable')=>({ok:false,reason});

export function validStockRequest(body){
  const keys=Object.keys(body).sort().join(',');
  if(body.op==='stock-list')
    return keys==='op,session'||(keys==='op,probe,session'&&typeof body.probe==='boolean');
  if(!skuOk(body.sku))return false;
  if(body.op==='stock-cancel')return keys==='op,session,sku';
  return body.op==='stock-watch'&&['ar','en','ckb'].includes(body.language)&&
    (keys==='language,op,session,sku'||keys==='language,mobile,op,session,sku');
}

// Ask for only the member's explicit POS sale references. If none match,
// require the customer to type their already linked mobile on this request.
export async function salePhone(sales,match,bot){
  if(!Array.isArray(sales)||!sales.length||sales.length>100||
     sales.some(x=>!Number.isSafeInteger(x?.id)||x.id<1||!Number.isSafeInteger(x.created)))return;
  const approved=new Map(sales.map(s=>[s.id,s.created]));
  if(approved.size!==sales.length)return;
  const {sensors}=await bot({mode:'sensor-plan',ids:[...approved.keys()]});
  if(Array.isArray(sensors))return sensors.find(s=>s&&approved.has(s.id)&&
    approved.get(s.id)===s.created&&match(s.phone))?.phone;
}

export async function restock(body,account,{submit,bot,phoneOwner,catalog}){
  const live=()=>Number.isSafeInteger(account.expires)&&account.expires>Date.now();
  if(!validStockRequest(body)||!live()||!ownerOk(account.owner))return denied();
  const listing=body.op==='stock-list';
  const empty={ok:true,linked:false,canNotify:false,items:[]};
  let owner,phone,sales;
  if(account.waMobile!==undefined){
    if(!mobileOk(account.waMobile)||phoneOwner(account.waMobile)!==account.owner)return denied();
    phone=account.waMobile;owner=account.owner;
  }else{
    const grant=await submit({op:'sensor-access',owner:account.owner});
    if(grant.mobileOwner===null)return listing?empty:denied('mobile');
    owner=grant.mobileOwner;sales=grant.sales;
  }
  if(!live()||!ownerOk(owner)||owner===phoneOwner('9647748600445'))return denied();
  const match=value=>mobileOk(value)&&phoneOwner(value)===owner;
  if(body.op==='stock-cancel'){
    // Cancellation remains available when a product has been taken down.
    const reply=await bot({mode:'restock',op:'cancel',owner,sku:body.sku});
    return reply.watching===false?{ok:true,watching:false}:denied();
  }
  if(body.mobile!==undefined){
    if(!match(body.mobile))return denied('mobile');
    phone=body.mobile;
  }
  let records=[];
  if(listing||!phone){
    const reply=await bot({mode:'restock',op:'list',owner});
    if(!Array.isArray(reply.records))return denied();
    records=reply.records.filter(r=>r&&skuOk(r.sku)&&match(r.phone));
    phone=phone||records[0]?.phone;
  }
  if(!phone&&(!listing||body.probe===true)&&live()){
    phone=await salePhone(sales,match,bot).catch(()=>undefined);
  }
  if(!live())return denied();
  if(listing&&!records.length)return {...empty,linked:true,canNotify:!!phone};
  // Existing, verified alerts must still be cancellable during a catalogue
  // outage. Missing stock is never evidence that an item is back or eligible.
  const products=await catalog().catch(()=>listing?[]:null);
  if(!Array.isArray(products)||!live())return denied();
  const stock=new Map(products.filter(p=>p&&skuOk(p.sku)&&typeof p.available==='boolean')
    .map(p=>[p.sku,p.available]));
  if(listing){
    const keys=[...new Set(records.map(r=>r.sku))];
    return {ok:true,linked:true,canNotify:!!phone,items:keys.map(sku=>({sku,available:stock.get(sku)===true}))};
  }
  if(!stock.has(body.sku))return denied();
  if(stock.get(body.sku))return denied('available');
  if(!match(phone))return denied('mobile');
  const response=await bot({mode:'restock',op:'watch',owner,phone,sku:body.sku,lang:body.language});
  return response.watching===true?{ok:true,watching:true}:denied();
}
