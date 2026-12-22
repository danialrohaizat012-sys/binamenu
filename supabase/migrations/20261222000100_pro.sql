alter table public.outlets drop constraint outlets_plan_check,
 add constraint outlets_plan_check check(plan in ('lite','smart','pro')),
 add column pickup boolean not null default false,
 add column delivery boolean not null default false,
 add column reservations boolean not null default false,
 add column trial_days integer check(trial_days between 1 and 365),
 add column trial_start timestamptz,
 add constraint trial_dates check(trial_start is null or trial_days is not null);
grant update(pickup,delivery,reservations) on public.outlets to authenticated;

-- Contact data stays off public menus and the orders realtime stream.
create table public.web_details(
 order_id uuid primary key references public.orders on delete cascade,
 kind text not null check(kind in ('pickup','delivery','reservation')),
 customer text not null check(length(customer) between 1 and 80),
 phone text not null check(phone ~ '^[0-9]{8,15}$'),
 address text check(length(address) between 5 and 350),
 scheduled timestamptz, guests int check(guests between 1 and 100),
 token uuid not null unique default gen_random_uuid()
);
alter table public.web_details enable row level security;
revoke all on public.web_details from public,anon,authenticated;
grant select(order_id,kind,customer,phone,address,scheduled,guests) on public.web_details to authenticated;
create policy web_staff on public.web_details for select to authenticated
 using(exists(select 1 from public.orders o where o.id=order_id and public.is_outlet_staff(o.outlet_id)));

create function public.web_status(p_token uuid) returns text language sql stable security definer
 set search_path = '' as $$
 select o.status from public.orders o join public.web_details w on w.order_id=o.id where w.token=p_token
$$;
revoke all on function public.web_status(uuid) from public;
grant execute on function public.web_status(uuid) to anon,authenticated;

create or replace function public.place_order(
  p_code text, p_items jsonb, p_note text default null, p_source text default 'pelanggan'
)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public
as $$
declare
  t public.dining_tables;
  o public.outlets;
  v_order public.orders;
  v_total numeric(10,2) := 0;
  it jsonb;
  mi public.menu_items;
  grp jsonb;
  sel jsonb;
  chosen jsonb;
  ch jsonb;
  v_qty int;
  v_unit numeric(10,2);
  v_count int;
