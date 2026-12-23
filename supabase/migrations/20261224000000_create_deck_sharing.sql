-- Tracked presentation sharing: talentinscope.com/sunum/<token>
--
-- Admins (rows in deck_admins) upload PDFs to the private `decks` bucket,
-- create one link per recipient and read the view statistics.
-- Viewers never touch these tables: the `deck` Edge Function (service role)
-- checks the token, hands out a short-lived signed URL for the PDF and
-- records opens and time per page.

-- ---------------------------------------------------------------- admins
create table public.deck_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_deck_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.deck_admins where user_id = auth.uid());
$$;

revoke all on function public.is_deck_admin() from public;
grant execute on function public.is_deck_admin() to authenticated, service_role;

-- ---------------------------------------------------------------- documents
create table public.deck_documents (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 200),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  page_count   int check (page_count > 0)
);

-- ---------------------------------------------------------------- links
create table public.deck_links (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  created_by        uuid default auth.uid() references auth.users (id) on delete set null,
  token             text not null unique
                    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  document_id       uuid not null references public.deck_documents (id) on delete restrict,
  recipient_name    text check (char_length(recipient_name) <= 200),
  recipient_company text check (char_length(recipient_company) <= 200),
  note              text check (char_length(note) <= 1000),
  active            boolean not null default true
);

create index deck_links_document_id_idx on public.deck_links (document_id);

-- ---------------------------------------------------------------- views
create table public.deck_views (
  id            uuid primary key default gen_random_uuid(),
  link_id       uuid not null references public.deck_links (id) on delete cascade,
  started_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  total_seconds int not null default 0,
  max_page      int not null default 1,
  user_agent    text check (char_length(user_agent) <= 500),
  ip_hash       text
);

create index deck_views_link_id_idx on public.deck_views (link_id, started_at desc);
create index deck_views_ip_hash_idx on public.deck_views (ip_hash, started_at desc);

create table public.deck_view_pages (
  view_id uuid not null references public.deck_views (id) on delete cascade,
  page    int  not null check (page between 1 and 1000),
  seconds int  not null default 0,
  primary key (view_id, page)
);

-- Called by the Edge Function only. Adds at most 60 seconds per call.
create or replace function public.deck_track(p_view uuid, p_page int, p_seconds int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s int := greatest(0, least(coalesce(p_seconds, 0), 60));
begin
  if p_page is null or p_page < 1 or p_page > 1000 then
    return;
  end if;

  insert into public.deck_view_pages (view_id, page, seconds)
  values (p_view, p_page, s)
  on conflict (view_id, page)
  do update set seconds = public.deck_view_pages.seconds + excluded.seconds;

  update public.deck_views
     set total_seconds = total_seconds + s,
         max_page      = greatest(max_page, p_page),
         last_seen_at  = now()
   where id = p_view;
end;
$$;

revoke all on function public.deck_track(uuid, int, int) from public;
grant execute on function public.deck_track(uuid, int, int) to service_role;

-- ---------------------------------------------------------------- RLS
alter table public.deck_admins     enable row level security;
alter table public.deck_documents  enable row level security;
alter table public.deck_links      enable row level security;
alter table public.deck_views      enable row level security;
alter table public.deck_view_pages enable row level security;

revoke all on table public.deck_admins, public.deck_documents, public.deck_links,
                    public.deck_views, public.deck_view_pages from anon, authenticated;

grant select                 on public.deck_documents  to authenticated;
grant insert (title, storage_path, page_count) on public.deck_documents to authenticated;
grant select                 on public.deck_links      to authenticated;
grant insert (document_id, recipient_name, recipient_company, note) on public.deck_links to authenticated;
grant update (active, recipient_name, recipient_company, note)      on public.deck_links to authenticated;
grant select                 on public.deck_views      to authenticated;
grant select                 on public.deck_view_pages to authenticated;

create policy deck_documents_admin_select on public.deck_documents
  for select to authenticated using (public.is_deck_admin());
create policy deck_documents_admin_insert on public.deck_documents
  for insert to authenticated with check (public.is_deck_admin());

create policy deck_links_admin_select on public.deck_links
  for select to authenticated using (public.is_deck_admin());
create policy deck_links_admin_insert on public.deck_links
  for insert to authenticated with check (public.is_deck_admin());
create policy deck_links_admin_update on public.deck_links
  for update to authenticated using (public.is_deck_admin()) with check (public.is_deck_admin());

create policy deck_views_admin_select on public.deck_views
  for select to authenticated using (public.is_deck_admin());
create policy deck_view_pages_admin_select on public.deck_view_pages
  for select to authenticated using (public.is_deck_admin());

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('decks', 'decks', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy decks_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'decks' and public.is_deck_admin());
create policy decks_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'decks' and public.is_deck_admin());
