// Use the same public sources as the shop. Never treat a missing sensor
// count or a failed stock lookup as a return to stock.
const products='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/products?select=id,name,soon,price&visible=eq.true&hide_grid=eq.false&price=gt.0&order=sort_order.asc';
const apikey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
const stock='https://store.lcareiq.com/.netlify/functions/stock';
async function read(url,headers={}){
  const response=await fetch(url,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6400)});
  if(!response.ok)throw Error('Unavailable');
  return response.json();
}
export async function catalog(){
  const [items,levels]=await Promise.all([read(products,{apikey}),read(stock).catch(()=>null)]);
  if(!Array.isArray(items))throw Error('Missing catalogue');
  const results=[];
  for(const row of items){
    const sku=row?.id;
    if(typeof sku!=='string'||!/^[a-z0-9][a-z0-9_-]{0,59}$/.test(sku)||
       !Number.isSafeInteger(row.price)||row.price<=0||typeof row.name!=='string')continue;
    const name=row.name.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,120);
    if(!name||typeof row.soon!=='boolean')continue;
    let available=!row.soon;
    if(sku==='libre3'||sku==='dexcom7'){
      if(levels?.success!==true||!Array.isArray(levels.products))continue;
      const matches=levels.products.filter(r=>r.id===sku);
      if(matches.length!==1||!Number.isSafeInteger(matches[0].available)||matches[0].available<0)continue;
      available=matches[0].available>0;
    }
    results.push({sku,name,available});
  }
  return results;
}
