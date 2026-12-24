-- The server function keeps the shared world (marks, homes, bounties, guilds, the book of skills) in public.world.
-- migration-004 only let it read that table, so nothing shared was ever saved. This lets it write.
grant insert, update on public.world to service_role;
