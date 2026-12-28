-- Apply after design_requests. Provision private Supabase Storage bucket
-- design-references (5 MiB, image/webp) separately. No browser storage grants.
create table bazaar.reference_photos (
  id uuid primary key,
  request_id text references bazaar.design_requests(id) on delete set null,
  state text not null check(state in ('pending','ready','retired')),
  created_at timestamptz not null default now()
);
alter table bazaar.reference_photos enable row level security;
revoke all on bazaar.reference_photos from public;
create unique index one_active_reference on bazaar.reference_photos(request_id) where state='ready';
create index reference_cleanup on bazaar.reference_photos(state,created_at);
