/* CaffDef: buddy dashboard + separate coffee/tea stats. Load after caffdef-tea.js */
(() => {
  const n = v => Number(v) || 0;
  const today = () => toLocalDateKey(new Date());
  const thisWeek = () => getWeekBounds(new Date()).weekKey;
  const allDays = () => Object.values(weeklyHistory).flatMap(w => Object.values(w.days || {}));

  // Coffee/tea totals for a list of days (older days without tea data count as coffee)
  const split = days => days.reduce((t, d) => {
    t.teaMg += n(d.teaMg); t.teaCups += n(d.teaCups);
    t.otherMg += n(d.otherMg); t.otherCups += n(d.otherCups);
    t.coffeeMg += n(d.totalMg) - n(d.teaMg) - n(d.otherMg); t.coffeeCups += n(d.cups) - n(d.teaCups) - n(d.otherCups);
    return t;
  }, { coffeeMg: 0, coffeeCups: 0, teaMg: 0, teaCups: 0, otherMg: 0, otherCups: 0 });

  const oldWeekly = syncTodayToWeekly;
  syncTodayToWeekly = () => {
    oldWeekly();
    const day = weeklyHistory[thisWeek()]?.days[today()];
    if (!day) return;
    const tea = dailyData.cups.filter(c => c.brewMethod === 'chai');
    day.teaCups = tea.length;
    day.teaMg = tea.reduce((s, c) => s + c.caffeine, 0);
    const other = dailyData.cups.filter(c => c.brewMethod === 'other');
    day.otherCups = other.length;
    day.otherMg = other.reduce((s, c) => s + c.caffeine, 0);
    localStorage.setItem(getUserKeys().WEEKLY_KEY, JSON.stringify(weeklyHistory));
  };

  const buddyCount = () => buddyConnections.filter(c => c.status === 'accepted').length;

  // Publish my stats so accepted buddies can see them
  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    await oldSync();
    if (!currentUser || !profile?.username || !fbDb) return;
    const logged = allDays().filter(d => d.cups > 0);
    const s = computeStreakStats();
    const stats = {
      date: today(), weekKey: thisWeek(), buddies: buddyCount(),
      avg: logged.length ? Math.round(logged.reduce((a, d) => a + d.totalMg, 0) / logged.length) : 0,
      streak: s.current, best: s.best, days: logged.length,
      today: split([weeklyHistory[thisWeek()]?.days[today()] || {}]),
      week: split(Object.values(weeklyHistory[thisWeek()]?.days || {})),
      all: split(logged)
    };
    try {
      await fbDbMod.setDoc(fbDbMod.doc(fbDb, 'users', currentUser.uid), { stats }, { merge: true });
    } catch (err) { console.warn('Stats sync:', err.message); }
  };

  const box = (v, l) => `<div class="stat-box"><div class="stat-val">${v}</div><div class="stat-lbl">${l}</div></div>`;
  const grid = html => `<div class="week-stats-grid">${html}</div>`;
  const splitHtml = (title, t = {}) => `<h2>${title}</h2>
    <div class="week-stats-grid" style="grid-template-columns:1fr 1fr 1fr">
      ${box(n(t.coffeeMg) + ' mg', `☕ Coffee · ${n(t.coffeeCups)} cups`)}
      ${box(n(t.teaMg) + ' mg', `🫖 Tea · ${n(t.teaCups)} cups`)}
      ${box(n(t.otherMg) + ' mg', `🥤 Other · ${n(t.otherCups)}`)}</div>`;

  buddyView.insertAdjacentHTML('afterend', '<div id="friendView" class="card hidden"></div>');
  weeklyView.insertAdjacentHTML('afterbegin', '<div id="splitCard" class="card"></div>');
  const friendView = document.getElementById('friendView');
  let openUid = null;

  const row = (label, t = {}) => {
    const cell = (mg, cups) => `<td style="padding:12px 4px;border-top:1px solid var(--border)"><strong>${mg} mg</strong>
      <div class="hint-text">${cups} ${cups === 1 ? 'cup' : 'cups'}</div></td>`;
    return `<tr><th style="text-align:left;border-top:1px solid var(--border)">${label}</th>
      ${cell(n(t.coffeeMg), n(t.coffeeCups))}${cell(n(t.teaMg), n(t.teaCups))}${cell(n(t.otherMg), n(t.otherCups))}
      ${cell(n(t.coffeeMg) + n(t.teaMg) + n(t.otherMg), n(t.coffeeCups) + n(t.teaCups) + n(t.otherCups))}</tr>`;
  };

  const renderFriend = () => {
    const f = friendStatsMap[openUid];
    if (!f) return switchTab('buddy'); // buddy removed
    const s = f.stats;
    const back = '<button class="link-btn" onclick="switchTab(\'buddy\')">← Back</button>';
    if (!s) {
      friendView.innerHTML = `${back}<h2>@${f.username}</h2><p class="subtitle">Their stats appear once they open the updated app.</p>`;
      return;
    }
    const isToday = f.todayDateKey === today();
    const mg = isToday ? n(f.todayMg) : 0;
    const lvl = getLevelInfo(mg);
    const yesterday = toLocalDateKey(new Date(Date.now() - 86400000));
    const streak = s.date >= yesterday ? n(s.streak) : 0;
    friendView.innerHTML = `${back}
      <div class="panel-header" style="margin:12px 0"><h2>👤 @${f.username}</h2>
        <span class="badge badge-sm" style="background:${lvl.color}">${lvl.label}</span></div>
      <div class="week-stats-grid" style="margin-bottom:12px">
        ${box('🤝<br>' + n(s.buddies), 'CaffBuddies')}
        ${box('📊<br>' + n(s.avg) + ' mg', 'Avg caffeine / day')}
        ${box('🔥<br>' + streak + 'd', 'Streak')}</div>
      <p class="subtitle" style="text-align:center">Best streak ${n(s.best)}d · Days logged ${n(s.days)}</p>
      <table style="width:100%;margin-top:20px;border-collapse:collapse;text-align:center">
        <tr><th></th><th style="padding:8px">☕ Coffee</th><th>🫖 Tea</th><th>🥤 Other</th><th>Total</th></tr>
        ${row('Today', s.date === today() ? s.today : {})}
        ${row('This week', s.weekKey === thisWeek() ? s.week : {})}
        ${row('All time', s.all)}
      </table>`;
  };

  let lastCount = null;
  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => {
    oldBuddies();
    const accepted = buddyConnections.filter(c => c.status === 'accepted');
    document.querySelectorAll('#buddyList .buddy-card').forEach((card, i) => {
      card.style.cursor = 'pointer';
      card.onclick = e => {
        if (e.target.closest('button')) return;
        openUid = accepted[i].participants.find(id => id !== currentUser.uid);
        buddyView.classList.add('hidden');
        friendView.classList.remove('hidden');
        renderFriend();
        window.scrollTo(0, 0);
      };
    });
    if (!friendView.classList.contains('hidden')) renderFriend();
    if (accepted.length !== lastCount) { lastCount = accepted.length; syncUserStatsToDirectory(); }
  };

  const oldSwitch = switchTab;
  switchTab = tab => {
    friendView.classList.add('hidden');
    oldSwitch(tab);
    if (tab === 'weekly') {
      document.getElementById('splitCard').innerHTML =
        splitHtml('This week by drink', split(Object.values(weeklyHistory[thisWeek()]?.days || {})));
    }
    if (tab === 'profile') {
      document.getElementById('meView').insertAdjacentHTML('beforeend',
        splitHtml('Today', split([weeklyHistory[thisWeek()]?.days[today()] || {}])) +
        splitHtml('All time', split(allDays())));
    }
  };
})();

