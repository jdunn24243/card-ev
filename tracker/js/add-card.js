// The Add Card form: validation, saving, and what happens afterwards.

import { addCard } from './cards.js';
import { goBack } from './nav.js';
import { showToast } from './toast.js';

// Single source of truth for the location options. "Other" is special-cased:
// it reveals a text box and the typed text is what gets saved.
// (Later this can become a dropdown or a user-editable list.)
const LOCATIONS = ['eBay', 'Card Show', 'Social Media', 'Card Shop', 'Other'];
const OTHER = 'Other';

const MAX_COST = 99999999.99; // column is numeric(10,2)

const els = {
  form: document.getElementById('add-card-form'),
  name: document.getElementById('card-name'),
  cost: document.getElementById('card-cost'),
  date: document.getElementById('card-date'),
  pills: document.getElementById('location-pills'),
  other: document.getElementById('location-other'),
  notes: document.getElementById('card-notes'),
  error: document.getElementById('card-error'),
  save: document.getElementById('card-save'),
  saveAnother: document.getElementById('card-save-another'),
};

let selectedLocation = null;
let isSaving = false;

// Today in the phone's local time zone (not UTC), as YYYY-MM-DD.
function todayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---------- location pills ----------

function renderPills() {
  els.pills.replaceChildren();
  for (const label of LOCATIONS) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.setAttribute('role', 'radio');
    pill.setAttribute('aria-checked', String(label === selectedLocation));
    pill.textContent = label;
    pill.addEventListener('click', () => selectLocation(label));
    els.pills.appendChild(pill);
  }
  els.other.hidden = selectedLocation !== OTHER;
}

function selectLocation(label) {
  selectedLocation = label;
  renderPills();
  if (label === OTHER) els.other.focus();
}

// ---------- validation ----------

/** Returns { card } when valid, or { error } with a message for the user. */
function readForm() {
  const cardName = els.name.value.trim();
  if (!cardName) return { error: 'Enter the card name.' };

  const costText = els.cost.value.replace(/[$,\s]/g, '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(costText)) {
    return { error: 'Enter the cost as dollars and cents, like 12.50.' };
  }
  const cost = Number(costText);
  if (cost > MAX_COST) return { error: 'That cost is too large.' };

  const purchaseDate = els.date.value;
  if (!purchaseDate) return { error: 'Pick the purchase date.' };
  if (purchaseDate > todayLocal()) {
    return { error: "Purchase date can't be in the future." };
  }

  if (!selectedLocation) return { error: 'Pick where you bought it.' };
  let purchaseLocation = selectedLocation;
  if (selectedLocation === OTHER) {
    purchaseLocation = els.other.value.trim();
    if (!purchaseLocation) return { error: 'Type where you bought it.' };
  }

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
  els.other.value = '';
  els.date.value = keepDate || todayLocal();
  selectedLocation = null;
  renderPills();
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
