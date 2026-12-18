/* Local filtering, independent of the checkout and inventory controllers. */
function normalizeProductSearch(text) {
  return String(text || '').toLowerCase()
    .replace(/[أإآٱ]/g,'ا').replace(/[ىئی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
    .replace(/[ً-ٟـٰ]/g,'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
    .replace(/([ء-ي])([0-9])/g,'$1 $2').replace(/([0-9])([ء-ي])/g,'$1 $2')
    .replace(/\+/g,' plus ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const productAliases = new Map([
  ['libre3','ليبرا ليبري ليبره فريستايل فري ستايل ٣ بلس libre3 plus حساس سكر مستمر ابوت Abbott'],
  ['libre2','ليبرا ليبري فريستايل ليبرا٢ حساس سكر مستمر'],
  ['libre3-plus-reader-sa','قارئ قاري ليبرا ليبري ٣ سعودي libre reader'],
  ['dexcom7','سيبايونكس سيبيونكس سيبونكس سيبيونيكس سيبونيكس سايبيونكس سيبايونيكس sibionics gs1 جي اس ١ حساس سكر مستمر النسخة الاوروبي الاوروبية الاوربي الاوربية'],
  ['skintac','سكن تاك سكين تاك skintac لاصق'],
  ['libre-patch','لاصق لاصقات لصقات حماية ليبرا لکیەنەر لکێنەر چەسپ patch'],
  ['transparent-patch','لاصق لصقة لاصقات شفاف لکێنەر چەسپ patch'],
  ['coolbag','حافظة حقيبة شنطة انسولين كول باك'],
  ['koumd','حافظة حقيبة شنطة انسولين'],
  ['efridge','ثلاجة حافظة انسولين تبريد']
]);
const searchIndex=new WeakMap();
function matchesProduct(p,terms) {
  if(!terms.length)return true;
  // The legacy purchase anchor #dexcom7 is not the name of the product.
  let index=searchIndex.get(p);
  if(!index||index.lang!==window.lcLang||index.name!==p.name||index.category!==p.catName){
    const key=p.id==='dexcom7'?'':p.id;
    const extra=window.lcProductAliases?.[p.id]||[];
    const haystack=normalizeProductSearch([p.name,p.catName,key,productAliases.get(p.id),...extra,window.lcText?.(p.name),window.lcText?.(p.catName)].join(' '));
    index={lang:window.lcLang,name:p.name,category:p.catName,haystack,compact:haystack.replaceAll(' ','')};
    searchIndex.set(p,index);
  }
  const {haystack,compact}=index;
  return terms.every(term=>haystack.includes(term) || (term.length>2 && compact.includes(term)));
}

const storefront=(()=>{
  const categories=[
    ['cgm','الحسّاسات','libre3.webp'],
    ['protect','حماية الحسّاس','transparent-patch-studio.webp'],
    ['cooling','تبريد الإنسولين','coolbag.webp'],
    ['daily','عناية يومية','glucometer.jpg'],
    ['hypo','هبوط السكر','hypo-kit.jpg'],
    ['nutri','المكمّلات','berberine.webp']
  ];
  const search=$('prodSearch'), grid=$('prodGrid'), filters=$('shopCats');
  const savedKey='lc_shop_saved_tab_v1';
  const saved=new Set();
  try {
    const data=JSON.parse(sessionStorage.getItem(savedKey));
    if(Array.isArray(data))data.filter(id=>typeof id==='string').forEach(id=>saved.add(id));
  } catch {}
  let active='',savedOnly=false,categoryKey='',lastMarkup=null;
  const cards=new Map();
  function syncSaved(){
    document.querySelectorAll('[data-saved]').forEach(b=>{
      if(b.getAttribute('aria-pressed')!==String(savedOnly))b.setAttribute('aria-pressed',String(savedOnly));
    });
    const count=arq(saved.size);
    document.querySelectorAll('[data-saved-count]').forEach(s=>{if(s.textContent!==count)s.textContent=count;});
  }
  function saveButton(p){
    const marked=saved.has(p.id);
    return `<button type="button" class="save-product" data-save-id="${encodeURIComponent(p.id)}"
       aria-label="المفضلة" aria-pressed="${marked}" onclick="event.stopPropagation();storefront.toggleSave(this)">${ic('heart')}</button>`;
  }
  function toggleSave(button){
    const id=decodeURIComponent(button.dataset.saveId);
    if(saved.has(id))saved.delete(id);else saved.add(id);
    try{sessionStorage.setItem(savedKey,JSON.stringify([...saved]));}catch{}
    button.setAttribute('aria-pressed',String(saved.has(id)));
    cards.delete(id);
    lastMarkup=null;
    syncSaved();
    if(savedOnly){
      renderProds();
      (grid.querySelector('.save-product') || $('resetSearch')).focus({preventScroll:true});
    }
    toast(saved.has(id)?'انحفظ بالمفضلة في هذا التبويب':'تمت الإزالة من المفضلة');
  }
  function sensorDetails(p){
    const libre=p.id==='libre3';
    const path=libre?'freestyle-libre-3-plus':'sibionics-gs1';
    return `<div class="pcard-desc sensor-summary">
       <span>${libre?'ليبرا · حتى ١٥ يومًا':'أوروبي · حتى ١٤ يومًا'}</span>
       <a href="/cgm/${path}/" onclick="event.stopPropagation()">التوافق والتركيب <span aria-hidden="true">←</span></a>
    </div>`;
  }
  function showCatalog(){
    if ($('featured').getBoundingClientRect().top < 0) {
      $('featured').scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function selectCategory(id){
    search.value=''; savedOnly=false; active=id;
    renderProds();
    showCatalog();
  }
  function buildCategories(items){
    const available=categories.filter(([id])=>items.some(p=>p.cat===id));
    const key=available.map(c=>c[0]).join(',');
    if(key!==categoryKey){
      categoryKey=key;
      filters.innerHTML=available.map(([id,name,file])=>
        `<button type="button" data-cat="${id}" aria-controls="prodGrid"><img width="76" height="76" alt="" src="/images/products/${file}"><span>${name}</span></button>`).join('');
    }
    if(!available.some(c=>c[0]===active))active='';
    filters.querySelectorAll('[data-cat]').forEach(b=>{
      const value=String(b.dataset.cat===active);
      if(b.getAttribute('aria-pressed')!==value)b.setAttribute('aria-pressed',value);
    });
    filters.hidden=!available.length;
  }
  function render(){
    const items=PRODUCTS.filter(p=>!p.hideGrid && !p.gift);
    buildCategories(items);
    const terms=normalizeProductSearch(search.value).split(' ').filter(Boolean);
    const found=items.filter(p=>(!active||p.cat===active)&&(!savedOnly||saved.has(p.id))&&matchesProduct(p,terms))
      .sort((a,b)=>Number(!!a.soon)-Number(!!b.soon));
    const title=savedOnly?'المفضلة':active?categories.find(c=>c[0]===active)[1]:terms.length?'نتائج البحث':'كل المنتجات';
    if($('resultTitle').textContent!==title)$('resultTitle').textContent=title;
    const count=arq(found.length);
    const quantity=found.length===0?'':found.length===1?'منتج واحد':found.length===2?'منتجان':count+(found.length>2&&found.length<11?' منتجات':' منتجًا');
    if($('resultCount').textContent!==quantity)$('resultCount').textContent=quantity;
    $('showAll').hidden=!active&&!savedOnly&&!search.value;
    $('shopHelp').hidden=!!terms.length||savedOnly||!!active&&active!=='cgm';
    $('prodSearchEmpty').hidden=!!found.length;
    $('emptyMessage').textContent=savedOnly?(saved.size?'ماكو منتج محفوظ ظاهر بالمتجر حاليًا.':'اضغط على القلب بجانب المنتج حتى ترجع له في هذا التبويب.'):'ما لقينا نتيجة. جرّب اسم الموديل أو كلمة أقصر.';
    syncSaved();
    // Inventory polling must not interrupt a keyboard user, or reset the page position.
    const focused=document.activeElement;
    const index=grid.contains(focused)?[...grid.querySelectorAll('button,a')].indexOf(focused):-1;
    const parts=found.map((p,i)=>prodCard(p,i,true));
    const markup=parts.join('');
    if(lastMarkup===markup)return;
    lastMarkup=markup;
    // Filtering can reuse the actual image and button nodes. Compare the
    // complete card first so a change in price or availability always wins.
    if(found.every((p,i)=>cards.get(p.id)?.html===parts[i])){
      grid.replaceChildren(...found.map(p=>cards.get(p.id).node));
    }else{
      grid.innerHTML=markup;
      grid.querySelectorAll('.pcard').forEach((card,i)=>{
        const p=found[i];
        cards.set(p.id,{html:parts[i],node:card});
        const name=card.querySelector('.pcard-name').textContent;
        card.querySelector('.save-product').setAttribute('aria-label','المفضلة، '+name);
        card.querySelector('.pquick').setAttribute('aria-label','تفاصيل '+name);
        card.querySelector('.pcard-add').setAttribute('aria-label',(p.soon?'نبّهني عند توفر ':'أضف للسلة، ')+name);
      });
    }
    if(index>=0)grid.querySelectorAll('button,a')[index]?.focus({preventScroll:true});
  }
  filters.addEventListener('click',event=>{
    const button=event.target.closest('[data-cat]');
    if(button)selectCategory(active===button.dataset.cat?'':button.dataset.cat);
  });
  document.querySelectorAll('[data-saved]').forEach(button=>{
    button.insertAdjacentHTML('afterbegin',ic('heart'));
    button.addEventListener('click',()=>{
      // When viewing a lower section the shortcut takes you back to the saved list.
      const returning=button.closest('.mcta') && $('featured').getBoundingClientRect().bottom < innerHeight/2;
      savedOnly=returning || !savedOnly;active='';search.value='';renderProds();
      showCatalog();
    });
  });
  for(const id of ['shopHome','showAll','resetSearch'])$(id).addEventListener('click',()=>selectCategory(''));
  search.value=(new URLSearchParams(location.search).get('q')||'').slice(0,120);
  search.addEventListener('input',()=>{
    active='';savedOnly=false;renderProds();
  });
  $('shopSearch').addEventListener('submit',event=>{
    event.preventDefault();search.blur();$('resultTitle').scrollIntoView({block:'start'});
  });
  return {render,toggleSave,saveButton,sensorDetails};
})();
