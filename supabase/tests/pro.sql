begin;
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','binamenu-test-a@example.invalid'),('10000000-0000-4000-8000-000000000002','binamenu-test-b@example.invalid');
insert into public.companies(id,name) values ('20000000-0000-4000-8000-000000000001','QA Company A'),('20000000-0000-4000-8000-000000000002','QA Company B');
insert into public.outlets(id,company_id,slug,name,plan,is_active) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','qa-test-a','QA A','smart',true),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','qa-test-b','QA B','lite',false);
insert into public.memberships(user_id,company_id,role) values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','owner'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','owner');
insert into public.categories(id,outlet_id,name) values ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','QA A'),('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','QA B');
insert into public.menu_items(id,outlet_id,category_id,name,price) values ('50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Test A',10);
insert into public.dining_tables(outlet_id,label,code) values ('30000000-0000-4000-8000-000000000001','1','QA123');
update public.outlets set plan='pro',pickup=true,delivery=true,reservations=true where slug='qa-test-a';
set local role anon;
do $$ declare
 lines jsonb:='[{"item_id":"50000000-0000-4000-8000-000000000001","quantity":2,"price":1}]';
 info jsonb:='{"customer":"QA","phone":"000000000","kind":"pickup"}';
 response jsonb;
begin
 if has_any_column_privilege('anon','public.web_details','SELECT') then raise exception 'Contact privacy';end if;
 if (public.place_order('QA123',lines)->>'total')::numeric<>20 then raise exception 'Dine-in';end if;
 response:=public.web_order('qa-test-a',lines,null,info);
 if (response->>'total')::numeric<>20 or public.web_status((response->>'id')::uuid) is distinct from 'baru' then raise exception 'Pickup';end if;
 perform public.web_order('qa-test-a',lines,null,info||'{"kind":"delivery","address":"Test address"}');
 perform public.web_order('qa-test-a','[]',null,info||jsonb_build_object('kind','reservation','guests',2,'scheduled',(now() at time zone 'Asia/Kuala_Lumpur')+interval '1 day'));
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin if (select count(phone) from public.web_details)<>3 then raise exception 'Owner';end if;end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin if exists(select phone from public.web_details) then raise exception 'Other outlet';end if;end $$;
reset role;
update public.outlets set trial_days=30,trial_start=now()-interval '31 days' where slug='qa-test-a';
do $$ begin
 begin perform public.place_order('QA123','[]'); raise exception 'Expiry missing';
 exception when others then if sqlerrm <> 'Tempoh percubaan tamat.' then raise;end if;end;
end $$;
select 'PRO PASS' result;
rollback;
