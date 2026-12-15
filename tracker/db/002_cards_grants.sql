-- Stax: table privileges for the cards table
-- Applied to the Supabase project on 2026-12-14.
--
-- Row-level security (001) decides WHICH rows a user can touch, but the role
-- also needs basic privileges on the table itself. After 001 recreated the
-- table the signed-in role had none, and every save failed with
-- "permission denied for table cards". Run this after 001 whenever the table
-- is recreated.

-- Signed-in users get the four everyday operations (RLS still limits them
-- to their own rows).
grant select, insert, update, delete on public.cards to authenticated;

-- Signed-out visitors get nothing, and nobody needs these extra privileges.
revoke all on public.cards from anon;
revoke truncate, trigger, references on public.cards from authenticated;
