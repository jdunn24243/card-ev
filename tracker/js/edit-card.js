// The Edit screen: fix a card's purchase details, or delete the card.

import { editCard, deleteCard } from './cards.js';
import { goBack, popTo } from './nav.js';
import { showToast } from './toast.js';
import { createLocationPicker } from './location-picker.js';
import { readCardFields } from './card-fields.js';
import { todayLocal } from './util.js';

const $ = (id) => document.getElementById(id);
const els = {
  form: $('edit-form'),
  name: $('edit-name'),
  cost: $('edit-cost'),
  date: $('edit-date'),
  notes: $('edit-notes'),
  lot: $('edit-lot'),
  error: $('edit-error'),
  save: $('edit-save'),
  del: $('edit-delete'),
};

const location = createLocationPicker({
  pillsEl: $('edit-location-pills'),
  otherEl: $('edit-location-other'),
});

let card = null;
let isSaving = false;
let armedTimer = null;

function disarmDelete() {
  clearTimeout(armedTimer);
  els.del.textContent = 'Delete card';
  delete els.del.dataset.armed;
}

/** Fill the screen for a card. Call before pushing the screen. */
export function showEdit(selected) {
  card = selected;
  disarmDelete();
  els.error.textContent = '';
  els.name.value = card.card_name;
  els.cost.value = Number(card.cost).toFixed(2);
  els.date.value = card.purchase_date;
  els.date.max = card.sell_date || todayLocal();
  els.notes.value = card.notes ?? '';
  els.lot.checked = Boolean(card.is_lot);
  location.set(card.purchase_location);
}

function setSaving(saving) {
  isSaving = saving;
  els.save.disabled = saving;
  els.del.disabled = saving;
}

async function save() {
  if (isSaving) return;
  els.error.textContent = '';

  const { card: values, error: validationError } = readCardFields(els, location, {
    latestDate: card.sell_date,
  });
  if (validationError) {
    els.error.textContent = validationError;
    return;
  }

  setSaving(true);
  const { card: saved, error } = await editCard(card.id, values);
  setSaving(false);

  if (error) {
    els.error.textContent = error; // keep everything typed
    return;
  }

  showToast('Changes saved');
  document.dispatchEvent(new CustomEvent('card:updated', { detail: saved }));
  document.dispatchEvent(new CustomEvent('cards:changed'));
  goBack();
}

// Deleting needs two taps so it can't happen by accident.
async function remove() {
  if (isSaving) return;
  els.error.textContent = '';

  if (!els.del.dataset.armed) {
    els.del.dataset.armed = 'true';
    els.del.textContent = 'Tap again to delete this card';
    armedTimer = setTimeout(disarmDelete, 4000);
    return;
  }

  disarmDelete();
  setSaving(true);
  const { error } = await deleteCard(card.id);
  setSaving(false);

  if (error) {
    els.error.textContent = error;
    return;
  }

  showToast('Card deleted');
  document.dispatchEvent(new CustomEvent('card:deleted', { detail: { id: card.id } }));
  document.dispatchEvent(new CustomEvent('cards:changed'));
  popTo('screen-search'); // the card is gone, so skip back past its screen
}

export function initEditCard() {
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
  els.del.addEventListener('click', remove);
}
