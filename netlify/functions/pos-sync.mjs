import {sync} from '../lib/pos.mjs';
export const config={schedule:'*/10 * * * *'};
// Only a scheduled run of the production deployment. No customer messaging.
export default async function run(){
  try{
    const {checked,previews}=await sync();
    console.log('LCARE POS sync complete',checked,previews);
    return new Response(null,{status:204});
  }catch{
    throw Error('POS sync failed. Check the staff review queue before retrying any preview.');
  }
}
