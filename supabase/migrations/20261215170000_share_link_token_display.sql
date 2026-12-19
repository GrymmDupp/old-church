-- Share-link tokens are stored hashed (token_hash). To let the owner and the couple
-- re-copy a guest/vendor link later, also keep the raw token in an admin/couple-only column.
-- share_links has no anon access and no couple policy, so only admins (and the server via
-- the service role) can read it. Additive only.
alter table public.share_links add column if not exists token text;
