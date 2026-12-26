(() => {
'use strict';
const $=id=>document.getElementById(id), cfg=window.teamConfig;
const base=window.MATERIALS.filter(m=>m.id!=='custom'), custom=window.MATERIALS.at(-1);
const sites=['Zentrallager','Fahrzeug'], local=!cfg.url;
let site=sites[0], items=[], session=JSON.parse(sessionStorage.getItem('stockSession')||'null');
let operator='',started=false;
let state,cacheKey,status='',busy=false,editing,original;
const current=k=>state.pending[k]||state.rows[k];
const key=(id,place=site)=>place+':'+id;
let slots=[],amending=false,ready=false,finalizing=false;
function node(tag,text,cls){
  const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
const fmt=q=>q==null?'—':Number(q).toLocaleString('de-DE',{maximumFractionDigits:3});
const date=t=>new Date(t).toLocaleString('de-DE');
const bins=d=>d?.bins||[{bin:d?.bin||'',qty:d?.qty}];
const places=d=>d?bins(d).map(x=>(x.bin||'Ohne Fach')+' × '+fmt(x.qty)).join(' / '):'0 (Standardwert)';
const total=(a,b)=>Math.round(((a?.qty??0)+(b?.qty??0))*1000)/1000;
const api=(op,args={})=>request('/rest/v1/rpc/inventory_phase2',{op,args});
function merged(source,rows){
 const extra=Object.entries(rows).filter(([k])=>k.startsWith('item:')).map(([,v])=>v.data);
 return [...source,...extra].map(m=>rows['edit:'+m.id]?.data||m);
}
// Count only explicit stock. An absent row never creates a fictitious journal entry.
const qtyAt=(m,p,lookup=current)=>lookup(key(m.id,p))?.data?.qty??0;
const stocked=(m,lookup=current)=>sites.some(p=>qtyAt(m,p,lookup)>0);
const visible=(m,lookup=current)=>m.active!==false||stocked(m,lookup);
const groupOrder=new Intl.Collator('de',{numeric:true,sensitivity:'base'});
const foldState=new Map();
const groupName=s=>s.trim().replace(/\s+/g,' ');
function canonicalGroup(s){
 const name=groupName(s);
 return items.find(m=>groupName(m.group).toLocaleLowerCase('de-DE')===name.toLocaleLowerCase('de-DE'))?.group||name;
}
function groupList(target,pairs,autoOpen){
 const root=$(target),control=$(target==='rows'?'foldRows':'foldBalances');
 const context=target==='rows'?site:'Bestand';
 const grouped=new Map();
 for(const [m,row] of pairs){
  if(!grouped.has(m.group))grouped.set(m.group,[]);
  grouped.get(m.group).push([m,row]);
 }
 const all=[];
 function label(){control.textContent=all.every(x=>x.open)?'Alle zuklappen':'Alle aufklappen'}
 for(const group of [...grouped.keys()].sort(groupOrder.compare)){
  const lines=grouped.get(group),box=node('details',undefined,'groupBox');
  const summary=node('summary'),id=context+'|'+group;
  const n=lines.filter(([m])=>target==='rows'?qtyAt(m,site)>0:stocked(m)).length;
  summary.append(node('span',group),node('small',n+' / '+lines.length+' auf Lager'));
  box.append(summary,...lines.map(x=>x[1]));box.open=autoOpen||foldState.get(id)===true;
  box.ontoggle=()=>{
   if(!box.isConnected)return;
   if(!autoOpen)foldState.set(id,box.open);
   label();
  };
  all.push(box);
 }
 root.replaceChildren(...all);control.hidden=!all.length;label();
 control.onclick=()=>{const open=!all.every(x=>x.open);for(const box of all)box.open=open;label()};
 if(!all.length)root.textContent='Keine Treffer. Prüfe Suche und Filter.';
}
function toggleArticle(m){
 if(!m||state.closed)return;
 const fresh=items.find(a=>a.id===m.id);
 if(!fresh||JSON.stringify(m)!==JSON.stringify(fresh))return alert('Artikel wurde geändert. Bitte erneut öffnen.');
 const retiring=m.active!==false;
 if(state.pending['item:'+m.id]||state.pending['edit:'+m.id])return alert('Bitte erst die Artikeländerung synchronisieren.');
 const info=stocked(m)?'Der Restbestand bleibt bis zum Verbrauch sichtbar.':'Der Artikel verschwindet aus Inventur und Bestand.';
 if(!confirm(retiring?m.name+' ausmustern? '+info+' Die Auftragsauswahl blendet ihn aus. Die Historie bleibt erhalten.':m.name+' wieder in die Auswahl aufnehmen?'))return;
 try{
  save('edit:'+m.id,{...m,active:!retiring,reason:retiring?'Ausgemustert':'Wieder aufgenommen',time:new Date().toISOString()},true);
  if($('panel').open)$('panel').close();
 }catch(e){alert(e.message)}
}
$('retire').onclick=()=>toggleArticle(editing);
$('retired').onclick=()=>{
 const el=panel('Ausgemusterte Artikel');
 const list=items.filter(m=>m.active===false);
 el.append(node('p',list.length?'Restbestände bleiben bis zum Verbrauch sichtbar. Tippe auf einen Artikel für Verlauf und Wiederaufnahme.':'Keine ausgemusterten Artikel.'));
 for(const m of list)el.append(action(m.name+' · '+m.group+' · '+m.id,()=>details(m)));
};
function getSlots(){
 const seen=new Set();
 return slots.map(({field,amount})=>{
   const bin=field.value.trim(),raw=amount.value.trim(),qty=Number(raw.replace(',','.'));
   if(!/^\d{1,9}([,.]\d{1,3})?$/.test(raw)||(editing.unit==='Stk'&&!Number.isInteger(qty)))throw Error('Alle Mengen eintragen. Stück nur ganzzahlig, Meter mit bis zu drei Nachkommastellen.');
   if(slots.length>1&&!bin)throw Error('Bitte jeden Lagerplatz benennen.');
   if(seen.has(bin.toLowerCase()))throw Error('Lagerplatz doppelt. Mengen desselben Fachs bitte addieren.');
   seen.add(bin.toLowerCase());return {bin,qty};
 });
}
const amountOf=list=>list.reduce((n,x)=>n+Math.round(x.qty*1000),0)/1000;
function sumSlots(){
 try{$('sum').textContent=fmt(amountOf(getSlots()))+' '+editing.unit}catch{$('sum').textContent='Mengen prüfen'}
}
function addSlot(data={}){
 const row=node('div',undefined,'slot'),field=node('input'),amount=node('input'),remove=node('button','×','link');
 const obj={field,amount,remove};slots.push(obj);
 field.value=data.bin||'';field.placeholder='z. B. A-01';field.maxLength=60;
 amount.value=data.qty==null?'0':String(data.qty).replace('.',',');amount.inputMode='decimal';amount.onfocus=()=>amount.select();amount.placeholder='Menge';
 for(const [label,input] of [['Lagerplatz',field],['Menge ('+editing.unit+')',amount]]){
   const l=node('label',label);l.append(input);row.append(l);input.oninput=sumSlots;
 }
 remove.type='button';remove.setAttribute('aria-label','Lagerplatz entfernen');
 remove.onclick=()=>{if(slots.length<2)return;slots=slots.filter(x=>x!==obj);row.remove();slots[0].remove.disabled=slots.length===1;sumSlots()};
 row.append(remove);$('locations').append(row);slots[0].remove.disabled=slots.length===1;sumSlots();
}
$('plusBin').onclick=()=>{if(slots.length>=50)return;addSlot();slots.at(-1).field.focus()};
function amend(m){
 if(state.closed)return;
 open(null);amending=true;editing=m;original=current('edit:'+m.id);
 $('editTitle').textContent='Artikel bearbeiten';$('commit').textContent='Änderungen speichern';
 $('itemName').value=m.name;$('number').value=m.articleNumber||'';$('longText').value=m.longName||m.name;
 $('groupName').value=m.group;$('unit').value=m.unit;$('unit').disabled=true;
}
$('change').onclick=()=>{const m=editing;$('editor').close();amend(m)};
function panel(title){
 $('panelTitle').textContent=title;
 $('panelBody').replaceChildren();if(!$('panel').open)$('panel').showModal();return $('panelBody')
}
$('dismiss').onclick=()=>$('panel').close();
function action(label,fn){
 const b=node('button',label,'row');b.type='button';b.onclick=fn;return b
}
async function details(m){
 const el=panel(m.name);
 el.append(node('p',[m.id,m.articleNumber,m.group].filter(Boolean).join(' · ')));
 for(const p of sites){
  const d=current(key(m.id,p))?.data;
  const b=action(p+' · '+(fmt(d?.qty??0)+' '+m.unit),()=>{
   $('panel').close();site=p;render();open(m)
  });
  b.disabled=!!state.closed||!visible(m);el.append(b,node('p',places(d)));
 }
 if(!state.closed){
  if(m.active!==false)el.append(action('Artikel bearbeiten',()=>{$('panel').close();amend(m)}));
  const toggle=action(m.active===false?'Wieder aufnehmen':'Ausmustern',()=>toggleArticle(m));
  toggle.className+=' retireAction';el.append(toggle);
 }
 el.append(node('h3','Verlauf im Team'));
 const list=node('div','Lädt …');el.append(list);
 try{
  const log=await api('history',{id:m.id});
  list.replaceChildren();
  if(!log.length)list.textContent='Noch keine Änderungen im Team gespeichert.';
  for(const entry of log){
    const d=entry.data,block=node('div',undefined,'record');
    const line=d.name?[d.name,d.group,d.articleNumber,d.longName].filter(Boolean).join(' · '):entry.id.split(':')[0]+' · '+fmt(d.qty)+' '+m.unit;
    block.append(node('strong',line),node('p',date(entry.changed_at)+' · '+d.person));
    if(!d.name)block.append(node('p',places(d)));
    if(d.reason)block.append(node('p','Grund: '+d.reason));
    list.append(block);
  }
  if(log.length===100)list.append(node('small','Die letzten 100 Änderungen werden angezeigt.'));
 }catch{list.textContent='Verlauf online nach Anmeldung verfügbar.'}
}
$('history').onclick=()=>{$('editor').close();details(editing)};
function phaseStatus(){
 if(!state||(!local&&!operator))return;
 const listed=items.filter(m=>visible(m)),n=listed.filter(m=>stocked(m)).length;
 $('retired').textContent='Ausgemustert ('+items.filter(m=>m.active===false).length+')';
 const pending=Object.keys(state.pending).length;
 $('complete').textContent=n+' von '+listed.length+' auf Lager';
 $('stateLabel').textContent=state.closed?'Abgeschlossen':'Laufend';
 $('coverage').textContent=sites.map(p=>p+': '+listed.filter(m=>qtyAt(m,p)>0).length+' Artikel').join(' · ');
 $('finish').textContent=state.closed?'Für Korrekturen öffnen':'Inventur abschließen';
 $('finish').disabled=finalizing||!ready||!navigator.onLine||(!state.closed&&!!pending);
 $('hint').textContent=pending?pending+' lokale Änderungen ausstehend. '+(state.closed?'Für den Abgleich wieder öffnen.':'Vor dem Abschluss synchronisieren.'):!ready?'Aktuellen Teamstand online laden.':state.closed?'Der Abschluss bleibt im Archiv erhalten.':'Fehlende Einträge zählen als 0. Vor dem Abschluss beide Orte prüfen.';
 $('addItem').disabled=!!state.closed;
}
function overview(){
 phaseStatus();
 const q=$('find').value.trim().toLowerCase(),f=$('show').value;
 const out=[];
 for(const m of items){
  if(!visible(m))continue;
  const [a,b]=sites.map(p=>current(key(m.id,p))?.data),sum=total(a,b);
  if(![m.name,m.id,m.group,m.articleNumber,m.longName,a?.bin,b?.bin].join(' ').toLowerCase().includes(q))continue;
  if((f==='Nullbestand'&&sum>0)||(f==='Auf Lager'&&sum===0))continue;
  const line=node('button',undefined,'balance'),label=node('b',m.name);
  label.append(node('small',m.id+' · '+m.unit+(m.active===false?' · Auslauf':'')));
  line.append(label,...[a?.qty??0,b?.qty??0,sum].map(x=>node('span',fmt(x))));
  line.onclick=()=>details(m);out.push([m,line]);
 }
 groupList('balances',out,!!q);$('resultCount').textContent=out.length+' Artikel';
}
$('find').oninput=overview;$('show').onchange=overview;
$('exportAll').onclick=()=>$('csv').click();
function download(name,blob){
 const a=node('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('archive').onclick=async()=>{
 const el=panel('Archiv und Sicherungen');
 el.append(node('p','Der letzte synchronisierte Stand jedes Änderungstags bleibt 30 Tage gespeichert. Abschlüsse bleiben erhalten. Für eine unabhängige Kopie JSON herunterladen.'));
 try{
  const copy=localStorage.getItem(cacheKey+'.copy');
  if(copy)el.append(action('Gerätekopie vom '+date(JSON.parse(copy).saved)+' · JSON ↓',()=>download('Inventur-Geraetekopie.json',new Blob([copy],{type:'application/json'}))));
  for(const row of await api('list')){
   const block=node('div',undefined,'record');
   block.append(node('strong',row.kind+' · '+date(row.saved_at)),node('p',row.actor));
   for(const format of ['CSV','JSON']){
    block.append(action(format+' herunterladen ↓',async()=>{
      try{
       const snap=await api('read',{id:row.id});if(!snap)throw Error();
       const name='Inventur-'+row.kind+'-'+row.id;
       if(format==='JSON')return download(name+'.json',new Blob([JSON.stringify({info:row,...snap},null,2)],{type:'application/json'}));
       const records=Object.fromEntries(snap.rows.map(r=>[r.id,r]));
       const source=snap.articles.map(c=>({id:c.id,name:c.name,group:c.category,unit:c.unit,articleNumber:c.article_number}));
       csv(merged(source,records),k=>records[k],name,snap.defaultQty===0);
      }catch{alert('Sicherung konnte nicht geladen werden. Bitte Verbindung prüfen.')}
    }));
   }
   el.append(block);
  }
 }catch{el.append(node('p','Archiv derzeit nicht erreichbar. Bitte Verbindung prüfen.'))}
};
$('finish').onclick=async()=>{
 if(busy||finalizing)return alert('Abgleich läuft. Bitte kurz warten.');
 const op=state.closed?'reopen':'close';
 if(!confirm(state.closed?'Korrekturen wieder zulassen? Der bisherige Abschluss bleibt im Archiv.':'Beide Lagerorte geprüft und alle Geräte synchronisiert? Jeder fehlende Eintrag wird als 0 archiviert. Inventur abschließen und sperren?'))return;
 finalizing=true;phaseStatus();
 try{
  await api(op,{revision:state.revision,person:operator,acceptZeros:true});
  alert(op==='close'?'Inventur abgeschlossen und archiviert.':'Korrekturen sind wieder möglich.');
 }catch{alert('Stand konnte nicht geändert werden. Bitte nach dem Abgleich erneut prüfen.')}
 finally{finalizing=false;await sync();phaseStatus()}
};

function start(){
  cacheKey='ollinger.stock.1.'+(session?.user.id||'local');
  state=JSON.parse(localStorage.getItem(cacheKey)||'{"rows":{},"pending":{}}');
  status=local?'Nur auf diesem Gerät':session?'Abgleich ausstehend':'Für die Inventur bitte unter Team anmelden';
  $('login').hidden=local||!!session;
  $('leave').hidden=!session;
  $('teamInfo').textContent=local?'Lokaler Betrieb. Die gemeinsame Datenbank ist noch nicht eingerichtet.':session?.user.email||'Mit dem freigeschalteten Teamkonto anmelden.';
  if(!local){
    $('choose').hidden=!session;
    $('operator').replaceChildren(new Option('Monteur wählen',''),...(session?.crew||[]).map(name=>new Option(name,name)));
    $('teamTab').click();
    return;
  }
  catalog();
}
function catalog(){
  items=merged(base,{...state.rows,...state.pending});
  window.MATERIALS=[...items.filter(m=>m.active!==false),custom];window.refreshCatalog();
  const old=$('category').value,groups=[...new Set(items.filter(m=>visible(m)).map(x=>x.group))].sort(groupOrder.compare);
  $('category').replaceChildren(...['Alle Gruppen',...groups].map(x=>new Option(x,x)));
  $('groups').replaceChildren(...groups.map(x=>new Option(x,x)));
  if(groups.includes(old))$('category').value=old;
  render();
}
function updateStatus(){
  phaseStatus();
  const n=Object.keys(state.pending).length;
  $('sync').textContent=status+(n?' · '+n+' lokal ausstehend':'');
}
function render(){
  document.querySelectorAll('[data-site]').forEach(b=>b.classList.toggle('on',b.dataset.site===site));
  const q=$('query').value.toLowerCase().trim(),group=$('category').value;
  const listed=items.filter(m=>visible(m)),n=listed.filter(m=>qtyAt(m,site)>0).length;
  $('score').textContent=n+' Artikel auf Lager';
  $('percent').textContent=(listed.length-n)+' mit Bestand 0';
  updateStatus();
  overview();
  let buttons=[];
  for(const m of listed){
    const c=current(key(m.id))?.data;
    if(group!=='Alle Gruppen'&&group!==m.group)continue;
    if($('filter').value===(c?.qty>0?'Nullbestand':'Auf Lager'))continue;
    if(![m.name,m.id,m.articleNumber,m.group,m.longName,c?.bin].join(' ').toLowerCase().includes(q))continue;
    const b=document.createElement('button'),title=document.createElement('b'),meta=document.createElement('span'),badge=document.createElement('em');
    b.className='row'+(c?.qty>0?' done':'');title.textContent=m.name;
    meta.textContent=[m.id,m.articleNumber,c?.bin,m.active===false?'Auslauf':''].filter(Boolean).join(' · ');
    badge.textContent=fmt(c?.qty??0)+' '+m.unit;
    title.append(meta);b.append(title,badge);b.onclick=()=>open(m);buttons.push([m,b]);
  }
  $('hits').textContent=buttons.length+' Artikel';
  groupList('rows',buttons,!!q||group!=='Alle Gruppen');
  if(!buttons.length)$('rows').textContent='Keine Treffer. Prüfe Suche und Filter.';
}
function open(m){
  if(!local&&!operator){$('teamTab').click();return}
  if(state.closed&&m)return details(m);
  amending=false;slots=[];$('locations').replaceChildren();$('unit').disabled=false;$('editTools').hidden=!m;
  $('retire').textContent=m?.active===false?'Wieder aufnehmen':'Ausmustern';
  editing=m;original=m?current(key(m.id)):null;
  $('edit').reset();$('suggest').replaceChildren();$('warning').textContent='';
  $('newFields').hidden=!!m;$('countFields').hidden=!m;
  $('editTitle').textContent=m?m.name:'Artikel anlegen';
  $('commit').textContent=m?'Bestand speichern':'Artikel anlegen';
  if(m){
    const c=original?.data;
    $('detail').textContent=[m.id,m.articleNumber,site].filter(Boolean).join(' · ');
    $('countLabel').textContent='Bestand in '+m.unit;
    $('correction').hidden=!c;bins(c).forEach(addSlot);
    $('person').value=operator||localStorage.getItem('stockPerson')||'';
  }
  $('editor').showModal();(m?slots[0].amount:$('itemName')).focus();
}
function persist(){
  localStorage.setItem(cacheKey,JSON.stringify(state));
}
function save(k,data,keepFilters=false){
  if(localStorage.getItem(cacheKey)&&JSON.stringify(state)!==localStorage.getItem(cacheKey))throw Error('Änderung in anderem Tab. Bitte neu laden.');
  if(!local){if(!operator)throw Error('Monteur wählen');data.person=operator}
  if(conflict===k)throw Error('Zuerst den Konflikt im Bereich Inventur prüfen.');
  const entry={data,version:crypto.randomUUID(),previous:state.pending[k]?state.pending[k].previous:state.rows[k]?.version??null};
  const target=local?state.rows:state.pending,old=target[k];
  target[k]=entry;
  try{persist()}catch(e){if(old)target[k]=old;else delete target[k];throw Error('Gerätespeicher voll. Nicht gespeichert.')}
  $('editor').close();
  if(k.startsWith('item:')||k.startsWith('edit:')){ if(!keepFilters){$('query').value=data.name;$('category').selectedIndex=0;$('filter').selectedIndex=0;$('find').value='';$('show').selectedIndex=0;}catalog() }else render();
  sync();
}
$('edit').onsubmit=e=>{
  e.preventDefault();
  try{
    if(state.closed)throw Error("Inventur abgeschlossen.");
    if(!editing||amending){
      const name=$('itemName').value.trim(),group=canonicalGroup($('groupName').value),articleNumber=$('number').value.trim();
      if(!$('unit').value)throw Error('Einheit wählen.');
      if(!name||!group)throw Error('Bezeichnung und Warengruppe fehlen.');
      if([...items,custom].some(x=>x.id!==editing?.id&&(x.name.toLowerCase()===name.toLowerCase()||(articleNumber&&x.articleNumber?.toLowerCase()===articleNumber.toLowerCase()))))throw Error('Artikel bereits vorhanden. Bitte in der Liste suchen.');
      if(amending&&original?.version!==current('edit:'+editing.id)?.version)throw Error('Artikel wurde zwischenzeitlich geändert. Bitte neu öffnen.');
      const id=amending?editing.id:'N'+crypto.randomUUID().slice(0,8).toUpperCase();
      const pendingNew=amending&&state.pending['item:'+id]&&!state.rows['item:'+id];
      if(pendingNew&&busy)throw Error('Abgleich läuft. Bitte kurz warten.');
      save((amending&&!pendingNew?'edit:':'item:')+id,{id,name,group,articleNumber,unit:$('unit').value,longName:$('longText').value.trim()||name,active:editing?.active!==false});return;
    }
    const parts=getSlots(),qty=amountOf(parts),person=$('person').value.trim(),reason=$('reason').value.trim();
    if(qty>=1e9)throw Error('Gesamtmenge zu groß.');
    if(original&&!reason)throw Error('Bitte den Grund der Korrektur angeben.');
    if(!person)throw Error('Bitte Namen eintragen.');
    if(original?.version!==current(key(editing.id))?.version)throw Error('Bestand wurde geändert. Bitte erneut öffnen.');
    if(local)localStorage.setItem('stockPerson',person);
    save(key(editing.id),{qty,person,reason,bins:parts,bin:parts.map(x=>x.bin).join(' / '),time:new Date().toISOString()});
  }catch(err){$('warning').textContent=err.message}
};
$('cancel').onclick=()=>$('editor').close();
$('addItem').onclick=()=>open(null);
for(const id of ['query','category','filter'])$(id).oninput=render;
document.querySelector('[data-view="team"]').id='teamTab';
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
  if(!local&&!operator)b=$('teamTab');
  document.querySelectorAll('[data-view]').forEach(t=>{$(t.dataset.view).hidden=t!==b;t.classList.toggle('on',t===b)});
});
if(local) document.querySelector('[data-view="stock"]').click();
document.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{site=b.dataset.site;render()});
$('csv').onclick=()=>csv(items,current,'Inventur-'+new Date().toISOString().slice(0,10));
function csv(source,lookup,name,zeros=true){
  const rows=[['ID','Material','Artikelnummer','Gruppe','Einheit',...sites,'Gesamt','Lagerfach','Fahrzeugfach','Lager gezählt von','Fahrzeug gezählt von','Lager UTC','Fahrzeug UTC']];
  for(const m of source){
    if(!visible(m,lookup))continue;
    const [a,b]=sites.map(p=>lookup(key(m.id,p))?.data);
    rows.push([m.id,m.name,m.articleNumber,m.group,m.unit,a?.qty??(zeros?0:''),b?.qty??(zeros?0:''),(zeros||(a&&b))?total(a,b):'',a?places(a):'',b?places(b):'',a?.person,b?.person,a?.time,b?.time]);
  }
  const cell=x=>'"'+(typeof x==='number'?String(x).replace('.',','):String(x??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""'))+'"';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  link.download=name+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
};
async function request(path,body,auth=true,token=session?.access_token){
  const headers={apikey:cfg.key,'Content-Type':'application/json'};
  if(auth)headers.Authorization='Bearer '+token;
  const res=await fetch(cfg.url+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!res.ok&&res.status===400&&path.includes('inventory_phase2')){
    const code=(await res.json()).message;
    throw Error(({duplicate_article:'Artikelname oder Nummer doppelt. Artikel bearbeiten.',incomplete_inventory:'Zählung unvollständig.',update_required:'Neue App-Version laden.'})[code]||'Eingaben prüfen.')
  }
  if(!res.ok)throw Error(res.status===401?'Erneut anmelden':res.status===403?'Teamfreigabe fehlt':'Anfrage fehlgeschlagen');
  return res.json();
}
function setSession(s){session=s;sessionStorage.setItem('stockSession',JSON.stringify(s))}
$('login').onsubmit=async e=>{
  e.preventDefault();
  try{
    const s=await request('/auth/v1/token?grant_type=password',{email:$('mail').value,password:$('pass').value},false);
    s.crew=await request('/rest/v1/rpc/team_installers',{},true,s.access_token);
    if(!Array.isArray(s.crew)||!s.crew.length)throw Error('Für dieses Konto ist kein Monteur freigeschaltet.');
    setSession(s);$('pass').value='';start()
  }catch(err){$('teamInfo').textContent='Anmeldung fehlgeschlagen. '+err.message}
  finally{$('pass').value=''}

};
$('identity').onclick=()=>$('teamTab').click();
$('choose').onsubmit=e=>{
  e.preventDefault();
  const name=$('operator').value;
  if(!session?.crew?.includes(name))return;
  if(started&&name!==operator){
    if(busy||Object.keys(state.pending).length){alert('Bitte zuerst den Abgleich abschließen.');return}
    sessionStorage.setItem('selectedOperator',name);location.reload();return;
  }
  if(!started){
    operator=name;started=true;
    $('person').readOnly=true;
    $('identity').hidden=false;
    $('identity').textContent='Monteur: '+operator+' · Wechseln';
    window.startCapture(operator,session.user.id);
    catalog();sync();
  }
  document.querySelector('[data-view="stock"]').click();
};
$('leave').onclick=async()=>{

  if(busy)return alert('Abgleich läuft. Bitte kurz warten.');
  if(Object.keys(state.pending).length&&!confirm('Nicht übertragene Zählungen bleiben bis zur nächsten Anmeldung auf diesem Gerät. Abmelden?'))return;
  const token=session?.access_token;
  sessionStorage.removeItem('stockSession');sessionStorage.removeItem('selectedOperator');
  if(token&&navigator.onLine){
    try{await fetch(cfg.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:cfg.key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(4000)})}catch{}
  }
  location.reload()
};
let conflict=null;
const resolve=document.createElement('button');resolve.className='link';resolve.hidden=true;resolve.textContent='Konflikt prüfen';$('sync').after(resolve);
resolve.onclick=()=>{
  const k=conflict,remote=state.rows[k],mine=state.pending[k];
  if(!remote||!mine||busy)return;
  const describe=d=>d.name?[d.name,d.group,d.articleNumber,d.active===false?'ausgemustert':'aktiv'].join(' · '):[places(d),d.person,d.time].join(' · ');
  const choice=prompt((items.find(m=>key(m.id,k.split(':')[0])===k)?.name||k)+'\n1 – Team: '+describe(remote.data)+'\n2 – Gerät: '+describe(mine.data)+'\n1 oder 2 eingeben. Abbrechen lässt beide Werte offen.');
  if(choice==='1')delete state.pending[k];else if(choice==='2')mine.previous=remote.version;else return;
  persist();resolve.hidden=true;conflict=null;catalog();sync()
};
async function sync(){
  if(!session||!started||local||busy||finalizing)return;
  if(localStorage.getItem(cacheKey)&&localStorage.getItem(cacheKey)!==JSON.stringify(state)){status='Anderer Tab aktiv. Bitte neu laden.';updateStatus();return}
  if(!navigator.onLine){ready=false;status='Offline';updateStatus();return}
  busy=true;
  const stamp=()=>localStorage.getItem(cacheKey);
  
  try{
    if(session.expires_at<Date.now()/1000+90){
      try{setSession({...await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},false),crew:session.crew})}
      catch{throw Error('Zum erneuten Anmelden unter Team abmelden.')}
    }
    const input=Object.entries(state.pending).map(([id,e])=>({id,...e}));
    const response=await api('sync',{changes:input}),rows=response.rows;
    if(stamp()!==JSON.stringify(state)&&stamp()!==null)throw Error('Anderer Tab aktiv. Bitte neu laden.');
    const before=JSON.stringify(state.rows),wasClosed=state.closed;
    state.closed=response.closed;state.revision=response.revision;ready=true;
    state.rows=Object.fromEntries(rows.map(r=>[r.id,r]));
    conflict=null;
    for(const [k,p] of Object.entries(state.pending)){
      const r=state.rows[k],sent=input.find(x=>x.id===k);
      if(r?.version===p.version)delete state.pending[k];
      else if(sent&&r?.version===sent.version)p.previous=r.version;
      else if(r&&p.previous!==r.version)conflict=k;
    }
    persist();resolve.hidden=!conflict;
    if(wasClosed!==state.closed||before!==JSON.stringify(state.rows)||!localStorage.getItem(cacheKey+'.copy')){
      try{localStorage.setItem(cacheKey+'.copy',JSON.stringify({saved:new Date().toISOString(),defaultQty:0,revision:response.revision,rows,articles:base}))}catch{/* Cloud history stays available. */}
    }
    status=conflict?'Abweichende Eingaben':('Teamstand '+new Date().toLocaleTimeString('de-DE'));
    if(before!==JSON.stringify(state.rows)||wasClosed!==state.closed){
      if(JSON.stringify(items)!==JSON.stringify(merged(base,{...state.rows,...state.pending})))catalog();else render()
    }
  }catch(err){ready=false;status='Kein Abgleich. '+err.message}
  finally{busy=false;updateStatus()}
}
window.addEventListener('online',sync);window.addEventListener('offline',sync);
setInterval(()=>{if(!document.hidden)sync()},15000);
const available=cfg.photo&&!local;
$('photoInfo').textContent=available?'Nur Materialangaben fotografieren. Das Bild geht zur Auswertung an OpenAI. Vorschläge vor dem Anlegen prüfen.':'Fotoauswertung ist noch nicht eingerichtet. Die manuelle Eingabe funktioniert ohne Bild.';
$('photo').hidden=$('analyze').hidden=!available;
$('analyze').onclick=async()=>{
  const file=$('photo').files[0];
  if(!file||file.size>15000000)return $('warning').textContent='Bild bis 15 MB auswählen.';
  $('analyze').disabled=true;$('warning').textContent='Bild wird ausgewertet …';
  try{
    const image=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(image.width,image.height));
    canvas.width=image.width*scale;canvas.height=image.height*scale;canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
    const result=await request('/functions/v1/material-photo',{image:canvas.toDataURL('image/jpeg',.84)});
    $('suggest').replaceChildren();
    for(const m of result){
      const b=document.createElement('button');b.type='button';b.className='row';b.textContent=[m.name,m.articleNumber,m.unit].join(' · ');
      b.onclick=()=>{$('itemName').value=m.name;$('number').value=m.articleNumber||'';$('groupName').value=m.group||'';$('unit').value=m.unit||''};
      $('suggest').append(b);
    }
    $('warning').textContent=result.length?'Vorschlag antippen und prüfen.':'Kein Artikel erkannt.';
  }catch{ $('warning').textContent='Analyse fehlgeschlagen. Bitte manuell erfassen.' }
  finally{$('analyze').disabled=false}
};
if(!session?.crew?.length)session=null;
start();
const selected=sessionStorage.getItem('selectedOperator');
sessionStorage.removeItem('selectedOperator');
if(session?.crew?.includes(selected)){$('operator').value=selected;$('choose').requestSubmit()}
})();