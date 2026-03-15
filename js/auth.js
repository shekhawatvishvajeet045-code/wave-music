// ============================================================
// WaveTune Music Player - Authentication Module
// ============================================================

/**
 * Map Firebase error codes to user-friendly messages
 */
function getAuthErrorMessage(code) {
  const map = {
    'auth/user-not-found':           'No account found with this email.',
    'auth/wrong-password':           'Incorrect password. Please try again.',
    'auth/invalid-credential':       'Invalid email or password.',
    'auth/email-already-in-use':     'An account with this email already exists.',
    'auth/weak-password':            'Password must be at least 6 characters.',
    'auth/invalid-email':            'Please enter a valid email address.',
    'auth/too-many-requests':        'Too many attempts. Please try later.',
    'auth/network-request-failed':   'Network error. Check your connection.',
    'auth/internal-error':           'Server error. Make sure you are opening the app via http://localhost (not file://)',
    'auth/configuration-not-found':  '⚠️ Two things to check:\n1. Open the app via http://localhost:8080 (not by double-clicking the file)\n2. Enable Email/Password sign-in in Firebase Console → Authentication → Sign-in method',
    'auth/operation-not-allowed':    '⚠️ Email/Password sign-in is not enabled. Go to Firebase Console → Authentication → Sign-in method → Enable Email/Password.',
    'auth/unauthorized-domain':      '⚠️ This domain is not authorized. Add "localhost" in Firebase Console → Authentication → Settings → Authorized Domains.',
    'auth/api-key-not-valid':        '⚠️ Invalid Firebase API key. Check your config in js/firebase.js.',
  };
  return map[code] || `Firebase error: ${code}`;
}

/**
 * Login user with email and password
 */
async function loginUser(email, password) {
  try {
    const cred = await auth.signInWithEmailAndPassword(email, password);
    return { success: true, user: cred.user };
  } catch (err) {
    return { success: false, error: getAuthErrorMessage(err.code) };
  }
}

/**
 * Register new user, update display name, save doc to Firestore
 */
async function registerUser(name, email, password) {
  try {
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    const user  = cred.user;

    // Set display name
    await user.updateProfile({ displayName: name });

    // Save user document to Firestore
    await db.collection('users').doc(user.uid).set({
      uid:       user.uid,
      name:      name,
      email:     email,
      photoURL:  '',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, user };
  } catch (err) {
    return { success: false, error: getAuthErrorMessage(err.code) };
  }
}

/**
 * Sign out current user and redirect to login page
 */
async function logoutUser() {
  try {
    await auth.signOut();
    window.location.href = 'login.html';
  } catch (err) {
    console.error('Logout error:', err);
  }
}

/**
 * Guard for dashboard: if not logged in → redirect to login.html
 * Calls callback(user) when authenticated.
 */
function requireAuth(callback) {
  let unsubscribed = false;
  let unsubscribe = auth.onAuthStateChanged(user => {
    if (unsubscribe) {
      unsubscribe();
    } else {
      unsubscribed = true;
    }
    
    if (user) {
      if (typeof callback === 'function') callback(user);
    } else {
      // Prevent loop if we just came from login
      if (!sessionStorage.getItem('redirect_from_login')) {
        sessionStorage.setItem('redirect_from_index', 'true');
        window.location.replace('login.html');
      } else {
        sessionStorage.removeItem('redirect_from_login');
      }
    }
  });
  if (unsubscribed && unsubscribe) unsubscribe();
}

/**
 * For login/signup pages: if already logged in → redirect to dashboard
 */
function redirectIfLoggedIn() {
  let unsubscribed = false;
  let unsubscribe = auth.onAuthStateChanged(user => {
    if (unsubscribe) {
      unsubscribe();
    } else {
      unsubscribed = true;
    }
    
    if (user) {
      // Prevent loop if we just came from index
      if (!sessionStorage.getItem('redirect_from_index')) {
        sessionStorage.setItem('redirect_from_login', 'true');
        window.location.replace('index.html');
      } else {
        sessionStorage.removeItem('redirect_from_index');
      }
    }
  });
  if (unsubscribed && unsubscribe) unsubscribe();
}
