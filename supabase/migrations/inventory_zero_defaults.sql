create or replace function stock_private.snapshot_data() returns jsonb language sql set search_path='' as $$
 select jsonb_build_object(
 'defaultQty',0,'articles',(select jsonb_agg(to_jsonb(c) order by c.id) from stock_private.catalog c),
 'rows',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'data',data,'version',version) order by id),'[]') from stock_private.records),
 'revision',(select revision from stock_private.period))
$$;
create or replace function stock_private.inventory_phase2(op text, args jsonb)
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
     -- Only a client that previewed the implicit zeros can confirm this close.
     if args->'acceptZeros' is distinct from 'true'::jsonb then raise exception 'confirm_zeros'; end if;
     insert into stock_private.copies(kind,actor,payload) values('Abschluss',actor_name,stock_private.snapshot_data());
   end if;
   update stock_private.period set closed=(op='close'),revision=revision+1;
   return jsonb_build_object('closed',op='close');
 end if;
 raise exception 'invalid_operation';
end $$;
