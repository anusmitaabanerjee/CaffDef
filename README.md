# CaffDef

A caffeine tracker for coffee and tea drinkers, with sleep estimates and friendly competition.

**Live app:** https://caffdef-27861.web.app

## Features
- Log coffee, tea, quick-add and custom drinks
- Daily limit meter, half-life curve and bedtime estimate
- Weekly insights, streaks and achievements
- CaffBuddies: requests, nudges, cheers, block and report
- Challenges, 7-day duels, badges and weekly awards
- A tea plant that grows while you stay within your limit
- Dark mode, privacy option, first-time guide, installable on phones

## Built with
HTML, CSS, plain JavaScript, Firebase Authentication, Cloud Firestore and Firebase Hosting.

## Run your own copy
1. Create a Firebase project. Enable Email/Password and Google sign-in, and create a Firestore database with the ID `default`.
2. Replace `FIREBASE_CONFIG` in `index.html` with your project's config.
3. Publish the rules from `firestore.rules` in the Firebase console.
4. Serve locally with `firebase serve --only hosting`, or deploy:
   ```
   firebase deploy --only hosting --project YOUR_PROJECT_ID
   ```

## Note
Caffeine and sleep figures are rough estimates, not medical advice.
