-- Run once in your own Supabase SQL editor. No credentials belong in this file.
create table if not exists public.blueprint_orders (
 order_id text primary key,
 email text not null,
 amount integer not null check(amount=199900 or (amount=100 and email='chiragsharmadm@gmail.com' and terms_version='owner-payment-check-2026-12-10')),
 currency text not null check(currency='INR'),
 product text not null check(product='blueprint-prompts-1'),
 status text not null check(status in ('pending','paid','revoked')),
 payment_id text unique,
 terms_version text not null,
 created_at timestamptz not null default now(),
 email_sent_at timestamptz
);
create index if not exists blueprint_orders_email on public.blueprint_orders(email);
alter table public.blueprint_orders enable row level security;
revoke all on public.blueprint_orders from anon,authenticated;
grant all on public.blueprint_orders to service_role;

create table if not exists public.blueprint_rate_limits (
 key text primary key, window_start timestamptz not null, attempts integer not null
);
alter table public.blueprint_rate_limits enable row level security;
revoke all on public.blueprint_rate_limits from anon,authenticated;
create or replace function public.blueprint_rate_limit(p_key text,p_limit integer,p_seconds integer)
returns boolean language plpgsql security definer set search_path=public as $$
declare hits integer;
begin
 insert into blueprint_rate_limits(key,window_start,attempts) values(p_key,now(),1)
 on conflict(key) do update set
 attempts=case when blueprint_rate_limits.window_start < now()-make_interval(secs=>p_seconds) then 1 else blueprint_rate_limits.attempts+1 end,
 window_start=case when blueprint_rate_limits.window_start < now()-make_interval(secs=>p_seconds) then now() else blueprint_rate_limits.window_start end
 returning attempts into hits;
 return hits<=p_limit;
end; $$;
revoke all on function public.blueprint_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.blueprint_rate_limit(text,integer,integer) to service_role;
insert into storage.buckets(id,name,public) values('blueprint-private','blueprint-private',false)
on conflict(id) do update set public=false;
-- Upload the supplied customer ZIP as blueprint-private/blueprint-v1.zip.
-- Do not add public read policies to this bucket.
-- Periodic housekeeping: delete rate-limit rows older than 24 hours.
