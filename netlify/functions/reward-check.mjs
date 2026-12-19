import {verifyRewardAlert} from '../lib/pos.mjs';
import {validRewardCheck} from '../lib/reward-alert.mjs';

export const config={rateLimit:{windowLimit:90,windowSize:60,aggregateBy:['ip','domain']}};
const reply=(body,status=200)=>Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store, max-age=0',
  'Cross-Origin-Resource-Policy':'same-origin',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer'
}});
const bad=()=>reply({ok:false},400);

export default async function handler(req){
  if(req.method!=='POST'||req.headers.has('origin')||req.headers.has('cookie')||
     !/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||
     Number(req.headers.get('content-length'))>768||new URL(req.url).search)return bad();
  let body;
  try{
    const raw=await req.text();
    if(raw.length>768)return bad();
    body=JSON.parse(raw);
    if(!validRewardCheck(body))return bad();
  }catch{return bad();}
  try{return reply(await verifyRewardAlert(body));}
  catch{return reply({ok:false});}
}
