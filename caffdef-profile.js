/* CaffDef: customisable profile. Load after caffdef-menu.js */
(() => {
  const AVATARS = ['☕','🫖','🍵','🧋','🐱','🐼','🦊','🐸','🌸','⭐','🔥','🌙'];
  const COLORS = { Brown:'#6f4e37', Olive:'#5f6b2d', Plum:'#6b3f69', Teal:'#1f6f78', Rose:'#a8455f' };
  const DRINKS = ['','Filter coffee','Instant coffee','Espresso / Latte','Cold brew','Masala chai','Assam tea','Darjeeling tea','Green tea'];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const key = uid => `caffdef_custom_${uid}`;
  const get = () => (currentUser && JSON.parse(localStorage.getItem(key(currentUser.uid)))) || {};
  const put = c => localStorage.setItem(key(currentUser.uid), JSON.stringify(c));
  const userRef = uid => fbDbMod.doc(fbDb, 'users', uid);
  const badgeOf = id => ACHIEVEMENT_DEFS.find(a => a.id === id);

  // Load saved settings on sign-in (works across devices)
  const oldSignedIn = onUserSignedIn;
  onUserSignedIn = async user => {
    try {
      const c = (await withTimeout(fbDbMod.getDoc(userRef(user.uid)), 6000)).data()?.custom;
      if (c) {
        localStorage.setItem(key(user.uid), JSON.stringify(c));
        if (c.theme) localStorage.setItem(`caffdef_theme_${user.uid}`, c.theme);
        if (c.bedtime) localStorage.setItem(`caffeine_sleep_prefs_${user.uid}`,
          JSON.stringify({ bedtime: c.bedtime, halfLifeHours: c.halfLife }));
      }
    } catch (err) { console.warn('Profile load:', err.message); }
    return oldSignedIn(user);
  };

  // Publish. Private mode never uploads intake numbers.
  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    if (!currentUser || !profile?.username || !fbDb) return;
    const c = get();
    try {
      if (c.private) {
        if (!await isUsernameAvailable(profile.username)) return;
        const { username, ...cup } = profile;
        await fbDbMod.setDoc(userRef(currentUser.uid), { uid: currentUser.uid, username, cup, custom: c,
          stats: { private: true, date: toLocalDateKey(), streak: computeStreakStats().current } });
        lastCloudSyncError = null;
      } else {
        await oldSync();
        await fbDbMod.setDoc(userRef(currentUser.uid), { custom: c, stats: { private: false } }, { merge: true });
      }
    } catch (err) { lastCloudSyncError = err; console.warn('Profile sync:', err.message); }
  };

  // Header: avatar, colour and display name
  const oldBar = updateUserBarDisplay;
  updateUserBarDisplay = () => {
    oldBar();
    const c = get(), av = document.getElementById('userAvatar');
    if (c.avatar) av.textContent = c.avatar;
    av.style.background = COLORS[c.color] || '';
    if (c.name && profile?.username) document.getElementById('userHandleLabel').textContent = `${c.name} @${profile.username}`;
  };

  // Personal daily limit on the Today meter
  const oldTracker = renderTracker;
  renderTracker = () => {
    oldTracker();
    const limit = get().limit || 400;
    const total = dailyData.cups.reduce((s, x) => s + x.caffeine, 0);
    const [label, color] = total < limit / 2 ? ['LOW','var(--low)'] : total <= limit ? ['MEDIUM','var(--med)'] : ['HIGH','var(--high)'];
    const badge = document.getElementById('levelBadge'), fill = document.getElementById('barFill');
    badge.textContent = label;
    badge.style.backgroundColor = fill.style.backgroundColor = color;
    fill.style.width = Math.min(total / (limit * 1.5) * 100, 100) + '%';
    const l = document.querySelectorAll('.bar-labels span');
    l[1].textContent = `Low (<${limit / 2})`;
    l[2].textContent = `Med (${limit / 2}–${limit})`;
    l[3].textContent = `High (${limit}+)`;
    document.getElementById('statusMsg').textContent = total <= limit
      ? `${limit - total} mg left of your ${limit} mg daily limit.`
      : `You are ${total - limit} mg over your ${limit} mg daily limit.`;
  };

  const oldSleepSave = saveSleepSettings;
  saveSleepSettings = () => {
    put({ ...get(), bedtime: document.getElementById('bedtimeInput').value,
      halfLife: Number(document.getElementById('halfLifeSelect').value) });
    oldSleepSave();
  };

  const head = (c, username) => `<div class="p-head" style="text-align:center;margin:10px 0">
    <div style="font-size:2rem;width:64px;height:64px;line-height:64px;margin:auto;border-radius:50%;background:${COLORS[c.color] || '#6f4e37'}">${esc(c.avatar || '☕')}</div>
    <h2>${esc(c.name || '@' + username)}</h2>
    ${c.bio ? `<div style="margin:12px auto;padding:12px 16px;max-width:340px;background:var(--bg);border:2px solid ${COLORS[c.color] || '#6f4e37'};border-radius:16px;font-size:1.08rem;font-style:italic;font-weight:600;overflow-wrap:anywhere">“${esc(c.bio)}”</div>` : ''}
    ${c.drink ? `<div style="margin:8px 0"><span style="display:inline-block;padding:8px 18px;border-radius:999px;background:${COLORS[c.color] || '#6f4e37'};color:#fff;font-weight:800">${/tea|chai/i.test(c.drink) ? '🍵' : '☕'} Favourite: ${esc(c.drink)}</span></div>` : ''}
    ${badgeOf(c.badge) ? `<span class="mode-pill">${badgeOf(c.badge).icon} ${badgeOf(c.badge).title}</span>` : ''}</div>`;

  // Edit form on the Profile page
  const oldSwitch = switchTab;
  switchTab = tab => {
    oldSwitch(tab);
    if (tab !== 'profile') return;
    const c = get(), view = document.getElementById('meView');
    const select = (id, label, list, chosen) => `<label for="${id}">${label}</label><select id="${id}">${
      list.map(([v, t]) => `<option value="${v}" ${String(v) === String(chosen) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const text = (id, label, value, max) => `<label for="${id}">${label}</label><input type="text" id="${id}" maxlength="${max}" value="${esc(value)}">`;
    view.insertAdjacentHTML('afterbegin', head(c, profile.username));
    view.insertAdjacentHTML('beforeend', `<h2 style="margin-top:16px">🎨 Customise profile</h2>
      ${text('pName', 'Display name', c.name, 30)}
      ${text('pBio', 'Bio / status', c.bio, 80)}
      <div class="grid-2"><div>${select('pAvatar', 'Avatar', AVATARS.map(a => [a, a]), c.avatar || '☕')}</div>
      <div>${select('pColor', 'Avatar colour', Object.keys(COLORS).map(k => [k, k]), c.color || 'Brown')}</div></div>
      ${select('pDrink', 'Favourite drink', DRINKS.map(d => [d, d || 'Not set']), c.drink || '')}
      ${select('pBadge', 'Profile badge', [['', 'None'], ...ACHIEVEMENT_DEFS.filter(a => achievementsData.unlocked[a.id]).map(a => [a.id, a.icon + ' ' + a.title])], c.badge || '')}
      ${select('pTheme', 'Default theme', [['coffee', 'Coffee'], ['chai', 'Tea']], c.theme || 'coffee')}
      <label for="pLimit">Daily caffeine limit (mg)</label><input type="number" id="pLimit" min="50" max="400" step="10" value="${c.limit || 400}">
      <div class="grid-2"><div><label for="pBed">Bedtime</label><input type="time" id="pBed" value="${esc(sleepPrefs.bedtime)}"></div>
      <div>${select('pHalf', 'Half-life', [[4, '4 hrs'], [5, '5 hrs'], [6, '6 hrs']], sleepPrefs.halfLifeHours)}</div></div>
      ${select('pPrivate', 'Buddies can see', [['0', 'All my stats'], ['1', 'Only my streak']], c.private ? '1' : '0')}
      <button class="primary-btn" id="pSave">Save profile</button>`);
    document.getElementById('pSave').onclick = async () => {
      const v = id => document.getElementById(id).value.trim();
      const next = { name: v('pName'), bio: v('pBio'), avatar: v('pAvatar'), color: v('pColor'), drink: v('pDrink'),
        badge: v('pBadge'), theme: v('pTheme'), limit: Math.min(400, Math.max(50, Number(v('pLimit')) || 400)),
        bedtime: v('pBed') || '23:00', halfLife: Number(v('pHalf')), private: v('pPrivate') === '1' };
      put(next);
      sleepPrefs = { bedtime: next.bedtime, halfLifeHours: next.halfLife };
      localStorage.setItem(getUserKeys().SLEEP_KEY, JSON.stringify(sleepPrefs));
      localStorage.setItem(`caffdef_theme_${currentUser.uid}`, next.theme);
      updateUserBarDisplay();
      renderTracker();
      await syncUserStatsToDirectory();
      switchTab('profile');
      document.getElementById('pSave').textContent = lastCloudSyncError ? 'Saved on this device only' : 'Saved ✓';
    };
  };

  // Buddy dashboard header and private view
  const friendView = document.getElementById('friendView');
  new MutationObserver(() => {
    if (friendView.querySelector('.p-head')) return;
    const f = Object.values(friendStatsMap).find(x =>
      [...friendView.querySelectorAll('h2')].some(h => h.textContent.endsWith('@' + x.username)));
    if (!f) return;
    const html = head(f.custom || {}, f.username);
    if (f.stats?.private) {
      friendView.innerHTML = `<button class="link-btn" onclick="switchTab('buddy')">← Back</button>${html}
        <p class="subtitle" style="text-align:center">🔥 ${f.stats.date >= toLocalDateKey(new Date(Date.now() - 86400000)) ? Number(f.stats.streak) || 0 : 0}d streak · other stats are private</p>`;
    } else friendView.querySelector('button').insertAdjacentHTML('afterend', html);
  }).observe(friendView, { childList: true });

  // Buddy list: avatar, name, hide private numbers
  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => {
    oldBuddies();
    document.querySelectorAll('#buddyList .buddy-card').forEach(card => {
      const name = card.querySelector('strong');
      const f = Object.values(friendStatsMap).find(x => '@' + x.username === name.textContent);
      if (!f) return;
      name.textContent = `${f.custom?.avatar || '☕'} ${f.custom?.name ? f.custom.name + ' ' : ''}@${f.username}`;
      if (f.stats?.private) {
        card.querySelector('.buddy-stats').textContent = 'Stats are private';
        card.querySelectorAll('.badge, .bar-wrapper').forEach(el => el.remove());
      }
    });
  };
})();
