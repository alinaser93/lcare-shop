import {catalog} from '../lib/availability.mjs';
const reply=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export default async function handler(request){
  if(request.method!=='GET')return reply({ok:false},405);
  try{return reply({ok:true,products:await catalog()},200);}
  catch{return reply({ok:false},503);}
}
