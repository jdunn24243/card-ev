// Validation for the purchase fields, shared by Add Card and Edit Card.

import { todayLocal, parseDollars } from './util.js';

/**
 * Read and validate the purchase fields of a card form.
 * @param {{ name, cost, date, notes, lot }} els the form's input elements
 * @param {{ read(): string|null }} location a location picker
 * @param {{ latestDate?: string|null }} [options]
 *        latestDate: the purchase date can't be later than this (a sold
 *        card can't have been bought after it was sold)
 * @returns {{ card } | { error: string }} a message safe to show the user
 */
export function readCardFields(els, location, { latestDate = null } = {}) {
  const cardName = els.name.value.trim();
  if (!cardName) return { error: 'Enter the card name.' };

  const cost = parseDollars(els.cost.value);
  if (cost === null) return { error: 'Enter the cost as dollars and cents, like 12.50.' };

  const purchaseDate = els.date.value;
  if (!purchaseDate) return { error: 'Pick the purchase date.' };
  if (purchaseDate > todayLocal()) {
    return { error: "Purchase date can't be in the future." };
  }
  if (latestDate && purchaseDate > latestDate) {
    return { error: "Purchase date can't be after the sell date." };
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
      isLot: els.lot.checked,
    },
  };
}