begin
  select * into t from public.dining_tables where code = upper(trim(p_code)) and is_active for update;
  if not found then raise exception 'Meja tidak dijumpai. Sila imbas semula kad di meja.'; end if;
  select * into o from public.outlets where id = t.outlet_id and is_active;
  if not found then raise exception 'Meja tidak dijumpai. Sila imbas semula kad di meja.'; end if;
  if o.trial_start is not null and now() >= o.trial_start + o.trial_days * interval '24 hours' then raise exception 'Tempoh percubaan tamat.'; end if;
  if o.plan not in ('smart','pro') then raise exception 'Pesanan dari meja belum dibuka untuk kedai ini.'; end if;

  if p_source = 'pelayan' then
    if not public.is_outlet_staff(o.id) then raise exception 'Hanya kru kedai ini boleh hantar pesanan sebagai pelayan.'; end if;
  elsif p_source = 'pelanggan' then
    -- Elak spam: maksimum 3 pesanan pelanggan setiap meja dalam 2 minit
    select count(*) into v_count from public.orders
      where table_id = t.id and source = 'pelanggan' and created_at > now() - interval '2 minutes';
    if v_count >= 3 then raise exception 'Terlalu banyak pesanan dari meja ini. Sila tunggu sebentar.'; end if;
  else
    raise exception 'Sumber pesanan tidak sah.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pesanan kosong.'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Terlalu banyak item dalam satu pesanan.'; end if;
  if length(coalesce(p_note, '')) > 200 then raise exception 'Catatan terlalu panjang.'; end if;

  insert into public.orders (outlet_id, table_id, table_label, source, note, created_by)
  values (o.id, t.id, t.label, p_source, nullif(trim(p_note), ''), auth.uid())
  returning * into v_order;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into mi from public.menu_items where id = (it->>'item_id')::uuid and outlet_id = o.id;
    if not found then raise exception 'Item tidak dijumpai.'; end if;
    if not mi.is_available then raise exception '% sudah habis.', mi.name; end if;

    v_qty := coalesce((it->>'quantity')::int, 0);
    if v_qty < 1 or v_qty > 20 then raise exception 'Kuantiti % tidak sah.', mi.name; end if;
    if length(coalesce(it->>'note', '')) > 140 then raise exception 'Catatan % terlalu panjang.', mi.name; end if;

    sel := coalesce(it->'options', '[]'::jsonb);
    if jsonb_typeof(sel) <> 'array' then raise exception 'Pilihan % tidak sah.', mi.name; end if;
    if exists (
      select 1 from jsonb_array_elements(sel) s
      where not exists (select 1 from jsonb_array_elements(mi.options) g where g->>'name' = s->>'group')
    ) then raise exception 'Pilihan % tidak sah.', mi.name; end if;

    v_unit := mi.price;
    chosen := '[]'::jsonb;
    for grp in select * from jsonb_array_elements(mi.options) loop
      select count(*) into v_count from jsonb_array_elements(sel) s where s->>'group' = grp->>'name';
      if coalesce((grp->>'required')::boolean, false) and v_count = 0 then
        raise exception 'Sila pilih % untuk %.', grp->>'name', mi.name;
      end if;
      if not coalesce((grp->>'multi')::boolean, false) and v_count > 1 then
        raise exception 'Pilih satu sahaja % untuk %.', grp->>'name', mi.name;
      end if;
      for ch in
        select c from jsonb_array_elements(sel) s
          join lateral jsonb_array_elements(grp->'choices') c on c->>'name' = s->>'choice'
        where s->>'group' = grp->>'name'
      loop
        v_unit := v_unit + coalesce((ch->>'price')::numeric, 0);
        chosen := chosen || jsonb_build_object('group', grp->>'name', 'choice', ch->>'name', 'price', coalesce((ch->>'price')::numeric, 0));
      end loop;
    end loop;
    if jsonb_array_length(chosen) <> jsonb_array_length(sel) then raise exception 'Pilihan % tidak sah.', mi.name; end if;

    insert into public.order_items (order_id, outlet_id, item_id, name, unit_price, quantity, options, note, line_total)
    values (v_order.id, o.id, mi.id, mi.name, v_unit, v_qty, chosen, nullif(trim(it->>'note'), ''), v_unit * v_qty);
    v_total := v_total + v_unit * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order.id;
  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'total', v_total, 'table', t.label);
end;
$$;

