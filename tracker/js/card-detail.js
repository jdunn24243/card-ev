// The card screen: shows one card and lets you record, correct or undo its sale.

import { recordSale, undoSale } from './cards.js';
import { goBack, pushScreen } from './nav.js';
import { showEdit } from './edit-card.js';
import { showGrading } from './grading.js';
import { showToast } from './toast.js';
import { createLocationPicker } from './location-picker.js';
import {
  todayLocal,
  daysBetween,
  parseDollars,
  formatMoney,
  formatSignedMoney,
  formatSignedPct,
  formatShortDate,
  profitOf,
} from './util.js';

const $ = (id) => document.getElementById(id);
const els = {
  form: $('sale-form'),
  name: $('detail-name'),
  meta: $('detail-meta'),
  soldLine: $('detail-sold'),
  price: $('sale-price'),
  priceLabel: $('sale-price-label'),
  date: $('sale-date'),
  notes: $('sale-notes'),
  preview: $('sale-preview'),
  error: $('sale-error'),
  save: $('sale-save'),
  undo: $('sale-undo'),
  gradingBtn: $('card-grading-btn'),
  editBtn: $('card-edit-btn'),
};

const location = createLocationPicker({
  pillsEl: $('sale-location-pills'),
  otherEl: $('sale-location-other'),
});

let card = null; // the card being shown
let isSaving = false;
let undoArmedTimer = null;

const isSold = () => card.sale !== null && card.sale !== undefined;

// ---------- showing a card ----------

function disarmUndo() {
  clearTimeout(undoArmedTimer);
  els.undo.textContent = 'Undo sale';
  delete els.undo.dataset.armed;
}

/** The name, cost line and (for sold cards) the result. */
function renderSummary() {
  els.name.textContent = card.card_name;
  const heldTo = isSold() ? card.sell_date : todayLocal();
  const held = daysBetween(card.purchase_date, heldTo);
  els.meta.textContent = [
    `Cost ${formatMoney(card.cost)}`,
    card.purchase_location,
    formatShortDate(card.purchase_date),
    `held ${held} ${held === 1 ? 'day' : 'days'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  if (isSold()) {
    const { profit, roi } = profitOf(card.cost, card.sale);
    els.soldLine.textContent =
      `Sold ${formatMoney(card.sale)} · ${formatSignedMoney(profit)}` +
      (roi === null ? '' : ` · ${formatSignedPct(roi)}`);
    els.soldLine.className = 'card-summary-sold ' + (profit >= 0 ? 'pos' : 'neg');
    els.soldLine.hidden = false;
  } else {
    els.soldLine.hidden = true;
  }
  // Grading cost only makes sense while the card is still unsold.
  els.gradingBtn.hidden = isSold();
}

/** Fill the screen for a card. Call before pushing the screen. */
export function showCard(selected) {
  card = selected;
  disarmUndo();
  els.error.textContent = '';
  renderSummary();

  if (isSold()) {
    els.price.value = card.sale.toFixed(2);
    els.date.value = card.sell_date;
    location.set(card.sale_location);
    els.save.textContent = 'Update sale';
    els.undo.hidden = false;
  } else {
    els.price.value = '';
    els.date.value = todayLocal();
    location.reset();
    els.save.textContent = 'Record sale';
    els.undo.hidden = true;
  }
  els.notes.value = card.notes ?? '';
  els.date.min = card.purchase_date;
  updatePreview();
}

// ---------- live profit preview ----------

function updatePreview() {
  const sale = parseDollars(els.price.value);
  if (sale === null || !card) {
    els.preview.textContent = '';
    els.preview.className = 'sale-preview';
    return;
  }
  const { profit, roi } = profitOf(card.cost, sale);
  const sign = profit > 0 ? 'pos' : profit < 0 ? 'neg' : '';
  els.preview.className = 'sale-preview ' + sign;
  els.preview.textContent =
    profit === 0
      ? 'Break even'
      : `Profit ${formatSignedMoney(profit)}` + (roi === null ? '' : ` · ROI ${formatSignedPct(roi)}`);
}

// ---------- validation ----------

function readForm() {
  const sale = parseDollars(els.price.value);
  if (sale === null) return { error: 'Enter what you received as dollars and cents, like 20.00.' };

  const sellDate = els.date.value;
  if (!sellDate) return { error: 'Pick the sell date.' };
  if (sellDate > todayLocal()) return { error: "Sell date can't be in the future." };
  if (sellDate < card.purchase_date) {
    return { error: `Sell date can't be before the purchase date (${formatShortDate(card.purchase_date)}).` };
  }

  const saleLocation = location.read();
  if (saleLocation === null) return { error: 'Pick where you sold it.' };
  if (saleLocation === '') return { error: 'Type where you sold it.' };

  return { values: { sale, sellDate, saleLocation, notes: els.notes.value.trim() || null } };
}

// ---------- saving ----------

function setSaving(saving) {
  isSaving = saving;
  els.save.disabled = saving;
  els.undo.disabled = saving;
}

// Tell the rest of the app the card changed, then return to the search list.
function finish(updatedCard, message) {
  showToast(message);
  document.dispatchEvent(new CustomEvent('card:updated', { detail: updatedCard }));
  document.dispatchEvent(new CustomEvent('cards:changed'));
  goBack();
}

async function save() {
  if (isSaving) return;
  els.error.textContent = '';

  const { values, error: validationError } = readForm();
  if (validationError) {
    els.error.textContent = validationError;
    return;
  }

  const wasSold = isSold();
  setSaving(true);
  const { card: saved, error } = await recordSale(card.id, values);
  setSaving(false);

  if (error) {
    els.error.textContent = error; // keep everything typed
    return;
  }
  finish(saved, wasSold ? 'Sale updated' : 'Sale saved');
}

// Undoing needs two taps so it can't happen by accident.
async function undo() {
  if (isSaving) return;
  els.error.textContent = '';

  if (!els.undo.dataset.armed) {
    els.undo.dataset.armed = 'true';
    els.undo.textContent = 'Tap again to undo sale';
    undoArmedTimer = setTimeout(disarmUndo, 4000);
    return;
  }

  disarmUndo();
  setSaving(true);
  const { card: saved, error } = await undoSale(card.id);
  setSaving(false);

  if (error) {
    els.error.textContent = error;
    return;
  }
  finish(saved, 'Sale undone');
}

export function initCardDetail() {
  els.editBtn.addEventListener('click', () => {
    showEdit(card);
    pushScreen('screen-edit');
  });
  els.gradingBtn.addEventListener('click', () => {
    showGrading(card);
    pushScreen('screen-grading');
  });

  // The card was changed on the Edit or Grading screen: refresh what this
  // screen shows. Fields the user is typing a sale into are left alone,
  // except the notes, which are shared with those screens.
  document.addEventListener('card:updated', (event) => {
    if (!card || event.detail.id !== card.id) return;
    card = event.detail;
    renderSummary();
    els.notes.value = card.notes ?? '';
    els.date.min = card.purchase_date;
    updatePreview();
  });

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
  els.undo.addEventListener('click', undo);
  els.price.addEventListener('input', updatePreview);
}
