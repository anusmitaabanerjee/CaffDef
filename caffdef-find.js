/* CaffDef: find CaffBuddies. Load after caffdef-profile.js */
(() => {
  buddyView.firstElementChild.insertAdjacentHTML('afterend', `<div class="card">
    <h2>🔍 Find CaffBuddies</h2>
    <button type="button" class="secondary-btn" id="findOpen">Show all users</button>
    <div id="findBox" class="hidden">
      <input type="text" id="findSearch" placeholder="Search usernames" style="margin:8px 0">
      <ul id="findList" class="log-list" style="max-height:320px;overflow-y:auto"></ul></div></div>`);
  const $ = id => document.getElementById(id);
  const col = () => fbDbMod.collection(fbDb, 'usernames');
  let users = [], selected = null;

  // Hide my previous usernames from the list (they stay reserved)
  let tidied = '';
  const tidy = async () => {
    if (!profile?.username || tidied === currentUser.uid + profile.username) return;
    tidied = currentUser.uid + profile.username;
    const mine = await fbDbMod.getDocs(fbDbMod.query(col(), fbDbMod.where('uid', '==', currentUser.uid)));
    for (const d of mine.docs) {
      const old = d.id !== profile.username;
      if (!!d.data().old !== old) await fbDbMod.setDoc(d.ref, { old }, { merge: true });
    }
  };
  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    await oldSync();
    try { if (currentUser) await tidy(); } catch (err) { tidied = ''; console.warn(err.message); }
  };

  const render = () => {
    if (!currentUser) return;
    const term = normalizeUsername($('findSearch').value);
    const shown = users.filter(u => u.uid !== currentUser.uid && !u.old && !u.hidden && u.name.includes(term));
    $('findList').innerHTML = shown.map(u => {
      const c = buddyConnections.find(x => x.participants.includes(u.uid));
      const state = !c ? '' : c.status === 'accepted' ? 'CaffBuddy ✓'
        : c.senderUid === currentUser.uid ? 'Requested' : 'Sent you a request';
      const canAdd = !c || (c.status === 'pending' && c.receiverUid === currentUser.uid);
      return `<li class="log-item" data-name="${u.name}" style="cursor:pointer">
        <strong>@${u.name}</strong>
        ${selected === u.name && canAdd
          ? `<button class="btn-accept">${c ? 'Accept' : '+ Add CaffBuddy'}</button>`
          : `<span class="log-meta">${state}</span>`}</li>`;
    }).join('') || '<li class="subtitle">No users found.</li>';
  };

  $('findOpen').onclick = async () => {
    if (!$('findBox').classList.toggle('hidden')) {
      $('findList').innerHTML = '<li class="subtitle">Loading...</li>';
      try {
        const snap = await withTimeout(fbDbMod.getDocs(col()), 8000);
        users = snap.docs.map(d => ({ name: d.id, ...d.data() }))
          .filter(u => isValidUsername(u.name)).sort((a, b) => a.name.localeCompare(b.name));
        render();
      } catch (err) { showBuddyFeedback(formatFirestoreError(err), true); }
      $('findOpen').textContent = 'Hide users';
    } else $('findOpen').textContent = 'Show all users';
  };
  $('findSearch').oninput = render;
  $('findList').onclick = e => {
    const row = e.target.closest('li[data-name]');
    if (!row) return;
    if (e.target.closest('button')) {
      // Reuse the existing "send request" form
      $('buddyUsernameInput').value = row.dataset.name;
      $('buddyRequestForm').requestSubmit();
      selected = null;
    } else selected = row.dataset.name;
    render();
  };

  const oldBuddies = renderCaffBuddies;
  renderCaffBuddies = () => { oldBuddies(); render(); };
})();
