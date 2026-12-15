// Screen navigation: hub and spoke. The dashboard is home; other screens
// push in over it and pop back out.

let activeScreen = null;

function pushScreen(id) {
  if (activeScreen) {
    document.getElementById(activeScreen).classList.remove('is-active');
  }
  document.getElementById('screen-dashboard').classList.add('is-pushed');
  document.getElementById(id).classList.add('is-active');
  activeScreen = id;

  history.pushState({ screen: id }, '');
  document.dispatchEvent(new CustomEvent('screen:push', { detail: id }));
}

// Visual pop only. The back button calls history.back(), and the popstate
// listener below does the pop, so browser history never gets out of step.
function popScreen() {
  if (!activeScreen) return;

  document.getElementById(activeScreen).classList.remove('is-active');
  document.getElementById('screen-dashboard').classList.remove('is-pushed');
  activeScreen = null;
}

/** Go back one screen (same as the back button). */
export function goBack() {
  history.back();
}

/** Return to the dashboard with no history entry (used on sign-out). */
export function resetNav() {
  popScreen();
}

export function initNav() {
  document.querySelectorAll('[data-push]').forEach((el) => {
    el.addEventListener('click', () => pushScreen(el.dataset.push));
  });

  document.querySelectorAll('[data-back]').forEach((el) => {
    el.addEventListener('click', () => history.back());
  });

  // Browser back button / Android back gesture / iOS edge swipe
  window.addEventListener('popstate', popScreen);
}
