-- Stax: cards table definition
-- Applied to the Supabase project on 2026-12-14. Keep this file in sync with
-- the database: change the table by adding a new numbered file, not by
-- editing this one. Run 002_cards_grants.sql right after this file.

drop table if exists cards;

create table cards (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid()
                      references auth.users(id) on delete cascade,
  card_name         text not null check (length(trim(card_name)) > 0),
  cost              numeric(10,2) not null check (cost >= 0),      -- total paid, incl. tax and fees
  purchase_date     date not null default current_date,
  purchase_location text,
  notes             text,
  sale              numeric(10,2) check (sale >= 0),               -- net received, after fees and shipping
  sell_date         date,
  sale_location     text,
  created_at        timestamptz not null default now(),

  constraint sale_and_sell_date_together
    check ((sale is null) = (sell_date is null)),
  constraint sell_date_not_before_purchase
    check (sell_date is null or sell_date >= purchase_date)
);

create index cards_user_id_idx on cards (user_id);

alter table cards enable row level security;

create policy "Users can only access their own cards"
  on cards for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
