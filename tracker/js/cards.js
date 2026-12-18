// Reads and writes the cards table.
// user_id is filled in by the database from the signed-in user, and
// row-level security guarantees each user only ever touches their own rows.

import { supabase } from './supabase-client.js';

// Supabase returns at most 1,000 rows per request, so bigger tables must be
// fetched in pages. Never replace the loop in fetchAllCards with a single
// request: the app would silently stop counting past 1,000 cards.
const PAGE_SIZE = 1000;

// What the dashboard math needs.
const METRIC_COLUMNS = 'cost, purchase_date, sale, sell_date, is_lot';
// What the search list and card screen need.
export const CARD_COLUMNS =
  'id, card_name, cost, purchase_date, purchase_location, notes, is_lot, sale, sell_date, sale_location';

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/**
 * Insert a newly purchased card.
 * @param {{ cardName: string, cost: number, purchaseDate: string,
 *           purchaseLocation: string, notes: string|null, isLot: boolean }} card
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
    is_lot: card.isLot,
  });

  if (!error) return { error: null };

  console.error('Saving card failed:', error);
  return { error: SAVE_FAILED };
}

/**
 * Fetch every card, a page at a time.
 * @param {string} columns which columns to select
 * @returns {Promise<{ cards: Array|null, error: string|null }>}
 */
export async function fetchAllCards(columns = METRIC_COLUMNS) {
  const cards = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('cards')
      .select(columns)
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

// Update one card and hand back the saved row.
export async function updateCard(id, changes) {
  const { data, error } = await supabase
    .from('cards')
    .update(changes)
    .eq('id', id)
    .select(CARD_COLUMNS)
    .single();

  if (error) {
    console.error('Updating card failed:', error);
    // 23514 = one of the table's checks failed (e.g. sold before it was bought)
    const message =
      error.code === '23514'
        ? "That didn't pass the checks. Is the sell date before the purchase date?"
        : SAVE_FAILED;
    return { card: null, error: message };
  }
  return { card: data, error: null };
}

/**
 * Record (or correct) a sale. sale is the net amount received, in dollars.
 * @returns {Promise<{ card: object|null, error: string|null }>}
 */
export function recordSale(id, { sale, sellDate, saleLocation, notes }) {
  return updateCard(id, {
    sale,
    sell_date: sellDate,
    sale_location: saleLocation,
    notes,
  });
}

/** Turn a sold card back into inventory. */
export function undoSale(id) {
  return updateCard(id, { sale: null, sell_date: null, sale_location: null });
}

/**
 * Change a card's purchase details.
 * @returns {Promise<{ card: object|null, error: string|null }>}
 */
export function editCard(id, { cardName, cost, purchaseDate, purchaseLocation, notes, isLot }) {
  return updateCard(id, {
    card_name: cardName,
    cost,
    purchase_date: purchaseDate,
    purchase_location: purchaseLocation,
    notes,
    is_lot: isLot,
  });
}

/**
 * Permanently delete a card.
 * @returns {Promise<{ error: string | null }>}
 */
export async function deleteCard(id) {
  // select() makes Supabase return the deleted row, so a delete that matched
  // nothing (already gone, or not ours) is reported instead of passing silently.
  const { data, error } = await supabase.from('cards').delete().eq('id', id).select('id');

  if (error) {
    console.error('Deleting card failed:', error);
    return { error: "Couldn't delete. Check your connection and try again." };
  }
  if (!data || data.length === 0) return { error: "Couldn't find that card to delete." };
  return { error: null };
}
