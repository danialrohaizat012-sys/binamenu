create function public.bm_metrics() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select from binamenu_billing.operators where user_id=auth.uid()) then raise exception 'Access denied';end if;
 return (with paid as (
 select distinct r.buyer,o.id,o.plan,o.paid_until from binamenu_billing.requests r join public.outlets o on o.id=any(r.outlet_ids)
 where r.activated_at is not null and r.renewal is null and o.is_active and o.paid_until>now()
 ) select jsonb_build_object('buyers',count(distinct buyer),'outlets',count(distinct id),'soon',count(distinct id) filter(where paid_until<=now()+interval '7 days'),
 'lite',count(distinct id) filter(where plan='lite'),'smart',count(distinct id) filter(where plan='smart'),'pro',count(distinct id) filter(where plan='pro'),
 'pending',(select count(*) from binamenu_billing.requests where activated_at is null and cancelled_at is null)) from paid);
end $$;
revoke all on function public.bm_metrics() from public,anon;
grant execute on function public.bm_metrics() to authenticated;
