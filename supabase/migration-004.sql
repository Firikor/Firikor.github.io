-- Elysium v4: the server is the only writer of characters.
-- Run AFTER the Edge Function "elysium-act" is deployed and the new site is live. Safe to run twice.
-- From now on players can read every character but can no longer insert or update rows themselves:
-- creating a character, hunting, training, spending SP, binding spells and so on all go through elysium-act,
-- which runs the game's rules on the server. The god's gifts (elysium_gift) still work: that function runs as its owner.
revoke insert, update, delete on public.characters from anon, authenticated;
drop policy if exists "create own character" on public.characters;
drop policy if exists "update own character" on public.characters;

-- the AI reader's call log is written by the server only
revoke insert on public.judge_calls from authenticated;

-- the server function (service role) writes characters, reads the world and logs model calls
grant select, insert, update on public.characters to service_role;
grant select on public.world to service_role;
grant select, insert on public.judge_calls to service_role;
grant usage on sequence public.judge_calls_id_seq to service_role;
