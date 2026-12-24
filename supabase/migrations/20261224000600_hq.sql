-- Staff membership is distinct from restaurant ownership and transfer approval.
-- Provision the first owner explicitly, never grant access by email or JWT metadata.
create table binamenu_billing.hq_staff (
  id uuid primary key references auth.users(id),
  name text not null check(length(trim(name)) between 1 and 100),
  role text not null check(role in ('admin','support','finance')),
  active boolean not null default true,
  owner boolean not null default false check(not owner or (role='admin' and active))
);
create unique index hq_single_owner on binamenu_billing.hq_staff(owner) where owner;
create table binamenu_billing.hq_state (
  singleton boolean primary key default true check(singleton),
  version integer not null default 0 check(version >= 0),
  data jsonb not null default '{"stock":0,"shipments":[],"tickets":[],"logs":[],"requests":[]}'::jsonb
);
insert into binamenu_billing.hq_state default values;
alter table binamenu_billing.hq_staff enable row level security;
alter table binamenu_billing.hq_state enable row level security;
revoke all on binamenu_billing.hq_staff,binamenu_billing.hq_state from public,anon,authenticated;

create function public.bm_hq_read() returns jsonb
language plpgsql stable security definer set search_path='' set timezone='Asia/Kuala_Lumpur'
as $$
declare
  actor_id uuid:=auth.uid();
  staff_role text;
  snapshot binamenu_billing.hq_state;
  clients jsonb;
  bills jsonb:='[]';
begin
  select h.role into staff_role from binamenu_billing.hq_staff h where h.id=actor_id and h.active;
  if staff_role is null then raise exception 'Access denied' using errcode='42501';end if;
  select * into strict snapshot from binamenu_billing.hq_state where singleton;

  with req as (
    select * from binamenu_billing.requests where cancelled_at is null
  ), original as (
    -- One initial purchaser per outlet. Renewals must not multiply MRR.
    select distinct on (x.oid) x.oid, r.buyer
    from req r cross join lateral unnest(r.outlet_ids) as x(oid)
    where r.activated_at is not null and r.renewal is null
    order by x.oid,r.activated_at,r.id
  ), linked as (
    select o.id,o.name,o.plan,o.created_at,o.is_active,
           coalesce(b.buyer,t.user_id) buyer,b.oid is not null as paid,
           case when b.oid is not null then o.paid_until
                else o.trial_start + o.trial_days * interval '24 hours' end as until_at
    from public.outlets o left join original b on b.oid=o.id
    left join lateral (
      select m.user_id from public.memberships m
      where b.oid is null and o.trial_days is not null and m.company_id=o.company_id
        and m.role='owner' and (m.outlet_id=o.id or m.outlet_id is null)
      order by m.outlet_id nulls last,m.user_id limit 1
    ) t on true
    where b.oid is not null or t.user_id is not null
  ), locations as (
    select l.*,case when not is_active then 'expired'
      when until_at is null then 'pending'
      when until_at<=now() then 'expired'
      when paid then 'active' else 'trial' end as state,
      case plan when 'lite' then 29 when 'smart' then 69 when 'pro' then 99 end fee
    from linked l
  ), signups as (
    select buyer,min(created_at) since,(array_agg(cart->0->>'name' order by created_at,id))[1] title,
           (array_agg(cart->0->>'plan' order by created_at,id))[1] tier
    from req group by buyer
  ), accounts as (
    select coalesce(l.buyer,s.buyer) buyer,coalesce(min(l.name),s.title) name,
      least(min(l.created_at),s.since) since,coalesce(l.state,'pending') state,
      coalesce((array_agg(l.plan order by l.fee desc))[1],s.tier) plan,
      count(l.id) outlets,min(l.until_at) expires,coalesce(sum(l.fee),0) monthly,
      row_number() over(partition by coalesce(l.buyer,s.buyer)
        order by case l.state when 'active' then 1 when 'trial' then 2 when 'pending' then 3 else 4 end) rank
    from locations l full join signups s on s.buyer=l.buyer
    group by coalesce(l.buyer,s.buyer),l.state,s.title,s.tier,s.since
  ), plans as (
    select buyer,plan,count(*) outlets,sum(fee) monthly from locations where state='active' group by buyer,plan
  ), usage_stats as (
    select l.buyer,max(ord.created_at) latest,
      count(*) filter(where ord.created_at>=(current_date-29)::timestamptz) orders
    from locations l join public.orders ord on ord.outlet_id=l.id
    where staff_role<>'finance' and ord.status<>'batal' group by l.buyer
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.buyer,'name',a.name,'plan',a.plan,'status',a.state,'outlets',a.outlets,
    'monthly',case when staff_role<>'support' then a.monthly end,
    'planBreakdown',case when staff_role<>'support' then coalesce((
       select jsonb_agg(to_jsonb(p)-'buyer' order by p.plan) from plans p where p.buyer=a.buyer),'[]'::jsonb) end,
    'since',a.since::date,'expires',coalesce(a.expires::date::text,''),
    'last',coalesce(u.latest::date::text,''),'orders',case when staff_role<>'finance' then coalesce(u.orders,0) end
  ) order by a.name,a.buyer),'[]'::jsonb) into clients
  from accounts a left join usage_stats u on a.buyer=u.buyer where a.rank=1;

  if staff_role in ('admin','finance') then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',r.id,'customer',r.buyer,'amount',r.amount,
      'status',case when r.activated_at is not null then 'paid'
                    when o.paid_until<=now() then 'overdue' else 'pending' end,
      'date',coalesce(r.activated_at,r.created_at)::date
    ) order by coalesce(r.activated_at,r.created_at) desc,r.id),'[]'::jsonb) into bills
    from binamenu_billing.requests r left join public.outlets o on o.id=r.renewal
    where r.cancelled_at is null;
  end if;

  return jsonb_build_object(
    'actor',actor_id,'version',snapshot.version,'today',current_date,
    'customers',clients,'payments',bills,
    'stock',case when staff_role<>'finance' then snapshot.data->'stock' end,
    'tickets',case when staff_role<>'finance' then snapshot.data->'tickets' else '[]'::jsonb end,
    'shipments',case when staff_role<>'finance' then snapshot.data->'shipments' else '[]'::jsonb end,
    'logs',case when staff_role='admin' then snapshot.data->'logs' else '[]'::jsonb end,
    'requests',coalesce((select jsonb_agg(v order by n)
      from jsonb_array_elements(snapshot.data->'requests') with ordinality as r(v,n)
      where staff_role='admin' or v->>'by'=actor_id::text),'[]'::jsonb),
    'team',(select jsonb_agg(to_jsonb(h) order by h.owner desc,h.name,h.id)
            from binamenu_billing.hq_staff h where staff_role='admin' or h.id=actor_id)
  );
end $$;
revoke all on function public.bm_hq_read() from public,anon;
grant execute on function public.bm_hq_read() to authenticated;
