# 🎵 WaveTune Music Player

A full-stack Spotify-style Bollywood music web application built with HTML5, CSS3, Vanilla JavaScript, Firebase Authentication, and Firebase Firestore.

---

## 📁 Project Structure

```
new wave/
├── index.html          ← Main music player dashboard
├── login.html          ← Login page
├── signup.html         ← Signup / Register page
├── css/
│   └── style.css       ← All styles (dark theme, animations, responsive)
├── js/
│   ├── firebase.js     ← Firebase config & initialization
│   ├── auth.js         ← Login, signup, logout, auth guard
│   ├── player.js       ← AudioPlayer class (Web Audio API, visualizer)
│   └── app.js          ← App logic (API, Firestore CRUD, search, nav)
├── assets/
│   ├── images/         ← default-cover.jpg (fallback album art)
│   └── icons/
└── README.md
```

---

## 🚀 Quick Start

### Step 1 — Firebase Setup

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project
3. **Authentication** → Enable **Email/Password** sign-in method
4. **Firestore Database** → Create in **Test mode**
5. **Project Settings** → Your Apps → Add **Web App** → Copy the config

### Step 2 — Add Firebase Config

Open `js/firebase.js` and replace the placeholders:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### Step 3 — Run with a Local Server

Due to browser security restrictions (CORS), open the app via a local server, not by double-clicking the HTML file.

**Option A — VS Code Live Server (Recommended)**
- Install the **Live Server** extension in VS Code
- Right-click `login.html` → **Open with Live Server**

**Option B — npx serve**
```bash
npx serve "c:\Users\hp5cd\OneDrive\Desktop\new wave"
```

**Option C — Python**
```bash
cd "c:\Users\hp5cd\OneDrive\Desktop\new wave"
python -m http.server 8080
# Open http://localhost:8080/login.html
```

---

## ✨ Features

### 🔐 Authentication
- Email/password login & signup
- Firebase Authentication integration
- User data saved to Firestore (`users/{uid}`)
- Auth guard on dashboard (auto-redirects to login)
- Form validation with inline error messages

### 🎧 Music Player
| Control | Action |
|---------|--------|
| ▶ Play/Pause | `Space` or click button |
| ⏮ Previous | `←` or click Prev |
| ⏭ Next | `→` or click Next |
| 🔀 Shuffle | Click shuffle button |
| 🔁 Repeat | Click repeat (None → All → One) |
| 🔇 Mute | `M` or click volume icon |
| 🔊 Volume | `↑`/`↓` or volume slider |

### 🎵 Music API
- Uses **JioSaavn Unofficial API** (`saavn.dev`) — free, no API key needed
- Fetches Bollywood songs with cover art, artist info, and audio previews (30–60s)
- **Automatic fallback** to 8 demo songs if API is unavailable
- Search any Bollywood song, artist, or album

### 📂 Library (Firestore)
- **My Playlist** — add/remove songs, badge count shown in sidebar
- **Favorites** — heart toggle on each song card
- **Recently Played** — last 20 songs, auto-saved on play

### 🎨 UI
- Dark Spotify-style layout (sidebar + main + bottom player)
- Glassmorphism auth pages
- Rotating album art animation while playing
- Web Audio API frequency visualizer (animated bars)
- Mini player mode
- Skeleton loading cards
- Toast notifications
- Fully responsive (desktop, tablet, mobile)

---

## 🔒 Firestore Data Structure

```
users/
  {uid}/
    name, email, createdAt, uid
    playlist/   {songId} → song object
    favorites/  {songId} → song object
    recent/     {songId} → song + playedAt timestamp
```

---

## 🛠 Built With

- **HTML5** — semantic markup
- **CSS3** — custom properties, Grid, Flexbox, keyframe animations
- **Vanilla JavaScript** — no frameworks
- **Web Audio API** — real-time frequency visualizer
- **Firebase 10** — Authentication + Firestore (compat SDK)
- **JioSaavn Unofficial API** — Bollywood music data
- **Font Awesome 6** — icons
- **Google Fonts** — Inter + Outfit

---

## ⚠️ Notes

- Audio previews are 30–60 seconds (limitation of free APIs)
- The app must be served from a local server (not `file://`) for Firebase and CORS to work
- Firebase config must be replaced before auth features work; the UI and music discovery work without Firebase
