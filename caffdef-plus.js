/* CaffDef: sync, install, password reset, delete account, nudges, leaderboard, quick add, recap. Load last. */
(() => {
  const $ = id => document.getElementById(id);
  const D = (...p) => fbDbMod.doc(fbDb, ...p);
  const DAY2 = 48 * 3600 * 1000;
  let stops = [], ready = false, gone = false;

  // ---- Install to home screen ----
  document.head.insertAdjacentHTML('beforeend',
    '<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#6f4e37">');

  // ---- Drink log sync ----
  const delKey = () => `caffdef_deleted_${currentUser.uid}`;
  const deleted = () => JSON.parse(localStorage.getItem(delKey())) || [];
  const sign = d => JSON.stringify([d.cups.map(c => c.timestamp).sort(), [...d.deleted].sort(),
    Object.values(d.history).flatMap(w => Object.entries(w.days || {}).map(([k, v]) => `${k}:${v.cups}:${v.totalMg}`)).sort()]);
  const snapshot = () => {
    const map = new Map();
    [...recentCups, ...dailyData.cups].forEach(c => map.set(c.timestamp, { ...map.get(c.timestamp), ...c }));
    return { cups: [...map.values()], deleted: deleted(), history: weeklyHistory };
  };
  const push = () => {
    if (!ready || gone || !currentUser) return;
    fbDbMod.setDoc(D('users', currentUser.uid, 'private', 'data'), JSON.parse(JSON.stringify(snapshot())))
      .catch(err => console.warn('Log sync:', err.message));
  };
  const merge = cloud => {
    const local = snapshot(), cut = Date.now() - DAY2, today = toLocalDateKey();
    const del = [...new Set([...local.deleted, ...(cloud.deleted || [])])].filter(t => t > cut);
    const map = new Map();
    [...(cloud.cups || []), ...local.cups].forEach(c => map.set(c.timestamp, { ...map.get(c.timestamp), ...c }));
    const cups = [...map.values()].filter(c => c.timestamp > cut && !del.includes(c.timestamp));
    for (const [wk, w] of Object.entries(cloud.history || {})) {
      const mine = weeklyHistory[wk] ||= { ...w, days: {} };
      for (const [k, v] of Object.entries(w.days || {}))
        if (!mine.days[k] || v.cups > mine.days[k].cups) mine.days[k] = v;
    }
    localStorage.setItem(delKey(), JSON.stringify(del));
    dailyData = { dateKey: today, date: new Date().toDateString(),
      cups: cups.filter(c => c.time && toLocalDateKey(new Date(c.timestamp)) === today).sort((a, b) => b.timestamp - a.timestamp) };
    recentCups = cups.map(c => ({ ...c, dateKey: toLocalDateKey(new Date(c.timestamp)) }));
    const k = getUserKeys();
    localStorage.setItem(k.DAILY_KEY, JSON.stringify(dailyData));
    localStorage.setItem(k.RECENT_KEY, JSON.stringify(recentCups));
    syncTodayToWeekly();
    renderTracker();
  };
  const forget = list => localStorage.setItem(delKey(), JSON.stringify([...deleted(), ...list]));
  const oldLog = logCupEntry;
  logCupEntry = (...a) => { oldLog(...a); push(); };
  const oldRemove = removeCup;
  removeCup = i => { if (dailyData.cups[i]) forget([dailyData.cups[i].timestamp]); oldRemove(i); push(); };
  const oldReset = resetDay;
  resetDay = () => { forget(dailyData.cups.map(c => c.timestamp)); oldReset(); push(); };

  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => { if (!gone) await oldSync(); };

  // ---- Listeners ----
  const stop = () => { stops.forEach(f => f()); stops = []; ready = false; };
  const banner = document.createElement('div');
  banner.className = 'msg-success hidden';
  userBar.after(banner);
  const NUDGES = { break: '☕ Take a break!', water: '💧 Drink some water', sleep: '🌙 Sleep well, ease off the caffeine', cheer: '👏 Cheers, well done!' };
  const start = () => {
    stop(); gone = false;
    const uid = currentUser.uid;
    stops.push(fbDbMod.onSnapshot(D('users', uid, 'private', 'data'), snap => {
      if (snap.metadata.hasPendingWrites) return;
      const cloud = snap.data() || { cups: [], deleted: [], history: {} };
      merge(cloud);
      ready = true;
      if (sign(snapshot()) !== sign({ cups: [], deleted: [], history: {}, ...cloud })) push();
    }, err => console.warn(err.message)));
    stops.push(fbDbMod.onSnapshot(fbDbMod.query(fbDbMod.collection(fbDb, 'nudges'), fbDbMod.where('to', '==', uid)), snap => {
      snap.docs.forEach(d => {
        const n = d.data(), name = friendStatsMap[n.from]?.username;
        banner.textContent = `${name ? '@' + name : 'A CaffBuddy'}: ${NUDGES[n.type] || ''} (tap to close)`;
        banner.classList.remove('hidden');
        fbDbMod.deleteDoc(d.ref);
      });
    }, err => console.warn(err.message)));
  };
  banner.onclick = () => banner.classList.add('hidden');
  const oldSignedIn = onUserSignedIn;
  onUserSignedIn = async user => { await oldSignedIn(user); if (fbDb) start(); };
  const oldAuth = showAuthScreen;
  showAuthScreen = () => { stop(); oldAuth(); };

  // ---- Nudge buttons on a buddy's dashboard ----
  const friendView = $('friendView');
  new MutationObserver(() => {
    if (friendView.querySelector('.nudges') || friendView.classList.contains('hidden')) return;
    const entry = Object.entries(friendStatsMap).find(([, f]) =>
      [...friendView.querySelectorAll('h2')].some(h => h.textContent.endsWith('@' + f.username)) ||
      (f.custom?.name && friendView.querySelector('.p-head h2')?.textContent === f.custom.name));
    if (!entry) return;
    friendView.insertAdjacentHTML('beforeend', `<div class="nudges" style="margin-top:14px">${
      Object.entries(NUDGES).map(([k, t]) => `<button class="secondary-btn" data-n="${k}">${t}</button>`).join('')}</div>`);
    friendView.querySelectorAll('[data-n]').forEach(b => b.onclick = async () => {
      try {
        await fbDbMod.setDoc(D('nudges', `${currentUser.uid}__${entry[0]}`),
          { from: currentUser.uid, to: entry[0], type: b.dataset.n, at: Date.now() });
        b.textContent = 'Sent ✓';
      } catch (err) { b.textContent = 'Could not send'; }
    });
  }).observe(friendView, { childList: true });

  // ---- Leaderboard (streaks, not caffeine) ----
  buddyView.insertAdjacentHTML('beforeend', '<div class="card"><h2>🏆 Streak leaderboard</h2><ul id="board" class="log-list"></ul></div>');
  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => {
    oldBuddies();
    const since = toLocalDateKey(new Date(Date.now() - 86400000));
    const rows = Object.values(friendStatsMap).map(f => ({ name: '@' + f.username,
      streak: f.stats?.date >= since ? Number(f.stats.streak) || 0 : 0 }));
    rows.push({ name: 'You', streak: computeStreakStats().current });
    $('board').innerHTML = rows.sort((a, b) => b.streak - a.streak).map((r, i) =>
      `<li class="log-item"><strong>${['🥇','🥈','🥉'][i] || i + 1} ${r.name}</strong><span>🔥 ${r.streak}d</span></li>`).join('');
  };

  // ---- Quick add ----
  const DRINKS = [['🥤 Cola 330 ml', 32, 330], ['⚡ Energy 250 ml', 80, 250], ['🍫 Dark choc 40 g', 20, 40], ['☕ Decaf cup', 3, 200]];
  todayView.querySelector('#totalMg').closest('.card').insertAdjacentHTML('beforebegin',
    `<div class="card"><h2>➕ Quick add</h2><div class="grid-2">${DRINKS.map((d, i) =>
      `<button class="secondary-btn" data-q="${i}">${d[0]} · ${d[1]} mg</button>`).join('')}</div></div>`);
  todayView.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    const [name, caffeine, size] = DRINKS[b.dataset.q];
    logCupEntry({ brewMethod: 'other', brewLabel: name, strengthLabel: 'Quick add', caffeine, cupSize: size, detailText: 'typical value' });
    renderTracker();
  });

  // ---- Forgot password ----
  emailAuthForm.insertAdjacentHTML('beforeend', '<button type="button" class="secondary-btn" id="forgot">Forgot password?</button>');
  $('forgot').onclick = async () => {
    const email = $('authEmail').value.trim();
    if (!email) return showAuthError('Type your email above first.');
    try {
      await fbAuthMod.sendPasswordResetEmail(fbAuth, email);
      showAuthError('If that account exists, a reset link has been emailed. Check spam too.');
    } catch (err) { showAuthError(formatAuthError(err)); }
  };

  // ---- Recap image ----
  const recap = async () => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = 1080;
    const days = Object.values(weeklyHistory[getWeekBounds().weekKey]?.days || {});
    const total = days.reduce((s, d) => s + d.totalMg, 0), tea = days.reduce((s, d) => s + (d.teaMg || 0), 0);
    x.fillStyle = document.body.classList.contains('chai') ? '#5f6b2d' : '#6f4e37';
    x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = '#fff'; x.textAlign = 'center';
    [['My CaffDef week', 70], [`@${profile.username}`, 44], [`${total} mg caffeine`, 90], [`Tea ${tea} mg · Coffee & other ${total - tea} mg`, 48],
      [`Best streak ${computeStreakStats().best} days`, 56]].forEach(([t, size], i) => {
      x.font = `bold ${size}px system-ui`; x.fillText(t, 540, 220 + i * 160);
    });
    const file = new File([await new Promise(r => c.toBlob(r))], 'caffdef-week.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  };

  // ---- Delete account ----
  const removeAccount = async password => {
    const user = fbAuth.currentUser, uid = user.uid;
    if (user.providerData[0].providerId === 'password')
      await fbAuthMod.reauthenticateWithCredential(user, fbAuthMod.EmailAuthProvider.credential(user.email, password));
    else await fbAuthMod.reauthenticateWithPopup(user, new fbAuthMod.GoogleAuthProvider());
    gone = true; stop(); cleanupBuddyListeners();
    const q = (col, field, op) => fbDbMod.getDocs(fbDbMod.query(fbDbMod.collection(fbDb, col), fbDbMod.where(field, op, uid)));
    for (const s of [await q('caffBuddies', 'participants', 'array-contains'), await q('nudges', 'to', '=='), await q('nudges', 'from', '==')])
      for (const d of s.docs) await fbDbMod.deleteDoc(d.ref);
    await fbDbMod.deleteDoc(D('users', uid, 'private', 'data'));
    await fbDbMod.deleteDoc(D('users', uid, 'private', 'drinks'));
    for (const d of (await q('blocks', 'by', '==')).docs) await fbDbMod.deleteDoc(d.ref);
    await fbDbMod.deleteDoc(D('users', uid));
    for (const d of (await q('usernames', 'uid', '==')).docs) await fbDbMod.deleteDoc(d.ref);
    Object.keys(localStorage).filter(k => k.includes(uid)).forEach(k => localStorage.removeItem(k));
    await fbAuthMod.deleteUser(user);
  };

  const oldSwitch = switchTab;
  switchTab = tab => {
    oldSwitch(tab);
    if (tab !== 'profile') return;
    $('meView').insertAdjacentHTML('beforeend', `<button class="primary-btn" id="recapBtn">📸 Share weekly recap</button>
      <h2 style="margin-top:24px">⚠️ Delete account</h2>
      <p class="subtitle">Permanent. Enter your password (Google users leave it blank) and tap twice.</p>
      <input type="password" id="delPass"><button class="secondary-btn" id="delBtn">Delete my account</button>`);
    $('recapBtn').onclick = recap;
    let armed = false;
    $('delBtn').onclick = async e => {
      const b = e.target;
      if (!armed) { armed = true; b.textContent = 'Tap again to delete forever'; return; }
      b.disabled = true;
      try { await removeAccount($('delPass').value); }
      catch (err) { gone = false; b.disabled = false; armed = false; b.textContent = formatAuthError(err); }
    };
  };
})();
