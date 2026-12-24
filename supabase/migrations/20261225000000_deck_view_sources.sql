-- Tell apart the admin's own visits and e-mail security scanners from readers.
--
-- is_own:      opened in a browser that has been signed in to /sunum-yonetim.
-- human_input: true once the viewer page saw real mouse, touch, wheel or
--              keyboard input, false if it saw none, null for views recorded
--              before this was measured.
alter table public.deck_views
  add column is_own boolean not null default false,
  add column human_input boolean;
