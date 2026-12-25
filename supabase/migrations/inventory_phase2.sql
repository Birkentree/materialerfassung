create table stock_private.period (
 singleton boolean primary key default true check(singleton),
 closed boolean not null default false, revision bigint not null default 0
);
insert into stock_private.period default values;
create table stock_private.copies(
 id bigint generated always as identity primary key,
 kind text not null, saved_at timestamptz not null default clock_timestamp(),
 actor text not null, payload jsonb not null, backup_day date unique
);
alter table stock_private.period enable row level security;
alter table stock_private.copies enable row level security;
revoke all on stock_private.period,stock_private.copies from public,anon,authenticated;

create function stock_private.snapshot_data() returns jsonb language sql set search_path='' as $$
 select jsonb_build_object(
 'articles',(select jsonb_agg(to_jsonb(c) order by c.id) from stock_private.catalog c),
 'rows',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'data',data,'version',version) order by id),'[]') from stock_private.records),
 'revision',(select revision from stock_private.period))
$$;
revoke all on function stock_private.snapshot_data() from public,anon,authenticated;
insert into stock_private.copies(kind,actor,payload) values ('Ausgangsstand','System',stock_private.snapshot_data());

create or replace function stock_private.inventory_sync(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare change jsonb; k text; d jsonb; uid uuid := auth.uid(); uom text; slot jsonb; total numeric; touched boolean:=false; crew text[]:=stock_private.allowed_installers();
begin
  if uid is null or cardinality(crew)=0 then raise insufficient_privilege; end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>1000 then raise exception 'Invalid batch'; end if;
  if jsonb_array_length(changes)>0 then
    perform 1 from stock_private.period for update;
    if (select closed from stock_private.period) then raise exception 'period_closed'; end if;
  end if;
  for change in select value from jsonb_array_elements(changes) order by (value->>'id' like 'item:%') desc,value->>'id' loop
    k:=change->>'id'; d:=change->'data';
    if k is null or jsonb_typeof(d) is distinct from 'object' or length(d::text)>16384 then raise exception 'Invalid entry'; end if;
    if coalesce(d->>'person','') <> all(crew) then raise insufficient_privilege; end if;
    if k ~ '^(item:N[0-9A-F]{8}|edit:(M[0-9]{3}|N[0-9A-F]{8}))$' then
      if k like 'edit:%' then
        select coalesce((select unit from stock_private.catalog where id=substr(k,6)),
          (select data->>'unit' from stock_private.records where id='item:'||substr(k,6))) into uom;
        if uom is null or uom is distinct from d->>'unit' then raise exception 'unit_locked'; end if;
      end if;
      if d->>'id' is distinct from substr(k,6) or coalesce(d->>'unit','') not in ('Stk','m')
        or coalesce(length(trim(d->>'name')),0) not between 1 and 100
        or coalesce(length(trim(d->>'group')),0) not between 1 and 60
        or jsonb_typeof(d->'name') is distinct from 'string' or jsonb_typeof(d->'group') is distinct from 'string'
        or jsonb_typeof(d->'articleNumber') is distinct from 'string'
        or (k like 'item:%' and change->>'previous' is not null) then raise exception 'Invalid article'; end if;
      if exists(
        select 1 from (
          select c.id,coalesce(e.data->>'name',c.name) nm,coalesce(e.data->>'articleNumber',c.article_number) nr
          from stock_private.catalog c left join stock_private.records e on e.id='edit:'||c.id
          union all
          select substr(o.id,6),coalesce(e.data,o.data)->>'name',coalesce(e.data,o.data)->>'articleNumber'
          from stock_private.records o left join stock_private.records e on e.id='edit:'||substr(o.id,6) where o.id like 'item:%'
        ) existing where existing.id<>substr(k,6) and
        (lower(nm)=lower(d->>'name') or (nr<>'' and lower(nr)=lower(d->>'articleNumber')))
      ) then raise exception 'duplicate_article'; end if;
    elsif k ~ '^(Zentrallager|Fahrzeug):(M[0-9]{3}|N[0-9A-F]{8})$' then
      select coalesce((select unit from stock_private.catalog where id=split_part(k,':',2)),
        (select data->>'unit' from stock_private.records where id='item:'||split_part(k,':',2))) into uom;
      if uom is null or (uom='Stk' and mod((d->>'qty')::numeric,1)<>0)
        or round((d->>'qty')::numeric,3)<>(d->>'qty')::numeric
        or jsonb_typeof(d->'person') is distinct from 'string'
        or jsonb_typeof(d->'qty') is distinct from 'number' or (d->>'qty')::numeric not between 0 and 999999999.999
        or coalesce(length(trim(d->>'person')),0) not between 1 and 60 then raise exception 'Invalid count'; end if;
      if d ? 'bins' then
        if jsonb_typeof(d->'bins')<>'array' or jsonb_array_length(d->'bins') not between 1 and 50 then raise exception 'invalid_bins';end if;
        total:=0;
        for slot in select value from jsonb_array_elements(d->'bins') loop
          if jsonb_typeof(slot->'qty') is distinct from 'number' or (slot->>'qty')::numeric<0
           or jsonb_typeof(slot->'bin') is distinct from 'string' or length(slot->>'bin')>60
           or (jsonb_array_length(d->'bins')>1 and trim(slot->>'bin')='')
           or round((slot->>'qty')::numeric,case when uom='m' then 3 else 0 end)<>(slot->>'qty')::numeric
          then raise exception 'invalid_bins'; end if;
          total:=total+(slot->>'qty')::numeric;
        end loop;
        if total<>(d->>'qty')::numeric or jsonb_array_length(d->'bins')<>(select count(distinct lower(trim(value->>'bin'))) from jsonb_array_elements(d->'bins')) then raise exception 'invalid_bins';end if;
      elsif exists(select 1 from stock_private.records r where r.id=k and r.data ? 'bins') then
        raise exception 'update_required';
      end if;
    else raise exception 'Unknown key'; end if;
    if change->>'previous' is null then
      insert into stock_private.records(id,version,data,author) values(k,(change->>'version')::uuid,d,uid) on conflict do nothing;
    else
      update stock_private.records set version=(change->>'version')::uuid,data=d,author=uid,changed_at=clock_timestamp()
      where id=k and version=(change->>'previous')::uuid;
    end if;
    if found then touched:=true; insert into stock_private.journal select * from stock_private.records where id=k; end if;
  end loop;
  if touched then
    update stock_private.period set revision=revision+1;
    insert into stock_private.copies(kind,actor,payload,backup_day)
    values('Tagessicherung','System',stock_private.snapshot_data(),(now() at time zone 'Europe/Berlin')::date)
    on conflict(backup_day) do update set payload=excluded.payload,saved_at=clock_timestamp();
    delete from stock_private.copies where backup_day < (now() at time zone 'Europe/Berlin')::date-29;
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'data',data,'version',version) order by id),'[]'::jsonb) from stock_private.records);
end $$;

