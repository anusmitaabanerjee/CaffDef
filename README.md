# CaffDef ☕🍵

Track your caffeine from coffee and tea, see how it may affect your sleep, and keep up with your CaffBuddies.

**Live app:** https://caffdef-27861.web.app

## Features

- **Log drinks:** coffee (instant, espresso, filter, cold brew), tea by leaf type, quick add and your own saved drinks
- **Sleep impact:** estimated caffeine left now and at bedtime
- **Insights:** weekly chart, streaks, achievements and a shareable recap
- **CaffBuddies:** find people, send requests, view dashboards, send nudges and see a streak leaderboard
- **Profile:** avatar, display name, bio, favourite drink, daily limit and default theme
- **Privacy:** share only your streak, hide from search, block, report or delete your account
- **Extras:** coffee and tea themes, dark mode, sync across devices and add to home screen

## Built with

HTML, CSS and JavaScript, with Firebase Authentication, Cloud Firestore and Firebase Hosting.

## Files

| File | What it does |
|---|---|
| `index.html` | Main app |
| `caffdef-fix.js` | Firebase sign-up, usernames and friend requests |
| `caffdef-tea.js` | Tea theme |
| `caffdef-menu.js` | Buddy dashboard, menu and username change |
| `caffdef-profile.js` | Profile customisation |
| `caffdef-find.js` | Find CaffBuddies |
| `caffdef-plus.js` | Sync, nudges, leaderboard, quick add and account tools |
| `caffdef-polish.js` | Dark mode, custom drinks, block and report |
| `manifest.json`, icons | Home screen install |
| `rules.txt` | Firestore security rules |

The scripts must load in the order listed above.

## Run it yourself

1. Create a Firebase project and put its config in `index.html`.
2. Enable Email/Password (and optionally Google) sign-in.
3. Create a Firestore database and publish `rules.txt`. If its ID is not `default`, update `getFirestore` in `index.html`.
4. Run locally with VS Code Live Server.
5. Change the project ID in `.firebaserc`, make sure `firebase.json` points to the folder with `index.html`, then deploy with `firebase deploy --only hosting`.

## Note

All caffeine and sleep figures are rough estimates, not medical advice. A general guide for healthy adults is up to about 400 mg a day, and about 200 mg if pregnant.
