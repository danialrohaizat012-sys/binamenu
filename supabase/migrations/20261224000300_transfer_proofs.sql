create table binamenu_billing.transfer_proofs (
 request_id uuid primary key references binamenu_billing.requests(id) on delete cascade,
 image bytea not null check(octet_length(image) between 32 and 750000),
 submitted_at timestamptz not null default now()
);
alter table binamenu_billing.transfer_proofs enable row level security;
revoke all on binamenu_billing.transfer_proofs from public,anon,authenticated;

create function public.bm_upload_proof(p_id uuid,p_jpeg text) returns void
language plpgsql security definer set search_path='' as $$
declare raw bytea;
begin
 perform 1 from binamenu_billing.requests where id=p_id and buyer=auth.uid()
 and activated_at is null and cancelled_at is null for update;
 if not found then raise exception 'unavailable';end if;
 if p_jpeg is null or length(p_jpeg)>1000000 then raise exception 'size';end if;
 raw:=decode(p_jpeg,'base64');
 if substring(raw from 1 for 3)<>decode('ffd8ff','hex') or substring(raw from octet_length(raw)-1)<>decode('ffd9','hex') then raise exception 'format';end if;
 insert into binamenu_billing.transfer_proofs(request_id,image) values(p_id,raw)
 on conflict(request_id) do update set image=excluded.image,submitted_at=clock_timestamp();
end $$;

create function public.bm_proofs(p_ids uuid[]) returns table(request_id uuid,submitted_at timestamptz)
language sql stable security definer set search_path='' as $$
 select p.request_id,p.submitted_at from binamenu_billing.transfer_proofs p join binamenu_billing.requests r on r.id=p.request_id
 where r.id=any(p_ids) and r.cancelled_at is null and (r.buyer=auth.uid() or exists(select from binamenu_billing.operators where user_id=auth.uid()))
$$;
create function public.bm_proof(p_id uuid) returns text
language sql stable security definer set search_path='' as $$
 select encode(p.image,'base64') from binamenu_billing.transfer_proofs p join public.bm_proofs(array[p_id]) a using(request_id)
$$;
revoke all on function public.bm_proof(uuid),public.bm_proofs(uuid[]),public.bm_upload_proof(uuid,text) from public,anon;
grant execute on function public.bm_proof(uuid),public.bm_proofs(uuid[]),public.bm_upload_proof(uuid,text) to authenticated;

create or replace function public.bm_cancel(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from binamenu_billing.requests where buyer=auth.uid() and id=p_id and activated_at is null and cancelled_at is null for update;
 if not found or exists(select from binamenu_billing.transfer_proofs where request_id=p_id) then raise exception 'unavailable';end if;
 update binamenu_billing.requests set cancelled_at=now() where id=p_id;
end $$;
