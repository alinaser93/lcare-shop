// Only the production store may establish a session. The browser receives an
// encrypted, HTTP-only cookie and a per-session anti-confusion tag, never an
// account key, Google subject, profile or order data in a URL.
import {createHmac, randomBytes} from 'node:crypto';
import {createRemoteJWKSet, jwtVerify, EncryptJWT, jwtDecrypt} from 'jose';

export const config={rateLimit:{windowLimit:90,windowSize:60,aggregateBy:['ip','domain']}};
const site='https://store.lcareiq.com';
const member='https://fzddljgjdzbeeunvxopi.supabase.co/rest/v1/rpc/lc_member';
const publicKey='sb_publishable_z10_NjOSfTic_jXYsOi83w_oksPTi4h';
const google=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),
  {timeoutDuration:4500,cacheMaxAge:600000,cooldownDuration:30000});
const cookieName='__Host-lcareMember';
const instant=()=>Math.floor(Date.now()/1000);
const random=()=>randomBytes(24).toString('base64url');
const fail=(status=401)=>send({ok:false},status);
function send(value,status=200,cookie){
  const headers={
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'private, no-store, max-age=0',
    'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Referrer-Policy':'no-referrer'
  };
  if(cookie!==undefined)headers['Set-Cookie']=cookieName+'='+cookie+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(cookie?1200:0);
  return new Response(JSON.stringify(value),{status,headers});
}
export default async function handler(req){
  if(req.method!=='POST')return fail(405);
  if(new URL(req.url).origin!==site||req.headers.get('origin')!==site||
     (req.headers.get('sec-fetch-site')||'same-origin')!=='same-origin')return fail(403);
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail(415);
  if(Number(req.headers.get('content-length'))>9000)return fail(413);
  const clientId=process.env.LCARE_GOOGLE_CLIENT_ID, secret=process.env.LCARE_LOGIN_SECRET;
  if(!/^[0-9]+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId||'')||!/^[\da-f]{64}$/.test(secret||''))return fail(503);
  const derive=label=>createHmac('sha256',Buffer.from(secret,'hex')).update('LCARE:v1:'+label).digest();
  const seal=derive('cookie');
  const pack=async body=>new EncryptJWT(body).setProtectedHeader({alg:'dir',enc:'A256GCM'})
      .setAudience(site).setIssuedAt().setExpirationTime(instant()+1200).encrypt(seal);
  let body;
  try{
    const raw=await req.text();
    if(raw.length>9000)return fail(413);
    body=JSON.parse(raw);
    if(!body||typeof body.op!=='string')return fail(400);
  }catch{return fail(400);}
  let state={};
  const cookie=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='));
  if(cookie)try{
    const {payload}=await jwtDecrypt(cookie.slice(cookieName.length+1),seal,
      {audience:site,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],requiredClaims:['exp','iat']});
    state=payload;
  }catch{/* expired or missing cookies can only start a fresh challenge */}
  const active=!!state.key&&!!state.tag;
  if(body.op==='start'){
    if(active)return send({ok:true,active:true,session:state.tag});
    // Reuse the current challenge across the homepage and the same-origin
    // account frame so that simultaneous openings cannot race each other.
    if(state.nonce&&state.exp>instant()+90)return send({ok:true,active:false,clientId,nonce:state.nonce});
    const nonce=random();
    return send({ok:true,active:false,clientId,nonce},200,await pack({nonce}));
  }
  if(body.op==='verify'){
    if(active||!state.nonce||typeof body.credential!=='string'||body.credential.length>8200)return fail();
    try{
      const {payload:p}=await jwtVerify(body.credential,google,{
        issuer:['https://accounts.google.com','accounts.google.com'],audience:clientId,algorithms:['RS256'],
        requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'5m',clockTolerance:5
      });
      if(p.aud!==clientId||(p.azp&&p.azp!==clientId)||p.nonce!==state.nonce||p.iat<state.iat-5||
         typeof p.sub!=='string'||!p.sub.length||p.sub.length>255)return fail();
      const key=derive('google:'+p.sub).toString('hex'),tag=random();
      return send({ok:true,session:tag},200,await pack({key,tag}));
    }catch{return fail();}
  }
  if(!active||state.tag!==body.session)return fail();
  if(body.op==='logout')return send({ok:true},200,'');
  if(!['login','create','rate','delete'].includes(body.op))return fail(400);
  const input={op:body.op,access_key:state.key};
  if(body.op==='create'||body.op==='rate'){
    if(typeof body.receipt!=='string'||!/^ord_[a-f0-9]{24}$/.test(body.receipt))return fail(400);
    input.receipt=body.receipt;
    if(body.op==='create'){
      if(typeof body.mobile!=='string'||!/^9647[0-9]{9}$/.test(body.mobile))return fail(400);
      input.mobile=body.mobile;
    }else{
      if(typeof body.sku!=='string'||!/^[\w-]{1,64}$/.test(body.sku)||!Number.isInteger(body.stars)||body.stars<0||body.stars>5)return fail(400);
      input.stars=body.stars;input.sku=body.sku;
    }
  }
  try{
    const res=await fetch(member,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},
      body:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(7500)});
    if(!res.ok)return fail(502);
    const data=await res.json();
    if(!data?.ok)return send({ok:false});
    if(body.op==='delete')return send({ok:true},200,'');
    if(!Array.isArray(data.orders))return fail(502);
    return send({ok:true,orders:data.orders,loyalty:data.loyalty});
  }catch{return fail(502);}
}
