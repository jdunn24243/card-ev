// The Grading screen: add a grading cost to a card.
//
// The fee is added to the card's cost (so profit, ROI and the cost tier all
// reflect the true all-in cost) and a line is appended to the notes so the
// breakdown isn't lost.

import { updateCard } from './cards.js';
import { goBack } from './nav.js';
import { showToast } from './toast.js';
import {
  todayLocal,
  parseDollars,
  formatMoney,
  formatShortDate,
} from './util.js';

const MAX_COST = 99999999.99; // column is numeric(10,2)
const MAX_NOTES = 1000; // same limit as the notes fields

const $ = (id) => document.getElementById(id);
const els = {
  form: $('grading-form'),
  name: $('grading-name'),
  current: $('grading-current'),
  fee: $('grading-fee'),
  date: $('grading-date'),
  preview: $('grading-preview'),
  error: $('grading-error'),
  save: $('grading-save'),
};

let card = null;
let isSaving = false;

/** Fill the screen for a card. Call before pushing the screen. */
export function showGrading(selected) {
  card = selected;
  els.error.textContent = '';
  els.name.textContent = card.card_name;
  els.current.textContent = `Current cost ${formatMoney(card.cost)}`;
  els.fee.value = '';
  els.date.value = todayLocal();
  updatePreview();
}

// Cents arithmetic so decimals can't drift.
const addDollars = (a, b) => (Math.round(a * 100) + Math.round(b * 100)) / 100;

function updatePreview() {
  const fee = parseDollars(els.fee.value);
  els.preview.textContent =
    fee === null || !card ? '' : `Cost ${formatMoney(card.cost)} → ${formatMoney(addDollars(card.cost, fee))}`;
}

async function save() {
  if (isSaving) return;
  els.error.textContent = '';

  const fee = parseDollars(els.fee.value);
  if (fee === null || fee === 0) {
    els.error.textContent = 'Enter the grading cost as dollars and cents, like 25.00.';
    return;
  }
  const date = els.date.value;
  if (!date) {
    els.error.textContent = 'Pick the date.';
    return;
  }
  if (date > todayLocal()) {
    els.error.textContent = "Date can't be in the future.";
    return;
  }

  const newCost = addDollars(card.cost, fee);
  if (newCost > MAX_COST) {
    els.error.textContent = 'That would make the cost too large.';
    return;
  }

  const line = `Grading +${formatMoney(fee)} (${formatShortDate(date)})`;
  const notes = card.notes ? `${card.notes}\n${line}` : line;
  if (notes.length > MAX_NOTES) {
    els.error.textContent = 'The notes are full. Shorten them on the Edit screen first.';
    return;
  }

  isSaving = true;
  els.save.disabled = true;
  const { card: saved, error } = await updateCard(card.id, { cost: newCost, notes });
  isSaving = false;
  els.save.disabled = false;

  if (error) {
    els.error.textContent = error; // keep what was typed
    return;
  }

  showToast(`Cost now ${formatMoney(saved.cost)}`);
  document.dispatchEvent(new CustomEvent('card:updated', { detail: saved }));
  document.dispatchEvent(new CustomEvent('cards:changed'));
  goBack();
}

export function initGrading() {
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
  els.fee.addEventListener('input', updatePreview);
}
