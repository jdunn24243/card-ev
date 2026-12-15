// Reads and writes the cards table.
// user_id is filled in by the database from the signed-in user, and
// row-level security guarantees each user only ever touches their own rows.

import { supabase } from './supabase-client.js';

// Supabase returns at most 1,000 rows per request, so bigger tables must be
// fetched in pages. Never replace the loop in fetchAllCards with a single
// request: the dashboard would silently stop counting past 1,000 cards.
const PAGE_SIZE = 1000;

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

/**
 * Fetch the columns the dashboard needs for every card, a page at a time.
 * @returns {Promise<{ cards: Array|null, error: string|null }>}
 */
export async function fetchAllCards() {
  const cards = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('cards')
      .select('cost, purchase_date, sale, sell_date')
      // A stable order is required so pages never overlap or skip rows.
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error('Loading cards failed:', error);
      return { cards: null, error: "Couldn't load your cards. Check your connection." };
    }

    cards.push(...data);
    if (data.length < PAGE_SIZE) break; // last page
  }

  return { cards, error: null };
}
