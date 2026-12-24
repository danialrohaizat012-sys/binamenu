alter table public.outlets add column paid_until timestamptz;
alter table binamenu_billing.requests add column cancelled_at timestamptz, add column renewal uuid references public.outlets;
drop index binamenu_billing.bm_one_pending;
create unique index bm_one_pending on binamenu_billing.requests(buyer) where activated_at is null and cancelled_at is null;
create table binamenu_billing.operators(user_id uuid primary key references auth.users);
alter table binamenu_billing.operators enable row level security;
alter table binamenu_billing.requests add column approved_by uuid references auth.users;
create or replace function public.is_outlet_live(p_outlet uuid) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.outlets where id=p_outlet and is_active and (paid_until is null or paid_until>now()) )
$$;
alter policy "read outlets" on public.outlets using(public.is_outlet_live(id) or public.is_outlet_staff(id));
create or replace function public.bm_request(p_cart jsonb default null,p_shipping int default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r binamenu_billing.requests; x jsonb; n int; cards int:=0; total int:=0;
begin
 if u is null or not exists(select from auth.users where id=u and email_confirmed_at is not null) then raise exception 'verify email'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select * into r from binamenu_billing.requests where buyer=u and cancelled_at is null order by (activated_at is null) desc, created_at desc limit 1;
 if p_cart is not null and (r.id is null or r.activated_at is not null) then
  if jsonb_typeof(p_cart)<>'array' or jsonb_array_length(p_cart) not between 1 and 10 or p_shipping not in (0,8,15) or p_shipping is null then raise exception 'invalid cart'; end if;
  for x in select jsonb_array_elements(p_cart) loop
   if jsonb_typeof(x)<>'object' or x-array['name','plan','qty','tables']<>'{}'::jsonb or coalesce(length(trim(x->>'name')),0) not between 1 and 80
    or coalesce(x->>'plan','') not in ('lite','smart','pro') or coalesce(x->>'qty','') !~ '^[0-9]{1,3}$' then raise exception 'invalid outlet'; end if;
   if coalesce(x->>'tables','') !~ '^[0-9]{1,3}$' or (x->>'tables')::int not between 0 and 200 or (x->>'plan'<>'lite' and (x->>'tables')::int<1) then raise exception 'invalid tables';end if;
   n:=(x->>'qty')::int;
   if n>200 then raise exception 'invalid qty';end if;
   cards:=cards+n;
   total:=total+case x->>'plan' when 'lite' then 29 when 'smart' then 69 else 99 end;
  end loop;
  if cards=0 and p_shipping<>0 then raise exception 'invalid shipping';end if;
  insert into binamenu_billing.requests(buyer,cart,shipping,amount) values(u,p_cart,p_shipping,total+cards*20+p_shipping) returning * into r;
 end if;
 if r.id is null then return null;end if;
 return to_jsonb(r)-'bank_ref'-'buyer'-'approved_by';
end $$;
revoke all on function public.bm_request(jsonb,int) from public,anon;
grant execute on function public.bm_request(jsonb,int) to authenticated;

-- Finance only. Match the cleared transfer against the immutable customer reference and amount.
create or replace function binamenu_billing.confirm_transfer(p_id uuid,p_amount numeric,p_bank_ref text)
returns uuid[] language plpgsql security invoker set search_path='' as $$
declare r binamenu_billing.requests; x jsonb; co uuid; o uuid; ids uuid[]:='{}';
begin
 select * into strict r from binamenu_billing.requests where id=p_id and cancelled_at is null for update;
 if p_amount is distinct from r.amount::numeric or coalesce(length(trim(p_bank_ref)),0) not between 4 and 100 then raise exception 'payment mismatch';end if;
 if r.activated_at is not null then
  if r.bank_ref<>upper(trim(p_bank_ref)) then raise exception 'already paid'; end if;
  return r.outlet_ids;
 end if;
 if r.renewal is not null then
  update public.outlets set paid_until=greatest(now(),paid_until)+interval '1 month' where id=r.renewal and plan=r.cart->0->>'plan' and paid_until is not null;
  if not found then raise exception 'check renewal';end if;
  ids:=array[r.renewal];
 else
 insert into public.companies(name) values(r.cart->0->>'name') returning id into co;
 insert into public.memberships(user_id,company_id,role) values(r.buyer,co,'owner');
 for x in select jsonb_array_elements(r.cart) loop
  insert into public.outlets(company_id,name,slug,plan) values(co,trim(x->>'name'),'kedai-'||replace(gen_random_uuid()::text,'-',''),x->>'plan') returning id into o;
  ids:=array_append(ids,o);
  if x->>'plan'<>'lite' then
   insert into public.dining_tables(outlet_id,label,sort_order) select o,i::text,i from generate_series(1,coalesce((x->>'tables')::int,1)) i;
  end if;
 end loop;
 update public.outlets set paid_until=now()+interval '1 month' where id=any(ids);
 end if;
 update binamenu_billing.requests set activated_at=clock_timestamp(),bank_ref=upper(trim(p_bank_ref)),outlet_ids=ids where id=p_id;
 return ids;
end $$;
revoke all on function binamenu_billing.confirm_transfer(uuid,numeric,text) from public,anon,authenticated;
create function public.bm_renew(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare o public.outlets;
begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into strict o from public.outlets where id=p_id and public.is_outlet_owner(id) and paid_until is not null and is_active;
 insert into binamenu_billing.requests(buyer,cart,shipping,amount,renewal)
 values(auth.uid(),jsonb_build_array(jsonb_build_object('name',o.name,'plan',o.plan,'qty',0)),0,case o.plan when 'lite' then 29 when 'smart' then 69 else 99 end,o.id);
end $$;
create function public.bm_cancel(p_id uuid) returns void language sql security definer set search_path='' as $$
 update binamenu_billing.requests set cancelled_at=now() where buyer=auth.uid() and id=p_id and activated_at is null
$$;
create function public.bm_ops(p_id uuid default null,p_amount numeric default null,p_ref text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from binamenu_billing.operators where user_id=auth.uid()) then raise exception 'Access denied';end if;
 if p_id is not null then
  if exists(select from binamenu_billing.requests where id=p_id and buyer=auth.uid()) then raise exception 'Self approval denied';end if;
  perform binamenu_billing.confirm_transfer(p_id,p_amount,p_ref);
  update binamenu_billing.requests set approved_by=auth.uid() where id=p_id and approved_by is null;
 end if;
 return coalesce((select jsonb_agg(to_jsonb(q)) from (select id,cart,shipping,amount,created_at,renewal from binamenu_billing.requests where activated_at is null and cancelled_at is null order by created_at limit 100) q),'[]'::jsonb);
end $$;
revoke all on function public.bm_renew(uuid),public.bm_cancel(uuid),public.bm_ops(uuid,numeric,text) from public,anon;
grant execute on function public.bm_renew(uuid),public.bm_cancel(uuid),public.bm_ops(uuid,numeric,text) to authenticated;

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
-- Enforce expiry for legacy clients during rollout.
create function binamenu_billing.enforce_term() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not public.is_outlet_live(new.outlet_id) then raise exception 'Pesanan ditutup.'; end if;
 return new;
end $$;
create trigger bm_guard_term before insert on public.orders for each row execute function binamenu_billing.enforce_term();
