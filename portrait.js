// Only same-origin image bytes enter the page. The Google URL, profile data
// and session cookie are never exposed to the storefront or its analytics.
window.lcPortraitFor=target=>{
  if(!target)return;
  let controller,picture,url;
  function clear(){
    controller?.abort();
    picture?.remove();
    if(url)URL.revokeObjectURL(url);
    controller=picture=url=null;
  }
  async function load(session,onState){
    clear();
    const request=controller=new AbortController();
    const timeout=setTimeout(()=>request.abort(),8500);
    try{
      const response=await fetch('/.netlify/functions/lcare-auth',{
        method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json'},referrerPolicy:'origin',signal:request.signal,
        body:JSON.stringify({op:'portrait',session})
      });
      if(!response.ok||controller!==request||!response.headers.has('X-Lcare-Seconds'))return;
      const seconds=Number(response.headers.get('X-Lcare-Seconds'));
      if(!Number.isFinite(seconds)||seconds<0||seconds>7200)return;
      onState?.(seconds);
      if(!seconds||response.status!==200)return;
      const file=await response.blob();
      if(controller!==request||!file.size||file.size>131072||
         !['image/jpeg','image/png','image/webp'].includes(file.type))return;
      const photo=picture=new Image();
      photo.alt='';photo.className='member-photo';photo.draggable=false;
      photo.src=url=URL.createObjectURL(file);
      await photo.decode();
      if(controller===request)target.append(photo);
    }catch{/* The checked silhouette stays visible if Google has no usable photo. */}
    finally{
      clearTimeout(timeout);
      if(controller===request&&url){URL.revokeObjectURL(url);url=null;}
    }
  }
  return {clear,load};
};
