// The RPC checks staff permissions and consumes a customer-created pairing
// request. Neither the mobile number nor the code is stored by this widget.
(() => {
  'use strict';
  const panel = document.getElementById('staffPair');
  const form = document.getElementById('pairForm');
  const mobileInput = document.getElementById('pairMobile');
  const codeInput = document.getElementById('pairCode');
  const proof = document.getElementById('pairProof');
  const result = document.getElementById('pairResult');
  const submit = form.querySelector('button[type=submit]');
  let staffId = null;

  function digits(value) {
    return value.replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15))
      .replace(/[\s\u200e\u200f]/g, '');
  }
  function clearForm() {
    form.reset();
    result.textContent = '';
  }
  function resetProof() {
    proof.checked = false;
    result.textContent = '';
  }
  mobileInput.addEventListener('input', resetProof);
  codeInput.addEventListener('input', resetProof);
  panel.addEventListener('toggle', () => {
    if (!panel.open) clearForm();
  });
  window.addEventListener('pagehide', clearForm);
  sb.auth.onAuthStateChange((_event, session) => {
    const user = session?.user?.id || null;
    if (staffId !== user) {
      panel.open = false;
      clearForm();
    }
    staffId = user;
    panel.hidden = !staffId;
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !staffId || !panel.open || !proof.checked) return;
    const mobile = digits(mobileInput.value).replace(/[()-]/g, '')
      .replace(/^(?:\+|00)964/, '964').replace(/^07/, '9647');
    // Accept the exact clipboard format used by the Telegram review flow.
    const match_code = digits(codeInput.value.trim().replace(/^LCARE +/i,''));
    if (mobile === '9647748600445') {
      result.textContent = 'هذا رقم المتجر. الربط يحتاج رسالة واردة من رقم الزبون اللي اشترى.';
      return;
    }
    if (!/^9647\d{9}$/.test(mobile) || !/^\d{10}$/.test(match_code)) {
      result.textContent = 'راجع الرقم العراقي ورمز الربط المكوّن من ١٠ أرقام.';
      return;
    }
    const requestedBy = staffId;
    submit.disabled = true;
    clearForm();
    result.textContent = 'جارٍ التحقّق…';
    let message;
    try {
      const { data, error } = await sb.rpc('lc_approve_pair', { mobile, match_code });
      if (error) throw error;
      message = data?.ok === true
        ? 'تم اعتماد الربط. اطلب من الزبون تحديث صفحة حسابه.'
        : 'لم يتم الربط. تأكد من مزامنة البيع العادي بنقاط، ورقم المرسل، وصلاحية آخر رقم مطابقة. إذا استمرت المشكلة راجع الربط السابق وصلاحية حساب الموظف.';
    } catch {
      message = 'تعذّر التحقق من النتيجة. راجع حالة الربط قبل إعادة المحاولة.';
    } finally {
      submit.disabled = false;
      if (requestedBy === staffId && panel.open) result.textContent = message;
    }
  });
})();
