// Reads and writes the cards table.
// user_id is filled in by the database from the signed-in user, and
// row-level security guarantees each user only ever touches their own rows.

import { supabase } from './supabase-client.js';

/**
 * Insert a newly purchased card.
 * @param {{ cardName: string, cost: number, purchaseDate: string,
 *           purchaseLocation: string, notes: string|null }} card
 *        cost is dollars (e.g. 12.5); purchaseDate is 'YYYY-MM-DD'.
 * @returns {Promise<{ error: string | null }>} a message safe to show the user
 */
export async function addCard(card) {
  const { error } = await supabase.from('cards').insert({
    card_name: card.cardName,
    cost: card.cost,
    purchase_date: card.purchaseDate,
    purchase_location: card.purchaseLocation,
    notes: card.notes,
  });

  if (!error) return { error: null };

  console.error('Saving card failed:', error);
  return { error: "Couldn't save. Check your connection and try again." };
}
