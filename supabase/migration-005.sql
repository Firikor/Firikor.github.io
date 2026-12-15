-- ╔══════════════════════════════════════════════════════════════════════════════════════════════╗
-- ║  DESTRUCTIVE. Elysium v5: FULL RESET OF ALL CHARACTERS (the owner's choice, 15 Dec 2026).       ║
-- ║  Every player's character row is DELETED, and with it (by ON DELETE CASCADE) every forum post   ║
-- ║  they wrote. This cannot be undone. Take a backup first (Database → Backups, or                 ║
-- ║  `create table characters_v4 as table public.characters;` and the same for posts).              ║
-- ╚══════════════════════════════════════════════════════════════════════════════════════════════╝
-- Run it ONCE, in the SQL editor, only when v5 goes live: after the Edge Function "elysium-act" is
-- deployed with the v5 engine (elysium-tech.js pinned) and the v5 site is published.
--
-- What is character data, and goes:
--   public.characters   every row except the owner's ("i de beZ"), which is wiped back to a fresh god (below)
--   public.posts        the deleted characters' posts go with them (posts.author → characters.id on delete cascade)
--   public.judge_calls  the AI reader's per-user rate log (nothing worth keeping)
-- What stays:
--   auth.users          every account: players sign in as before and create a new character (punch only)
--   public.world        the world itself (the mana-storm count), not a character
--
-- The owner keeps their row, alias and posts; the guard trigger sets the god's level, stats and sovereign skills
-- on update, so only the progress in kit/xp/masteries needs clearing.

begin;

delete from public.judge_calls;

delete from public.characters where lower(alias) <> 'i de bez';

update public.characters
   set kit = '{}'::jsonb, xp = 0, masteries = '{}'::jsonb, school2 = null, wins = 0, losses = 0,
       manicules = 20, gold = 20, prana = 0, last_venture = null
 where lower(alias) = 'i de bez';

commit;
