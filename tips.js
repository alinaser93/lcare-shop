/* The store calls this on initial render and when it replaces the cached catalogue. */
function renderEdu() {
  const grid = document.getElementById('eduGrid');
  if (!grid) return;

  const tips = [
    {
      key: 'shield', title: 'أي لاصقة تناسب حسّاسي؟',
      text: 'طابق اسم الحسّاس ورقم الموديل مع وصف اللاصقة. إذا ما لقيت موديلك مذكور، اسألنا عن التوافق قبل الطلب.',
      links: [
        ['nepia-patch', 'لاصقة حماية NEPIA'],
        ['transparent-patch', 'اللاصقة الشفافة'],
        ['libre-patch', 'لاصقات الحماية']
      ]
    },
    {
      key: 'trip', title: 'شنو أجهّز للسفر؟',
      text: 'اكتب قائمة بالأغراض اللي تاخذها وياك. قبل ما تختار حقيبة السفر، قارن طول الأقلام بمقاس الحافظة وشوف إذا بيها جيب لباقي المستلزمات.',
      links: [['koumd', 'حافظة الأقلام Koumd'], ['coolbag', 'حافظة Cool Bag']]
    },
    {
      key: 'ice', title: 'شلون أختار حافظة الإنسولين؟',
      text: 'قارن طريقة التبريد قبل الطلب. بعض الحافظات تستخدم كيس جل، والثلاجة المحمولة تحتاج مصدر كهرباء. راجع تعليمات الحفظ المرفقة بنوع الإنسولين اللي تستخدمه.',
      links: [['coolbag', 'حافظة Cool Bag'], ['koumd', 'حافظة الأقلام Koumd']]
    },
    {
      key: 'wipe', title: 'مسحة التثبيت لو اللاصقة؟',
      text: 'إذا تبحث عن المسحات، اكتب Skin Tac في خانة البحث. وإذا تريد لاصقة تغطّي الحسّاس، ابحث عن «لاصقة حماية». راجع عدد القطع بالعبوة قبل الطلب.',
      links: [['skintac', 'مسحات Skin Tac']]
    }
  ];

  function updateLinks() {
    const visible = new Set(PRODUCTS.filter(p => !p.hideGrid && !p.gift && !p.soon).map(p => p.id));
    for (const tip of tips) {
      const link = grid.querySelector('#tip-' + tip.key + ' a');
      const match = tip.links.find(([id]) => visible.has(id));
      link.setAttribute('href', match ? '#' + match[0] : '#featured');
      link.querySelector('bdi').textContent = match ? 'شوف ' + match[1] : 'تصفّح المنتجات';
    }
  }

  // Do not reset the open card or keyboard focus when the remote catalogue arrives.
  if (grid.querySelector('.tip-card')) {
    updateLinks();
    return;
  }

  function paint(name, start, middle, end) {
    return `<linearGradient id="lc-tip-@${name}" x2=".65" y2="1">
      <stop stop-color="${start}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${end}"/>
    </linearGradient>`;
  }
  const pearl = paint('pearl', '#fff', '#f8fbff', '#c9dce7');
  const silver = paint('silver', '#dcebef', '#9bb8c6', '#667f93');
  const mint = paint('mint', '#beffec', '#51d5ba', '#149b8a');
  const citrus = paint('citrus', '#fff7bb', '#ffcd73', '#f2894b');
  const frost = paint('frost', '#c6f6ff', '#74c5fe', '#437edc');
  const lilac = paint('lilac', '#f3dcff', '#b89bf8', '#8365c6');

  // A common studio light links the four miniature illustrations. Each SVG gets
  // its own IDs, including the lighting and shadow references.
  function illustration(key, palette, scene) {
    return `<svg class="tip-art" viewBox="0 0 192 144" aria-hidden="true" focusable="false"
        xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">
      <defs>
        ${pearl}${palette}
        <radialGradient id="lc-tip-@floor">
          <stop stop-color="#253854" stop-opacity=".25"/><stop offset="1" stop-color="#3c4564" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="lc-tip-@gloss" x1=".1" y1="0" x2=".5" y2=".9">
          <stop stop-color="#fff" stop-opacity=".86"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/>
        </linearGradient>
        <path id="lc-tip-@star" d="M0-10C1-3 3-1 9 0 3 1 1 3 0 10-1 3-3 1-9 0-3-1-1-3 0-10Z"/>
      </defs>
      <ellipse cx="98" cy="127" rx="66" ry="11" fill="url(#lc-tip-@floor)"/>
      ${scene}
      <g class="tip-stars" fill="white">
        <use href="#lc-tip-@star" transform="translate(45 58) scale(.82)"/>
        <use href="#lc-tip-@star" transform="translate(154 34) scale(.63)"/>
        <circle cx="53" cy="45" r="2.5"/><circle cx="157" cy="104" r="3"/>
      </g>
    </svg>`.replaceAll('lc-tip-@', 'lc-tip-' + key + '-');
  }

  const art = {
    shield: illustration('shield', mint + silver, `
      <g transform="rotate(-10 95 72)">
        <path fill="#0a877d" d="M63 32Q85 28 99 19Q107 15 115 21Q129 32 148 38Q154 40 153 50L150 72Q147 108 103 127Q93 131 85 124L61 100Z"/>
        <path fill="url(#lc-tip-@mint)" stroke="#e3fff8" stroke-width="2" d="M94 16Q71 30 53 31Q47 32 47 39L49 65Q52 104 88 123Q93 126 99 123Q136 105 141 68L143 41Q143 35 137 33Q117 28 101 17Q97 14 94 16Z"/>
        <path fill="#087f77" fill-opacity=".46" stroke="#e3fff8" d="M96 27Q78 38 57 40L59 65Q60 94 94 114Q126 98 131 67L133 42Q113 39 96 27Z"/>
        <path fill="url(#lc-tip-@gloss)" d="M97 17Q77 30 53 32Q47 35 48 40L50 69Q82 55 129 31Q112 26 97 17Z"/>
        <path d="M61 84Q68 102 87 112" fill="none" stroke="#d7fff5" stroke-width="3" opacity=".75"/>
      </g>
      <g class="tip-move">
        <ellipse cx="106" cy="78" rx="34" ry="32" fill="#036f6d" opacity=".36"/>
        <ellipse cx="100" cy="75" rx="34" ry="33" fill="url(#lc-tip-@silver)"/>
        <circle cx="96" cy="70" r="33" fill="url(#lc-tip-@pearl)" stroke="white" stroke-width="2"/>
        <circle cx="96" cy="70" r="25" fill="none" stroke="#c0d2da"/>
        <circle cx="96" cy="70" r="6" fill="#bbd0d9" stroke="white" stroke-width="2"/>
        <circle cx="96" cy="70" r="3" fill="#537884"/>
        <path d="M70 61Q76 45 94 43" stroke="white" stroke-width="5" fill="none"/>
      </g>`),
    trip: illustration('trip', citrus + mint + silver, `
      <g transform="rotate(9 93 76)">
        <g stroke="#526274" stroke-width="10">
          <path d="M66 118v7M118 118v7"/>
        </g>
        <path d="M76 47V26Q76 19 83 19H104Q110 19 110 26V47" stroke="url(#lc-tip-@silver)" stroke-width="6" fill="none"/>
        <rect x="75" y="16" width="37" height="10" rx="5" fill="#3e7181"/>
        <rect x="80" y="17" width="23" height="3" rx="1.5" fill="#b5e8ea"/>
        <rect x="55" y="38" width="84" height="84" rx="18" fill="#d47044"/>
        <rect x="55" y="38" width="78" height="83" rx="17" fill="#ffbe72"/>
        <rect x="54" y="38" width="75" height="83" rx="17" fill="#a85233"/>
        <rect x="50" y="37" width="75" height="85" rx="17" stroke="#fff1cb" stroke-width="2" fill="url(#lc-tip-@citrus)"/>
        <path d="M68 54V106M86 54V106M104 54V106" stroke="#d47936" opacity=".49" stroke-width="8"/>
        <path d="M70 54V106M88 54V106M106 54V106" stroke="#fff0c9" opacity=".8" stroke-width="4"/>
        <path fill="url(#lc-tip-@gloss)" d="M54 53Q57 41 69 41H105Q113 42 116 45L54 75Z"/>
        <g transform="translate(71 94) rotate(-21)">
          <rect x="-16" y="-11" width="32" height="22" rx="6" fill="url(#lc-tip-@mint)" stroke="#fff" stroke-width="2"/>
          <path d="M-12 7L-3-4 1 1 5-3 13 7Z" fill="white"/><circle cx="8" cy="-5" r="2.4" fill="#ffe884"/>
        </g>
      </g>
      <g class="tip-move">
        <path fill="#7b4535" opacity=".14" d="M89 60L155 37 137 82 114 70 103 73Z"/>
        <path fill="url(#lc-tip-@pearl)" stroke="white" stroke-width="2" d="M87 53L157 29 136 76 115 62 104 70 103 60Z"/>
        <path fill="#87a7ba" d="M103 60L157 29 115 62 104 70Z"/>
        <path fill="#55788c" d="M104 70L111 59 115 62Z"/>
        <path fill="#fff" d="M87 53L157 29 103 60Z"/>
      </g>`),
    ice: illustration('ice', frost + silver, `
      <g transform="rotate(-10 95 76)">
        <path d="M69 49V37Q69 27 81 27H105Q117 27 117 37V49" stroke="#385491" stroke-width="10" fill="none"/>
        <path d="M69 39Q69 25 82 25H104Q116 25 116 36" stroke="#87addf" stroke-width="3" fill="none"/>
        <rect x="43" y="47" width="105" height="76" rx="22" fill="#3767bd"/>
        <rect x="41" y="43" width="104" height="76" rx="22" fill="url(#lc-tip-@frost)" stroke="#e5fbff" stroke-width="2"/>
        <path d="M42 67H144" stroke="#357abc" stroke-width="6"/>
        <path d="M42 66H144" stroke="#a5e4ff" stroke-width="2" stroke-dasharray="1 4"/>
        <path d="M46 60Q48 47 64 47H123Q133 47 138 56L101 61Z" fill="url(#lc-tip-@gloss)"/>
        <rect x="52" y="65" width="8" height="17" rx="4" fill="url(#lc-tip-@silver)" stroke="#fff"/>
        <path d="M56 72V78" stroke="#315590" stroke-width="3"/>
        <g class="tip-move" stroke="white" stroke-width="3" fill="none">
          ${[0, 60, 120].map(angle => `<path transform="rotate(${angle} 89 93)" d="M89 74V112M83 78L89 84 95 78M83 108L89 102 95 108"/>`).join('')}
        </g>
      </g>
      <g transform="rotate(16 136 62)">
        <path fill="#397ec4" opacity=".33" d="M131 32a10 10 0 0 1 20 0v36a17 17 0 1 1-20 0Z"/>
        <path fill="url(#lc-tip-@pearl)" stroke="#fff" stroke-width="2" d="M126 29a10 10 0 0 1 20 0v35a17 17 0 1 1-20 0Z"/>
        <path d="M136 31V78" stroke="#aac5db" stroke-width="8"/>
        <path d="M136 47V77" stroke="#f5786b" stroke-width="5"/>
        <circle cx="136" cy="77" r="10" fill="#f5786b"/>
        <ellipse cx="133" cy="73" rx="4" ry="2.5" fill="#ffc6b4"/>
      </g>`),
    wipe: illustration('wipe', lilac + citrus, `
      <g transform="rotate(13 109 77)">
        <rect x="75" y="26" width="67" height="91" rx="8" fill="#735aa5"/>
        <rect x="74" y="23" width="66" height="91" rx="8" fill="url(#lc-tip-@pearl)" stroke="#fff" stroke-width="2"/>
        <rect x="76" y="33" width="62" height="70" rx="4" fill="url(#lc-tip-@lilac)"/>
        <path d="M81 28H134M81 109H134" stroke="#a3add8" stroke-width="3" stroke-dasharray="1 4"/>
        <path d="M77 35H136L77 81Z" fill="url(#lc-tip-@gloss)"/>
      </g>
      <g class="tip-move">
        <g transform="rotate(-14 86 81)">
          <rect x="54" y="36" width="69" height="87" rx="8" fill="#7955ac"/>
          <rect x="51" y="34" width="69" height="86" rx="7" fill="url(#lc-tip-@lilac)" stroke="#fff" stroke-width="2"/>
          <path d="M57 40H115M57 114H115" stroke="#fff" opacity=".74" stroke-width="5" stroke-dasharray="1 4"/>
          <rect x="56" y="47" width="59" height="60" rx="10" fill="url(#lc-tip-@pearl)"/>
          <path d="M66 69Q66 60 77 60H106L100 84Q98 91 92 91H61Z" fill="#9680dd"/>
          <path d="M61 91Q74 85 81 77Q92 77 106 60L100 84Q98 91 92 91Z" fill="#6d52bc"/>
          <path d="M56 49H113L56 85Z" fill="url(#lc-tip-@gloss)"/>
        </g>
      </g>
      <g transform="rotate(34 133 96)">
        <rect x="118" y="62" width="31" height="65" rx="15" fill="#b36137"/>
        <rect x="116" y="60" width="31" height="65" rx="15" fill="url(#lc-tip-@citrus)" stroke="#fff7d3" stroke-width="2"/>
        <rect x="121" y="81" width="21" height="23" rx="5" fill="#fff1ce"/>
        <path d="M126 73H137M126 112H137" stroke="#c07c41" stroke-width="3" stroke-dasharray=".1 5"/>
      </g>`)
  };

  grid.innerHTML = tips.map(({key, title, text}) => `
    <button type="button" class="tip-card tip-${key}" id="tip-toggle-${key}"
        aria-expanded="false" aria-controls="tip-${key}">
      ${art[key]}<span class="tip-title">${title}</span>
      <span class="tip-plus" aria-hidden="true"></span>
    </button>
    <div hidden class="tip-panel" role="region" id="tip-${key}" aria-labelledby="tip-toggle-${key}">
      <p>${text}</p>
      <a><bdi></bdi><span aria-hidden="true">←</span></a>
    </div>`).join('');
  updateLinks();

  function expand(button, state) {
    button.setAttribute('aria-expanded', String(state));
    button.nextElementSibling.hidden = !state;
  }
  grid.addEventListener('click', event => {
    const button = event.target.closest('.tip-card');
    if (button) {
      const current = grid.querySelector('[aria-expanded="true"]');
      if (current) expand(current, false);
      if (current !== button) {
        updateLinks();
        expand(button, true);
        button.nextElementSibling.scrollIntoView({block: 'nearest', behavior: 'instant'});
      }
      return;
    }
    const link = event.target.closest('.tip-panel a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    // Keep native links for sharing. Plain taps use the store's modal history.
    updateLinks();
    const target = link.getAttribute('href').slice(1);
    event.preventDefault();
    if (target === 'featured') go(target);
    else openModal(target);
  });
  grid.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const current = grid.querySelector('[aria-expanded="true"]');
    if (current && (current === event.target || current.nextElementSibling.contains(event.target))) {
      expand(current, false);
      current.focus();
    }
  });
}