create function public.web_order(p_slug text,p_items jsonb,p_note text,p_info jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  o public.outlets;
  k text:=p_info->>'kind';
  tel text:=regexp_replace(p_info->>'phone','[^0-9]','','g');
  slot timestamptz:=nullif(p_info->>'scheduled','')::timestamp at time zone 'Asia/Kuala_Lumpur';
  n int:=case when k='reservation' then (p_info->>'guests')::int end;
  addr text:=case when k='delivery' then trim(p_info->>'address') end;
  receipt uuid;
  v_order public.orders;
  v_total numeric(10,2) := 0;
  it jsonb;
  mi public.menu_items;
  grp jsonb;
  sel jsonb;
  chosen jsonb;
  ch jsonb;
  v_qty int;
  v_unit numeric(10,2);
  v_count int;

begin
  select * into o from public.outlets where slug=p_slug and is_active and plan='pro' for update;
  if not found or not (case k when 'pickup' then o.pickup when 'delivery' then o.delivery when 'reservation' then o.reservations else false end)
    then raise exception 'Perkhidmatan tidak dibuka.'; end if;
  if o.trial_start is not null and now() >= o.trial_start + o.trial_days * interval '24 hours' then raise exception 'Tempoh percubaan tamat.'; end if;
  if (k='reservation' and (slot is null or n is null)) or (k='delivery' and addr is null)
    or (slot is not null and (not isfinite(slot) or slot<=now() or slot>now()+interval '60 days'))
    then raise exception 'Semak masa, alamat atau bilangan tetamu.'; end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>30
    or (k<>'reservation' and jsonb_array_length(p_items)=0) or length(p_note)>200
    then raise exception 'Semak pesanan.'; end if;
  if (select count(*) from public.orders r join public.web_details d on d.order_id=r.id
    where r.outlet_id=o.id and d.phone=tel and r.created_at>now()-interval '2 minutes')>=3
    then raise exception 'Cuba sebentar lagi.'; end if;
  insert into public.orders(outlet_id,table_label,source,note)
    values(o.id,case k when 'pickup' then 'Ambil sendiri' when 'delivery' then 'Penghantaran' else 'Tempahan' end,'pelanggan',nullif(trim(p_note),''))
    returning * into v_order;
  insert into public.web_details(order_id,kind,customer,phone,address,scheduled,guests)
    values(v_order.id,k,trim(p_info->>'customer'),tel,addr,slot,n) returning token into receipt;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into mi from public.menu_items where id = (it->>'item_id')::uuid and outlet_id = o.id;
    if not found then raise exception 'Item tidak dijumpai.'; end if;
    if not mi.is_available then raise exception '% sudah habis.', mi.name; end if;

    v_qty := coalesce((it->>'quantity')::int, 0);
    if v_qty < 1 or v_qty > 20 then raise exception 'Kuantiti % tidak sah.', mi.name; end if;
    if length(coalesce(it->>'note', '')) > 140 then raise exception 'Catatan % terlalu panjang.', mi.name; end if;

    sel := coalesce(it->'options', '[]'::jsonb);
    if jsonb_typeof(sel) <> 'array' then raise exception 'Pilihan % tidak sah.', mi.name; end if;
    if exists (
      select 1 from jsonb_array_elements(sel) s
      where not exists (select 1 from jsonb_array_elements(mi.options) g where g->>'name' = s->>'group')
    ) then raise exception 'Pilihan % tidak sah.', mi.name; end if;

    v_unit := mi.price;
    chosen := '[]'::jsonb;
    for grp in select * from jsonb_array_elements(mi.options) loop
      select count(*) into v_count from jsonb_array_elements(sel) s where s->>'group' = grp->>'name';
      if coalesce((grp->>'required')::boolean, false) and v_count = 0 then
        raise exception 'Sila pilih % untuk %.', grp->>'name', mi.name;
      end if;
      if not coalesce((grp->>'multi')::boolean, false) and v_count > 1 then
        raise exception 'Pilih satu sahaja % untuk %.', grp->>'name', mi.name;
      end if;
      for ch in
        select c from jsonb_array_elements(sel) s
          join lateral jsonb_array_elements(grp->'choices') c on c->>'name' = s->>'choice'
        where s->>'group' = grp->>'name'
      loop
        v_unit := v_unit + coalesce((ch->>'price')::numeric, 0);
        chosen := chosen || jsonb_build_object('group', grp->>'name', 'choice', ch->>'name', 'price', coalesce((ch->>'price')::numeric, 0));
      end loop;
    end loop;
    if jsonb_array_length(chosen) <> jsonb_array_length(sel) then raise exception 'Pilihan % tidak sah.', mi.name; end if;

    insert into public.order_items (order_id, outlet_id, item_id, name, unit_price, quantity, options, note, line_total)
    values (v_order.id, o.id, mi.id, mi.name, v_unit, v_qty, chosen, nullif(trim(it->>'note'), ''), v_unit * v_qty);
    v_total := v_total + v_unit * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order.id;

  return jsonb_build_object('id',receipt,'number',v_order.number,'total',v_total);
end;
$$;
revoke all on function public.web_order(text,jsonb,text,jsonb) from public;
grant execute on function public.web_order(text,jsonb,text,jsonb) to anon,authenticated;
