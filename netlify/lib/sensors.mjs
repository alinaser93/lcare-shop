import {cycles} from '../../account/timeline.mjs';

// The member can never supply an order list, phone, or sensor model.
// Check both the signed ownership snapshot and the current POS rows.
export async function sensorPlan(owner,{submit,bot,phoneOwner}){
  const grant=await submit({op:'sensor-access',owner});
  if(!Array.isArray(grant.sales)||!Array.isArray(grant.web)||grant.sales.length>100||
    !(grant.mobileOwner===null||/^[a-f0-9]{64}$/.test(grant.mobileOwner)))throw Error('Bad grant');
  const selected=new Map(grant.sales.map(s=>[s.id,s.created]));
  const rows=grant.web.map(({sku,quantity,created})=>({sku,quantity,created}));
  if(selected.size){
    if(!grant.mobileOwner||selected.size!==grant.sales.length||
       !grant.sales.every(x=>Number.isSafeInteger(x.id)&&x.id>0&&Number.isSafeInteger(x.created)))
      throw Error('Bad selection');
    const result=await bot({mode:'sensor-plan',ids:[...selected.keys()]});
    if(!Array.isArray(result.sensors))throw Error('Missing data');
    for(const s of result.sensors){
      if(!s||!selected.has(s.id)||selected.get(s.id)!==s.created||
         !/^9647\d{9}$/.test(s.phone)||phoneOwner(s.phone)!==grant.mobileOwner)continue;
      selected.delete(s.id);
      rows.push(s);
    }
  }
  return {ok:true,paired:!!grant.mobileOwner,items:cycles(rows)};
}
