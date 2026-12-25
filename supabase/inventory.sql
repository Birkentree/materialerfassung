begin;
create schema if not exists stock_private;
revoke all on schema stock_private from public, anon, authenticated;
create table stock_private.records (
  id text primary key,
  version uuid not null,
  data jsonb not null,
  author uuid not null,
  changed_at timestamptz not null default now()
);
alter table stock_private.records enable row level security;
create table stock_private.journal (like stock_private.records including defaults);
alter table stock_private.journal enable row level security;
create function public.inventory_sync(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare change jsonb; k text; d jsonb; uid uuid := auth.uid();
begin
  if uid is null or not exists(select 1 from auth.users u where u.id=uid
    and u.raw_app_meta_data->'inventory_member'='true'::jsonb) then
    raise insufficient_privilege;
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>1000 then raise exception 'Invalid batch'; end if;
  for change in select value from jsonb_array_elements(changes) order by value->>'id' loop
    k:=change->>'id'; d:=change->'data';
    if k is null or jsonb_typeof(d) is distinct from 'object' or length(d::text)>2048 then raise exception 'Invalid entry'; end if;
    if k ~ '^item:N[0-9A-F]{8}$' then
      if d->>'id' is distinct from substr(k,6) or coalesce(d->>'unit','') not in ('Stk','m')
        or coalesce(length(trim(d->>'name')),0) not between 1 and 100
        or coalesce(length(trim(d->>'group')),0) not between 1 and 60
        or jsonb_typeof(d->'name') is distinct from 'string' or jsonb_typeof(d->'group') is distinct from 'string'
        or jsonb_typeof(d->'articleNumber') is distinct from 'string'
        or change->>'previous' is not null then raise exception 'Invalid article'; end if;
    elsif k ~ '^(Zentrallager|Fahrzeug):(M[0-9]{3}|N[0-9A-F]{8})$' then
      if jsonb_typeof(d->'qty') is distinct from 'number' or (d->>'qty')::numeric not between 0 and 999999999.999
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
revoke all on function public.inventory_sync(jsonb) from public, anon;
grant execute on function public.inventory_sync(jsonb) to authenticated;
commit;