/* CaffDef polish. Load last, after caffdef-plus.js */
(() => {
  const $ = id => document.getElementById(id);
  const D = (...p) => fbDbMod.doc(fbDb, ...p);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const limit = () => (JSON.parse(localStorage.getItem(`caffdef_custom_${currentUser?.uid}`)) || {}).limit || 400;

  document.head.insertAdjacentHTML('beforeend', `<style>
    body.chai #addBox .profile-bar { display:none; }
    body.dark, body.dark.chai { --bg:#17130f; --card:#231d18; --text:#f2ebe3; --muted:#b9aca0; --border:#3d332b; }
    body.dark :is(input,select,.stat-box,.status-msg,.live-preview,.metric-box,.log-item,.buddy-card,.my-handle-box,
      .insight-item,.decay-chart-wrap,.secondary-btn,.link-btn,.preset-btn,.tabs,.ach-badge,.change-cup-trigger,
      .sleep-settings,.at-prefix,.username-input-wrap,.gmail-chip,.google-btn) { background:#2e2620 !important; color:var(--text) !important; }
    body.dark .tab-btn.active { background:var(--accent) !important; color:#fff; }
  </style>`);

  // One "Add drink" button
  const box = document.createElement('div');
  box.id = 'addBox';
  box.className = 'stack hidden';
  todayView.prepend(box);
  box.append($('themeCoffee').parentElement, $('chaiAdd').closest('.card'), todayView.querySelector('.profile-bar'),
    todayView.querySelector('.add-cup-btn'), changeCupTrigger, changeCupPanel, todayView.querySelector('[data-q]').closest('.card'));
  box.insertAdjacentHTML('beforeend', `<div class="card">
    <label for="whenInput">Had tea or a quick drink earlier? Set the time first</label><input type="time" id="whenInput">
    <h2 style="margin-top:16px">⭐ My drinks</h2><div id="myDrinks" class="stack" style="gap:6px"></div>
    <label for="dName">Name</label><input type="text" id="dName" maxlength="24" placeholder="My café latte">
    <div class="grid-2"><div><label for="dMg">Caffeine (mg)</label><input type="number" id="dMg" min="0" max="400"></div>
    <div><label for="dType">Type</label><select id="dType"><option value="instant">Coffee</option><option value="chai">Tea</option><option value="other">Other</option></select></div></div>
    <button class="secondary-btn" id="dSave">Save drink</button></div>`);
  const open = document.createElement('button');
  open.className = 'primary-btn';
  open.style.marginTop = 0;
  open.textContent = '➕ Add drink';
  open.onclick = () => open.textContent = box.classList.toggle('hidden') ? '➕ Add drink' : '✕ Close';
  todayView.prepend(open);

  const oldLog = logCupEntry;
  logCupEntry = (cup, ts = Date.now()) => {
    const t = $('whenInput').value;
    if (t && Math.abs(Date.now() - ts) < 2000) {
      ts = Math.min(new Date().setHours(...t.split(':').map(Number), 0, 0), Date.now());
      $('whenInput').value = '';
    }
    oldLog(cup, ts);
  };

  // Custom drinks
  let drinks = [], loadedFor = null;
  const drawDrinks = () => $('myDrinks').innerHTML = drinks.map((d, i) => `<div style="display:flex;gap:6px">
    <button class="secondary-btn" style="margin:0" data-d="${i}">${esc(d.name)} · ${Number(d.mg)} mg</button>
    <button class="delete-cup" data-x="${i}">✕</button></div>`).join('');
  const saveDrinks = () => fbDbMod.setDoc(D('users', currentUser.uid, 'private', 'drinks'), { drinks }).catch(e => alert(formatFirestoreError(e)));
  $('dSave').onclick = () => {
    const name = $('dName').value.trim(), mg = Number($('dMg').value);
    if (!name || !(mg >= 0 && mg <= 400) || !$('dMg').value) return alert('Enter a name and 0–400 mg.');
    drinks.push({ name, mg, type: $('dType').value });
    $('dName').value = $('dMg').value = '';
    drawDrinks(); saveDrinks();
  };
  $('myDrinks').onclick = e => {
    const { d, x } = e.target.dataset;
    if (x !== undefined) { drinks.splice(x, 1); drawDrinks(); saveDrinks(); }
    if (d !== undefined) {
      const k = drinks[d];
      logCupEntry({ brewMethod: k.type, brewLabel: esc(k.name), strengthLabel: 'My drink', caffeine: k.mg, cupSize: 200, detailText: 'custom' });
      renderTracker();
    }
  };
  const oldTracker = renderTracker;
  renderTracker = () => {
    oldTracker();
    if (!fbDb || !currentUser || loadedFor === currentUser.uid) return;
    loadedFor = currentUser.uid;
    drinks = []; drawDrinks();
    fbDbMod.getDoc(D('users', currentUser.uid, 'private', 'drinks'))
      .then(s => { drinks = s.data()?.drinks || []; drawDrinks(); }).catch(() => loadedFor = null);
  };

  // Ask before deleting
  const oldReset = resetDay, oldRemove = removeCup;
  resetDay = () => { if (confirm('Delete ALL of today’s drinks?')) oldReset(); };
  removeCup = i => { if (confirm('Delete this drink?')) oldRemove(i); };

  // My limit in Insights too
  const oldStats = computeStreakStats;
  computeStreakStats = () => ({ ...oldStats(), balancedDays: Object.values(weeklyHistory)
    .flatMap(w => Object.values(w.days || {})).filter(d => d.cups > 0 && d.totalMg <= limit()).length });
  const oldWeekly = renderWeekly;
  renderWeekly = () => {
    const original = getLevelInfo, max = limit();
    getLevelInfo = mg => mg < max / 2 ? { label: 'LOW', color: 'var(--low)' }
      : mg <= max ? { label: 'MEDIUM', color: 'var(--med)' } : { label: 'HIGH', color: 'var(--high)' };
    try { oldWeekly(); } finally { getLevelInfo = original; }
    $('streakBalanced').nextElementSibling.textContent = `Days ≤ ${max}mg`;
    const days = Object.values(weeklyHistory[getWeekBounds().weekKey]?.days || {}).filter(d => d.cups > 0);
    const last = $('weeklyInsightsList').lastElementChild?.querySelector('div');
    if (last && days.length) last.innerHTML = `<strong>Your limit:</strong> ${days.filter(d => d.totalMg <= max).length} of ${days.length} logged days stayed within ${max} mg.`;
  };

  // Menu: dark mode and how we estimate
  const setDark = on => { document.body.classList.toggle('dark', on); localStorage.setItem('caffdef_dark', on ? '1' : ''); };
  setDark(!!localStorage.getItem('caffdef_dark'));
  $('moreMenu').insertAdjacentHTML('beforeend', `<button class="secondary-btn" id="darkBtn">🌙 Dark mode on/off</button>
    <details style="padding:10px"><summary>ℹ️ How we estimate</summary><p class="subtitle">All numbers are rough. Instant and espresso use a set amount per spoon or shot, filter and cold brew per 100 ml, tea per spoon of leaves, each adjusted by type or strength. Caffeine left in your body uses the half-life you choose. Real values vary by brand, brewing and person. This isn’t medical advice.</p></details>`);
  $('darkBtn').onclick = () => setDark(!document.body.classList.contains('dark'));

  // Block and report
  const block = async (uid, name) => {
    if (!confirm(`Block ${name}?`)) return;
    const me = currentUser.uid;
    try {
      await fbDbMod.setDoc(D('blocks', `${me}__${uid}`), { by: me, uid, name });
      const pair = [me, uid].sort().join('__');
      if (buddyConnections.some(c => c.pairId === pair)) await removeBuddyConnection(pair);
      switchTab('buddy');
    } catch (e) { alert(formatFirestoreError(e)); }
  };
  const report = async (uid, name) => {
    if (!confirm(`Report ${name} to the app owner?`)) return;
    try {
      await fbDbMod.addDoc(fbDbMod.collection(fbDb, 'reports'), { by: currentUser.uid, uid, name, at: Date.now() });
      alert('Reported.');
    } catch (e) { alert(formatFirestoreError(e)); }
  };
  const buttons = (parent, uid, name) => {
    for (const [label, fn] of [['Block', block], ['Report', report]]) {
      const b = document.createElement('button');
      b.className = 'btn-decline safety';
      b.textContent = label;
      b.onclick = () => fn(uid, name);
      parent.append(b);
    }
  };
  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => {
    oldBuddies();
    const incoming = buddyConnections.filter(c => c.status === 'pending' && c.receiverUid === currentUser.uid);
    document.querySelectorAll('#incomingReqList .req-actions').forEach((el, i) =>
      buttons(el, incoming[i].senderUid, '@' + incoming[i].senderUsername));
  };
  const friendView = $('friendView');
  new MutationObserver(() => {
    if (friendView.querySelector('.safety') || friendView.classList.contains('hidden')) return;
    const text = friendView.textContent;
    const found = Object.entries(friendStatsMap).find(([, f]) =>
      (f.custom?.name && friendView.querySelector('.p-head h2')?.textContent === f.custom.name) ||
      [...friendView.querySelectorAll('h2')].some(h => h.textContent.endsWith('@' + f.username)));
    if (found && text) buttons(friendView, found[0], '@' + found[1].username);
  }).observe(friendView, { childList: true });

  // Profile: hide me, and unblock
  const oldSwitch = switchTab;
  switchTab = async tab => {
    oldSwitch(tab);
    if (tab !== 'profile') return;
    $('meView').insertAdjacentHTML('beforeend', `<div><label class="checkbox-row"><input type="checkbox" id="hideMe">
      <span>Hide me from Find CaffBuddies</span></label><h2 style="margin-top:16px">Blocked</h2><ul id="blockList" class="log-list"></ul></div>`);
    const hide = $('hideMe'), list = $('blockList'), mine = D('usernames', profile.username);
    hide.onchange = () => fbDbMod.setDoc(mine, { hidden: hide.checked }, { merge: true }).catch(e => alert(formatFirestoreError(e)));
    try {
      hide.checked = !!(await fbDbMod.getDoc(mine)).data()?.hidden;
      const s = await fbDbMod.getDocs(fbDbMod.query(fbDbMod.collection(fbDb, 'blocks'), fbDbMod.where('by', '==', currentUser.uid)));
      list.innerHTML = s.empty ? '<li class="subtitle">Nobody</li>' : '';
      s.docs.forEach(d => {
        const li = document.createElement('li');
        li.className = 'log-item';
        li.innerHTML = `<span>${esc(d.data().name)}</span><button class="btn-decline">Unblock</button>`;
        li.querySelector('button').onclick = async () => { await fbDbMod.deleteDoc(d.ref); li.remove(); };
        list.append(li);
      });
    } catch (e) { console.warn(e.message); }
  };
})();

/* Don't show the Sign In screen while Firebase is still restoring the session */
(() => {
  const done = () => document.documentElement.classList.remove('booting');
  const oldSignedIn = onUserSignedIn;
  onUserSignedIn = async user => { try { await oldSignedIn(user); } finally { done(); } };
  const oldAuth = showAuthScreen;
  showAuthScreen = () => { oldAuth(); done(); };
  setTimeout(done, 10000); // safety net if Firebase can't be reached
})();
