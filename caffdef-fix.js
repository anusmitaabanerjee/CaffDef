/* CaffDef Firebase fixes. Load AFTER the main script, just before </body>. */
(() => {
  localStorage.removeItem(LOCAL_ACCOUNTS_KEY); // old plain-text passwords

  // 1. Never fall back silently to browser-only accounts
  firebaseReadyPromise = firebaseReadyPromise.then(() => {
    if (!fbAuth || !fbDb) throw new Error('Firebase did not load. Check your connection and reload.');
  });

  // Visible banner for cloud errors
  const banner = document.createElement('div');
  banner.className = 'msg-error hidden';
  userBar.after(banner);
  const report = err => {
    banner.textContent = err ? formatFirestoreError(err) : '';
    banner.classList.toggle('hidden', !err);
  };

  const oldFsError = formatFirestoreError;
  formatFirestoreError = err => {
    if (err?.code === 'permission-denied') return 'Firestore blocked this request. Publish firestore.rules in the Firebase Console.';
    if (err?.code === 'not-found') return 'Firestore database not found. Create it in the Firebase Console.';
    return oldFsError(err);
  };
  const oldAuthError = formatAuthError;
  formatAuthError = err => ({
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
    'auth/unauthorized-domain': 'Add this domain under Authentication → Settings → Authorized domains.',
    'auth/operation-not-supported-in-this-environment': 'Open the app through http:// (Live Server), not as a file.'
  }[err?.code] || oldAuthError(err));

  const ref = (col, id) => fbDbMod.doc(fbDb, col, id);

  // 2. Reserve usernames in their own collection (false = taken)
  isUsernameAvailable = name => withTimeout(fbDbMod.runTransaction(fbDb, async tx => {
    const snap = await tx.get(ref('usernames', name));
    if (snap.exists()) return snap.data().uid === currentUser.uid;
    tx.set(ref('usernames', name), { uid: currentUser.uid });
    return true;
  }), 6000);

  // 3. Save the profile to the cloud and show failures
  const oldSync = syncUserStatsToDirectory;
  syncUserStatsToDirectory = async () => {
    if (!currentUser || !profile?.username || !fbDb) return;
    try {
      if (!await isUsernameAvailable(profile.username)) {
        profile.username = '';
        showUsernameScreen();
        return;
      }
      await oldSync();
      if (lastCloudSyncError) return report(lastCloudSyncError);
      const { username, ...cup } = profile;
      await fbDbMod.setDoc(ref('users', currentUser.uid), { cup }, { merge: true });
      report(null);
    } catch (err) {
      lastCloudSyncError = err;
      report(err);
    }
  };

  // 4. Restore username and cup on a new device
  const oldSignedIn = onUserSignedIn;
  onUserSignedIn = async user => {
    report(null);
    const key = `caffeine_profile_${user.uid}`;
    if (!JSON.parse(localStorage.getItem(key))?.username) {
      try {
        const data = (await withTimeout(fbDbMod.getDoc(ref('users', user.uid)), 6000)).data();
        if (data?.cup) localStorage.setItem(key, JSON.stringify({ ...data.cup, username: data.username }));
      } catch (err) { report(err); }
    }
    return oldSignedIn(user);
  };

  // 5. Friend listeners: wait until the server has confirmed an accept
  subscribeCaffBuddies = () => {
    cleanupBuddyListeners();
    if (!currentUser) return;
    const q = fbDbMod.query(fbDbMod.collection(fbDb, 'caffBuddies'),
      fbDbMod.where('participants', 'array-contains', currentUser.uid));
    unsubBuddies = fbDbMod.onSnapshot(q, { includeMetadataChanges: true }, snap => {
      buddyConnections = snap.docs.map(d => d.data());
      if (!snap.metadata.hasPendingWrites) syncFriendListeners();
      evaluateAchievements();
      renderCaffBuddies();
    }, err => showBuddyFeedback(formatFirestoreError(err), true));
  };

  // 6. New "send request" handler (cloneNode drops the old one)
  const oldForm = document.getElementById('buddyRequestForm');
  const form = oldForm.cloneNode(true);
  oldForm.replaceWith(form);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const input = document.getElementById('buddyUsernameInput');
    const btn = document.getElementById('buddySendBtn');
    const name = normalizeUsername(input.value);
    if (!isValidUsername(name)) return showBuddyFeedback('Enter a valid username.', true);
    if (name === profile.username) return showBuddyFeedback("You can't add yourself.", true);
    btn.disabled = true;
    try {
      await syncUserStatsToDirectory();
      if (lastCloudSyncError) throw lastCloudSyncError;
      const found = await withTimeout(fbDbMod.getDoc(ref('usernames', name)), 6000);
      if (!found.exists()) return showBuddyFeedback(`No user found with @${name}.`, true);
      const uid = found.data().uid;
      const pairId = [currentUser.uid, uid].sort().join('__');
      const conn = (await withTimeout(fbDbMod.getDoc(ref('caffBuddies', pairId)), 6000)).data();
      if (conn?.status === 'accepted') return showBuddyFeedback('You are already CaffBuddies.');
      if (conn?.senderUid === currentUser.uid) return showBuddyFeedback('Request already sent.');
      if (conn) await acceptBuddyRequest(pairId);
      else await withTimeout(fbDbMod.setDoc(ref('caffBuddies', pairId), {
        pairId, participants: [currentUser.uid, uid], status: 'pending',
        senderUid: currentUser.uid, senderUsername: profile.username,
        receiverUid: uid, receiverUsername: name,
        createdAt: Date.now(), updatedAt: Date.now()
      }), 6000);
      input.value = '';
      showBuddyFeedback(conn ? `You and @${name} are now CaffBuddies!` : `Request sent to @${name}!`);
    } catch (err) {
      showBuddyFeedback(formatFirestoreError(err), true);
    } finally {
      btn.disabled = false;
    }
  });
})();