create function stock_private.inventory_phase2(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare crew text[]:=stock_private.allowed_installers(); actor_name text:=args->>'person'; p stock_private.period; result jsonb;
begin
 if auth.uid() is null or cardinality(crew)=0 then raise insufficient_privilege;end if;
 if op='sync' then
   if jsonb_array_length(args->'changes')>0 then perform 1 from stock_private.period for update;
   else perform 1 from stock_private.period for share;end if;
   if (select closed from stock_private.period) then result:=stock_private.inventory_sync('[]');
   else result:=stock_private.inventory_sync(args->'changes');end if;
   select * into p from stock_private.period;
   return jsonb_build_object('rows',result,'closed',p.closed,'revision',p.revision);
 elsif op='history' then
   return (select coalesce(jsonb_agg(to_jsonb(h) order by h.changed_at desc),'[]') from (
    select id,data,changed_at from stock_private.journal where split_part(id,':',2)=args->>'id'
    order by changed_at desc limit 100) h);
 elsif op='list' then
   return (select coalesce(jsonb_agg(to_jsonb(h) order by h.id desc),'[]') from (
     select id,kind,saved_at,actor from stock_private.copies) h);
 elsif op='read' then
   return (select payload from stock_private.copies where id=(args->>'id')::bigint);
 elsif op in ('close','reopen') then
   if coalesce(actor_name,'')<>all(crew) then raise insufficient_privilege;end if;
   select * into p from stock_private.period for update;
   if p.revision is distinct from (args->>'revision')::bigint or p.closed=(op='close') then raise exception 'stale_period';end if;
   if op='close' then
     if exists(
       select 1 from (select id from stock_private.catalog union all select substr(id,6) from stock_private.records where id like 'item:%') m
       cross join (values('Zentrallager'),('Fahrzeug')) v(site)
       where not exists(select 1 from stock_private.records r where r.id=v.site||':'||m.id)
     ) then raise exception 'incomplete_inventory';end if;
     insert into stock_private.copies(kind,actor,payload) values('Abschluss',actor_name,stock_private.snapshot_data());
   end if;
   update stock_private.period set closed=(op='close'),revision=revision+1;
   return jsonb_build_object('closed',op='close');
 end if;
 raise exception 'invalid_operation';
end $$;
revoke all on function stock_private.inventory_phase2(text,jsonb) from public,anon;
grant execute on function stock_private.inventory_phase2(text,jsonb) to authenticated;
create function public.inventory_phase2(op text,args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select stock_private.inventory_phase2(op,args)
$$;
revoke all on function public.inventory_phase2(text,jsonb) from public,anon;
grant execute on function public.inventory_phase2(text,jsonb) to authenticated;
