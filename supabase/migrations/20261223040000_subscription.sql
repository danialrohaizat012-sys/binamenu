create table binamenu_billing.requests (
 id uuid primary key default gen_random_uuid(),
 buyer uuid not null references auth.users(id),
 cart jsonb not null, shipping int not null, amount int not null,
 created_at timestamptz not null default now(),
 bank_ref text unique, activated_at timestamptz, outlet_ids uuid[]
);
alter table binamenu_billing.requests enable row level security;
revoke all on binamenu_billing.requests from public, anon, authenticated;
create unique index bm_one_pending on binamenu_billing.requests(buyer) where activated_at is null;

create function public.bm_request(p_cart jsonb default null,p_shipping int default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r binamenu_billing.requests; x jsonb; n int; cards int:=0; total int:=0;
begin
 if u is null or not exists(select from auth.users where id=u and email_confirmed_at is not null) then raise exception 'verify email'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select * into r from binamenu_billing.requests where buyer=u order by created_at desc limit 1;
 if p_cart is not null and (r.id is null or r.activated_at is not null) then
  if jsonb_typeof(p_cart)<>'array' or jsonb_array_length(p_cart) not between 1 and 10 or p_shipping not in (0,8,15) or p_shipping is null then raise exception 'invalid cart'; end if;
  for x in select jsonb_array_elements(p_cart) loop
   if jsonb_typeof(x)<>'object' or x-array['name','plan','qty']<>'{}'::jsonb or coalesce(length(trim(x->>'name')),0) not between 1 and 80
    or coalesce(x->>'plan','') not in ('lite','smart','pro') or coalesce(x->>'qty','') !~ '^[0-9]{1,3}$' then raise exception 'invalid outlet'; end if;
   n:=(x->>'qty')::int;
   if n>200 then raise exception 'invalid qty';end if;
   cards:=cards+n;
   total:=total+case x->>'plan' when 'lite' then 29 when 'smart' then 69 else 99 end;
  end loop;
  if cards=0 and p_shipping<>0 then raise exception 'invalid shipping';end if;
  insert into binamenu_billing.requests(buyer,cart,shipping,amount) values(u,p_cart,p_shipping,total+cards*20+p_shipping) returning * into r;
 end if;
 if r.id is null then return null;end if;
 return to_jsonb(r)-'bank_ref'-'buyer';
end $$;
revoke all on function public.bm_request(jsonb,int) from public,anon;
grant execute on function public.bm_request(jsonb,int) to authenticated;

-- Finance only. Match the cleared transfer against the immutable customer reference and amount.
create function binamenu_billing.confirm_transfer(p_id uuid,p_amount numeric,p_bank_ref text)
returns uuid[] language plpgsql security invoker set search_path='' as $$
declare r binamenu_billing.requests; x jsonb; co uuid; o uuid; ids uuid[]:='{}';
begin
 select * into strict r from binamenu_billing.requests where id=p_id for update;
 if p_amount is distinct from r.amount::numeric or coalesce(length(trim(p_bank_ref)),0) not between 4 and 100 then raise exception 'payment mismatch';end if;
 if r.activated_at is not null then
  if r.bank_ref<>upper(trim(p_bank_ref)) then raise exception 'already paid'; end if;
  return r.outlet_ids;
 end if;
 insert into public.companies(name) values(r.cart->0->>'name') returning id into co;
 insert into public.memberships(user_id,company_id,role) values(r.buyer,co,'owner');
 for x in select jsonb_array_elements(r.cart) loop
  insert into public.outlets(company_id,name,slug,plan) values(co,trim(x->>'name'),'kedai-'||replace(gen_random_uuid()::text,'-',''),x->>'plan') returning id into o;
  ids:=array_append(ids,o);
  if x->>'plan'<>'lite' then
   insert into public.dining_tables(outlet_id,label,sort_order) select o,i::text,i from generate_series(1,greatest(1,(x->>'qty')::int)) i;
  end if;
 end loop;
 update binamenu_billing.requests set activated_at=clock_timestamp(),bank_ref=upper(trim(p_bank_ref)),outlet_ids=ids where id=p_id;
 return ids;
end $$;
revoke all on function binamenu_billing.confirm_transfer(uuid,numeric,text) from public,anon,authenticated;
