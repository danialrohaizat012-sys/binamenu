create function public.bm_hq_action(a text,p jsonb,v integer) returns void
language plpgsql security definer set search_path='' set timezone='Asia/Kuala_Lumpur' as $$
declare
 staff binamenu_billing.hq_staff; s binamenu_billing.hq_state; d jsonb; k text; i int; item jsonb;
 target text:=p->>'id'; c text:=p->>'customer'; st text:=coalesce(p->>'status','');
 q int; ref text; detail text; tr text:=trim(p->>'tracking');
begin
 select * into strict s from binamenu_billing.hq_state where singleton for update;
 select * into staff from binamenu_billing.hq_staff where id=auth.uid() and active;
 if not found then raise exception 'Access denied';end if;
 if s.version is distinct from v then raise exception 'stale';end if;
 if p is null or jsonb_typeof(p)<>'object' or length(p::text)>3000 then raise exception 'input';end if;
 d:=s.data;ref:=(v+1)::text;
 if a in ('request','ticketNew','shipNew') and not exists(select from jsonb_array_elements(public.bm_hq_read()->'customers') x where x->>'id'=c) then raise exception 'customer';end if;
 if a='staff' and staff.owner then
 update binamenu_billing.hq_staff set role=p->>'role',active=(p->>'active')::boolean where id=target::uuid and not owner;
 if not found then raise exception 'protected';end if;
 detail:=target||' '||(p->>'role')||' '||(p->>'active');
 elsif a='request' then
 if coalesce(length(trim(p->>'kind')),0) not between 1 and 100 or length(p->>'note')>1000 then raise exception 'invalid';end if;
 d:=jsonb_set(d,'{requests}',jsonb_build_array(jsonb_build_object('id',ref,'customer',c,'kind',p->>'kind','note',coalesce(p->>'note',''),'by',staff.id,'status','Draf'))||(d->'requests'));
 detail:=ref||' '||c;
 elsif (a='review' and staff.role='admin') or (a in ('ship','ticket') and staff.role in ('admin','support')) then
 k:=case a when 'review' then 'requests' when 'ticket' then 'tickets' else 'shipments' end;
 select n-1,x into strict i,item from jsonb_array_elements(d->k) with ordinality as rows(x,n) where x->>'id'=target;
 if a='review' then
 if (item->>'status')<>'Draf' or st not in ('Disemak','Ditolak') then raise exception 'review';end if;
 elsif a='ticket' then
 if st not in ('working','closed','open') then raise exception 'ticket';end if;
 elsif item->>'status'='pending' and st='sent' and length(tr) between 1 and 64 then item:=item||jsonb_build_object('tracking',tr);
 elsif item->>'status'<>'sent' or st<>'delivered' then raise exception 'transition';end if;
 d:=jsonb_set(d,array[k,i::text],item||jsonb_build_object('status',st));detail:=target||' '||st;
 elsif a in ('stock','shipNew','ticketNew') and staff.role in ('admin','support') then
 if a='ticketNew' then
 if coalesce(length(trim(p->>'title')),0) not between 1 and 160 or coalesce(p->>'priority','') not in ('normal','high') then raise exception 'ticket';end if;
 d:=jsonb_set(d,'{tickets}',jsonb_build_array(jsonb_build_object('id','T'||ref,'title',p->>'title','customer',c,'priority',p->>'priority','status','open'))||(d->'tickets'));detail:='T'||ref;
 else
 q:=(p->>'qty')::int;
 if q is null or q not between 1 and 99999 or (a='shipNew' and q>(d->>'stock')::int) then raise exception 'stock';end if;
 if a='shipNew' then
 d:=jsonb_set(d,'{shipments}',jsonb_build_array(jsonb_build_object('id','N'||ref,'qty',q,'customer',c,'status','pending','tracking',''))||(d->'shipments'));q:=-q;
 end if;
 d:=jsonb_set(d,'{stock}',to_jsonb((d->>'stock')::int+q));detail:=ref||' / '||q;
 end if;
 else raise exception 'Access denied';end if;
 d:=jsonb_set(d,'{logs}',jsonb_build_array(jsonb_build_object('id','L'||ref,'actor',staff.id,'date',to_char(clock_timestamp(),'YYYY-MM-DD HH24:MI:SS'),'text',staff.name||' · '||a||' · '||detail))||(d->'logs'));
 update binamenu_billing.hq_state set data=d,version=v+1 where singleton;
end $$;
revoke all on function public.bm_hq_action(text,jsonb,integer) from public,anon;
grant execute on function public.bm_hq_action(text,jsonb,integer) to authenticated;
