# ☕ CaffDef — Smart Caffeine, Sleep & CaffBuddy Tracker

**CaffDef** is a lightweight, single-file web application for tracking daily and weekly caffeine intake, estimating active caffeine in your system using half-life decay, protecting your sleep, building tracking streaks, and staying accountable with friends via **CaffBuddy**.

Built with pure **HTML, CSS, and Vanilla JavaScript** — zero frameworks or build tools required.

---

## ✨ Features

### 1. ☕ Smart Caffeine Estimation
- Supports multiple brew methods with tailored inputs:
  - **Instant Coffee** (teaspoons + cup volume)
  - **Espresso / Latte** (shots + cup volume)
  - **Filter / Pour-Over** (volume in ml)
  - **Cold Brew** (volume in ml)
- Four brewing strengths: **Mild (`0.8×`)**, **Standard (`1.0×`)**, **Strong (`1.3×`)**, and **Extra Strong (`1.5×`)**.
- Live mg and `mg/100ml` estimation preview before saving or logging.
- One-tap **"+ I Took a Cup of Coffee"** button for your usual cup, plus a **Smart Cup Estimator** to log a different brew, size, or earlier time today.

### 2. ⏱️ Caffeine Half-Life Tracker
- Estimates how much caffeine is **currently active in your system** using exponential half-life decay (with a rolling 48-hour cup memory).
- Customizable metabolism speed: **4 hrs (Fast)**, **5 hrs (Average)**, or **6 hrs (Sensitive)**.
- Displays an interactive **12-hour SVG decay curve** and estimates when your system will be clear (`< 25 mg`).

### 3. 🌙 Sleep-Aware Recommendations
- Set your **Target Bedtime** to see your **projected caffeine at bedtime** and a sleep risk badge (**Sleep-Safe**, **Mild**, **Moderate**, or **High Risk**).
- Calculates an ideal **last-cup cutoff time** to stay under `50 mg` at bedtime.
- Shows what taking **1 more usual cup right now** would do to your bedtime caffeine level.

### 4. 📊 Weekly Tracking & Insights
- Visual **7-day caffeine bar chart** and saved multi-week history.
- Automatic **Weekly Insights**:
  - Peak caffeine day & lightest active day
  - Weekday vs. weekend intake comparison
  - Time-of-day consumption pattern (Morning / Afternoon / Evening)
  - Week-over-week percentage change
  - `400 mg/day` healthy guideline adherence check

### 5. 🏅 Streaks & Achievements
- Tracks **Current Streak**, **Best Streak**, and **Balanced Days (`≤ 400 mg`)**.
- **8 Unlockable Achievements**:
  - ☕ *First Sip* • 🔥 *3-Day Tracker* • 🏆 *7-Day Streak* • 💚 *Balanced Day*
  - 🌙 *Sleep Guardian* • 🧪 *Brew Explorer* • 🤝 *Social Sipper* • 📅 *10-Cup Regular*

### 6. 🤝 CaffBuddy (Friends & Accountability)
- Claim a unique `@username` during setup.
- Send, accept, decline, or cancel **CaffBuddy** requests without sharing your email.
- View connected friends' today & weekly caffeine intake in real time via Firestore.

---

## 🛠️ Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES Modules)
- **Authentication & Database:** Firebase Auth (Google Sign-In + Email/Password) & Cloud Firestore
- **Offline / Fallback Storage:** Browser `localStorage` (automatically activates in Local Account Mode if `FIREBASE_CONFIG` is set to `null`)

---

## 🚀 Running Locally (VS Code)
1. Download or clone this repository and open the folder in **VS Code**.
2. Install the **Live Server** extension.
3. Right-click `index.html` → **Open with Live Server**.
4. If using Google Sign-In locally, open `http://localhost:5500` (or add `127.0.0.1` to **Firebase Console → Authentication → Settings → Authorized domains**).

---

## 🌐 Hosting on GitHub Pages
1. Go to your repository **Settings → Pages**.
2. Under **Source**, choose **Deploy from a branch** → **`main`** → **`/ (root)`** → **Save**.
3. Add your `yourusername.github.io` domain to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works on the live URL.

---

## ⚠️ Disclaimer
Caffeine values and half-life decay curves are **estimates only**. General healthy adult guidelines suggest up to **~400 mg/day** (or **~200 mg/day** during pregnancy). Individual caffeine sensitivity and metabolism vary.
