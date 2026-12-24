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
