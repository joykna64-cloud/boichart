import { firebaseConfig } from './firebase-config.js';

const loginButton = document.getElementById('loginBtn');
const authModal = document.getElementById('authModal');
const authModalClose = document.getElementById('authModalClose');
const googleSignInButton = document.getElementById('googleSignInBtn');
const googleSignOutButton = document.getElementById('googleSignOutBtn');
const authStatus = document.getElementById('authStatus');
const authProfile = document.getElementById('authProfile');
const authDisplayName = document.getElementById('authDisplayName');
const authEmail = document.getElementById('authEmail');

const requiredConfigKeys = ['apiKey', 'authDomain', 'projectId', 'appId'];
const isFirebaseConfigured = requiredConfigKeys.every((key) => (
  typeof firebaseConfig[key] === 'string' && firebaseConfig[key].trim().length > 0
));

let auth = null;
let authSdk = null;
let googleProvider = null;

function setAuthStatus(message, state) {
  authStatus.textContent = message;
  authStatus.dataset.state = state;
}

function updateAccount(user) {
  const signedIn = Boolean(user);
  loginButton.textContent = signedIn ? 'Account' : 'Log in';
  loginButton.setAttribute(
    'aria-label',
    signedIn ? `Signed in as ${user.email || user.displayName || 'Google user'}` : 'Log in with Google'
  );
  googleSignInButton.classList.toggle('hidden', signedIn);
  googleSignOutButton.classList.toggle('hidden', !signedIn);
  authProfile.classList.toggle('hidden', !signedIn);

  if (signedIn) {
    authDisplayName.textContent = user.displayName || 'Google user';
    authEmail.textContent = user.email || '';
    setAuthStatus('Your Google account is connected to BoiChart.', 'success');
  } else if (isFirebaseConfigured) {
    setAuthStatus('Continue securely with your Google account.', 'info');
  }
}

function describeAuthError(error) {
  const code = error && typeof error.code === 'string' ? error.code : '';
  if (code === 'auth/unauthorized-domain') {
    return 'This site is not authorized in Firebase. Add its domain under Authentication settings.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google sign-in is disabled. Enable the Google provider in Firebase Authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'The sign-in popup was blocked. Allow popups for this site and try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'The Google sign-in window was closed before finishing.';
  }
  return `Google sign-in failed${code ? ` (${code})` : ''}. ${error && error.message ? error.message : 'Please try again.'}`;
}

async function initializeFirebaseAuth() {
  const [firebaseAppSdk, loadedAuthSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')
  ]);
  authSdk = loadedAuthSdk;
  const firebaseApp = firebaseAppSdk.initializeApp(firebaseConfig);
  auth = authSdk.getAuth(firebaseApp);
  googleProvider = new authSdk.GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  authSdk.onAuthStateChanged(
    auth,
    updateAccount,
    (error) => {
      console.error('Firebase authentication state error:', error);
      setAuthStatus(describeAuthError(error), 'error');
    }
  );
  return auth;
}

const authReady = isFirebaseConfigured
  ? initializeFirebaseAuth()
    .then((initializedAuth) => {
      googleSignInButton.disabled = false;
      setAuthStatus('Continue securely with your Google account.', 'info');
      return initializedAuth;
    })
    .catch((error) => {
      console.error('Firebase authentication initialization failed:', error);
      setAuthStatus(describeAuthError(error), 'error');
      return null;
    })
  : Promise.resolve(null);

if (!isFirebaseConfigured) {
  googleSignInButton.disabled = true;
  setAuthStatus(
    'Google sign-in is not enabled yet. Add apiKey, authDomain, projectId, and appId in firebase-config.js, then enable Google in Firebase Authentication.',
    'error'
  );
} else {
  googleSignInButton.disabled = true;
  setAuthStatus('Connecting to Firebase Authentication…', 'info');
}

function openAuthModal() {
  document.getElementById('checkoutModal')?.classList.add('hidden');
  authModal.classList.remove('hidden');
  if (!isFirebaseConfigured) {
    setAuthStatus(
      'Google sign-in is not enabled yet. Add apiKey, authDomain, projectId, and appId in firebase-config.js, then enable Google in Firebase Authentication.',
      'error'
    );
  }
}

function closeAuthModal() {
  authModal.classList.add('hidden');
}

loginButton.addEventListener('click', openAuthModal);
authModalClose.addEventListener('click', closeAuthModal);
authModal.addEventListener('click', (event) => {
  if (event.target === authModal) closeAuthModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !authModal.classList.contains('hidden')) {
    closeAuthModal();
  }
});

googleSignInButton.addEventListener('click', () => {
  if (!isFirebaseConfigured) return;
  if (!auth || !googleProvider || !authSdk) {
    setAuthStatus('Firebase Authentication is not ready. Check the configuration and reload.', 'error');
    return;
  }

  googleSignInButton.disabled = true;
  setAuthStatus('Connecting securely to Google…', 'info');
  authSdk.signInWithPopup(auth, googleProvider)
    .catch((error) => {
    console.error('Google sign-in failed:', error);
    setAuthStatus(describeAuthError(error), 'error');
    })
    .finally(() => {
    googleSignInButton.disabled = Boolean(auth.currentUser);
    });
});

googleSignOutButton.addEventListener('click', () => {
  if (!auth || !authSdk) {
    setAuthStatus('Firebase Authentication is not ready. Check the configuration and reload.', 'error');
    return;
  }
  googleSignOutButton.disabled = true;
  authSdk.signOut(auth)
    .then(() => setAuthStatus('You have signed out of BoiChart.', 'info'))
    .catch((error) => {
    console.error('Google sign-out failed:', error);
    setAuthStatus(describeAuthError(error), 'error');
    })
    .finally(() => {
    googleSignOutButton.disabled = false;
    });
});
