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
  const extra=Object.entries({...state.rows,...state.pending}).filter(([k])=>k.startsWith('item:')).map(([,v])=>v.data);
  items=[...base,...extra];
  window.MATERIALS=[...items,custom];window.refreshCatalog();
  const old=$('category').value,groups=[...new Set(items.map(x=>x.group))];
  $('category').replaceChildren(...['Alle Gruppen',...groups].map(x=>new Option(x,x)));
  $('groups').replaceChildren(...groups.map(x=>new Option(x,x)));
  if(groups.includes(old))$('category').value=old;
  render();
}
function updateStatus(){
  const n=Object.keys(state.pending).length;
  $('sync').textContent=status+(n?' · '+n+' lokal ausstehend':'');
}
function render(){
  document.querySelectorAll('[data-site]').forEach(b=>b.classList.toggle('on',b.dataset.site===site));
  const q=$('query').value.toLowerCase().trim(),group=$('category').value;
  const n=items.filter(m=>current(key(m.id))).length;
  $('progress').max=items.length;$('progress').value=n;
  $('score').textContent=n+' von '+items.length+' gezählt';
  $('percent').textContent=Math.round(100*n/items.length)+' %';
  updateStatus();
  let buttons=[];
  for(const m of items){
    const c=current(key(m.id))?.data;
    if(group!=='Alle Gruppen'&&group!==m.group)continue;
    if($('filter').value===(c?'Offen':'Gezählt'))continue;
    if(![m.name,m.id,m.articleNumber,m.group,m.longName].join(' ').toLowerCase().includes(q))continue;
    const b=document.createElement('button'),title=document.createElement('b'),meta=document.createElement('span'),badge=document.createElement('em');
    b.className='row'+(c?' done':'');title.textContent=m.name;
    meta.textContent=[m.id,m.articleNumber,c?.bin||m.group].filter(Boolean).join(' · ');
    badge.textContent=c?c.qty.toLocaleString('de-DE')+' '+m.unit:'Zählen';
    title.append(meta);b.append(title,badge);b.onclick=()=>open(m);buttons.push(b);
  }
  $('hits').textContent=buttons.length+' Artikel';
  $('rows').replaceChildren(...buttons);
  if(!buttons.length)$('rows').textContent='Keine Treffer. Prüfe Suche und Filter.';
}
function open(m){
  if(!local&&!operator){$('teamTab').click();return}
  editing=m;original=m?current(key(m.id)):null;
  $('edit').reset();$('suggest').replaceChildren();$('warning').textContent='';
  $('newFields').hidden=!!m;$('countFields').hidden=!m;
  $('editTitle').textContent=m?m.name:'Artikel anlegen';
  $('commit').textContent=m?'Bestand speichern':'Artikel anlegen';
  if(m){
    const c=original?.data;
    $('detail').textContent=[m.id,m.articleNumber,site].filter(Boolean).join(' · ');
    $('countLabel').textContent='Bestand in '+m.unit;
    $('amount').value=c?.qty.toString().replace('.',',')??'';
    $('bin').value=c?.bin||'';$('person').value=operator||localStorage.getItem('stockPerson')||'';
  }
  $('editor').showModal();(m?$('amount'):$('itemName')).focus();
}
function persist(){
  localStorage.setItem(cacheKey,JSON.stringify(state));
}
function save(k,data){
  if(localStorage.getItem(cacheKey)&&JSON.stringify(state)!==localStorage.getItem(cacheKey))throw Error('Änderung in anderem Tab. Bitte neu laden.');
  if(!local){if(!operator)throw Error('Monteur wählen');data.person=operator}
  const entry={data,version:crypto.randomUUID(),previous:state.pending[k]?.previous??state.rows[k]?.version??null};
  const target=local?state.rows:state.pending,old=target[k];
  target[k]=entry;
  try{persist()}catch(e){if(old)target[k]=old;else delete target[k];throw Error('Gerätespeicher voll. Nicht gespeichert.')}
  $('editor').close();
  if(k.startsWith('item:')){ $('query').value=data.name;$('category').selectedIndex=0;$('filter').selectedIndex=0;catalog() }else render();
  sync();
}
$('edit').onsubmit=e=>{
  e.preventDefault();
  try{
    if(!editing){
      const name=$('itemName').value.trim(),group=$('groupName').value.trim(),articleNumber=$('number').value.trim();
      if(!$('unit').value)throw Error('Einheit wählen.');
      if(!name||!group)throw Error('Bezeichnung und Warengruppe fehlen.');
      if([...items,custom].some(x=>x.name.toLowerCase()===name.toLowerCase()||(articleNumber&&x.articleNumber?.toLowerCase()===articleNumber.toLowerCase())))throw Error('Artikel bereits vorhanden. Bitte in der Liste suchen.');
      const id='N'+crypto.randomUUID().slice(0,8).toUpperCase();
      save('item:'+id,{id,name,group,articleNumber,unit:$('unit').value,longName:name,active:true});return;
    }
    const raw=$('amount').value.trim(),qty=Number(raw.replace(',','.')),person=$('person').value.trim();
    if(!/^\d{1,9}([,.]\d{1,3})?$/.test(raw)||(editing.unit==='Stk'&&!Number.isInteger(qty)))throw Error('Menge prüfen. Stück nur ganzzahlig, Meter mit bis zu drei Nachkommastellen.');
    if(!person)throw Error('Bitte Namen eintragen.');
    if(original?.version!==current(key(editing.id))?.version)throw Error('Bestand wurde geändert. Bitte erneut öffnen.');
    if(local)localStorage.setItem('stockPerson',person);
    save(key(editing.id),{qty,person,bin:$('bin').value.trim(),time:new Date().toISOString()});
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
$('csv').onclick=()=>{
  const rows=[['ID','Material','Artikelnummer','Gruppe','Einheit',...sites,'Gesamt','Lagerfach','Fahrzeugfach','Lager gezählt von','Fahrzeug gezählt von','Lager UTC','Fahrzeug UTC']];
  for(const m of items){
    const [a,b]=sites.map(p=>current(key(m.id,p))?.data);
    rows.push([m.id,m.name,m.articleNumber,m.group,m.unit,a?.qty,b?.qty,a&&b?Math.round((a.qty+b.qty)*1000)/1000:'',a?.bin,b?.bin,a?.person,b?.person,a?.time,b?.time]);
  }
  const cell=x=>'"'+(typeof x==='number'?String(x).replace('.',','):String(x??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""'))+'"';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  link.download='Inventur-'+new Date().toISOString().slice(0,10)+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
};
async function request(path,body,auth=true,token=session?.access_token){
  const headers={apikey:cfg.key,'Content-Type':'application/json'};
  if(auth)headers.Authorization='Bearer '+token;
  const res=await fetch(cfg.url+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(20000)});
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
  const describe=d=>d.name||[d.qty,d.person,d.bin,d.time].join(' · ');
  const choice=prompt((items.find(m=>key(m.id,k.split(':')[0])===k)?.name||k)+'\n1 – Team: '+describe(remote.data)+'\n2 – Gerät: '+describe(mine.data)+'\n1 oder 2 eingeben. Abbrechen lässt beide Werte offen.');
  if(choice==='1')delete state.pending[k];else if(choice==='2')mine.previous=remote.version;else return;
  persist();resolve.hidden=true;conflict=null;catalog();sync()
};
async function sync(){
  if(!session||!started||local||busy)return;
  if(localStorage.getItem(cacheKey)&&localStorage.getItem(cacheKey)!==JSON.stringify(state)){status='Anderer Tab aktiv. Bitte neu laden.';updateStatus();return}
  if(!navigator.onLine){status='Offline';updateStatus();return}
  busy=true;
  const stamp=()=>localStorage.getItem(cacheKey);
  
  try{
    if(session.expires_at<Date.now()/1000+90){
      try{setSession({...await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},false),crew:session.crew})}
      catch{throw Error('Zum erneuten Anmelden unter Team abmelden.')}
    }
    const input=Object.entries(state.pending).map(([id,e])=>({id,...e}));
    const rows=await request('/rest/v1/rpc/inventory_sync',{changes:input});
    if(stamp()!==JSON.stringify(state)&&stamp()!==null)throw Error('Anderer Tab aktiv. Bitte neu laden.');
    const before=JSON.stringify(state.rows);
    state.rows=Object.fromEntries(rows.map(r=>[r.id,r]));
    conflict=null;
    for(const [k,p] of Object.entries(state.pending)){
      const r=state.rows[k],sent=input.find(x=>x.id===k);
      if(r?.version===p.version)delete state.pending[k];
      else if(sent&&r?.version===sent.version)p.previous=r.version;
      else if(r&&p.previous!==r.version)conflict=k;
    }
    persist();resolve.hidden=!conflict;
    status=conflict?'Abweichende Eingaben':('Teamstand '+new Date().toLocaleTimeString('de-DE'));
    if(before!==JSON.stringify(state.rows)){
      if(JSON.stringify(items.slice(base.length))!==JSON.stringify(Object.entries({...state.rows,...state.pending}).filter(([k])=>k.startsWith('item:')).map(([,v])=>v.data)))catalog();else render()
    }
  }catch(err){status='Kein Abgleich. '+err.message}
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