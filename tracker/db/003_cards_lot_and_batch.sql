-- Adds two columns to cards.
--   is_lot       Marks a card that is really a bundle of cards. Lots count in
--                every total, but are left out of the cost-tier ROI that drives
--                the inventory projection (a bundle price isn't one card's price).
--   import_batch Tags rows that came from a bulk import so a whole import can
--                be removed exactly. Null for cards added in the app.
-- Existing grants (002) cover new columns, so no grant changes are needed.

alter table cards
  add column is_lot boolean not null default false,
  add column import_batch uuid;

create index cards_import_batch_idx on cards (import_batch)
  where import_batch is not null;
