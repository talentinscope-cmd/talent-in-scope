-- Landing page "Bilgi Talep Et / Request Information" submissions.
-- Written only by the `contact` Edge Function (service role). RLS is on with
-- no policies, and anon/authenticated have no grants: the browser can neither
-- read nor write this table directly.

create table public.contact_requests (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  email        text not null check (char_length(email) between 3 and 254),
  company_url  text check (char_length(company_url) <= 500),
  profile_url  text check (char_length(profile_url) <= 500),
  language     text check (language in ('en', 'tr')),
  ip_hash      text,          -- salted SHA-256 of client IP, for rate limiting only
  user_agent   text check (char_length(user_agent) <= 500),
  email_sent   boolean not null default false,
  constraint contact_requests_link_required
    check (company_url is not null or profile_url is not null)
);

create index contact_requests_ip_hash_created_at_idx
  on public.contact_requests (ip_hash, created_at desc);

alter table public.contact_requests enable row level security;

revoke all on table public.contact_requests from anon, authenticated;
