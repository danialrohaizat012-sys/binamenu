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
set local role anon;
do $$ begin
if (select count(*) from public.outlets where slug like 'qa-test-%') <> 1 then raise exception 'Public active outlet visibility failed'; end if;
if (select count(*) from public.categories where name like 'QA %') <> 1 then raise exception 'Public inactive category visible'; end if;
if has_function_privilege('anon','public.create_outlet(text,text,text,text,text,integer)','EXECUTE') then raise exception 'Anonymous provisioning allowed'; end if;
if has_table_privilege('anon','public.orders','SELECT') then raise exception 'Anonymous order read granted'; end if;
if (public.place_order('QA123','[{"item_id":"50000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb)->>'total')::numeric <> 20 then raise exception 'Order pricing failed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ declare n int; begin
if (select count(*) from public.my_outlets())<>1 then raise exception 'Membership isolation failed'; end if;
if (select count(*) from public.companies where name like 'QA Company %')<>1 then raise exception 'Company isolation failed'; end if;
update public.menu_items set price=12,outlet_id='30000000-0000-4000-8000-000000000001' where id='50000000-0000-4000-8000-000000000001';
get diagnostics n=row_count; if n<>1 then raise exception 'Owner own item update failed'; end if;
update public.categories set name='Forbidden' where id='40000000-0000-4000-8000-000000000002';
get diagnostics n=row_count; if n<>0 then raise exception 'Cross outlet edit allowed'; end if;
if has_column_privilege('authenticated','public.outlets','plan','UPDATE') then raise exception 'Owner can change billing plan'; end if;
if (select count(*) from public.orders where outlet_id='30000000-0000-4000-8000-000000000001')<>1 then raise exception 'Owner order read failed'; end if;
end $$;
reset role;
rollback;
select 'PASS: public menu visibility, private orders, cross-outlet RLS, owner edits, order pricing, provisioning and plan permissions. QA data rolled back.' as result;