/* Menu: Today + CaffBuddy stay visible; Insights and Profile go under ☰ */
(() => {
  const bar = tabTodayBtn.parentElement;
  bar.insertAdjacentHTML('beforeend', '<button class="tab-btn" id="tabMore" style="flex:0 0 52px" aria-label="Menu">☰</button>');
  bar.insertAdjacentHTML('afterend', `<div id="moreMenu" class="card hidden" style="padding:8px">
    <button class="secondary-btn" style="margin:0 0 6px" onclick="switchTab('weekly')">📊 Insights</button>
    <button class="secondary-btn" style="margin:0" onclick="switchTab('profile')">👤 Profile</button></div>`);
  const menu = document.getElementById('moreMenu');
  const more = document.getElementById('tabMore');
  tabWeeklyBtn.classList.add('hidden');
  document.getElementById('tabMe').classList.add('hidden');
  more.onclick = () => menu.classList.toggle('hidden');

  const oldSwitch = switchTab;
  switchTab = tab => {
    oldSwitch(tab);
    menu.classList.add('hidden');
    more.classList.toggle('active', tab === 'weekly' || tab === 'profile');
  };
})();

/* Change username from the Profile page */
(() => {
  const oldSwitch = switchTab;
  switchTab = tab => {
    oldSwitch(tab);
    if (tab !== 'profile') return;
    const view = document.getElementById('meView');
    view.insertAdjacentHTML('beforeend', `<h2 style="margin-top:16px">✏️ Change username</h2>
      <form class="inline-form" id="renameForm">
        <div class="username-input-wrap"><span class="at-prefix">@</span>
          <input type="text" id="renameInput" maxlength="20" placeholder="new_username" required></div>
        <button type="submit">Save</button></form>
      <div id="renameMsg" class="hidden"></div>`);
    const say = (text, bad) => {
      const el = document.getElementById('renameMsg');
      el.textContent = text;
      el.className = bad ? 'msg-error' : 'msg-success';
    };
    document.getElementById('renameForm').onsubmit = async e => {
      e.preventDefault();
      const name = normalizeUsername(document.getElementById('renameInput').value);
      if (!isValidUsername(name)) return say('Use 3–20 letters, numbers or underscores.', true);
      if (name === profile.username) return say('That is already your username.', true);
      const btn = e.target.querySelector('button');
      btn.disabled = true;
      try {
        if (!await isUsernameAvailable(name)) return say(`@${name} is taken.`, true);
        profile.username = name;
        localStorage.setItem(getUserKeys().PROFILE_KEY, JSON.stringify(profile));
        await syncUserStatsToDirectory();
        updateUserBarDisplay();
        switchTab('profile');
        document.getElementById('renameMsg').className = 'msg-success';
        document.getElementById('renameMsg').textContent = `You are now @${name}.`;
      } catch (err) {
        say(formatFirestoreError(err), true);
      } finally {
        btn.disabled = false;
      }
    };
  };
})();
