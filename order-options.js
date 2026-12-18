// Only the short source label travels with the order. No ad identifiers or cross-session storage.
(()=>{
  const allowed=/^(r0[1-9]|ig|fb|wa|qr|direct)$/;
  const src=new URLSearchParams(location.search).get('src');
  const box=document.getElementById('coReminder');
  window.lcOrderExtras=()=>({
    campaign_tag:allowed.test(src)?src:'direct',
    reminder_opt_in:box?.checked===true
  });
  window.lcOrderSaved=()=>{if(box)box.checked=false;};
  document.getElementById('coPhone')?.addEventListener('input',()=>{if(box)box.checked=false;});
})();
