/* Presentation only. The store owns quantities, stock, history and checkout. */
(() => {
  'use strict';
  const sheet = document.getElementById('cart');
  const grip = document.getElementById('cartGrip');
  const scroll = document.getElementById('cartScroll');
  const rows = document.getElementById('cartBody');
  const bag = document.getElementById('floatingCart');
  const dock = document.querySelector('nav.mcta');
  if (!sheet || !grip || !scroll || !dock || !window.MutationObserver) return;
  const small = matchMedia('(max-width:720px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const close = sheet.querySelector('.xbtn');
  const thumbList = document.getElementById('floatingCartThumbs');
  const compare = document.getElementById('compare');
  const catalog = document.getElementById('featured');
  const compareLink = dock.querySelector('a[href="#compare"],a[href="/cgm/compare/"]');
  // Keep older cached markup in step with the section highlighted by this dock.
  if (compareLink) compareLink.setAttribute('href','#compare');
  const home = document.getElementById('shopHome');
  const saved = dock.querySelector('[data-saved]');
  let previous, lastButton, drag, ignoreClick = false;

  function highlight(next) {
    if (dock.dataset.section === next) return;
    dock.dataset.section = next;
    for (const [el, name] of [[home,'home'],[saved,'saved'],[compareLink,'compare']]) {
      if (!el) continue;
      if (name === next) el.setAttribute('aria-current','location');
      else el.removeAttribute('aria-current');
    }
  }

  // A tap selects the destination immediately. Leave the actual jump and Back
  // history to the anchor, ignoring intermediate sections during smooth scroll.
  let jumping = false, idle;
  const interrupts = ['pointerdown','pointercancel','wheel','keydown','hashchange','popstate','pagehide'];
  function resume(event) {
    if (!jumping) return;
    if (event && (event.type === 'hashchange' || event.type === 'popstate') && location.hash === '#compare') return;
    if (event?.type === 'pointerdown' && event.target.closest?.('a[href="#compare"]')) return;
    jumping = false;
    clearTimeout(idle);
    window.removeEventListener('scroll',settle);
    for (const type of interrupts) window.removeEventListener(type,resume,true);
    section();
  }
  function settle() {
    clearTimeout(idle);
    idle = setTimeout(resume,180);
  }
  for (const link of document.querySelectorAll('a[href="#compare"]')) {
    link.addEventListener('click',event=>{
      if (!small.matches || event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target === '_blank') return;
      jumping = true;
      highlight('compare');
      window.addEventListener('scroll',settle,{passive:true});
      for (const type of interrupts) window.addEventListener(type,resume,{capture:true,passive:true});
      clearTimeout(idle);
      // A repeated tap on the current anchor may produce no scroll event.
      idle = setTimeout(resume,still.matches ? 180 : 900);
    });
  }

  // Saved items are a filter. Scrolling to the comparison must not clear it.
  function section() {
    if (!small.matches || jumping) return;
    // Match even a one-pixel intersection with the observer band.
    const line = innerHeight * .5;
    const bounds = compare.getBoundingClientRect();
    highlight(bounds.top <= Math.ceil(line) + 1 && bounds.bottom >= Math.floor(line) - 1 ? 'compare' :
      catalog.getBoundingClientRect().bottom >= Math.floor(line) - 1 ?
        (saved.getAttribute('aria-pressed') === 'true' ? 'saved' : 'home') : 'other');
  }
  if ('IntersectionObserver' in window) {
    // Pixel margins matter on tall phones (percentage margins use the root width).
    let observer, lastInset;
    function observeSections() {
      const inset = Math.max(0,Math.floor(innerHeight / 2) - 1);
      if (inset === lastInset) return section();
      lastInset = inset;
      observer?.disconnect();
      observer = new IntersectionObserver(section,{rootMargin:'-'+inset+'px 0px'});
      observer.observe(catalog);
      observer.observe(compare);
      section();
    }
    observeSections();
    window.addEventListener('resize',observeSections,{passive:true});
  }
  new MutationObserver(section).observe(saved,{attributes:true,attributeFilter:['aria-pressed']});
  section();

  function expand(value) {
    const on = value && small.matches;
    sheet.classList.toggle('is-tall',on);
    grip.setAttribute('aria-expanded',String(on));
    grip.setAttribute('aria-label',on ? 'صغّر السلة' : 'وسّع السلة');
  }
  function cancelDrag() {
    drag = null;
    sheet.classList.remove('is-dragging');
    sheet.style.removeProperty('--pull');
  }
  grip.addEventListener('click',event=>{
    if (ignoreClick && event.detail) return;
    expand(!sheet.classList.contains('is-tall'));
  });
  grip.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button !== 0 || !small.matches) return;
    ignoreClick = false;
    drag = {id:event.pointerId, y:event.clientY, tall:sheet.classList.contains('is-tall')};
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove',event=>{
    if (drag?.id !== event.pointerId) return;
    const dy = event.clientY - drag.y;
    if (Math.abs(dy) > 6) ignoreClick = true;
    if (!ignoreClick || still.matches) return;
    sheet.classList.add('is-dragging');
    const slack = drag.tall ? 0 : innerHeight * .17;
    sheet.style.setProperty('--pull',Math.min(slack,Math.max(-130,-dy))+'px');
  });
  grip.addEventListener('pointerup',event=>{
    if (drag?.id !== event.pointerId) return;
    const dy = event.clientY - drag.y;
    const tall = drag.tall;
    cancelDrag();
    if (Math.abs(dy) <= 6) return;
    ignoreClick = true;
    if (dy > 85 && !tall) close.click();
    else if (Math.abs(dy) > 25) expand(dy < 0);
  });
  grip.addEventListener('pointercancel',cancelDrag);
  grip.addEventListener('lostpointercapture',cancelDrag);
  window.addEventListener('resize',()=>{if (!small.matches) expand(false);});

  const focus = node=>node?.focus({preventScroll:true});
  const isOpen = ()=>sheet.classList.contains('on');
  const isVisible = node=>node && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  // A moving highlight follows the press, without a scroll or pointermove loop.
  document.addEventListener('pointerdown', event=>{
    if (still.matches || !event.isPrimary) return;
    const target = event.target.closest('.pcard-add,.ms-add,.cart-checkout,.cmp-btn,.shop-cats button,.mcta button,.mcta a');
    if (!target) return;
    const box = target.getBoundingClientRect();
    target.style.setProperty('--shine-x', (event.clientX - box.left)+'px');
    target.style.setProperty('--shine-y', (event.clientY - box.top)+'px');
  },{passive:true});

  const triggers = document.querySelectorAll('[aria-controls="cart"]');
  for (const btn of triggers) {
    btn.setAttribute('aria-haspopup','dialog');
    btn.addEventListener('click',()=>{previous = btn;},true);
  }
  new MutationObserver(changes=>{
    const wasOpen = changes[0].oldValue.split(' ').includes('on');
    if (wasOpen === isOpen()) return;
    if (isOpen()) {
      scroll.scrollTop = 0;
      focus(close);
    } else {
      cancelDrag();
      expand(false);
      if (!document.getElementById('ov').classList.contains('on')) {
        const fallback = !bag.hidden ? bag : small.matches ? home : document.querySelector('#nav .nav-burger');
        if (isVisible(previous)) focus(previous);
        else if (isVisible(fallback)) focus(fallback);
        else focus(document.getElementById('prodSearch'));
      }
      previous = null;
    }
  }).observe(sheet,{attributes:true,attributeFilter:['class'],attributeOldValue:true});

  // Controls are recreated on every quantity change. Keep keyboard focus on the same item.
  rows.addEventListener('click',event=>{
    const btn = event.target.closest('button');
    if (!btn || !isOpen() || document.activeElement !== btn) return;
    lastButton = {action:btn.getAttribute('onclick'), index:[...rows.children].indexOf(btn.closest('.citem'))};
    queueMicrotask(()=>{if (btn.isConnected) lastButton = null;});
  },true);
  function labelRows() {
    for (const row of rows.querySelectorAll('.citem')) {
      const name = row.querySelector('h4').textContent;
      const controls = row.querySelectorAll('.qbtn');
      const labels = [controls[0]?.classList.contains('qrm') ? 'إزالة' : 'تقليل كمية','زيادة كمية'];
      controls.forEach((btn,i)=>btn.setAttribute('aria-label',labels[i]+' '+name));
      row.querySelector('.citem-rm')?.setAttribute('aria-label','إزالة '+name);
    }
    if (!lastButton) return;
    const {index,action} = lastButton;
    lastButton = null;
    if (!isOpen()) return;
    const match = [...rows.querySelectorAll('button')].find(btn=>btn.getAttribute('onclick') === action);
    const next = rows.children[Math.min(index,rows.children.length-1)];
    focus(match || next?.querySelector('button') || close);
  }
  new MutationObserver(labelRows).observe(rows,{childList:true});
  labelRows();
  document.addEventListener('keydown',event=>{
    if (event.key !== 'Tab' || !isOpen()) return;
    const items = [...sheet.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href],summary')].filter(isVisible);
    const first = items[0], last = items.at(-1);
    if (!sheet.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });

  // Only animate actual basket changes, never a stock refresh.
  let signature = '';
  function react() {
    const key = [...thumbList.children].map(el=>el.dataset.product).join(',')+'|'+bag.getAttribute('aria-label');
    if (key === signature) return;
    if (signature && !bag.hidden && !isOpen() && !still.matches) {
      thumbList.animate?.([{scale:'.88',translate:'0 3px'},{scale:'1.09',translate:'0 -3px'},{scale:'1',translate:'0 0'}],
        {duration:420,easing:'cubic-bezier(.2,.75,.22,1)'});
    }
    signature = key;
  }
  new MutationObserver(react).observe(thumbList,{childList:true});
  react();
})();
