-- Append only. Never use the lack of rows as evidence of a successful check.
create table public.notice_checks (
  id bigint generated always as identity primary key,
  source_id text not null references public.sources check (source_id in ('zetdc-notices','zesa-notices')),
  checked_at timestamptz not null,
  url text not null check (url like 'https://%'),
  raw_html text not null check (length(raw_html)>0),
  notice_ids text[] not null,
  unresolved int not null check (unresolved>=0),
  unique (source_id,checked_at)
);
alter table public.notice_checks enable row level security;
revoke all on public.notice_checks from public,anon,authenticated;
grant select,insert on public.notice_checks to service_role;
