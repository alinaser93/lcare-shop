// HTML contains the full comparison, including when scripts are unavailable.
(() => {
  const root = document.querySelector('.sensor-matrix');
  if (!root || root.querySelectorAll('select').length !== 2) return;
  const pickers = root.querySelector('.pair-pickers');
  const selects = Array.from(pickers.querySelectorAll('select'));
  const toggle = root.querySelector('.pair-mode');
  const differences = root.querySelector('[data-differences]');
  const frame = root.querySelector('.pair-frame');
  const rows = Array.from(root.querySelectorAll('tr'), tr => ({
    tr, cells: Array.from(tr.cells).slice(1)
  }));
  const models = rows[0].cells.map(cell => cell.dataset.compareProduct);
  const compact = window.matchMedia('(max-width: 940px)');
  let all = !compact.matches;
  const pair = selects.map(select => select.value);
  if (pair[0] === pair[1]) pair[1] = models.find(id => id !== pair[0]);

  function render() {
    const order = all ? models : pair.concat(models.filter(id => !pair.includes(id)));
    root.classList.toggle('pair-active', !all);
    pickers.hidden = all;
    toggle.setAttribute('aria-pressed', String(all));
    toggle.textContent = all ? 'اختيار حسّاسين' : 'عرض الخمسة';
    selects.forEach((select, i) => { select.value = pair[i]; });
    for (const { tr, cells } of rows) {
      const ordered = order.map(id => cells[models.indexOf(id)]);
      ordered.forEach((cell, i) => {
        cell.hidden = !all && i >= 2;
        if (tr.cells[i + 1] !== cell) tr.insertBefore(cell, tr.cells[i + 1]);
      });
      if (!tr.dataset.spec || tr.hasAttribute('data-always')) continue;
      const values = ordered.filter(cell => !cell.hidden).map(cell => cell.textContent.trim());
      tr.hidden = differences.checked && new Set(values).size === 1;
    }
    frame.scrollLeft = 0;
  }
  selects.forEach((select, i) => select.addEventListener('change', () => {
    // Selecting the other model swaps the columns, keeping both choices distinct.
    if (select.value === pair[1 - i]) pair[1 - i] = pair[i];
    pair[i] = select.value;
    render();
  }));
  toggle.addEventListener('click', () => { all = !all; render(); });
  differences.addEventListener('change', render);
  compact.addEventListener?.('change', e => { all = !e.matches; render(); });
  const info = root.querySelector('.accuracy');
  root.querySelector('a[href="#accuracy"]').addEventListener('click', () => { info.open = true; });
  if (location.hash === '#accuracy') info.open = true;
  render();
  root.querySelector('.pair-tools').hidden = false;
})();
