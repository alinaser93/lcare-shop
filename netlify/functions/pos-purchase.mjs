import {purchaseSummary} from '../lib/pos.mjs';

export const config={rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}};
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

export default async function run(request){
  if(request.method!=='POST'||request.headers.has('origin')||request.headers.has('cookie')||
     !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')||
     Number(request.headers.get('content-length'))>256)return reply({ok:false},400);
  let ticket;
  try{
    const raw=await request.text();
    if(raw.length>256)throw Error();
    const payload=JSON.parse(raw);
    if(Object.keys(payload).join(',')!=='ticket'||typeof payload.ticket!=='string'||
       !/^[0-9a-f]{64}$/.test(payload.ticket))throw Error();
    ticket=payload.ticket;
  }catch{return reply({ok:false},400);}
  try{return reply(await purchaseSummary(ticket));}
  catch{return reply({ok:false});}
}
