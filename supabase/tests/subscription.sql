begin;
do $$
declare u uuid:=gen_random_uuid(); r jsonb; ids uuid[]; c uuid; i uuid; ticket jsonb; t text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true);
 if has_function_privilege('authenticated','binamenu_billing.confirm_transfer(uuid,numeric,text)','execute') then raise exception 'unsafe grant';end if;
 set local role authenticated;
 r:=public.bm_request('[{"name":"Test","plan":"pro","qty":25}]',8);
 if (r->>'amount')::int<>607 or public.bm_request()<>r then raise exception 'price';end if;
 reset role;
 begin
 perform binamenu_billing.confirm_transfer((r->>'id')::uuid,1,'TEST');
 raise exception 'underpaid';
 exception when raise_exception then if sqlerrm<>'payment mismatch' then raise;end if;end;
 ids:=binamenu_billing.confirm_transfer((r->>'id')::uuid,607,'TEST');
 if ids<>binamenu_billing.confirm_transfer((r->>'id')::uuid,607,'TEST') or not public.is_outlet_owner(ids[1]) or (select count(*) from public.dining_tables where outlet_id=ids[1])<>25 then raise exception 'activation';end if;
 set local role authenticated;
 insert into public.categories(outlet_id,name) values(ids[1],'Kopi') returning id into c;
 insert into public.menu_items(outlet_id,category_id,name,price) values(ids[1],c,'Latte',7) returning id into i;
 select code into strict t from public.dining_tables where outlet_id=ids[1] and label='25';
 perform set_config('request.jwt.claim.sub','',true);
 set local role anon;
 ticket:=public.place_order(t,jsonb_build_array(jsonb_build_object('item_id',i,'quantity',2,'options','[]'::jsonb)),null,'pelanggan');
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 if not public.is_outlet_staff(ids[1]) or not exists(select from public.orders where id=(ticket->>'id')::uuid and status='baru' and total=14 and outlet_id=ids[1]) then raise exception 'ticket';end if;
 update public.orders set status='siap',done_at=now() where id=(ticket->>'id')::uuid; if not found then raise exception 'crew';end if;
 reset role;
end $$;
rollback;
