const day=86400000;
const first=Date.parse('2026-12-19T00:00:00+03:00');
const duration=sku=>sku==='libre3'?15:sku==='dexcom7'?14:0;
const count=value=>Number.isSafeInteger(value)&&value>=1&&value<=99;

// A stock estimate, never a reading from a device. A recorded activation
// supersedes overlapping projections. Refills bought early extend the queue.
export function cycles(purchases,now=Date.now()){
  const plan=[];
  let through=0;
  const rows=purchases.filter(p=>p&&duration(p.sku)&&count(p.quantity)&&
    Number.isSafeInteger(p.created)&&p.created>=first&&p.created<=now)
    .sort((a,b)=>a.created-b.created);
  for(const row of rows){
    const {sku,created,activation}=row,days=duration(sku);
    const people=count(row.people)&&row.people<=row.quantity?row.people:1;
    const quantity=Math.ceil(row.quantity/people);
    const known=Number.isSafeInteger(activation)&&activation>=created-day&&activation<=now;
    if(known){
      while(plan.length&&plan.at(-1).end>activation)plan.pop();
      through=activation;
    }
    for(let index=1;index<=quantity;index++){
      const anchored=known&&index===1;
      const start=anchored?activation:Math.max(through,created);
      const basis=anchored?'activation':index>1||start>created?'continuation':'purchase';
      through=start+days*day;
      plan.push({sku,quantity,index,people,days,start,end:through,basis});
    }
  }
  // Keep the next cycle available even if there is a long future supply.
  const current=plan.findIndex(p=>p.end>now);
  if(current<0)return plan.slice(-1);
  return plan.slice(current);
}
