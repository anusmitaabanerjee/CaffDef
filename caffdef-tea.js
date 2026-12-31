/* CaffDef: Coffee/Tea themes + Profile tab. Load after caffdef-fix.js */
(() => {
  // Rough mg of caffeine per tsp of dry leaves. Edit to taste.
  const CHAI = {
    'Assam CTC': 50, 'Assam leaf': 40, 'Masala chai blend': 35, 'Nilgiri': 35,
    'Darjeeling': 30, 'Green tea': 30, 'White tea': 25, 'Herbal / Tulsi': 0
  };

  document.head.insertAdjacentHTML('beforeend', `<style>
    body.chai { --bg:#f2f3e8; --accent:#5f6b2d; --text:#262b14; --muted:#6b7055; --border:#dde0c6; }
    body.chai .tabs { background:#e2e5cc; }
    body.chai .add-cup-btn, body.chai .primary-btn { box-shadow:0 6px 16px rgba(95,107,45,.22); }
    body.chai .secondary-btn, body.chai .link-btn, body.chai .status-msg, body.chai .live-preview,
    body.chai .metric-box, body.chai .stat-box, body.chai .log-item, body.chai .buddy-card,
    body.chai .my-handle-box, body.chai .insight-item, body.chai .decay-chart-wrap { background:#f7f8ee; }
    body.chai input, body.chai select { background:#fbfcf5; }
    body.chai #sleepChartSvg [stroke="#6f4e37"] { stroke:#5f6b2d; }
    body.chai #sleepChartSvg [fill="#6f4e37"] { fill:#5f6b2d; }
    .chai-only, .tea-logo { display:none; }
    body.chai header .tea-logo { display:inline; }
    body.chai header h1 svg:not(.tea-logo) { display:none; }
    body.chai .chai-only { display:block; }
    body.chai #todayView > .profile-bar, body.chai .add-cup-btn,
    body.chai #changeCupTrigger, body.chai #changeCupPanel { display:none !important; }
  </style>`);

  mainScreen.insertAdjacentHTML('afterbegin', `<div class="tabs">
    <button class="tab-btn" id="themeCoffee">☕ Coffee</button>
    <button class="tab-btn" id="themeChai">🫖 Tea</button></div>`);

  todayView.insertAdjacentHTML('afterbegin', `<div class="card chai-only">
    <h2>🫖 Your Tea</h2>
    <label for="chaiType">Type of tea leaves</label>
    <select id="chaiType">${Object.keys(CHAI).map(n => `<option>${n}</option>`).join('')}</select>
    <div class="grid-2">
      <div><label for="chaiMl">Cup size (ml)</label><input type="number" id="chaiMl" min="20" max="1000"></div>
      <div><label for="chaiTsp">Leaves (tsp)</label><input type="number" id="chaiTsp" min="0.25" max="10" step="0.25"></div>
    </div>
    <div id="chaiPreview" class="live-preview"></div>
    <button class="primary-btn" id="chaiAdd">+ I Had a Tea</button></div>`);

  const leaves = (cls, size) => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true" style="flex-shrink:0">
    <path d="M14 35Q16 30 19 24" fill="none" stroke="#353d18" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M16 29C5 29 2 22 2 11C12 13 18 19 16 29Z" fill="#5f6b2d" stroke="#353d18" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M18 26C13 14 20 5 34 2C35 17 29 27 18 26Z" fill="#7c8a3a" stroke="#353d18" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M19 24Q23 15 31 6M22 19L20 13M25 15L31 15M15 27Q11 22 5 15M11 22L11 18" fill="none" stroke="#dfe6b5" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;
  document.querySelector('header h1').insertAdjacentHTML('afterbegin',
    leaves('tea-logo', 28));

  const $ = id => document.getElementById(id);
  const key = name => `caffdef_${name}_${currentUser.uid}`;
  const theme = () => (currentUser && localStorage.getItem(key('theme'))) || 'coffee';
  const chaiCup = () => {
    const type = $('chaiType').value;
    const ml = parseFloat($('chaiMl').value);
    const tsp = parseFloat($('chaiTsp').value);
    if (!(ml > 0 && tsp > 0)) return null;
    return { brewMethod: 'chai', brewLabel: type, strengthLabel: 'Tea',
      cupSize: ml, spoons: tsp, caffeine: Math.round(tsp * CHAI[type]),
      detailText: `${ml} ml, ${tsp} tsp` };
  };
  const preview = () => {
    const c = chaiCup();
    $('chaiPreview').textContent = c ? `About ${c.caffeine} mg of caffeine per cup` : 'Enter cup size and tsp.';
    if (c) localStorage.setItem(key('chai'), JSON.stringify(c));
  };
  ['chaiType', 'chaiMl', 'chaiTsp'].forEach(id => $(id).addEventListener('input', () => {
    preview(); renderHalfLifeAndSleep();
  }));
  $('chaiAdd').onclick = () => {
    const c = chaiCup();
    if (c) { logCupEntry(c); renderTracker(); }
  };

  let loadedFor = null;
  const applyTheme = () => {
    const chai = theme() === 'chai';
    document.body.classList.toggle('chai', chai);
    $('themeChai').classList.toggle('active', chai);
    $('themeCoffee').classList.toggle('active', !chai);
    tabTodayBtn.innerHTML = chai ? leaves('leaf', 18) + ' Today' : '☕ Today';
    if (currentUser && loadedFor !== currentUser.uid) {
      loadedFor = currentUser.uid;
      const saved = JSON.parse(localStorage.getItem(key('chai')));
      $('chaiType').value = saved?.brewLabel || 'Assam CTC';
      $('chaiMl').value = saved?.cupSize || 150;
      $('chaiTsp').value = saved?.spoons || 1;
      preview();
    }
  };
  const setTheme = t => { localStorage.setItem(key('theme'), t); renderTracker(); };
  $('themeCoffee').onclick = () => setTheme('coffee');
  $('themeChai').onclick = () => setTheme('chai');

  const oldRender = renderTracker;
  renderTracker = () => {
    applyTheme();
    oldRender();
    if (theme() === 'chai') $('statusMsg').textContent = $('statusMsg').textContent.replace('coffee', 'tea');
  };
  const oldSleep = renderHalfLifeAndSleep;
  renderHalfLifeAndSleep = () => {
    const usual = profile;
    if (theme() === 'chai' && chaiCup()) profile = { ...usual, caffeine: chaiCup().caffeine };
    oldSleep();
    profile = usual;
  };

  // Profile tab
  tabBuddyBtn.insertAdjacentHTML('afterend', '<button class="tab-btn" id="tabMe">👤 Profile</button>');
  buddyView.insertAdjacentHTML('afterend', '<div id="meView" class="card hidden"></div>');
  const renderMe = () => {
    const days = Object.values(weeklyHistory).flatMap(w => Object.values(w.days || {})).filter(d => d.cups > 0);
    const avg = days.length ? Math.round(days.reduce((s, d) => s + d.totalMg, 0) / days.length) : 0;
    const s = computeStreakStats();
    const box = (v, l) => `<div class="stat-box"><div class="stat-val">${v}</div><div class="stat-lbl">${l}</div></div>`;
    $('meView').innerHTML = `<h2>👤 @${profile.username}</h2><div class="week-stats-grid">
      ${box(buddyConnections.filter(c => c.status === 'accepted').length, 'CaffBuddies')}
      ${box(avg + ' mg', 'Avg / logged day')}
      ${box(s.current + 'd', 'Current streak')}
      ${box(s.best + 'd', 'Best streak')}
      ${box(s.totalCupsEver, 'Total cups')}
      ${box(days.length, 'Days logged')}</div>`;
  };
  const oldSwitch = switchTab;
  switchTab = tab => {
    oldSwitch(tab === 'profile' ? 'today' : tab);
    const me = tab === 'profile';
    $('meView').classList.toggle('hidden', !me);
    $('tabMe').classList.toggle('active', me);
    if (me) {
      todayView.classList.add('hidden');
      tabTodayBtn.classList.remove('active');
      renderMe();
    }
  };
  $('tabMe').onclick = () => switchTab('profile');
})();
