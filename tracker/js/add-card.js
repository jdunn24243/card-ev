// The Add Card form: validation, saving, and what happens afterwards.

import { addCard } from './cards.js';
import { goBack } from './nav.js';
import { showToast } from './toast.js';
import { createLocationPicker } from './location-picker.js';
import { todayLocal, parseDollars } from './util.js';

const els = {
  form: document.getElementById('add-card-form'),
  name: document.getElementById('card-name'),
  cost: document.getElementById('card-cost'),
  date: document.getElementById('card-date'),
  notes: document.getElementById('card-notes'),
  error: document.getElementById('card-error'),
  save: document.getElementById('card-save'),
  saveAnother: document.getElementById('card-save-another'),
};

const location = createLocationPicker({
  pillsEl: document.getElementById('location-pills'),
  otherEl: document.getElementById('location-other'),
});

let isSaving = false;

// ---------- validation ----------

/** Returns { card } when valid, or { error } with a message for the user. */
function readForm() {
  const cardName = els.name.value.trim();
  if (!cardName) return { error: 'Enter the card name.' };

  const cost = parseDollars(els.cost.value);
  if (cost === null) return { error: 'Enter the cost as dollars and cents, like 12.50.' };

  const purchaseDate = els.date.value;
  if (!purchaseDate) return { error: 'Pick the purchase date.' };
  if (purchaseDate > todayLocal()) {
    return { error: "Purchase date can't be in the future." };
  }

  const purchaseLocation = location.read();
  if (purchaseLocation === null) return { error: 'Pick where you bought it.' };
  if (purchaseLocation === '') return { error: 'Type where you bought it.' };

  return {
    card: {
      cardName,
      cost,
      purchaseDate,
      purchaseLocation,
      notes: els.notes.value.trim() || null,
    },
  };
}

// ---------- reset ----------

/** Clear every field. The date goes back to today unless keepDate is given. */
function resetForm({ keepDate = null } = {}) {
  els.name.value = '';
  els.cost.value = '';
  els.notes.value = '';
  els.date.value = keepDate || todayLocal();
  location.reset();
  els.error.textContent = '';
}

// ---------- saving ----------

function setSaving(saving) {
  isSaving = saving;
  els.save.disabled = saving;
  els.saveAnother.disabled = saving;
}

async function save({ addAnother }) {
  if (isSaving) return;
  els.error.textContent = '';

  const { card, error: validationError } = readForm();
  if (validationError) {
    els.error.textContent = validationError;
    return;
  }

  setSaving(true);
  const { error } = await addCard(card);
  setSaving(false);

  if (error) {
    // Keep everything the user typed so nothing is lost.
    els.error.textContent = error;
    return;
  }

  showToast('Saved');
  document.dispatchEvent(new CustomEvent('cards:changed'));
  if (addAnother) {
    resetForm({ keepDate: card.purchaseDate });
    els.name.focus();
  } else {
    resetForm();
    goBack();
  }
}

export function initAddCard() {
  resetForm();

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    save({ addAnother: false });
  });
  els.saveAnother.addEventListener('click', () => save({ addAnother: true }));

  // A form left untouched overnight would still show yesterday's date.
  // Refresh the default each time the screen opens, unless work is in progress.
  document.addEventListener('screen:push', (event) => {
    if (event.detail !== 'screen-add-card') return;
    if (!els.name.value && !els.cost.value) els.date.value = todayLocal();
  });
}
