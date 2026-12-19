/* Local UI translations. Keep the original DOM nodes and every form value intact. */
(() => {
 'use strict';
 const root=document.documentElement, key='lcare-language-v1';
 const valid=v=>['ar','en','ckb'].includes(v);
 const dictionaries=new Map(),patterns=[],loads=new Map(),originals=new WeakMap();
 const clean=s=>s.trim().replace(/\s+/g,' ');
 const skip='script,style,svg,template,noscript,code,[translate="no"],[data-no-i18n],#google-signin,#code,#key,output,.rcpt-tag,.lc-language,[contenteditable]';
 const attrs=['placeholder','aria-label','title','alt','aria-description'];
 let language='ar',revision=0,watching=false;
 const selector=document.querySelector('[data-language]');
 const chooser=selector?.closest('.lc-language');
 const pages=(document.currentScript?.dataset.packs||'home products order discover').split(' ');
 function stored(){try{return localStorage.getItem(key)}catch{return null}}
 window.lcLang=language;
 window.lcWords=rows=>{for(const [ar,en,ckb] of rows)if(ar&&en&&ckb)dictionaries.set(clean(ar),{en,ckb});};
 window.lcPatterns=rows=>patterns.push(...rows);
 function numbers(s){
   if(language==='en')return s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٬/g,',').replace(/٫/g,'.').replace(/د\.ع/g,'IQD');
   return language==='ckb'?s.replace(/د\.ع/g,'دینار'):s;
 }
 function local(str,depth=0){
   if(!str||language==='ar'||typeof str!=='string'||depth>3)return str;
   const k=clean(str);
   let value=dictionaries.get(k)?.[language];
   if(!value&&/[\u0600-\u06ff]/.test(k)){
     for(const [re,en,ku] of patterns){
       re.lastIndex=0;
       const m=re.exec(k);
       if(!m)continue;
       const fmt=language==='en'?en:ku;
       value=typeof fmt==='function'?fmt(...m):fmt.replace(/\$(\d+)/g,(_,i)=>local(m[Number(i)]||'',depth+1));
       break;
     }
     if(!value){
       const suffix=k.match(/^(.+?)\s*([×·]\s*[\d٠-٩]+)$/);
       if(suffix)value=local(suffix[1],depth+1)+' '+suffix[2];
     }
   }
   const out=numbers(value||str.trim());
   return out?str.replace(str.trim(),()=>out):str;
 }
 window.lcText=local;
 function translateOne(node,attr){
   const now=attr?node.getAttribute(attr):node.data;
   if(!now||!now.trim())return;
   let cache=originals.get(node), prev=cache?.[attr];
   if(!prev&&!/[\u0600-\u06ff]/.test(now))return;
   if(!cache){cache=Object.create(null);originals.set(node,cache)}
   const raw=prev&&prev.last===now?prev.raw:now;
   const next=local(raw);
   cache[attr]={raw,last:next};
   if(next===now)return;
   if(attr)node.setAttribute(attr,next);
   else node.data=next;
 }
 function walk(n){
   if(n.nodeType===3){if(n.parentElement?.tagName!=='TEXTAREA')translateOne(n,'');return}
   if(n.nodeType!==1||n.matches(skip))return;
   if(n.tagName==='OPTION'&&!n.hasAttribute('value'))n.value=n.textContent;
   for(const a of attrs)if(n.hasAttribute(a))translateOne(n,a);
   if(n.tagName!=='TEXTAREA')n.childNodes.forEach(walk);
 }
 const watch=new MutationObserver(records=>{
   if(language==='ar')return;
   for(const r of records){
     const parent=r.target.nodeType===3?r.target.parentElement:r.target;
     if(!parent?.isConnected||parent.closest(skip))continue;
     if(r.type==='attributes')translateOne(r.target,r.attributeName);
     else if(r.type==='characterData')walk(r.target);
     else for(const child of r.addedNodes)if(child.isConnected)walk(child);
   }
 });
 window.lcTranslate=walk;
 function load(name){
   if(!loads.has(name))loads.set(name,new Promise((resolve,reject)=>{
     const el=document.createElement('script');
     el.src='/i18n-'+name+'.js?v='+(name==='account'?5:1);el.async=false;
     el.onload=resolve;el.onerror=()=>{loads.delete(name);el.remove();reject(Error(name))};
     document.head.append(el);
   }));
   return loads.get(name);
 }
 async function apply(lang,save=false){
   if(!valid(lang))return;
   const current=++revision;
   if(chooser)chooser.setAttribute('aria-busy','true');
   try{
     if(lang!=='ar')await Promise.all(pages.map(load));
     if(current!==revision)return;
     if(save)try{localStorage.setItem(key,lang)}catch{}
     if(selector)selector.value=lang;
     if(chooser)chooser.querySelector('b').textContent={ar:'ع',en:'EN',ckb:'ک'}[lang];
     if(language===lang)return;
     language=window.lcLang=lang;
     root.lang=lang==='ar'?'ar-IQ':lang;root.dir=lang==='en'?'ltr':'rtl';
     if(watching)watch.disconnect();
     walk(document.querySelector('title'));walk(document.body);
     if(lang!=='ar')watch.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
     watching=lang!=='ar';
     document.dispatchEvent(new CustomEvent('lc-language',{detail:lang}));
     window.dispatchEvent(new Event('resize'));
   }catch{
     if(current!==revision)return;
     if(selector)selector.value=language;
     const msg='تعذّر تحميل اللغة. حاول مرة أخرى. / Please try again. / دووبارە هەوڵ بدە.';
     if(typeof window.toast==='function')window.toast(msg);
     else if(chooser)chooser.title=msg;
   }finally{if(chooser&&current===revision)chooser.removeAttribute('aria-busy');}
 }
 window.lcLanguage=apply;
 selector?.addEventListener('change',()=>apply(selector.value,true));
 window.addEventListener('storage',e=>{if(e.key===key)apply(e.newValue||'ar')});
 window.addEventListener('pageshow',e=>{if(e.persisted)apply(stored()||'ar')});
 const pref=stored();
 window.lcInitialLanguage=valid(pref)&&pref!=='ar'?pref:'ar';
 window.lcLocaleReady=valid(pref)?apply(pref):Promise.resolve();
})();
