// Dashboard: loads the cards, runs the numbers, and fills in the screen.

import { fetchAllCards } from './cards.js';
import { computeMetrics } from './metrics.js';

const $ = (id) => document.getElementById(id);
const DASH = '—';

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = (n) => '$' + whole.format(Math.abs(n));
// Signed: +$3,241 / -$120 / $0
const signedMoney = (n) => {
  const rounded = Math.round(n);
  if (rounded === 0) return '$0';
  return (rounded > 0 ? '+' : '-') + '$' + whole.format(Math.abs(rounded));
};
const signedPct = (fraction) =>
  (fraction >= 0 ? '+' : '-') + (Math.abs(fraction) * 100).toFixed(1) + '%';
const plural = (n, word) => `${whole.format(n)} ${word}${n === 1 ? '' : 's'}`;

function setTone(el, base, value) {
  // Colors profit green, loss red. Zero stays neutral.
  el.className = base + (value > 0 ? ' pos' : value < 0 ? ' neg' : '');
}

function render(m) {
  const { sold, inventory: inv } = m;

  // ----- hero -----
  $('pnl-number').textContent = signedMoney(sold.profit);
  const roiEl = $('pnl-roi');
  if (sold.totalRoi === null) {
    roiEl.textContent = DASH;
    roiEl.className = 'pnl-roi empty';
  } else {
    roiEl.textContent = signedPct(sold.totalRoi) + ' total ROI';
    roiEl.className = 'pnl-roi' + (sold.totalRoi < 0 ? ' neg' : '');
  }

  // ----- sold -----
  $('sold-count').textContent = plural(sold.count, 'card');
  $('sold-cost').textContent = money(sold.cost);
  $('sold-revenue').textContent = money(sold.revenue);
  $('sold-profit').textContent = signedMoney(sold.profit);
  setTone($('sold-profit'), 'stat-cell-value', sold.profit);
  $('sold-hold').textContent = sold.avgHoldDays === null ? DASH : plural(sold.avgHoldDays, 'day');

  // ----- inventory -----
  $('inv-count').textContent = plural(inv.count, 'card');
  const hasInventory = inv.count > 0;

  $('inv-cost').textContent = hasInventory ? money(inv.cost) : DASH;
  $('inv-est').textContent = hasInventory
    ? `${money(inv.rangeLow)} – ${money(inv.rangeHigh)}`
    : DASH;
  $('inv-proj').textContent = hasInventory ? money(inv.projected) : DASH;

  // Be honest about how much of the projection is a default, not history.
  $('inv-proj-note').textContent =
    hasInventory && inv.fallbackCount > 0
      ? `${whole.format(inv.fallbackCount)} of ${whole.format(inv.count)} at default +15%`
      : '';

  const gainEl = $('inv-gain');
  const gainPctEl = $('inv-gain-pct');
  if (hasInventory) {
    gainEl.textContent = signedMoney(inv.unrealized);
    setTone(gainEl, 'inv-item-value', inv.unrealized);
    gainPctEl.textContent =
      inv.unrealizedPct === null ? '' : signedPct(inv.unrealizedPct) + ' on cost';
  } else {
    gainEl.textContent = DASH;
    setTone(gainEl, 'inv-item-value', 0);
    gainPctEl.textContent = '';
  }
}

function showError(message) {
  $('dash-error-text').textContent = message;
  $('dash-error').hidden = !message;
}

// Only the newest request may update the screen, so a slow older response
// can never overwrite fresher numbers.
let latestRequest = 0;

export async function refreshDashboard() {
  const thisRequest = ++latestRequest;
  const { cards, error } = await fetchAllCards();
  if (thisRequest !== latestRequest) return;

  if (error) {
    showError(error);
    return;
  }
  showError('');
  render(computeMetrics(cards));
}

export function initDashboard() {
  $('dash-retry').addEventListener('click', refreshDashboard);
  // Fired by the Add Card form (and later the sell flow) after a save.
  document.addEventListener('cards:changed', refreshDashboard);
}
