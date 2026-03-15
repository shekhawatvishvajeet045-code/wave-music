// ============================================================
// WaveTune Music Player - Firebase Configuration
// ============================================================
// IMPORTANT: Replace the placeholder values below with your
// actual Firebase project configuration.
// Steps:
//   1. Go to https://console.firebase.google.com
//   2. Create a project (or open an existing one)
//   3. Project Settings → Your Apps → Add Web App
//   4. Copy the config object and replace below
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyAmurL3rB7n9lNWu_wofUSsnqNjhh0EWOI",
  authDomain: "wave-music-9916d.firebaseapp.com",
  projectId: "wave-music-9916d",
  storageBucket: "wave-music-9916d.firebasestorage.app",
  messagingSenderId: "196776886545",
  appId: "1:196776886545:web:3884845903472364fc8cb0",
  measurementId: "G-EZMPXG1E3J"
};

// Initialize Firebase (guard against duplicate init)
let app;
try {
  app = firebase.initializeApp(firebaseConfig);
  console.log('%c✅ Firebase initialized', 'color: #7c3aed; font-weight: bold;');
} catch (error) {
  if (error.code === 'app/duplicate-app') {
    app = firebase.app();
  } else {
    console.warn('⚠️ Firebase init error (replace config placeholders):', error.message);
  }
}

// Expose globally
const auth = firebase.auth();
const db   = firebase.firestore();
