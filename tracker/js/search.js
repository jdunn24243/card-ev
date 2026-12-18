// The Search screen: find a card, then open it to record a sale.
//
// All cards are loaded once when the screen opens and filtered in memory as
// you type, so results are instant (and keep working if the signal drops).

import { fetchAllCards, CARD_COLUMNS } from './cards.js';
import { pushScreen } from './nav.js';
import { showCard } from './card-detail.js';
import { formatMoney, formatSignedMoney, formatShortDate, daysBetween, todayLocal, profitOf } from './util.js';

const MAX_ROWS = 100; // keep the list light on a phone

const $ = (id) => document.getElementById(id);
const els = {
  input: $('search-input'),
  toggle: $('search-unsold-toggle'),
  count: $('search-count'),
  list: $('card-list'),
  error: $('search-error'),
  errorText: $('search-error-text'),
  retry: $('search-retry'),
};

let cards = []; // newest purchases first, each with a lowercase _haystack
let hasLoaded = false;
let unsoldOnly = true; // always starts on
let latestRequest = 0;

const isSold = (card) => card.sale !== null && card.sale !== undefined;

// ---------- loading ----------

function prepare(rows) {
  return rows
    .map((card, index) => ({
      ...card,
      _index: index,
      _haystack: [card.card_name, card.notes, card.purchase_location, card.sale_location]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    }))
    .sort((a, b) =>
      a.purchase_date === b.purchase_date
        ? b._index - a._index
        : a.purchase_date < b.purchase_date ? 1 : -1,
    );
}

async function load() {
  const thisRequest = ++latestRequest;
  const { cards: rows, error } = await fetchAllCards(CARD_COLUMNS);
  if (thisRequest !== latestRequest) return;

  if (error) {
    els.errorText.textContent = error;
    els.error.hidden = false;
    if (!hasLoaded) render();
    return;
  }
  els.error.hidden = true;
  cards = prepare(rows);
  hasLoaded = true;
  render();
}

// ---------- rendering ----------

function matches(card, tokens) {
  if (unsoldOnly && isSold(card)) return false;
  return tokens.every((token) => card._haystack.includes(token));
}

function message(text) {
  const div = document.createElement('div');
  div.className = 'list-message';
  div.textContent = text;
  return div;
}

function rowFor(card) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'card-row';
  row.setAttribute('role', 'listitem');

  const name = document.createElement('div');
  name.className = 'card-row-name';
  name.textContent = card.card_name;

  const meta = document.createElement('div');
  meta.className = 'card-row-meta';
  if (isSold(card)) {
    const { profit } = profitOf(card.cost, card.sale);
    meta.append(`Sold ${formatMoney(card.sale)} · `);
    const profitEl = document.createElement('span');
    profitEl.className = profit >= 0 ? 'pos' : 'neg';
    profitEl.textContent = formatSignedMoney(profit);
    meta.append(profitEl);
  } else {
    const held = daysBetween(card.purchase_date, todayLocal());
    meta.textContent = [
      formatMoney(card.cost),
      card.purchase_location,
      formatShortDate(card.purchase_date),
      `${held}d`,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  if (card.is_lot) {
    const tag = document.createElement('span');
    tag.className = 'lot-tag';
    tag.textContent = 'Lot';
    name.append(tag);
  }

  row.append(name, meta);
  row.addEventListener('click', () => {
    showCard(card);
    pushScreen('screen-card');
  });
  return row;
}

function render() {
  const tokens = els.input.value.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = cards.filter((card) => matches(card, tokens));
  const shown = matched.slice(0, MAX_ROWS);

  els.list.replaceChildren();
  if (!hasLoaded) {
    els.count.textContent = '';
    if (els.error.hidden) els.list.append(message('Loading…'));
    return;
  }

  els.count.textContent = `${matched.length} ${matched.length === 1 ? 'card' : 'cards'}`;

  if (shown.length === 0) {
    els.list.append(
      message(
        cards.length === 0
          ? 'No cards yet. Add one from the dashboard.'
          : tokens.length
            ? 'No cards match that search.'
            : 'No unsold cards. Switch off "Unsold only" to see sold ones.',
      ),
    );
    return;
  }

  els.list.append(...shown.map(rowFor));
  if (matched.length > shown.length) {
    els.list.append(message(`Showing ${shown.length} of ${matched.length}. Keep typing to narrow it down.`));
  }
}

// ---------- wiring ----------

export function initSearch() {
  els.input.addEventListener('input', render);

  els.toggle.addEventListener('click', () => {
    unsoldOnly = !unsoldOnly;
    els.toggle.setAttribute('aria-checked', String(unsoldOnly));
    render();
  });

  els.retry.addEventListener('click', load);

  // Reload from the database every time the screen opens so it is never stale
  // (a card may have been added on another device). Cached results show
  // immediately while that happens.
  document.addEventListener('screen:push', (event) => {
    if (event.detail !== 'screen-search') return;
    els.input.focus({ preventScroll: true });
    render();
    load();
  });

  // The card screen saved a change: patch our copy so the list is right the
  // moment you come back to it.
  document.addEventListener('card:updated', (event) => {
    const updated = event.detail;
    cards = prepare(cards.map((card) => (card.id === updated.id ? updated : card)));
    render();
  });

  // The Edit screen deleted a card.
  document.addEventListener('card:deleted', (event) => {
    cards = cards.filter((card) => card.id !== event.detail.id);
    render();
  });
}
