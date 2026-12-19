// Invoke only after lc_member has returned the signed-in account's saved orders.
// No request body, URL parameter, customer phone or merchant note supplies IDs.
import {createHash} from 'node:crypto';
import {checkedBindings, createWaseetReader} from './waseet-reader.mjs';

const retryMs=30000, cacheMs=120000, deadlineMs=3000;
let current;

function settings(){
  const env=process.env;
  const token=env.LCARE_WASEET_TOKEN, username=env.LCARE_WASEET_USERNAME, password=env.LCARE_WASEET_PASSWORD;
  const statuses=env.LCARE_WASEET_STATUSES, bindings=env.LCARE_WASEET_BINDINGS, sourceOffset=env.LCARE_WASEET_OFFSET;
  const version=createHash('sha256').update(JSON.stringify([token,username,password,statuses,bindings,sourceOffset])).digest('hex');
  if(current?.version===version&&(!current.retryAfter||current.retryAfter>Date.now()))return current;
  current?.controller?.abort();
  current=undefined;
  if(!statuses||!bindings||!sourceOffset||(!token&&!(username&&password)))return;
  // Check uniqueness across *all* approved bindings before selecting this
  // member's subset. Reusing a shipment already attached elsewhere is unsafe.
  const pairs=checkedBindings(JSON.parse(bindings));
  if(!pairs.length)return;
  const reader=createWaseetReader({token,username,password});
  current={version,reader,sourceOffset,approvedStatuses:JSON.parse(statuses),
    refs:new Map(pairs.map(({orderRef,id})=>[orderRef,id])),cache:new Map()};
  return current;
}

function eligible(row){
  return row?.status==='bought'&&row.delivered===false&&typeof row.ref==='string'&&
    /^ord_[a-f0-9]{24}$/.test(row.ref);
}

async function refresh(state,batch){
  // One in-flight carrier request chain per warm function instance. Abort the
  // actual network operations too. A late response cannot fill the cache.
  const controller=new AbortController();
  state.controller=controller;
  let timer;
  try{
    const result=await Promise.race([
      state.reader.checkShipments(batch,{
        approvedStatuses:state.approvedStatuses, sourceOffset:state.sourceOffset, signal:controller.signal
      }),
      new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(null)},deadlineMs)})
    ]);
    if(!result||current!==state||controller.signal.aborted)throw Error();
    const now=Date.now();
    for(const {orderRef,shipment} of result.updates)
      state.cache.set(orderRef,{shipment,expires:now+cacheMs});
    for(const {orderRef} of result.skipped)
      state.cache.set(orderRef,{expires:now+retryMs});
    return true;
  }catch{
    state.retryAfter=Date.now()+retryMs;
    return false;
  }finally{
    clearTimeout(timer);
    state.controller=undefined;
    state.flight=undefined;
  }
}

export async function enrichShipments(orders){
  try{
    if(!Array.isArray(orders)||!orders.some(eligible))return orders;
    const state=settings();
    if(!state||state.retryAfter)return orders;
    const seen=new Set(), approved=new Set(), batch=[];
    const now=Date.now();
    for(const row of orders){
      if(!row||typeof row.ref!=='string'||!state.refs.has(row.ref))continue;
      if(seen.has(row.ref))return orders;
      seen.add(row.ref);
      if(!eligible(row))continue;
      approved.add(row.ref);
      if(batch.length<25&&!(state.cache.get(row.ref)?.expires>now))
        batch.push({orderRef:row.ref,shipmentId:state.refs.get(row.ref)});
    }
    if(!approved.size)return orders;
    if(batch.length){
      if(!state.flight){
        state.flight={refs:new Set(batch.map(item=>item.orderRef)), work:refresh(state,batch)};
      }
      // Concurrent requests can share the same lookup. Never queue an
      // unrelated account behind a slow carrier or merge different accounts.
      if(batch.some(item=>state.flight.refs.has(item.orderRef))&&!(await state.flight.work))return orders;
    }
    if(current!==state||state.retryAfter)return orders;
    let changed=false;
    const result=orders.map(row=>{
      if(!eligible(row)||!approved.has(row.ref))return row;
      const entry=state.cache.get(row.ref);
      if(!entry?.shipment||entry.expires<=Date.now())return row;
      const when=Date.parse(entry.shipment.updated_at);
      if(when<Date.parse(row.date)||when<=Date.parse(row.shipment?.updated_at))return row;
      changed=true;
      return {...row,shipment:{...entry.shipment}};
    });
    return changed?result:orders;
  }catch{
    // Missing configuration, a bad mapping or an upstream outage must not
    // affect authentication, points, order status or eligibility to review.
    return orders;
  }
}
