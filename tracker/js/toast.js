// A brief confirmation message ("Saved") that fades out on its own.

let hideTimer = null;

export function showToast(message, durationMs = 2000) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('is-visible');

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => el.classList.remove('is-visible'), durationMs);
}
