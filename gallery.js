// Product sheet only. Keep the current catalogue cover and its original photos first.
(() => {
  const additional = new Map([
    ['libre3', [
      ['libre3-2.webp','حساس ليبرا 3 بلس بجانب شاشة التطبيق بالعربية'],
      ['libre3-3.webp','حجم حسّاس ليبرا 3 بلس بين إصبعين'],
      ['libre3-4.webp','حساس ليبرا 3 بلس على الجزء الخلفي من الذراع']
    ]],
    ['dexcom7', [
      ['dexcom7-2.webp','محتويات نظام سيبيونكس GS1 كما تعرضها الشركة المصنّعة'],
      ['dexcom7-3.webp','حساس سيبيونكس GS1 على أعلى الذراع']
    ]],
    ['libre2plus', [
      ['libre2plus-2.webp','حساس ليبرا 2 بلس على الذراع أثناء التمرين'],
      ['libre2plus-3.webp','متابعة القراءة على الهاتف أثناء ارتداء ليبرا 2 بلس']
    ]],
    ['libre2', [
      ['libre2-2.webp','حساس ليبرا 2 على الذراع في ضوء النهار']
    ]],
    ['libre3-plus-reader-sa', [
      ['libre3-plus-reader-sa-2.webp','استخدام قارئ ليبرا 3 مع الحسّاس']
    ]],
    ['skintac', [
      ['skintac-2.webp','مسحات Skin Tac الفردية في أغلفتها']
    ]],
    ['strips', [
      ['strips-2.webp','عبوة 50 شريط فحص On Call Plus وعينة من الشرائط']
    ]],
    ['berberine', [
      ['berberine-2.webp','واجهة عبوة Ultra Herbs Berberine 14 في 1، 150 كبسولة']
    ]],
    ['glucometer', [
      ['glucometer-2.webp','جهاز On Call Plus مع قلم الوخز']
    ]],
    ['coolbag', [
      ['coolbag-2.webp','الجيب الداخلي والسحّاب وشاشة الحرارة لحافظة Cool Bag'],
      ['coolbag-3.webp','حجم حافظة Cool Bag الزرقاء عند وضعها في حقيبة الظهر']
    ]]
  ]);
  const icons = {
    expand:'M8 4H4v4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 4l6 6m4 4 6 6',
    close:'M5 5l14 14M5 19 19 5',
    more:'M17 17l5 5M6 10h8M10 6v8M19 10a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    less:'M17 17l5 5M6 10h8M19 10a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6'
  };

  function element(tag, classes) {
    const node=document.createElement(tag);
    node.className=classes;
    return node;
  }
  function label(button,title,icon) {
    button.setAttribute('aria-label',title);
    if (icon) button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[icon]+'"/></svg>';
  }
  function control(classes,title,icon,action) {
    const button=element('button',classes);
    button.type='button';
    label(button,title,icon);
    button.addEventListener('click',action);
    return button;
  }
  function mount(holder,product) {
    if (!holder?.replaceChildren || !window.HTMLDialogElement?.prototype.showModal) return false;
    holder.classList.remove('lg-many');
    const photos=new Map(prodImgs(product).filter(Boolean).map(src=>[src,product.name]));
    const model=product.id==='glucometer-combo'?'glucometer':product.id==='strips-gift'?'strips':product.id;
    for (const [file,alt] of additional.get(model)||[]) photos.set('/images/gallery/'+file,alt);
    if (!photos.size) return false;

    const deck=element('div','lc-gallery');
    deck.setAttribute('role','group');
    deck.setAttribute('aria-label','صور '+product.name);
    const track=element('div','lc-photos');
    track.tabIndex=-1;
    const strip=element('div','lg-strip lg-glass');
    const dots=element('div','lg-dots');
    const counter=element('span','lg-counter');
    counter.setAttribute('aria-live','polite');
    counter.dir='rtl';
    const expand=control('lg-expand lg-glass','عرض الصورة بملء الشاشة','expand',()=>toggle());
    const close=control('lg-close lg-glass','أغلق الصورة','close',dismiss);
    close.hidden=true;
    const previous=control('lg-prev','الصورة السابقة','prev',()=>go(current-1));
    const next=control('lg-next','الصورة التالية','next',()=>go(current+1));
    strip.append(previous,dots,next);
    deck.append(track,counter,strip,expand,close);
    const slides=[];
    let current=0,viewer=null,zoomed=null,pushed=false;

    function select(index) {
      current=index;
      slides[current].load();
      slides.forEach(({dot,frame},i)=>{
        dot.setAttribute('aria-current',String(i===current));
        frame.setAttribute('aria-hidden',String(i!==current));
      });
      strip.hidden=slides.length<2;
      holder.classList.toggle('lg-many',!strip.hidden);
      counter.textContent='الصورة '+(current+1)+' من '+slides.length;
    }
    function go(index,instant=false) {
      if (zoomed) resetZoom();
      select((index+slides.length)%slides.length);
      const left=current*track.clientWidth;
      if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) track.scrollLeft=left;
      else track.scrollTo({left,behavior:'smooth'});
    }
    track.addEventListener('scroll',()=>{
      if (!track.clientWidth || zoomed) return;
      const progress=track.scrollLeft/track.clientWidth;
      slides[Math.floor(progress)]?.load();
      slides[Math.ceil(progress)]?.load();
      const index=Math.round(progress);
      if (index!==current && slides[index]) select(index);
    },{passive:true});

    function resetZoom() {
      if (!zoomed) return;
      zoomed.image.style.removeProperty('width');
      zoomed.image.style.removeProperty('height');
      zoomed.frame.scrollTo(0,0);
      zoomed=null;
      deck.classList.remove('is-zoomed');
      label(expand,'تكبير الصورة','more');
    }
    function toggle(event) {
      if (!viewer) return show();
      if (zoomed) return resetZoom();
      const {image,frame}=slides[current];
      if (!image.naturalWidth) return;
      const {left,top,width,height}=frame.getBoundingClientRect();
      const x=event ? event.clientX-left : width/2;
      const y=event ? event.clientY-top : height/2;
      // Scale the contained photograph around the tapped spot, keeping its proportions.
      const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight)*2.5;
      const w=Math.max(width,image.naturalWidth*scale);
      const h=Math.max(height,image.naturalHeight*scale);
      image.style.width=w+'px';
      image.style.height=h+'px';
      deck.classList.add('is-zoomed');
      zoomed=slides[current];
      frame.scrollLeft=(w-width)/2+(x-width/2)*2.5;
      frame.scrollTop=(h-height)/2+(y-height/2)*2.5;
      label(expand,'تصغير الصورة','less');
    }

    // A separate history entry lets Back return to this product at the same photo.
    function show() {
      viewer=element('dialog','lg-viewer');
      viewer.setAttribute('aria-label','صور '+product.name);
      viewer.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
      viewer.addEventListener('keydown',event=>{
        if (event.key==='Escape') {
          event.preventDefault();event.stopPropagation();dismiss();
        }
      });
      viewer.append(deck);
      document.body.append(viewer);
      close.hidden=false;
      label(expand,'تكبير الصورة','more');
      viewer.showModal();
      go(current,true);
      close.focus({preventScroll:true});
      window.addEventListener('resize',resetZoom);
      try {
        history.pushState({...history.state,lcGallery:true},'');
        pushed=true;
        window.addEventListener('popstate',back,true);
      } catch { pushed=false; }
    }
    function back(event) {
      if (event.state?.lcOverlay) event.stopImmediatePropagation();
      restore();
    }
    function dismiss() {
      if (pushed && history.state?.lcGallery) history.back();
      else restore();
    }
    function restore() {
      window.removeEventListener('popstate',back,true);
      window.removeEventListener('resize',resetZoom);
      if (!viewer) return;
      resetZoom();
      pushed=false;
      close.hidden=true;
      label(expand,'عرض الصورة بملء الشاشة','expand');
      viewer.close();
      viewer.remove();
      viewer=null;
      if (!slides.length) return;
      holder.append(deck);
      go(current,true);
      expand.focus({preventScroll:true});
    }
    deck.addEventListener('keydown',event=>{
      if (zoomed || slides.length===1) return;
      if (event.key==='ArrowRight' || event.key==='ArrowLeft') {
        event.preventDefault();
        go(current+(event.key==='ArrowRight'?1:-1));
      }
    });

    for (const [source,alt] of photos) {
      const url=shopPhotoUrl(source);
      const frame=element('div','lc-photo');
      const image=new Image();
      const dot=control('lg-dot','الصورة '+(slides.length+1),null,()=>go(slides.indexOf(slide)));
      const slide={frame,image,dot,load(){
        if (!image.hasAttribute('src')) image.src=url;
      }};
      if (url.endsWith('/libre3-2.webp')) frame.classList.add('lg-light');
      image.alt=alt;
      image.draggable=false;
      image.loading='eager';
      image.fetchPriority=slides.length?'low':'high';
      image.decoding='sync';
      image.addEventListener('click',toggle);
      let fallback=coverFallbacks.get(url)||(url!==source ? source : null);
      image.addEventListener('error',()=>{
        if (!viewer && !holder.contains(deck)) return;
        if (fallback) { image.src=fallback;fallback=null;return; }
        if (slides.length===1) {
          slides.length=0;
          if (viewer) dismiss();
          const illustration=element('div','modal-illu');
          illustration.innerHTML=pSVG(product);
          holder.replaceChildren(illustration);
          return;
        }
        const index=slides.indexOf(slide);
        slides.splice(index,1);
        frame.remove();dot.remove();
        slides.forEach(({dot},i)=>label(dot,'الصورة '+(i+1)));
        go(Math.min(current-(index<current?1:0),slides.length-1),true);
      });
      slides.push(slide);
      frame.append(image);
      track.append(frame);
      dots.append(dot);
    }
    select(0);
    holder.replaceChildren(deck);
    return true;
  }

  window.lcGallery={mount};
})();
