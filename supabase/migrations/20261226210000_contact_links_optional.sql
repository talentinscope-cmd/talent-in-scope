-- Only the email is required in the contact form now; both LinkedIn links are optional.
alter table public.contact_requests drop constraint contact_requests_link_required;
