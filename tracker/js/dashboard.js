// Dashboard: loads the cards, runs the numbers, and fills in the screen.

import { fetchAllCards } from './cards.js';
import { computeMetrics } from './metrics.js';

const $ = (id) => document.getElementById(id);
const DASH = '—';

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = (n) => '$' + whole.format(Math.abs(n));
// Exact dollars and cents, for the real totals (estimates stay whole dollars).
const cents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const exact = (n) => '$' + cents.format(Math.abs(n));
const signedExact = (n) => {
  if (Math.round(n * 100) === 0) return '$0.00';
  return (n > 0 ? '+' : '-') + exact(n);
};
const pct = (fraction) => (fraction === null ? DASH : (fraction * 100).toFixed(1) + '%');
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
  const { overall, sold, inventory: inv } = m;

  // ----- overview -----
  const netEl = $('ov-net');
  netEl.textContent = signedExact(overall.netCash);
  netEl.className = 'pnl-number' + (overall.netCash < 0 ? ' neg' : '');
  $('ov-spent').textContent = exact(overall.spent);
  $('ov-spent-sub').textContent = plural(overall.count, 'card');
  $('ov-cash').textContent = exact(overall.cashBack);
  $('ov-cash-sub').textContent = `${whole.format(sold.count)} sold`;
  $('ov-unsold').textContent = exact(inv.cost);
  $('ov-unsold-sub').textContent = plural(inv.count, 'card');
  for (const el of document.querySelectorAll('[data-bind="roi-total"]')) {
    el.textContent = pct(sold.totalRoi);
    setTone(el, 'stat-cell-value', sold.totalRoi);
  }
  for (const el of document.querySelectorAll('[data-bind="roi-avg"]')) {
    el.textContent = pct(sold.avgCardRoi);
    setTone(el, 'stat-cell-value', sold.avgCardRoi);
  }

  // ----- sold hero -----
  $('pnl-number').textContent = signedExact(sold.profit);
  const roiEl = $('pnl-roi');
  if (sold.totalRoi === null) {
    roiEl.textContent = DASH;
    roiEl.className = 'pnl-roi empty';
  } else {
    roiEl.textContent = signedPct(sold.totalRoi) + ' on money';
    roiEl.className = 'pnl-roi' + (sold.totalRoi < 0 ? ' neg' : '');
  }

  // ----- sold -----
  $('sold-count').textContent = plural(sold.count, 'card');
  $('sold-cost').textContent = exact(sold.cost);
  $('sold-revenue').textContent = exact(sold.revenue);
  $('sold-profit').textContent = signedExact(sold.profit);
  setTone($('sold-profit'), 'stat-cell-value', sold.profit);
  $('sold-hold').textContent = sold.avgHoldDays === null ? DASH : plural(sold.avgHoldDays, 'day');

  // ----- inventory -----
  $('inv-count').textContent = plural(inv.count, 'card');
  const hasInventory = inv.count > 0;

  $('inv-cost').textContent = hasInventory ? exact(inv.cost) : DASH;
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
  const heroEl = $('uns-hero');
  const heroPctEl = $('uns-hero-pct');
  if (hasInventory) {
    heroEl.textContent = signedMoney(inv.unrealized);
    heroEl.className = 'pnl-number' + (inv.unrealized < 0 ? ' neg' : '');
    if (inv.unrealizedPct === null) {
      heroPctEl.textContent = DASH;
      heroPctEl.className = 'pnl-roi empty';
    } else {
      heroPctEl.textContent = signedPct(inv.unrealizedPct) + ' over cost';
      heroPctEl.className = 'pnl-roi' + (inv.unrealizedPct < 0 ? ' neg' : '');
    }
    gainEl.textContent = signedMoney(inv.unrealized);
    setTone(gainEl, 'inv-item-value', inv.unrealized);
    gainPctEl.textContent =
      inv.unrealizedPct === null ? '' : signedPct(inv.unrealizedPct) + ' on cost';
  } else {
    heroEl.textContent = DASH;
    heroEl.className = 'pnl-number';
    heroPctEl.textContent = DASH;
    heroPctEl.className = 'pnl-roi empty';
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

// ----- Overview / Sold / Unsold switcher -----
const TAB_ORDER = ['overview', 'sold', 'unsold'];

function selectTab(name, { focus = false } = {}) {
  for (const tab of TAB_ORDER) {
    const selected = tab === name;
    const button = $('tab-' + tab);
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    $('panel-' + tab).hidden = !selected;
    if (selected && focus) button.focus();
  }
}

function initTabs() {
  for (const tab of TAB_ORDER) {
    $('tab-' + tab).addEventListener('click', () => selectTab(tab));
  }
  // Arrow keys move between tabs, as on any tab bar.
  $('tab-overview').parentElement.addEventListener('keydown', (e) => {
    const current = TAB_ORDER.findIndex((t) => $('tab-' + t).getAttribute('aria-selected') === 'true');
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    selectTab(TAB_ORDER[(current + step + TAB_ORDER.length) % TAB_ORDER.length], { focus: true });
  });
}

export function initDashboard() {
  initTabs();
  $('dash-retry').addEventListener('click', refreshDashboard);
  // Fired by the Add Card form (and later the sell flow) after a save.
  document.addEventListener('cards:changed', refreshDashboard);
}
