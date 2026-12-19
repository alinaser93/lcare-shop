const day=86400000;
const first=Date.parse('2026-12-19T00:00:00+03:00');
const duration=sku=>sku==='libre3'?15:sku==='dexcom7'?14:0;
const count=value=>Number.isSafeInteger(value)&&value>=1&&value<=99;

// A stock estimate, never a reading from a device. A recorded activation
// supersedes overlapping projections. Refills bought early extend the queue.
export function cycles(purchases,now=Date.now(),resolveCycle){
  const plan=[];
  let through=0;
  const rows=purchases.filter(p=>p&&duration(p.sku)&&count(p.quantity)&&
    Number.isSafeInteger(p.created)&&p.created>=first&&p.created<=now)
    .sort((a,b)=>a.created-b.created);
  for(const row of rows){
    const {sku,created,activation}=row,days=duration(sku);
    const people=count(row.people)&&row.people<=row.quantity?row.people:1;
    const quantity=Math.ceil(row.quantity/people);
    for(let index=1;index<=quantity;index++){
      // A customer may fit any piece in a batch. Rebuild subsequent estimates
      // from its actual start without altering the purchase or staff history.
      const slot=resolveCycle?.(row,index);
      const personal=Number.isSafeInteger(slot?.started)&&slot.started>=created&&slot.started<=now;
      const observed=personal?slot.started:index===1?activation:null;
      const anchored=Number.isSafeInteger(observed)&&observed>=created-day&&observed<=now;
      if(anchored)while(plan.length&&plan.at(-1).end>observed)plan.pop();
      const start=anchored?observed:Math.max(through,created);
      const basis=anchored?'activation':index>1||start>created?'continuation':'purchase';
      through=start+days*day;
      plan.push({sku,quantity,index,people,days,start,end:through,basis,
        ...(slot?{token:slot.token,personal}:{})});
    }
  }
  // Keep the next cycle available even if there is a long future supply.
  const current=plan.findIndex(p=>p.end>now);
  if(current<0)return plan.slice(-1);
  return plan.slice(current);
}
