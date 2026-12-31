/* CaffDef: duels, plant, badges, confetti, weekly awards. Load after caffdef-challenges.js */
(() => {
  const $ = id => document.getElementById(id);
  const D = (...p) => fbDbMod.doc(fbDb, ...p);
  const TITLES = { early: '🦉 Night Owl Reformed', light: '🪶 Featherweight', two: '✌️ Two Cup Champion', sleep: '😴 Dream Keeper', logger: '📝 Faithful Logger' };
  let duel = null, badges = [], loadedFor = null;

  const add = (k, n) => { const d = parseLocalDateKey(k); d.setDate(d.getDate() + n); return toLocalDateKey(d); };
  const days = () => Object.assign({}, ...Object.values(weeklyHistory).map(w => w.days || {}));
  const limit = () => JSON.parse(localStorage.getItem(`caffdef_custom_${currentUser.uid}`))?.limit || 400;
  const isPrivate = () => !!JSON.parse(localStorage.getItem(`caffdef_custom_${currentUser.uid}`))?.private;

  // Duel score: days in a row with a drink logged and none after 5 PM
  const score = () => {
    if (!duel) return null;
    const all = days(), today = toLocalDateKey();
    let n = 0, out = false;
    for (let i = 0; i < 7 && !out; i++) {
      const k = add(duel.start, i), d = all[k];
      if (k > today) break;
      if (d?.eveningCups) out = true;
      else if (k < today) d?.cups > 0 ? n++ : out = true;
    }
    return { ...duel, days: n, out };
  };
  const week = () => {
    const list = Object.values(weeklyHistory[getWeekBounds().weekKey]?.days || {}).filter(d => d.cups > 0);
    return { week: getWeekBounds().weekKey, logged: list.length, evening: list.reduce((s, d) => s + (d.eveningCups || 0), 0) };
  };
  const publish = () => fbDbMod.setDoc(D('users', currentUser.uid),
    { username: profile.username, duel: score(), badges, fun: isPrivate() ? null : week() }, { merge: true });

  const load = async () => {
    const uid = currentUser.uid;
    if (loadedFor !== uid) {
      duel = (await fbDbMod.getDoc(D('users', uid, 'private', 'duel'))).data()?.duel || null;
      loadedFor = uid;
    }
    const runs = (await fbDbMod.getDoc(D('users', uid, 'private', 'challenges'))).data()?.runs || [];
    const won = runs.filter(r => r.status === 'won');
    badges = [...new Set(won.map(r => r.id))];
    const key = `caffdef_seen_${uid}`, seen = localStorage.getItem(key);
    if (seen !== null && won.length > Number(seen)) celebrate(won[won.length - 1].id);
    localStorage.setItem(key, won.length);
  };

  const celebrate = id => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;overflow:hidden';
    box.innerHTML = Array.from({ length: 40 }, (_, i) => `<span style="position:absolute;top:-40px;left:${Math.random() * 100}%;animation:fall ${2 + Math.random() * 2}s linear ${Math.random()}s forwards">${['🎉', '☕', '🍃', '⭐'][i % 4]}</span>`).join('') +
      `<div class="card" style="text-align:center;position:relative"><h2>You won!</h2><p>${TITLES[id]}</p>
      <button class="primary-btn" id="winShare">Share card</button><button class="secondary-btn" id="winClose">Close</button></div>`;
    document.body.append(box);
    $('winClose').onclick = () => box.remove();
    $('winShare').onclick = async () => {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = c.height = 1080;
      x.fillStyle = '#6f4e37'; x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = '#fff'; x.textAlign = 'center';
      [['I won a CaffDef challenge', 64], [TITLES[id], 72], [`@${profile.username}`, 48]].forEach(([t, s], i) => {
        x.font = `bold ${s}px system-ui`; x.fillText(t, 540, 380 + i * 160);
      });
      const file = new File([await new Promise(r => c.toBlob(r))], 'caffdef-win.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    };
  };
  document.head.insertAdjacentHTML('beforeend', '<style>@keyframes fall { to { transform: translateY(110vh) rotate(360deg); } }</style>');

  // Tea plant: one leaf per day in a row within your limit
  todayView.insertAdjacentHTML('beforeend', '<div class="card" id="plant" style="text-align:center"></div>');
  const drawPlant = () => {
    const all = days(), today = toLocalDateKey(), over = all[today]?.totalMg > limit();
    let k = all[today]?.cups > 0 ? today : add(today, -1), n = 0;
    while (all[k]?.cups > 0 && all[k].totalMg <= limit()) { n++; k = add(k, -1); }
    const leaves = Array.from({ length: Math.min(n, 14) }, (_, i) =>
      `<ellipse cx="${i % 2 ? 74 : 46}" cy="${112 - i * 7}" rx="14" ry="6" fill="${over ? '#b59a3c' : '#5f7d2d'}" transform="rotate(${(i % 2 ? -1 : 1) * (over ? -30 : 25)} ${i % 2 ? 74 : 46} ${112 - i * 7})"/>`).join('');
    $('plant').innerHTML = `<h2>Your tea plant</h2><svg viewBox="0 0 120 150" width="120" height="150" role="img" aria-label="Plant with ${n} leaves">
      <path d="M60 125V${Math.max(20, 112 - Math.min(n, 14) * 7)}" stroke="#4d5c22" stroke-width="4"/>${leaves}<path d="M35 122h50l-8 26H43z" fill="#a4633f"/></svg>
      <p class="subtitle">${over ? 'Drooping: you are over your limit today.' : n ? `${n} days within your limit.` : 'Stay within your limit to grow a leaf.'}</p>`;
  };
  const oldTracker = renderTracker;
  renderTracker = () => { oldTracker(); drawPlant(); };

  // Duels and awards on the CaffBuddy page
  buddyView.insertAdjacentHTML('beforeend', '<div class="card" id="duelCard"></div><div class="card" id="awardCard"></div>');
  const draw = () => {
    if (!currentUser) return;
    const mine = score(), wk = getWeekBounds().weekKey;
    $('duelCard').innerHTML = '<h2>⚔️ Duels</h2><p class="subtitle">No drinks after 5 PM, log daily, 7 days. One duel at a time.</p><ul class="log-list">' +
      Object.entries(friendStatsMap).map(([uid, f]) => {
        const t = f.duel, to = t?.to === currentUser.uid, on = mine?.to === uid;
        let text = '', btn = on ? 'End' : to && t.start >= add(toLocalDateKey(), -1) ? 'Accept' : 'Challenge';
        if (on && to && t.start === mine.start) {
          const a = mine.days, b = Number(t.days) || 0;
          text = a === 7 && b === 7 ? 'Draw!' : (t.out || b === 7) && a > b ? '🏆 You won' :
            (mine.out || a === 7) && b > a ? 'They won' : mine.out && t.out && a === b ? 'Draw!' : `You ${a} · Them ${b}`;
        } else if (on) text = 'Waiting for them';
        return `<li class="log-item"><div><strong>@${f.username}</strong><div class="log-meta">${text}</div></div>
          <button class="btn-accept" data-u="${uid}" data-b="${btn}">${btn}</button></li>`;
      }).join('') + '</ul>';
    const people = Object.values(friendStatsMap).map(f => ({ name: '@' + f.username, ...f.fun }))
      .concat({ name: 'You', ...week() }).filter(p => p.week === wk && p.logged > 0);
    const best = (list, key, sign) => list.sort((a, b) => sign * (a[key] - b[key]))[0]?.name || 'Nobody yet';
    $('awardCard').innerHTML = `<h2>🎖️ This week’s awards</h2>
      <p>📅 Most Consistent: <strong>${best([...people], 'logged', -1)}</strong></p>
      <p>🐦 Early Bird: <strong>${best(people.filter(p => p.logged >= 3), 'evening', 1)}</strong></p>`;
  };
  $('duelCard').onclick = async e => {
    const { u, b } = e.target.dataset;
    if (!u) return;
    if (duel && duel.to !== u && !confirm('Replace your current duel?')) return;
    const before = duel;
    duel = b === 'End' ? null : { to: u, start: b === 'Accept' ? friendStatsMap[u].duel.start : toLocalDateKey() };
    try {
      await fbDbMod.setDoc(D('users', currentUser.uid, 'private', 'duel'), { duel });
      await publish();
    } catch (err) { duel = before; alert(formatFirestoreError(err)); }
    draw();
  };
  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => { oldBuddies(); draw(); };

  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    await oldSync();
    if (!currentUser || !profile?.username || !fbDb) return;
    try { await load(); await publish(); } catch (e) { console.warn('Fun sync:', e.message); }
  };

  // Winner titles on profiles
  const titles = list => `<div class="titles" style="margin-top:8px">${(Array.isArray(list) ? list : [])
    .filter(id => TITLES[id]).map(id => `<span class="mode-pill">${TITLES[id]}</span> `).join('')}</div>`;
  const oldSwitch = switchTab;
  switchTab = async tab => {
    await oldSwitch(tab);
    if (tab === 'profile' && !$('meView').querySelector('.titles')) $('meView').insertAdjacentHTML('beforeend', titles(badges));
  };
  const friendView = $('friendView');
  new MutationObserver(() => {
    if (friendView.classList.contains('hidden') || friendView.querySelector('.titles')) return;
    const f = Object.values(friendStatsMap).find(x =>
      (x.custom?.name && friendView.querySelector('.p-head h2')?.textContent === x.custom.name) ||
      [...friendView.querySelectorAll('h2')].some(h => h.textContent.endsWith('@' + x.username)));
    if (f) friendView.insertAdjacentHTML('beforeend', titles(f.badges));
  }).observe(friendView, { childList: true });
})();
