-- Forward only. Preserve the archive in subsequent migrations.
create table public.sources (
  id text primary key,
  url text not null check (url like 'https://%'),
  attempted_at timestamptz
);

create table public.snapshots (
  id bigint generated always as identity primary key,
  source_id text not null references public.sources,
  url text not null,
  collected_at timestamptz not null,
  body text not null check (length(body) > 0),
  unique (source_id, collected_at)
);

-- All station and water series share the same provenance and timestamp semantics.
create table public.readings (
  id bigint generated always as identity primary key,
  snapshot_id bigint not null references public.snapshots,
  kind text not null check (kind in ('lake','flow','discharge','generation','weather')),
  entity text not null check (entity <> ''),
  observed_at timestamptz,
  published_at timestamptz,
  collected_at timestamptz not null,
  metrics jsonb not null check (jsonb_typeof(metrics) = 'object' and metrics <> '{}'),
  unique nulls not distinct (snapshot_id, kind, entity, observed_at)
);
create index readings_history on public.readings (kind, observed_at desc, collected_at desc);

create table public.forecasts (
  issued_at timestamptz primary key,
  forecast jsonb not null
);
create table public.comparisons (
  issued_at timestamptz references public.forecasts,
  target_at timestamptz not null,
  snapshot_id bigint not null references public.snapshots,
  result jsonb not null,
  primary key (issued_at, target_at)
);
create index comparisons_snapshot on public.comparisons(snapshot_id);
create table public.notices (
  id text primary key,
  source_url text not null,
  collected_at timestamptz not null,
  raw_text text not null,
  notice jsonb not null
);
create table public.briefings (
  id text primary key,
  issued_at timestamptz not null,
  inputs jsonb not null,
  summary text not null
);

-- Claim before network I/O so retries, including failures, respect the source interval.
create function public.claim_source(source text, link text, minutes int)
returns boolean language plpgsql set search_path = '' as $$
begin
  insert into public.sources as s (id,url,attempted_at) values(source,link,now())
  on conflict (id) do update set attempted_at = now(), url = excluded.url
    where s.attempted_at is null or s.attempted_at <= now() - make_interval(mins => minutes);
  return found;
end $$;

-- One transaction. A malformed row rolls back the entire snapshot.
create function public.save_snapshot(source text, link text, collected timestamptz, raw_body text, records jsonb)
returns bigint language plpgsql set search_path = '' as $$
declare sid bigint;
begin
  if jsonb_array_length(records) is not distinct from 0 or records is null then
    raise exception 'No readings';
  end if;
  insert into public.sources as s (id,url,attempted_at) values(source,link,collected)
    on conflict(id) do update set attempted_at = greatest(s.attempted_at,excluded.attempted_at);
  insert into public.snapshots (source_id,url,collected_at,body) values(source,link,collected,raw_body)
    on conflict do nothing returning id into sid;
  if sid is null then return null; end if;
  insert into public.readings (snapshot_id,kind,entity,observed_at,published_at,collected_at,metrics)
    select sid,r.kind,r.entity,r."observedAt",r."publishedAt",collected,r."values"
    from jsonb_to_recordset(records) as r(kind text,entity text,"observedAt" timestamptz,"publishedAt" timestamptz,"values" jsonb);
  return sid;
end $$;

create view public.latest with (security_invoker=true) as
  select s.id as source_id, snap.url, r.* from public.sources s
  join lateral (
    select id,url from public.snapshots where source_id=s.id order by collected_at desc limit 1
  ) snap on true
  join public.readings r on r.snapshot_id=snap.id;

create view public.lake_history with (security_invoker=true) as
  select distinct on (observed_at) observed_at,metrics,collected_at,snapshot_id
  from public.readings where kind='lake' and observed_at is not null
  order by observed_at desc, collected_at desc;

alter table public.sources enable row level security;
alter table public.snapshots enable row level security;
alter table public.readings enable row level security;
alter table public.forecasts enable row level security;
alter table public.comparisons enable row level security;
alter table public.notices enable row level security;
alter table public.briefings enable row level security;

revoke all on public.sources,public.snapshots,public.readings,public.forecasts,public.comparisons,
  public.notices,public.briefings,public.latest,public.lake_history from public,anon,authenticated;
grant select,insert,update on public.sources,public.snapshots,public.readings,public.forecasts,
  public.comparisons,public.notices,public.briefings to service_role;
grant select on public.latest,public.lake_history to service_role;
revoke execute on function public.claim_source,public.save_snapshot from public,anon,authenticated;
grant execute on function public.claim_source,public.save_snapshot to service_role;
