-- Anonymous visit counter for the ad link talentinscope.com/tur.
--
-- One row per page load. Nothing here identifies a person: no IP address (not
-- even hashed), no user agent, no device id. The start time is rounded down to
-- the hour so that a row cannot be matched to a contact_requests row by time.
-- Written only by the `tour` Edge Function (service role).

create table public.tour_visits (
  id             uuid primary key,       -- random, made by the page, never stored on the device
  started_hour   timestamptz not null default date_trunc('hour', now()),
  language       text check (language in ('en', 'tr')),
  source         text not null check (source in ('linkedin', 'other', 'direct')),
  device         text not null check (device in ('mobile', 'desktop')),
  is_own         boolean not null default false,  -- browser signed in to /sunum-yonetim
  is_bot         boolean not null default false,  -- user agent says it is a crawler
  human_input    boolean not null default false,  -- real mouse, touch, wheel or keyboard input
  total_seconds  int not null default 0 check (total_seconds between 0 and 3600),
  max_step       int not null default 1 check (max_step between 1 and 20),
  cta_clicked    boolean not null default false,  -- button at the end of the tour
  form_viewed    boolean not null default false,  -- contact form came on screen
  -- Best guess, same rule as src/deckViews.js: on a phone someone can read the
  -- first screen without touching it, on a computer no input means a scanner.
  kind text not null generated always as (
    case
      when is_own then 'own'
      when is_bot or (device = 'desktop' and not human_input) then 'auto'
      else 'person'
    end
  ) stored
);

create index tour_visits_started_hour_idx on public.tour_visits (started_hour);

alter table public.tour_visits enable row level security;
revoke all on table public.tour_visits from anon, authenticated;

-- The page reports its running totals, so a repeated or late report is harmless.
-- New rows stop at 500 an hour, which keeps a flood from filling the table.
create or replace function public.tour_track(
  p_id uuid, p_language text, p_source text, p_device text, p_own boolean, p_bot boolean,
  p_human boolean, p_seconds int, p_step int, p_cta boolean, p_form boolean
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.tour_visits
     set is_own        = is_own or p_own,
         human_input   = human_input or p_human,
         total_seconds = greatest(total_seconds, p_seconds),
         max_step      = greatest(max_step, p_step),
         cta_clicked   = cta_clicked or p_cta,
         form_viewed   = form_viewed or p_form
   where id = p_id;
  if found then return; end if;

  if (select count(*) from public.tour_visits
       where started_hour = date_trunc('hour', now())) >= 500 then
    return;
  end if;

  insert into public.tour_visits
    (id, language, source, device, is_own, is_bot, human_input,
     total_seconds, max_step, cta_clicked, form_viewed)
  values
    (p_id, p_language, p_source, p_device, p_own, p_bot, p_human,
     p_seconds, p_step, p_cta, p_form)
  -- Two first reports can arrive together.
  on conflict (id) do update
     set is_own        = public.tour_visits.is_own or excluded.is_own,
         human_input   = public.tour_visits.human_input or excluded.human_input,
         total_seconds = greatest(public.tour_visits.total_seconds, excluded.total_seconds),
         max_step      = greatest(public.tour_visits.max_step, excluded.max_step),
         cta_clicked   = public.tour_visits.cta_clicked or excluded.cta_clicked,
         form_viewed   = public.tour_visits.form_viewed or excluded.form_viewed;
end;
$$;

revoke all on function public.tour_track(uuid, text, text, text, boolean, boolean, boolean, int, int, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.tour_track(uuid, text, text, text, boolean, boolean, boolean, int, int, boolean, boolean)
  to service_role;

-- Form submissions are counted on the request itself, not on the visit.
alter table public.contact_requests
  add column source text check (source in ('tur'));  -- page the form was sent from
