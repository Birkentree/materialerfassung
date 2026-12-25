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
create table stock_private.catalog (
  id text primary key, name text not null unique, unit text not null check(unit in ('Stk','m')),
  category text not null, article_number text, long_name text not null
);
alter table stock_private.catalog enable row level security;
revoke all on all tables in schema stock_private from public,anon,authenticated;
insert into stock_private.catalog(id,name,unit,category,article_number,long_name) values
('M001','Aus/Wechsel-Schalter','Stk','UP-Schalter & Steckdosen','MEG3116-0000','Aus/Wechselschalter'),
('M002','Kreuzschalter','Stk','UP-Schalter & Steckdosen','MEG3117-0000','Kreuzschalter'),
('M003','Taster 1-fach (Schließer)','Stk','UP-Schalter & Steckdosen','MEG3150-0000','Taster-Eins. Schließer'),
('M004','Serien-Schalter','Stk','UP-Schalter & Steckdosen','MEG3115-0000','Serienschalter'),
('M005','Kontrollschalter Aus/Wechsel','Stk','UP-Schalter & Steckdosen','MEG3106-0000','Aus/Wechsel-Kontrollschalter'),
('M006','Kontrollschalter Serie','Stk','UP-Schalter & Steckdosen','MEG3105-0000','Serien-Kontroll- Schalter'),
('M007','Rollladenschalter','Stk','UP-Schalter & Steckdosen','MEG3715-0000','Rollladenschalter'),
('M008','Relais-Einsatz','Stk','UP-Schalter & Steckdosen','MEG5161-0000','Relais-Schalt-Einsatz'),
('M009','ARGUS 180 UP Sensor','Stk','UP-Schalter & Steckdosen','MEG5711-0319','ARGUS 180 UP Sensor- Modul m.Schalter'),
('M010','Schuko UP','Stk','UP-Schalter & Steckdosen','MEG2301-0319','Schukosteckdose'),
('M011','Raumthermostat UP 230 V','Stk','UP-Schalter & Steckdosen','536302','Raumtemp.Regl.-Ein- satz m.Schalter AC 230V'),
('M012','UAE-Dose 1-fach A1','Stk','UP-Schalter & Steckdosen','GMKSRJ45C6A1','UAE Netzwerkdose 1fach'),
('M013','UAE-Dose 1-fach A2','Stk','UP-Schalter & Steckdosen','GMKSRJ45C6A2','UAE Netzwerkdose 1fach'),
('M014','SAT-Dose 3-Loch','Stk','UP-Schalter & Steckdosen','GUT300','SAT-Stichdose 3 Loch'),
('M015','Außensteckdose Aquadesign','Stk','UP-Schalter & Steckdosen','MEG2310-7219','Aquadesign Steckdose Außen'),
('M016','Rahmen 1-fach','Stk','Rahmen & Abdeckungen','478119','Rahmen 1 fach'),
('M017','Rahmen 2-fach','Stk','Rahmen & Abdeckungen','478219','Rahmen 2 fach'),
('M018','Rahmen 3-fach','Stk','Rahmen & Abdeckungen','478319','Rahmen 3 fach'),
('M019','Rahmen 4-fach','Stk','Rahmen & Abdeckungen','478419','Rahmen 4 fach'),
('M020','Rahmen 5-fach','Stk','Rahmen & Abdeckungen','478519','Rahmen 5 fach'),
('M021','Wippe','Stk','Rahmen & Abdeckungen','432119','Wippe'),
('M022','Wippe Serie','Stk','Rahmen & Abdeckungen','432519','Wippe f.Serienschalter'),
('M023','Wippe Kontrollfenster','Stk','Rahmen & Abdeckungen','436019','Wippe m.Kontrollfenster'),
('M024','Doppelwippe Kontrollfenster','Stk','Rahmen & Abdeckungen','MEG3420-0319','Doppelwippe m.Kontrollfenster'),
('M025','Wippe Rollladen','Stk','Rahmen & Abdeckungen','432419','Wippe f.Rollladenschalter/ taster'),
('M026','Zentralplatte Raumthermostat','Stk','Rahmen & Abdeckungen','534819','Zentr.pl.f.RTR-Eins.m.Schalter'),
('M027','Zentralplatte UAE 1-fach','Stk','Rahmen & Abdeckungen','296219','Zentr.pl.f.UAE- Eins.1f'),
('M028','Zentralplatte UAE 2-fach','Stk','Rahmen & Abdeckungen','296119','Zentr.pl.f.UAE- Eins.2f'),
('M029','Zentralplatte Antenne','Stk','Rahmen & Abdeckungen','296719','Zentr.pl.f.Antennen-Steckd.'),
('M030','Blindabdeckung','Stk','Rahmen & Abdeckungen','391619','Blindabdeckung'),
('M031','Zentralplatte Leitungsauslass','Stk','Rahmen & Abdeckungen','296319','Zentr.pl.Leitungsauslass'),
('M032','AP-Gehäuse 1-fach','Stk','Rahmen & Abdeckungen','512119','AP Gehäuse 1fach'),
('M033','AP-Gehäuse 2-fach','Stk','Rahmen & Abdeckungen','512219','AP Gehäuse 2fach'),
('M034','AP-Gehäuse 3-fach','Stk','Rahmen & Abdeckungen','512319','AP Gehäuse 3fach'),
('M035','UP-Schalterdose tief, luftdicht','Stk','UP-Dosen','1555-21','UP-Schalterdose tief (Luftdicht)'),
('M036','UP-Elektronikdose, luftdicht','Stk','UP-Dosen','1068-21','UP-Elektronic Dose (Luftdicht)'),
('M037','HW-Verbindungsdose tief, luftdicht','Stk','UP-Dosen','9264-22','HW-Verbindungsdose tief (Luftdicht)'),
('M038','HW-Elektronikdose, luftdicht','Stk','UP-Dosen','9268-94','HW-Electronic Dose (Luftdicht)'),
('M039','Kupa-Rohr M20','m','AP-Installation','9710220','Kupa-Rohr M20'),
('M040','Kupa-Rohr M25','m','AP-Installation','9710225','Kupa-Rohr M25'),
('M041','Kupa-Rohr M32','m','AP-Installation','9710232','Kupa-Rohr M32'),
('M042','Kupa-Rohr M40','m','AP-Installation','9710040','Kupa-Rohr M40'),
('M043','Aquastar Aus/Wechsel','Stk','AP-Installation','MEG3116-8029','Aus/Wechselschalter (AQUASTAR)'),
('M044','Aquastar Wechsel + Schuko','Stk','AP-Installation','MEG3495-8029','Kombination Wechsel/Steckdose AQUASTAR'),
('M045','Aquastar Schuko','Stk','AP-Installation','MEG2301-8029','Schukosteckdose AQUASTAR'),
('M046','Aquastar Doppel-Schuko','Stk','AP-Installation','MEG2321-8029','Schukodoppelsteckdose AQUASTAR'),
('M047','CEE 16A AP IP44','Stk','AP-Installation','Mennekes 31','AP CEE 16A Wandsteckdose IP44'),
('M048','Abzweigkasten 80×43×36 IP54','Stk','AP-Installation','900433','AP-Abzweigkasten 80x43x36,2 mm IP54'),
('M049','Abzweigkasten 85×85×40 IP54','Stk','AP-Installation','900435','AP-Abzweigkasten 85x85x40 mm IP54'),
('M050','Abzweigkasten 100×100×40 IP54','Stk','AP-Installation','900436','AP-Abzweigkasten 100x100x40 mm IP54'),
('M051','Abox 160 / 16 mm²','Stk','AP-Installation',null,'Abox 160-16²'),
('M052','Abzweigdose 130×85×37 IP54','Stk','AP-Installation','33391601','Abzweigdose leer grau IP54 130x85x37mm'),
('M053','Kleinverteiler AP 2R / 24TE','Stk','AP-Installation','VA24CN','AP Kleinverteiler 2-reihig 24 PLE ohne Tür, bis 63A'),
('M054','Tür für VA24CN','Stk','AP-Installation','VA24T','Stahlblech-Tür 2-reihig für VA24CN'),
('M055','Kleinverteiler AP 3R / 36TE','Stk','AP-Installation','VA36CN','AP Kleinverteiler 3-reihig 36 PLE ohne Tür, bis 63A'),
('M056','Tür für VA36CN','Stk','AP-Installation','VA36T','Stahlblech-Tür 3-reihig für VA36CN'),
('M057','110x60 Kabelkanal','m','AP-Installation',null,'OBO Kabelkanal 110x60'),
('M058','60x40 Kabelkanal','m','AP-Installation',null,'OBO Kabelkanal 60x40'),
('M059','110x60 Kabelkanaldeckel','Stk','AP-Installation',null,'OBO Kabelkanaldeckel 110x60'),
('M060','60x40 Kabelkanaldeckel','Stk','AP-Installation',null,'OBO Kabelkanaldeckel 60x40'),
('M061','NYM-J 3×1,5 mm²','m','Kabel & Leitungen',null,'NYM-J 3x1,5²'),
('M062','NYM-J 5×1,5 mm²','m','Kabel & Leitungen',null,'NYM-J 5x1,5²'),
('M063','NYM-J 7×1,5 mm²','m','Kabel & Leitungen',null,'NYM-J 7x1,5²'),
('M064','NYM-J 3×2,5 mm²','m','Kabel & Leitungen',null,'NYM-J 3x2,5²'),
('M065','NYM-J 5×2,5 mm²','m','Kabel & Leitungen',null,'NYM-J 5x2,5²'),
('M066','NYM-J 5×4 mm²','m','Kabel & Leitungen',null,'NYM-J 5x4²'),
('M067','NYM-J 5×6 mm²','m','Kabel & Leitungen',null,'NYM-J 5x6²'),
('M068','NYM-J 5×10 mm²','m','Kabel & Leitungen',null,'NYM-J 5x10²'),
('M069','NYM-J 5×16 mm²','m','Kabel & Leitungen',null,'NYM-J 5x16²'),
('M070','NYM-J 5×25 mm²','m','Kabel & Leitungen',null,'NYM-J 5x25²'),
('M071','NYM-J 1×6 mm²','m','Kabel & Leitungen',null,'NYM-J 1x6²'),
('M072','NYM-J 1×10 mm²','m','Kabel & Leitungen',null,'NYM-J 1x10²'),
('M073','NYM-J 1×16 mm²','m','Kabel & Leitungen',null,'NYM-J 1x16²'),
('M074','YSLY-JZ 4×0,75 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 4x0,75 qmm'),
('M075','YSLY-JZ 3×1,5 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 3x1,5 qmm'),
('M076','YSLY-JZ 5×1,5 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 5x1,5 qmm'),
('M077','YSLY-JZ 7×1,5 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 7x1,5 qmm'),
('M078','YSLY-JZ 3×2,5 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 3x2,5 qmm'),
('M079','YSLY-JZ 5×2,5 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 5x2,5 qmm'),
('M080','YSLY-JZ 5×6 mm²','m','Kabel & Leitungen',null,'YSLY-JZ 5x6 qmm'),
('M081','NYY-J 3×1,5 mm²','m','Kabel & Leitungen',null,'NYY-J 3x1,5²'),
('M082','NYY-J 5×1,5 mm²','m','Kabel & Leitungen',null,'NYY-J 5x1,5²'),
('M083','NYY-J 3×2,5 mm²','m','Kabel & Leitungen',null,'NYY-J 3x2,5²'),
('M084','NYY-J 5×2,5 mm²','m','Kabel & Leitungen',null,'NYY-J 5x2,5²'),
('M085','J-Y(ST)Y 2×2×0,8 mm','m','Kabel & Leitungen',null,'J-Y(ST)Y 2x2x0,8mm'),
('M086','J-Y(ST)Y 4×2×0,8 mm','m','Kabel & Leitungen',null,'J-Y(ST)Y 4x2x0,8mm'),
('M087','CAT7/7A Datenkabel Simplex','m','Kabel & Leitungen','QTGLANC7A1RSX','LAN CAT.7 / CAT.7A Datenkabel Simplex'),
('M088','CAT7/7A Datenkabel Duplex','m','Kabel & Leitungen','QTGLANC7A1RDX','LAN CAT.7 / CAT.7A Datenkabel Duplex'),
('M089','CAT7 Patchkabel','Stk','Kabel & Leitungen',null,'LAN CAT.7 Patchkabel'),
('M090','Fby-El-F M20 schwarz','m','Kabel & Leitungen','26210020','Fby-El-F 20 Sw Kunststoffrohr'),
('M091','Fby-El-F M25 schwarz','m','Kabel & Leitungen','26210025','Fby-El-F 25 Sw Kunststoffrohr'),
('M092','Fby-El-F M32 schwarz','m','Kabel & Leitungen','26210032','Fby-El-F 32 Sw Kunststoffrohr'),
('M093','Fby-El-F M40 schwarz','m','Kabel & Leitungen','26210040','Fby-El-F 40 Sw Kunststoffrohr'),
('M094','Leerrohr M25 + Zugdraht','m','Kabel & Leitungen','DX20525R','Leerrohr M25 m. Zugdraht dunkelgrau'),
('M095','Schuko-Anschlussleitung 3 m','Stk','Kabel & Leitungen','YCDAX23M','Anschlussleitung Schuko 3m H05VV-F 3G1,5'),
('M096','Hauptschalter','Stk','Schutzgeräte & REG','9981062','Hauptschalter'),
('M097','D02-Lasttrenner 63A 3P','Stk','Schutzgeräte & REG','2CDE103001R1901','Lasttrennschalter D02 63A 3pol'),
('M098','D02-Sicherung 35A','Stk','Schutzgeräte & REG','35NZ02','D02 Sicherung 35A'),
('M099','Überspannungsschutz Typ 2','Stk','Schutzgeräte & REG','952400','Überspannungsschutz Typ 2 für UV'),
('M100','Phasenschiene 3P / 12TE','Stk','Schutzgeräte & REG','EV-S G 3.12.120','Phasenschiene. f.LS 3-phasig 12 Module'),
('M101','Phasenschiene 1 FI + 8 LS','Stk','Schutzgeräte & REG','EV-SG3.11.120','Phasenschiene 120A für 1x FI und 8x, N-Links'),
('M102','FI 40A / 30mA 4P Typ A','Stk','Schutzgeräte & REG','9134901','FI Schutzschalter 40A/30mA Typ A (4 Polig)'),
('M103','FI/LS 16A / 30mA 2P','Stk','Schutzgeräte & REG','9932104','FI LS 16A/30mA (2 Polig)'),
('M104','LS B6 1P','Stk','Schutzgeräte & REG','9916019','LS B6 (1 Polig)'),
('M105','LS B10 1P','Stk','Schutzgeräte & REG','9916021','LS B10 (1 Polig)'),
('M106','LS B16 1P','Stk','Schutzgeräte & REG','9916023','LS B16 (1 Polig)'),
('M107','LS B6 3P','Stk','Schutzgeräte & REG','9916109','LS B6 (3 Polig)'),
('M108','LS B10 3P','Stk','Schutzgeräte & REG','9914111','LS B10 (3 Polig)'),
('M109','LS B16 3P','Stk','Schutzgeräte & REG','9916113','LS B16 (3 Polig)'),
('M110','LS B20 3P','Stk','Schutzgeräte & REG','9916114','LS B20 (3 Polig)'),
('M111','LS B25 3P','Stk','Schutzgeräte & REG','9916115','LS B25 (3 Polig)'),
('M112','LS B32 3P','Stk','Schutzgeräte & REG','9916116','LS B32 (3 Polig)'),
('M113','LS C6 1P','Stk','Schutzgeräte & REG','9916199','LS C6 (1 Polig)'),
('M114','LS C10 1P','Stk','Schutzgeräte & REG','9916201','LS C10 (1 Polig)'),
('M115','LS C16 1P','Stk','Schutzgeräte & REG','9916203','LS C16 (1 Polig)'),
('M116','LS C6 3P','Stk','Schutzgeräte & REG','9916289','LS C6 (3 Polig)'),
('M117','LS C10 3P','Stk','Schutzgeräte & REG','9916291','LS C10 (3 Polig)'),
('M118','LS C16 3P','Stk','Schutzgeräte & REG','9916293','LS C16 (3 Polig)'),
('M119','LS C20 3P','Stk','Schutzgeräte & REG','9916294','LS C20 (3 Polig)'),
('M120','LS C25 3P','Stk','Schutzgeräte & REG','9916295','LS C25 (3 Polig)'),
('M121','LS C32 3P','Stk','Schutzgeräte & REG','9916296','LS C32 (3 Polig)'),
('M122','Klemmstein 5P / 25 mm²','Stk','Schutzgeräte & REG','4920157','Klemmstein 5-pol bis 25mm²'),
('M123','Klemmstein 5P / 35 mm²','Stk','Schutzgeräte & REG','4920158','Klemmstein 5-pol bis 35mm²'),
('M124','Klemmstein 1P / 25 mm² (2×2)','Stk','Schutzgeräte & REG','2080136','Klemmstein 1-pol bis 25mm² (2x2)'),
('M125','Klemmstein 1P / 35 mm² (2×2)','Stk','Schutzgeräte & REG','2080142','Klemmstein 1-pol bis 35mm² (2x2)'),
('M126','Blindstreifen','Stk','Schutzgeräte & REG','S35S','Blindstreifen'),
('M127','DEHN Kombiableiter','Stk','Zählerschrank',null,'Dehn Kombiableiter'),
('M128','DEHN Anschlussleitung','Stk','Zählerschrank',null,'Dehn Anschlussleitung'),
('M129','Hager Bestückungspaket','Stk','Zählerschrank',null,'Hager Bestückungspaket'),
('M130','Hager Patchkabel','Stk','Zählerschrank',null,'Hager Patchkabel'),
('M131','Hager LAN-Buchse','Stk','Zählerschrank',null,'Hager LAN Buchse'),
('M132','BKE Datenschnittstelle','Stk','Zählerschrank',null,'BKE Datenschnittstelle'),
('M133','Hager SLS-Schalter','Stk','Zählerschrank',null,'Hager SLS Schalter'),
('M134','PV-Kabel 6 mm² schwarz','m','PV',null,'PV-Kabel 6 mm² schwarz'),
('M135','MC4-Stecker','Stk','PV',null,'MC4-Stecker'),
('M136','MC4-Kupplung','Stk','PV',null,'MC4-Kupplung'),
('M137','PV-Dachhaken','Stk','PV',null,'Dachhaken'),
('M138','PV-Schiene','Stk','PV',null,'PV Schiene'),
('M139','PV-Endklemme','Stk','PV',null,'Endklemmen'),
('M140','PV-Mittelklemme','Stk','PV',null,'Mittelklemmen'),
('M141','Potentialausgleichsschiene','Stk','Sonstiges',null,'Potentialausgleichsschiene'),
('M142','Lan Stecker Tecget','Stk','Sonstiges',null,'Lan Stecker Tecget');

create function stock_private.inventory_sync(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare change jsonb; k text; d jsonb; uid uuid := auth.uid(); uom text;
begin
  if uid is null or not exists(select 1 from auth.users u where u.id=uid
    and u.raw_app_meta_data->'inventory_member'='true'::jsonb) then
    raise insufficient_privilege;
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>1000 then raise exception 'Invalid batch'; end if;
  for change in select value from jsonb_array_elements(changes) order by (value->>'id' like 'item:%') desc,value->>'id' loop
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
revoke all on function stock_private.inventory_sync(jsonb) from public,anon;
grant usage on schema stock_private to authenticated;
grant execute on function stock_private.inventory_sync(jsonb) to authenticated;
create function public.inventory_sync(changes jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select stock_private.inventory_sync(changes)
$$;
revoke all on function public.inventory_sync(jsonb) from public, anon;
grant execute on function public.inventory_sync(jsonb) to authenticated;
commit;
