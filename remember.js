// Optional, device-local shopping lists. Never read the analytics or order-history keys.
(() => {
  'use strict';
  const key = 'lc_saved_cart_v1';
  const lifetime = 30 * 86400000;
  const el = id => document.getElementById(id);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let ready = false, saved = null, previous = [], pending = false, timer;

  function validPair(pair) {
    return Array.isArray(pair) && pair.length === 2 &&
      typeof pair[0] === 'string' && /^[a-z0-9_-]{1,64}$/i.test(pair[0]) &&
      Number.isSafeInteger(pair[1]) && pair[1] > 0 && pair[1] <= 9999;
  }

  function regularProduct(id) {
    const p = PRODUCTS.find(item => item.id === id);
    return p && !p.hideGrid && !p.gift && !p.giftWith && !p.bundle &&
      !p.soon && !p.outOfStock && Number.isFinite(Number(p.price)) && p.price > 0 &&
      !/(?:^|-)(?:combo|trial|addon|gift|bundle|plan)(?:-|$)/i.test(id);
  }

  function snapshot() {
    return cart.map(i => [i.id, i.qty]).filter(pair => validPair(pair) && regularProduct(pair[0]));
  }

  function list() {
    return saved && (pending && saved.draft.length ? saved.draft : saved.order);
  }

  function display(message = '') {
    const opt = el('rememberOpt'), box = el('repeatOrder'), note = el('rememberNote');
    if (opt) opt.checked = !!saved;
    if (box) {
      const button = box.querySelector('button');
      box.hidden = !list()?.length;
      if (button) button.textContent = pending && saved?.draft.length ?
        'استرجع السلة المحفوظة' : 'راجع منتجات آخر طلب';
    }
    if (note) note.textContent = message;
  }

  // A saved list never adds anything on its own. A different tab's draft must
  // be explicitly reviewed before this tab can replace it.
  function load() {
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); }
    catch (e) { if (!(e instanceof SyntaxError)) throw e; }
    if (data !== null && (!data || !Number.isSafeInteger(data.until) ||
        data.until <= Date.now() || data.until > Date.now() + lifetime ||
        ![data.draft, data.order].every(rows => Array.isArray(rows) && rows.every(validPair)))) {
      localStorage.removeItem(key);
      data = null;
    }
    if (same(data, saved)) return;
    saved = data && {until: data.until, draft: data.draft, order: data.order};
    pending = !!saved && !same(saved.draft, snapshot());
    display(pending && cart.length ? 'السلة المحفوظة تختلف عن سلتك هنا. راجعها قبل الدمج.' : '');
  }

  // Storage can be denied or full. Nothing here may interrupt normal checkout.
  function safely(action) {
    try { action(); }
    catch (_) {
      saved = null;
      pending = false;
      display('تعذّر الوصول إلى الحفظ على هذا الجهاز. يمكنك متابعة التسوّق.');
    }
  }

  function sync() {
    safely(() => {
      load();
      // Browsers cap an individual timeout at about 24 days.
      clearTimeout(timer);
      if (saved) timer = setTimeout(sync, Math.min(2147483647, saved.until - Date.now() + 1));
    });
  }

  function write(draft, order, message) {
    const next = {until: saved?.until || Date.now() + lifetime, draft, order};
    localStorage.setItem(key, JSON.stringify(next));
    saved = next;
    pending = false;
    previous = draft;
    display(message);
  }

  window.rememberInit = () => {
    if (ready) return;
    ready = true;
    previous = snapshot();
    display();
    sync();
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) sync();
    });
    window.addEventListener('pageshow', sync);
  };

  window.toggleRemember = checked => safely(() => {
    if (!checked) {
      localStorage.removeItem(key);
      saved = null;
      pending = false;
      clearTimeout(timer);
      display('مُسحت المنتجات المحفوظة من هذا الجهاز.');
      return;
    }
    load();
    if (!saved) write(snapshot(), [], 'تم تفعيل الحفظ على هذا الجهاز لمدة ٣٠ يومًا.');
    sync();
  });

  window.rememberCart = () => {
    if (!ready || !saved || window.rememberApplying) return;
    safely(() => {
      load();
      const next = snapshot();
      if (!saved || same(previous, next)) return;
      previous = next;
      if (!pending || same(saved.draft, next)) write(next, saved.order);
      else display('بقيت السلة المحفوظة منفصلة. راجعها لإضافة المنتجات الناقصة.');
    });
  };

  window.rememberOrdered = () => safely(() => {
    if (!ready || !saved) return;
    load();
    const order = snapshot();
    if (!saved || !order.length) return;
    write(pending ? saved.draft : [], order);
    previous = [];
    pending = !!saved.draft.length;
    display();
  });

  window.repeatLastOrder = () => safely(() => {
    if (!ready || window.rememberApplying || sensorSending) return;
    load();
    const rows = list();
    if (!rows?.length) return;
    let skipped = false;
    window.rememberApplying = true;
    try {
      for (const [id, qty] of rows) {
        const missing = qty - itemQty(id);
        if (missing <= 0) continue;
        // Never bypass the live stock wrapper, the reader limit or patch limits.
        if (!regularProduct(id) || (isShopSensor(id) && submitOrder === submitBeforeStockGuard) ||
            !addCart(id, missing, null, true)) skipped = true;
      }
    } finally { window.rememberApplying = false; }
    load();
    if (!saved || !same(rows, list())) return;
    const message = skipped ? 'تعذّرت إضافة بعض المنتجات. تأكّد من التوفّر والكميات ثم حاول مجددًا.' :
      'راجع الأسعار والكميات في السلة قبل الطلب. لم يُرسل أي طلب.';
    if (pending && skipped) display(message);
    else write(snapshot(), saved.order, message);
    if (!el('cart')?.classList.contains('on')) openCart();
  });
})();
