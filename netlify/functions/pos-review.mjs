import {processReview} from '../lib/pos.mjs';

export const config={rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}};
const reply=(state,status=200,notice)=>Response.json({state,notice},{status,headers:{'Cache-Control':'no-store'}});

// Server-to-server only. Never accept a phone, a customer's code or a decision here.
export default async function run(request){
  if(request.method!=='POST'||request.headers.has('origin')||request.headers.has('cookie')||
     !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')||
     Number(request.headers.get('content-length'))>512)return reply('closed',400);
  let payload;
  try{
    const raw=await request.text();
    if(raw.length>512)throw Error();
    payload=JSON.parse(raw);
    if(Object.keys(payload).sort().join(',')!=='ref,ticket,until_ms')throw Error();
  }catch{return reply('closed',400);}
  try{
    let notice;
    const state=await processReview(payload,value=>{notice=value;});
    return reply(state,200,notice);
  }
  catch{return reply('unavailable');}
}
