create table stock_private.installers (
  login_email text not null check (login_email=lower(btrim(login_email))),
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  primary key(login_email,display_name)
);
alter table stock_private.installers enable row level security;
revoke all on stock_private.installers from public,anon,authenticated;

create function stock_private.allowed_installers() returns text[]
language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(i.display_name order by i.display_name),array[]::text[])
  from auth.users u join stock_private.installers i on i.login_email=lower(u.email)
  where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)
$$;
revoke all on function stock_private.allowed_installers() from public,anon;
grant execute on function stock_private.allowed_installers() to authenticated;
create function public.team_installers() returns text[]
language sql stable security invoker set search_path='' as $$
  select stock_private.allowed_installers()
$$;
revoke all on function public.team_installers() from public,anon;
grant execute on function public.team_installers() to authenticated;
create or replace function stock_private.inventory_sync(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare change jsonb; k text; d jsonb; uid uuid := auth.uid(); uom text; crew text[]:=stock_private.allowed_installers();
begin
  if uid is null or cardinality(crew)=0 then raise insufficient_privilege; end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>1000 then raise exception 'Invalid batch'; end if;
  for change in select value from jsonb_array_elements(changes) order by (value->>'id' like 'item:%') desc,value->>'id' loop
    k:=change->>'id'; d:=change->'data';
    if k is null or jsonb_typeof(d) is distinct from 'object' or length(d::text)>2048 then raise exception 'Invalid entry'; end if;
    if coalesce(d->>'person','') <> all(crew) then raise insufficient_privilege; end if;
    if k ~ '^item:N[0-9A-F]{8}$' then
      if d->>'id' is distinct from substr(k,6) or coalesce(d->>'unit','') not in ('Stk','m')
        or coalesce(length(trim(d->>'name')),0) not between 1 and 100
        or coalesce(length(trim(d->>'group')),0) not between 1 and 60
        or jsonb_typeof(d->'name') is distinct from 'string' or jsonb_typeof(d->'group') is distinct from 'string'
        or jsonb_typeof(d->'articleNumber') is distinct from 'string'
        or change->>'previous' is not null then raise exception 'Invalid article'; end if;
    elsif k ~ '^(Zentrallager|Fahrzeug):(M[0-9]{3}|N[0-9A-F]{8})$' then
      select coalesce((select unit from stock_private.catalog where id=split_part(k,':',2)),
        (select data->>'unit' from stock_private.records where id='item:'||split_part(k,':',2))) into uom;
      if uom is null or (uom='Stk' and mod((d->>'qty')::numeric,1)<>0)
        or round((d->>'qty')::numeric,3)<>(d->>'qty')::numeric
        or jsonb_typeof(d->'person') is distinct from 'string'
        or jsonb_typeof(d->'qty') is distinct from 'number' or (d->>'qty')::numeric not between 0 and 999999999.999
        or coalesce(length(trim(d->>'person')),0) not between 1 and 60 then raise exception 'Invalid count'; end if;
    else raise exception 'Unknown key'; end if;
    if change->>'previous' is null then
      insert into stock_private.records(id,version,data,author) values(k,(change->>'version')::uuid,d,uid) on conflict do nothing;
    else
      update stock_private.records set version=(change->>'version')::uuid,data=d,author=uid,changed_at=clock_timestamp()
      where id=k and version=(change->>'previous')::uuid;
    end if;
    if found then insert into stock_private.journal select * from stock_private.records where id=k; end if;
  end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'data',data,'version',version) order by id),'[]'::jsonb) from stock_private.records);
end $$;
