/* CaffDef: challenges. Load last, after caffdef-polish.js */
(() => {
  const $ = id => document.getElementById(id);
  const D = (...p) => fbDbMod.doc(fbDb, ...p);
  const LIST = {
    early:  { icon: '🌇', title: 'Early Finisher', desc: 'No drinks after 5 PM', days: 7, ok: d => !d.eveningCups },
    light:  { icon: '🪶', title: 'Light Week', desc: 'Stay at 200 mg or less a day', days: 5, ok: d => d.totalMg <= 200 },
    two:    { icon: '✌️', title: 'Two Cup Limit', desc: 'No more than 2 drinks a day', days: 7, ok: d => d.cups <= 2 },
    sleep:  { icon: '🌙', title: 'Sleep Saver', desc: 'Under 50 mg left at bedtime', days: 7, ok: d => d.bedtimeMg < 50 },
    logger: { icon: '📝', title: 'Full Week', desc: 'Log your drinks every day', days: 7, ok: () => true }
  };
  let runs = [], loadedFor = null, loading = null;

  const dayKey = (start, i) => { const d = parseLocalDateKey(start); d.setDate(d.getDate() + i); return toLocalDateKey(d); };
  const stats = () => ({ joined: runs.length, won: runs.filter(r => r.status === 'won').length });

  const publish = () => fbDbMod.setDoc(D('users', currentUser.uid),
    { username: profile.username, challengeStats: stats() }, { merge: true });
  const save = async () => {
    await fbDbMod.setDoc(D('users', currentUser.uid, 'private', 'challenges'), { runs });
    await publish();
  };

  // Decide wins and losses, using both this device's history and the cloud copy
  const judge = async () => {
    if (!runs.some(r => r.status === 'active')) return;
    const cloud = (await fbDbMod.getDoc(D('users', currentUser.uid, 'private', 'data'))).data()?.history || {};
    const days = {};
    [cloud, weeklyHistory].forEach(h => Object.values(h).forEach(w =>
      Object.entries(w.days || {}).forEach(([k, v]) => { if (!days[k] || v.cups >= days[k].cups) days[k] = v; })));
    const today = toLocalDateKey();
    let changed = false;
    runs.filter(r => r.status === 'active').forEach(r => {
      const c = LIST[r.id];
      let passed = 0, lost = false;
      for (let i = 0; i < c.days; i++) {
        const k = dayKey(r.start, i), d = days[k];
        if (k > today) break;
        if (d?.cups > 0 && !c.ok(d)) lost = true;
        else if (k < today) d?.cups > 0 ? passed++ : lost = true;
      }
      if (r.passed !== passed) { r.passed = passed; changed = true; }
      if (lost || passed === c.days) { r.status = lost ? 'lost' : 'won'; changed = true; }
    });
    if (changed) await save();
  };

  const load = () => {
    if (loadedFor === currentUser.uid) return loading;
    const uid = loadedFor = currentUser.uid;
    runs = [];
    return loading = fbDbMod.getDoc(D('users', uid, 'private', 'challenges'))
      .then(s => { runs = s.data()?.runs || []; })
      .catch(e => { loadedFor = null; throw e; });
  };
  const refresh = async () => { await load(); await judge(); };

  // Private mode rewrites the user document, so publish again after every sync
  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    await oldSync();
    if (!currentUser || !profile?.username || !fbDb) return;
    try { await refresh(); await publish(); } catch (e) { console.warn('Challenges:', e.message); }
  };

  const boxes = s => `<div class="challenge-stats"><h2 style="margin-top:16px">🏁 Challenges</h2>
    <div class="week-stats-grid" style="grid-template-columns:1fr 1fr">
    <div class="stat-box"><div class="stat-val">${Number(s?.joined) || 0}</div><div class="stat-lbl">Participated</div></div>
    <div class="stat-box"><div class="stat-val">${Number(s?.won) || 0}</div><div class="stat-lbl">Won</div></div></div></div>`;

  $('meView').insertAdjacentHTML('afterend', '<div id="challengeView" class="stack hidden"></div>');
  const view = $('challengeView');

  const render = () => {
    view.innerHTML = `<div class="card">${boxes(stats())}
      <p class="subtitle">Starts today. Log at least one drink every day; a missed day loses the challenge.</p></div>` +
      Object.entries(LIST).map(([id, c]) => {
        const last = runs.filter(r => r.id === id).pop();
        const active = last?.status === 'active';
        const note = active ? `${last.passed || 0} of ${c.days} days done`
          : last ? { won: '🏆 Won last time', lost: 'Missed last time', left: 'Left last time' }[last.status] : `${c.days} days`;
        return `<div class="card"><h2>${c.icon} ${c.title}</h2><p class="subtitle">${c.desc} for ${c.days} days</p>
          <p class="hint-text">${note}</p>
          <button class="${active ? 'secondary-btn' : 'primary-btn'}" data-c="${id}">${active ? 'Leave challenge' : 'Join challenge'}</button></div>`;
      }).join('');
  };

  view.onclick = async e => {
    const id = e.target.dataset.c;
    if (!id) return;
    const active = runs.find(r => r.id === id && r.status === 'active');
    if (active && !confirm('Leave this challenge? It still counts as participated.')) return;
    e.target.disabled = true;
    const before = JSON.stringify(runs);
    if (active) active.status = 'left';
    else runs.push({ id, start: toLocalDateKey(), status: 'active', passed: 0 });
    try { await save(); await judge(); }
    catch (err) { runs = JSON.parse(before); alert(formatFirestoreError(err)); }
    render();
  };

  $('moreMenu').insertAdjacentHTML('afterbegin',
    '<button class="secondary-btn" style="margin:0 0 6px" id="challengeBtn">🏁 Challenges</button>');
  $('challengeBtn').onclick = () => switchTab('challenges');

  const oldSwitch = switchTab;
  switchTab = async tab => {
    const mine = tab === 'challenges';
    view.classList.toggle('hidden', !mine);
    oldSwitch(mine ? 'today' : tab);
    if (!mine && tab !== 'profile') return;
    if (mine) {
      todayView.classList.add('hidden');
      tabTodayBtn.classList.remove('active');
      $('tabMore').classList.add('active');
      view.innerHTML = '<div class="card">Loading...</div>';
    }
    try {
      await refresh();
      if (mine) render();
      else if (!$('meView').querySelector('.challenge-stats')) $('meView').insertAdjacentHTML('beforeend', boxes(stats()));
    } catch (e) {
      if (mine) view.innerHTML = '<div class="card">Could not load challenges. Check your connection and open this page again.</div>';
    }
  };

  // Show challenge stats on a buddy's page
  const friendView = $('friendView');
  new MutationObserver(() => {
    if (friendView.classList.contains('hidden') || friendView.querySelector('.challenge-stats')) return;
    const f = Object.values(friendStatsMap).find(x =>
      (x.custom?.name && friendView.querySelector('.p-head h2')?.textContent === x.custom.name) ||
      [...friendView.querySelectorAll('h2')].some(h => h.textContent.endsWith('@' + x.username)));
    if (f) friendView.insertAdjacentHTML('beforeend', boxes(f.challengeStats));
  }).observe(friendView, { childList: true });
})();
