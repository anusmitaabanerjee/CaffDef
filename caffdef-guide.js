/* CaffDef: first-time guide. Load last, after caffdef-fun.js */
(() => {
  const PAGES = [
    ['☕ Log your drinks', ['Pick Coffee or Tea at the top.', 'Tap “Add drink” on Today. You can set an earlier time, use Quick add or save your own drinks.', 'Remove a wrong entry with ✕ in Today’s Log.']],
    ['🌙 Watch your sleep', ['The meter shows today’s caffeine against your limit.', 'The sleep card estimates what is left at bedtime. Set your bedtime in its Settings.', 'Your tea plant grows while you stay within your limit.']],
    ['🤝 Add CaffBuddies', ['Open CaffBuddy, then search for a username or send a request.', 'Tap a buddy to see their page and send a nudge or cheer. You can block or report there too.', 'The same tab has the streak leaderboard, duels and weekly awards.']],
    ['🏁 Play', ['Open ☰ then Challenges and join one. Log every day to win.', 'Duel a buddy: no drinks after 5 PM for 7 days.', 'Wins earn badges and a card you can share.']],
    ['👤 Make it yours', ['☰ then Profile: avatar, limit, privacy, weekly recap and username.', '☰ then Insights: your week, streaks and achievements.', 'Dark mode is in ☰. Use your browser’s “Add to Home screen” to install the app.']]
  ];
  const seen = () => `caffdef_guide_${currentUser.uid}`;
  let box = null;

  const show = (i = 0) => {
    box?.remove();
    box = document.createElement('div');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    const [title, lines] = PAGES[i], last = i === PAGES.length - 1;
    box.innerHTML = `<div class="card" style="width:100%;max-width:400px;max-height:100%;overflow:auto">
      <h2>${title}</h2><ul style="padding-left:18px;line-height:1.5">${lines.map(l => `<li style="margin-bottom:8px">${l}</li>`).join('')}</ul>
      <p class="hint-text">${i + 1} of ${PAGES.length}</p>
      <button class="primary-btn" data-go="next">${last ? 'Start tracking' : 'Next'}</button>
      ${i ? '<button class="secondary-btn" data-go="back">Back</button>' : ''}
      ${last ? '' : '<button class="secondary-btn" data-go="skip">Skip guide</button>'}</div>`;
    box.onclick = e => {
      const go = e.target.dataset.go;
      if (!go) return;
      if (go === 'back') return show(i - 1);
      if (go === 'next' && !last) return show(i + 1);
      localStorage.setItem(seen(), '1');
      box.remove();
      box = null;
    };
    document.body.append(box);
    box.querySelector('button').focus();
  };

  const check = () => {
    if (mainScreen.classList.contains('hidden')) { box?.remove(); box = null; return; }
    if (currentUser && !box && !localStorage.getItem(seen())) show();
  };
  new MutationObserver(check).observe(mainScreen, { attributes: true, attributeFilter: ['class'] });
  check();

  document.getElementById('moreMenu').insertAdjacentHTML('beforeend', '<button class="secondary-btn" id="guideBtn">❓ How to use</button>');
  document.getElementById('guideBtn').onclick = () => {
    document.getElementById('moreMenu').classList.add('hidden');
    show();
  };
})();
