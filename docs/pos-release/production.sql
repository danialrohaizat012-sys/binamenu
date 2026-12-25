-- Applied once to production. Do not replay over existing objects.
create table binamenu_billing.receipts(
 request_id uuid primary key, fingerprint text not null, response jsonb not null, created_at timestamptz default now()
);
alter table binamenu_billing.receipts enable row level security;
create function public.bm_submit(p_key uuid,p_code text,p_items jsonb,p_note text,p_source text,p_info jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f text; saved binamenu_billing.receipts; result jsonb; oid uuid;
begin
 if p_key is null or p_source is null or p_source not in ('web','pelanggan','pelayan') then raise exception 'Invalid order';end if;
 f:=encode(sha256(convert_to(jsonb_build_array(p_code,p_items,p_note,p_source,p_info,auth.uid())::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_key::text,1));
 select * into saved from binamenu_billing.receipts where request_id=p_key;
 if found then
  if f<>saved.fingerprint then raise exception 'Semak pesanan terdahulu dengan kru.';end if;
  return saved.response;
 end if;
 if p_source='web' then select id into oid from public.outlets where slug=p_code;
 else select outlet_id into oid from public.dining_tables where code=upper(trim(p_code));end if;
 if not public.is_outlet_live(oid) then raise exception 'Pesanan ditutup.';end if;
 if p_source='web' then result:=public.web_order(p_code,p_items,p_note,p_info);
 else result:=public.place_order(p_code,p_items,p_note,p_source);end if;
 insert into binamenu_billing.receipts(request_id,fingerprint,response) values(p_key,f,result);
 return result;
end $$;
revoke all on function public.bm_submit(uuid,text,jsonb,text,text,jsonb) from public;
grant execute on function public.bm_submit(uuid,text,jsonb,text,text,jsonb) to anon,authenticated;
create table public.bm_receipts(
 order_id uuid primary key references public.orders(id),
 outlet_id uuid not null references public.outlets(id),
 cashier uuid not null, paid_at timestamptz not null default now(),
 amount numeric(10,2) not null check(amount>0),
 tender numeric(10,2) not null check(tender>=amount),
 method text not null check(method in ('cash','qr'))
);
create index bm_register on public.bm_receipts(outlet_id,paid_at);
alter table public.bm_receipts enable row level security;
revoke all on public.bm_receipts from public,anon,authenticated;
grant select on public.bm_receipts to authenticated;
create policy owner_receipts on public.bm_receipts for select to authenticated using(public.is_outlet_owner(outlet_id));

create function public.bm_collect(p_outlet uuid,p_order uuid,p_method text,p_amount numeric,p_tender numeric)
returns public.bm_receipts language plpgsql security definer set search_path='' as $$
declare o public.orders; r public.bm_receipts;
begin
 if auth.uid() is null or public.is_outlet_owner(p_outlet) is not true or public.is_outlet_live(p_outlet) is not true or not exists(select from public.outlets where id=p_outlet and plan in ('smart','pro')) then raise exception 'access'; end if;
 select * into strict o from public.orders where id=p_order and outlet_id=p_outlet for update;
 if o.status<>'siap' or o.total is distinct from p_amount or p_tender<o.total or p_tender>99999999 or round(p_tender,2)<>p_tender or (p_method='qr' and p_tender<>o.total) then raise exception 'invalid payment';end if;
 insert into public.bm_receipts values(o.id,p_outlet,auth.uid(),now(),o.total,p_tender,p_method) returning * into r;
 return r;
end $$;
revoke all on function public.bm_collect(uuid,uuid,text,numeric,numeric) from public,anon;
grant execute on function public.bm_collect(uuid,uuid,text,numeric,numeric) to authenticated;
create function public.bm_lock_paid() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status is distinct from old.status and exists(select from public.bm_receipts where order_id=old.id) then raise exception 'paid';end if;
 return new;
end $$;
revoke all on function public.bm_lock_paid() from public,anon,authenticated;
create trigger bm_lock_paid before update of status on public.orders for each row execute function public.bm_lock_paid();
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

