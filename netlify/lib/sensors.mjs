import {cycles} from '../../account/timeline.mjs';
import {createHmac} from 'node:crypto';

const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);

// Resolve opaque cycle identifiers entirely on the server. Neither a customer
// reference nor a POS or web receipt identifier ever goes to the device.
function timeline(owner,grant,live,phoneOwner){
  const selected=new Map(grant.sales.map(s=>[s.id,s]));
  const rows=grant.web.map(({sku,quantity,created,source})=>({sku,quantity,created,source}));
  for(const s of live){
    const sale=s&&selected.get(s.id);
    if(!sale||sale.created!==s.created||!/^9647\d{9}$/.test(s.phone)||
       phoneOwner(s.phone)!==grant.mobileOwner)continue;
    selected.delete(s.id);
    rows.push({...s,source:sale.source});
  }
  const sources=new Map();
  const items=cycles(rows,Number.isSafeInteger(grant.now)?grant.now:Date.now(),(row,index)=>{
    if(!digest(row.source))return; // Read-only while the previous bridge is active.
    const token=createHmac('sha256',Buffer.from(owner,'hex'))
      .update(JSON.stringify(['cycle:v1',row.source,row.sku,row.quantity,row.people||1,index])).digest('hex');
    sources.set(token,row.source);
    return {token,started:grant.marks?.[token]};
  });
  return {sources,result:{ok:true,paired:!!grant.mobileOwner,items}};
}

// The member can never supply an order list, phone, or sensor model.
// Check both the signed ownership snapshot and the current POS rows.
export async function sensorPlan(owner,{submit,bot,phoneOwner},change){
  if(!digest(owner))throw Error('Bad account');
  if(change&&(!['sensor-today','sensor-undo'].includes(change.op)||!digest(change.token)||
    !Number.isSafeInteger(change.expires)||change.expires<=Date.now()))throw Error('Invalid correction');
  const grant=await submit({op:'sensor-access',owner});
  if(!Array.isArray(grant.sales)||!Array.isArray(grant.web)||grant.sales.length>100||
    !(grant.mobileOwner===null||/^[a-f0-9]{64}$/.test(grant.mobileOwner)))throw Error('Bad grant');
  const selected=new Set(grant.sales.map(s=>s.id));
  let live=[];
  if(selected.size){
    if(!grant.mobileOwner||selected.size!==grant.sales.length||
       !grant.sales.every(x=>Number.isSafeInteger(x.id)&&x.id>0&&Number.isSafeInteger(x.created)))
      throw Error('Bad selection');
    const result=await bot({mode:'sensor-plan',ids:[...selected.keys()]});
    if(!Array.isArray(result.sensors))throw Error('Missing data');
    live=result.sensors;
  }
  const {result,sources}=timeline(owner,grant,live,phoneOwner);
  if(!change)return result;
  // Only a visible, still-authorized slot may be corrected. The database
  // checks its purchase again and supplies the timestamp for the first tap.
  const {op,token}=change;
  if(!result.items.some(item=>item.token===token)||!sources.has(token)||
     change.expires<=Date.now())throw Error('Refresh required');
  const updated=await submit({op,owner,source:sources.get(token),cycle:token});
  if(updated.mobileOwner!==grant.mobileOwner||!updated.marks||
    (op==='sensor-today')!==Number.isSafeInteger(updated.marks[token]))throw Error('Refresh required');
  return timeline(owner,updated,live,phoneOwner).result;
}
