-- ============================================================================
-- Emails the team about new enquiries, accounts, paid orders and newsletter
-- sign-ups. Every 2 minutes pg_cron looks for anything not yet reported and,
-- only if there is something, calls the notify-team Edge Function, which
-- claims the items here and sends one email.
--
-- A sweep rather than insert triggers: it can never slow down or break the
-- contact form, sign-up or checkout, and a failed send is simply picked up
-- again on the next run. (Free check-ups email the team from free-checkup.)
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per item already emailed. The primary key is the lock: two
-- overlapping runs can't both claim the same item.
create table if not exists public.team_notifications (
  kind text not null check (kind in ('lead', 'account', 'order', 'newsletter')),
  record_id uuid not null,
  sent_at timestamptz not null default now(),
  primary key (kind, record_id)
);
alter table public.team_notifications enable row level security;
revoke all on public.team_notifications from anon, authenticated;
grant select, insert, delete on public.team_notifications to service_role;

-- Reads auth.users and every lead, so nobody but the service role may see it.
create or replace view public.team_notifications_pending as
with events as (
  select 'lead' as kind, c.id as record_id, c.created_at as happened_at,
    jsonb_build_object('name', c.name, 'email', c.email, 'company', c.company,
      'service', case when c.service is null then null else public.service_title(c.service) end,
      'budget', c.budget, 'message', c.message) as data
  from public.contact_submissions c
  union all
  -- Only once the address is confirmed, so made-up emails don't notify anyone.
  select 'account', u.id, u.email_confirmed_at,
    jsonb_build_object('name', p.full_name, 'email', u.email)
  from auth.users u join public.profiles p on p.id = u.id
  where u.email_confirmed_at is not null and p.role = 'client'
    and u.email not like '%@socialio-internal-test.com' -- scripts/verify_*, e2e_*
  union all
  select 'order', o.id, coalesce(o.paid_at, o.created_at),
    jsonb_build_object('name', p.full_name, 'email', u.email, 'org', g.name, 'org_id', o.org_id,
      'cents', o.amount_total, 'currency', o.currency,
      'items', (select string_agg(public.service_title(i.service_id) || ' (' || i.tier_label || ')', ', ')
                from public.order_items i where i.order_id = o.id))
  from public.orders o
  join public.organizations g on g.id = o.org_id
  left join public.profiles p on p.id = o.created_by
  left join auth.users u on u.id = o.created_by
  where o.status = 'paid'
  union all
  select 'newsletter', n.id, n.created_at, jsonb_build_object('email', n.email)
  from public.newsletter_signups n
)
select e.* from events e
where not exists (
  select 1 from public.team_notifications t where t.kind = e.kind and t.record_id = e.record_id
);
revoke all on public.team_notifications_pending from public, anon, authenticated;

-- Marks up to 20 items as reported and returns them, in one atomic step.
-- Flood brake: the email plan has a daily quota that sign-up and order
-- emails share, so past 40 team emails in 24h it drops to one an hour.
create or replace function public.claim_team_notifications()
returns table (kind text, record_id uuid, happened_at timestamptz, data jsonb)
language sql volatile security definer set search_path = ''
as $$
  with batch as materialized (
    select p.* from public.team_notifications_pending p
    where (select count(distinct t.sent_at) from public.team_notifications t where t.sent_at > now() - interval '24 hours') < 40
       or not exists (select 1 from public.team_notifications t where t.sent_at > now() - interval '1 hour')
    order by (p.kind = 'newsletter'), p.happened_at
    limit 20
  ), claimed as (
    insert into public.team_notifications (kind, record_id)
    select b.kind, b.record_id from batch b
    on conflict do nothing
    returning team_notifications.kind, team_notifications.record_id
  )
  select b.kind, b.record_id, b.happened_at, b.data
  from batch b join claimed c on c.kind = b.kind and c.record_id = b.record_id
  order by b.happened_at;
$$;
revoke all on function public.claim_team_notifications() from public, anon, authenticated;
grant execute on function public.claim_team_notifications() to service_role;

-- First install only: everything from before today was already dealt with,
-- except enquiries still marked "new", which nobody was ever told about.
insert into public.team_notifications (kind, record_id, sent_at)
select p.kind, p.record_id, p.happened_at
from public.team_notifications_pending p
where not exists (select 1 from public.team_notifications)
  and not (p.kind = 'lead' and exists (
    select 1 from public.contact_submissions c where c.id = p.record_id and c.status = 'new'))
on conflict do nothing;

-- cron.schedule replaces a job of the same name, so this is safe to re-run.
select cron.schedule('notify-team', '*/2 * * * *', $job$
  select net.http_post(
    url := 'https://arihkzzgylfmcqgdzjqf.supabase.co/functions/v1/notify-team',
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) where exists (select 1 from public.team_notifications_pending)
$job$);
-- pg_cron logs every run forever; keep a week.
select cron.schedule('cron-log-cleanup', '17 4 * * *', $job$
  delete from cron.job_run_details where end_time < now() - interval '7 days'
$job$);
