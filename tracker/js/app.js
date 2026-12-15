// Entry point: wires the login form, session handling and navigation together.

import { initNav, resetNav } from './nav.js';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const errorEl = document.getElementById('login-error');
const submitBtn = document.getElementById('login-submit');
const signOutBtn = document.getElementById('sign-out-btn');

function setSignedIn(isSignedIn) {
  document.body.classList.remove('is-loading');
  document.body.classList.toggle('is-signed-in', isSignedIn);
}

initNav();

// auth.js and add-card.js pull in the Supabase library from a CDN. Load them
// dynamically so a failed download (offline, blocked network) shows a message
// instead of leaving a blank screen.
let auth;
let dashboard;
try {
  auth = await import('./auth.js');
  const { initAddCard } = await import('./add-card.js');
  initAddCard();
  const { initEditCard } = await import('./edit-card.js');
  initEditCard();
  const { initGrading } = await import('./grading.js');
  initGrading();
  const { initCardDetail } = await import('./card-detail.js');
  initCardDetail();
  const { initSearch } = await import('./search.js');
  initSearch();
  dashboard = await import('./dashboard.js');
  dashboard.initDashboard();
} catch (err) {
  console.error('Could not load the app scripts:', err);
  setSignedIn(false);
  errorEl.textContent = "Couldn't load. Check your connection and refresh.";
  submitBtn.disabled = true;
}

if (auth) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.textContent = '';

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      errorEl.textContent = 'Enter your email and password.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';

    const { error } = await auth.signIn(email, password);

    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign in';

    if (error) {
      errorEl.textContent = error;
      return;
    }
    // Success: watchSession below fires and swaps the login screen out.
    passwordInput.value = '';
  });

  signOutBtn.addEventListener('click', auth.signOut);

  // Supabase can re-announce the same session (token refresh, tab refocus),
  // so only reload the dashboard when the signed-in user actually changes.
  let loadedForUser = null;
  auth.watchSession((session) => {
    setSignedIn(Boolean(session));
    if (!session) {
      loadedForUser = null;
      resetNav();
    } else if (session.user.id !== loadedForUser) {
      loadedForUser = session.user.id;
      dashboard.refreshDashboard();
    }
  });
}
