create table public.bm_shifts(
 id uuid primary key default gen_random_uuid(), outlet_id uuid not null references public.outlets,
 opened_at timestamptz not null default now(), opened_by uuid not null, opening numeric(12,2) not null check(opening>=0),
 closed_at timestamptz, closed_by uuid, counted numeric(12,2) check(counted>=0), note text,
 unique(id,outlet_id)
);
create unique index bm_one_shift on public.bm_shifts(outlet_id) where closed_at is null;
create index bm_shift_history on public.bm_shifts(outlet_id,opened_at desc);
alter table public.bm_shifts enable row level security;
revoke all on public.bm_shifts from public,anon,authenticated;
grant select on public.bm_shifts to authenticated;
create policy bm_read_shifts on public.bm_shifts for select to authenticated using(public.is_outlet_owner(outlet_id));

alter table public.bm_receipts add column shift_id uuid,
 add foreign key(shift_id,outlet_id) references public.bm_shifts(id,outlet_id),
 add column discount numeric(10,2) not null default 0 check(discount>=0),
 add column void_at timestamptz, add column void_by uuid, add column reason text;
create index bm_shift_receipts on public.bm_receipts(shift_id,paid_at desc);
create view public.bm_shift_report with (security_invoker=true) as
select s.*,
 coalesce(sum(r.amount) filter(where method='cash' and void_at is null),0) as cash,
 coalesce(sum(r.amount) filter(where method='qr' and void_at is null),0) as qr,
 coalesce(sum(r.discount) filter(where void_at is null),0) as discounts,
 count(r.order_id) filter(where void_at is null) as sales,
 count(r.void_at) as voids,
 coalesce(sum(r.amount) filter(where void_at is not null),0) as reversed
from public.bm_shifts s left join public.bm_receipts r on r.shift_id=s.id group by s.id;
revoke all on public.bm_shift_report from public,anon;
grant select on public.bm_shift_report to authenticated;

create or replace function public.bm_lock_paid() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status is distinct from old.status and exists(select from public.bm_receipts r where r.order_id=old.id and (r.void_at is null or new.status<>'batal')) then raise exception 'paid';end if;
 return new;
end $$;

-- Only the shift-aware endpoint may write receipts.
drop function public.bm_collect(uuid,uuid,text,numeric,numeric);
create function public.bm_register_action(p_outlet uuid,p_action text,p_data jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); sid uuid; o public.orders; s public.bm_shifts; report public.bm_shift_report;
 value_in numeric:=(p_data->>'tender')::numeric;
 disc numeric:=coalesce((p_data->>'discount')::numeric,0);
 method_in text:=p_data->>'method'; memo text:=nullif(trim(p_data->>'note'),'');
begin
 if actor is null or public.is_outlet_owner(p_outlet) is not true or not exists(
 select from public.outlets where id=p_outlet and plan in ('smart','pro')) then raise exception 'access';end if;
 if p_action in ('open','pay') and public.is_outlet_live(p_outlet) is not true then raise exception 'expired';end if;
 if length(memo)>200 then raise exception 'note';end if;
 if p_action in ('open','pay','close') and (value_in is null or value_in not between 0 and 99999999 or round(value_in,2)<>value_in) then raise exception 'invalid payment';end if;
 if p_action='open' then
 insert into public.bm_shifts(outlet_id,opened_by,opening) values(p_outlet,actor,value_in) returning id into sid;
 return sid;
 end if;
 select * into strict s from public.bm_shifts where id=(p_data->>'shift')::uuid and outlet_id=p_outlet and closed_at is null for update;
 if p_action='close' then
 select * into strict report from public.bm_shift_report where id=s.id;
 if report.sales is distinct from (p_data->>'sales')::bigint or report.voids is distinct from (p_data->>'voids')::bigint then raise exception 'stale';end if;
 if s.opening+report.cash<>value_in and memo is null then raise exception 'note';end if;
 update public.bm_shifts set counted=value_in,note=memo,closed_at=clock_timestamp(),closed_by=actor where id=s.id;
 return s.id;
 end if;
 select * into strict o from public.orders where id=(p_data->>'id')::uuid and outlet_id=p_outlet for update;
 if p_action='void' then
 if memo is null or p_data->>'verified' is distinct from 'on' then raise exception 'note';end if;
 update public.bm_receipts set void_at=clock_timestamp(),void_by=actor,reason=memo where order_id=o.id and shift_id=s.id and void_at is null;
 if not found then raise exception 'invalid void';end if;
 update public.orders set status='batal' where id=o.id;
 elsif p_action='pay' then
 if o.status<>'siap' or o.total is distinct from (p_data->>'amount')::numeric or disc<0 or disc>=o.total or round(disc,2)<>disc
 or method_in is null or method_in not in ('qr','cash') or value_in<o.total-disc
 or (method_in='qr' and (value_in<>o.total-disc or p_data->>'verified' is distinct from 'on')) then raise exception 'invalid payment';end if;
 insert into public.bm_receipts(order_id,outlet_id,cashier,amount,tender,method,shift_id,discount)
 values(o.id,p_outlet,actor,o.total-disc,value_in,method_in,s.id,disc);
 else raise exception 'action';end if;
 return o.id;
end $$;
revoke all on function public.bm_register_action(uuid,text,jsonb) from public,anon;
grant execute on function public.bm_register_action(uuid,text,jsonb) to authenticated;
