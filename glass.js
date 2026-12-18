// A single preference follows readers between the store, guides and policy pages.
(() => {
  const root = document.documentElement;
  const key = 'lcare-store-theme';
  const toggle = document.querySelector('button.lc-theme');
  if (!toggle) return;
  const moon = '<path d="M21 14a9.3 9.3 0 0 1-11-11A9.4 9.4 0 1 0 21 14Z"/>';
  const sun = '<circle cx="12" cy="12" r="4.25"/><path fill="none" d="M12 1v2M12 21v2M1 12h2M21 12h2M4.2 4.2l1.5 1.5M18.3 18.3l1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5"/>';
  const mark = (name,shape) => '<svg aria-hidden="true" class="'+name+'" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" fill="currentColor">'+shape+'</svg>';
  toggle.innerHTML = '<span class="lc-sky">'+mark('lc-day',sun)+mark('lc-night',moon)+
    '<span class="lc-lens">'+mark('lc-day',sun)+mark('lc-night',moon)+'</span></span>';
  let switching;
  function apply(dark,animate=false) {
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clearTimeout(switching);
      root.classList.add('lc-switching');
      switching=setTimeout(()=>root.classList.remove('lc-switching'),650);
    }
    root.setAttribute('data-theme',dark?'dark':'light');
    toggle.setAttribute('aria-checked',String(dark));
    toggle.title=dark?'التبديل للوضع النهاري':'التبديل للوضع الليلي';
  }
  function restore(){
    try { apply(localStorage.getItem(key)==='dark'); }
    catch { apply(root.getAttribute('data-theme')==='dark'); }
  }
  restore();
  toggle.addEventListener('click',()=>{
    const dark=root.getAttribute('data-theme')!=='dark';
    apply(dark,true);
    try{localStorage.setItem(key,dark?'dark':'light');}catch{}
  });
  window.addEventListener('storage',e=>{if(e.key===key)restore();});
  window.addEventListener('pageshow',e=>{if(e.persisted)restore();});
})();
