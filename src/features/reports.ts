import type {Config} from '../config'
import type {Incident} from '../storage'
import type {Weather} from '../services/sources'
import type {Analysis} from './environment'
import {coordinateLabel} from './geometry'
export function download(name:string,data:BlobPart,type:string){
  const href=URL.createObjectURL(new Blob([data],{type}))
  clickDownload(name,href)
  setTimeout(()=>URL.revokeObjectURL(href),3000)
}
export function clickDownload(name:string,href:string){
  const a=document.createElement('a')
  a.href=href;a.download=name;a.click()
}
export const asJson=(name:string,data:unknown)=>download(name,JSON.stringify(data,null,2),'application/json')
export function csv(rows:unknown[][]){
  return '\uFEFF'+rows.map(row=>row.map(field=>{
    const value=String(field??'')
    const safe=typeof field==='string'&&/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value
    return '"'+safe.replaceAll('"','""')+'"'
  }).join(';')).join('\r\n')
}
export const asCsv=(name:string,rows:unknown[][])=>download(name,csv(rows),'text/csv;charset=utf-8')
export const dateTime=(s:string)=>s?new Date(s).toLocaleString('nl-NL'):'—'
export const logRows=(incident:Incident)=>[['ID','Tijdstip','Categorie','Notitie','Correctie op'],...incident.log.map(e=>[e.id,e.at,e.category,e.text,e.correctionOf])]
export const resultRows=(analysis:Analysis)=>[
  ...(analysis.sector?[['Indicatieve sector',analysis.sector.mode==='upwind'?'Herkomst':'Verspreiding'],['Richting naar (°)',analysis.sector.direction],['Openingshoek (°)',analysis.sector.angle],['Open-Meteo modeltijd',analysis.sector.weatherAt],['Doel','Eerste beeldvorming'],[]]:[]),
  ['Type','Naam','Afstand (m)','Lengtegraad','Breedtegraad','Bron','Actualiteit','Bron-ID'],
  ...analysis.results.map(r=>[r.type,r.name,r.meters,...r.position,r.source,r.updated,r.reference]),
  [],['Dekking','Bron','Status'],...analysis.coverage.map(c=>['Bronstatus',c.source,c.status])]
export function reportRows(config:Config,incident:Incident,weather:Weather|null,analysis:Analysis|null){
  return [
    ['Organisatie',config.organization],['Gegenereerd',new Date().toISOString()],['Incidentnummer',incident.number],
    ['Type',config.incidentTypes.find(t=>t.id===incident.type)?.name??incident.type],['Datum',incident.date],['Aanvangstijd',incident.start],
    ['Adres',incident.address],['Lengtegraad',incident.location[0]],['Breedtegraad',incident.location[1]],['Status',incident.status],
    ['Opschaling',incident.escalation],['Betrokken organisaties',incident.organizations],['Omschrijving',incident.description],
    ['Handelingen',incident.actions],['Waarnemingen',incident.observations],['Besluiten',incident.decisions],['Aandachtspunten',incident.concerns],
    ['Afgesloten',incident.closed],['Checklist',incident.checklist.join('\n')],[],
    ...(weather?[['Weerbron','Open-Meteo'],['Modeltijd',weather.current.at],['Ophaaltijd',weather.received],
      ['Wind (km/u)',weather.current.speed],['Wind uit (graden)',weather.current.direction],[]]:[]),
    ...logRows(incident),[],
    ...(analysis?[['Onderzoeksafstand (m)',analysis.radius],['Analyse uitgevoerd',analysis.at],...resultRows(analysis)]:[]),
  ]
}
export function analysisFeatures(analysis:Analysis){
  return analysis.results.map(({geometry,...properties})=>({type:'Feature',geometry,properties}))
}
export function reportGeo(incident:Incident,analysis:Analysis|null){
  return {type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Point',coordinates:incident.location},
    properties:{number:incident.number,type:incident.type,address:incident.address}},...(analysis?analysisFeatures(analysis):[])]}
}
export function reserveReport(){
  const tab=window.open('','_blank')
  if(!tab)throw Error('Sta pop-ups toe om het afdrukvenster te openen.')
  tab.opener=null
  tab.document.title='Rapport voorbereiden'
  tab.document.body.textContent='Rapport voorbereiden…'
  return tab
}
export function printReport(tab:Window,config:Config,incident:Incident,image:string|undefined,weather:Weather|null,analysis:Analysis|null){
  const doc=tab.document
  doc.title=config.reportTitle+' · '+incident.number
  doc.documentElement.lang='nl'
  doc.body.textContent=''
  const css=doc.createElement('style')
  css.textContent='body{font:13px system-ui;color:#17283b;max-width:850px;margin:40px auto;padding:0 20px} header{border-bottom:4px solid #087f70;padding-bottom:15px} h1{font-size:30px;margin:6px 0} h2{color:#087f70;margin-top:24px} p{white-space:pre-wrap;overflow-wrap:anywhere} img{max-width:100%;max-height:420px;object-fit:contain} table{width:100%;border-collapse:collapse;font-size:12px} td,th{text-align:left;vertical-align:top;padding:6px;border-bottom:1px solid #ddd} tr{break-inside:avoid} @media print{body{margin:0;padding:0}button{display:none}}'
  doc.head.append(css)
  const put=(tag:string,value:string,parent:HTMLElement=doc.body)=>{
    const node=doc.createElement(tag);node.textContent=value;parent.append(node);return node
  }
  const header=put('header','')
  if(config.logo){const logo=doc.createElement('img');logo.src=config.logo;logo.style.maxHeight='48px';header.append(logo)}
  put('strong',config.organization,header)
  put('h1',config.reportTitle,header)
  put('p',incident.number+' · gegenereerd '+dateTime(new Date().toISOString())+' · demonstratie',header)
  const button=put('button','Afdrukken / opslaan als PDF')
  button.onclick=()=>tab.print()
  put('h2','Incidentgegevens')
  const rows=[
    ['Incidenttype',config.incidentTypes.find(t=>t.id===incident.type)?.name??incident.type],['Datum en aanvang',incident.date+' '+incident.start],
    ['Status',incident.status],['Opschaling',incident.escalation],['Afgesloten',dateTime(incident.closed)],['Organisaties',incident.organizations],
    ['Locatie',incident.address],['WGS84',coordinateLabel(incident.location)],['Omschrijving',incident.description],['Handelingen',incident.actions],
    ['Waarnemingen',incident.observations],['Besluiten',incident.decisions],['Aandachtspunten',incident.concerns],['Afgevinkte checklist',incident.checklist.join('\n')],
  ]
  const table=(rows:unknown[][])=>{
    const element=put('table','')
    rows.forEach(row=>{const tr=put('tr','',element);row.forEach(cell=>put('td',String(cell??'—'),tr))})
  }
  table(rows.map(([label,value])=>[label,value||'—']))
  if(config.reportMap){
    put('h2','Kaartuitsnede')
    if(image){const pic=doc.createElement('img');pic.alt='Kaartbeeld zoals zichtbaar bij export';pic.src=image;doc.body.append(pic)}
    else put('p','Kaartbeeld niet beschikbaar.')
  }
  put('h2','Tijdlijn')
  table([['Tijdstip','Categorie','Notitie','Regel-ID','Correctie op'],...[...incident.log].sort((a,b)=>a.at.localeCompare(b.at)).map(e=>[dateTime(e.at),e.category,e.text,e.id,e.correctionOf??''])])
  put('h2','Meteorologie')
  if(weather) table([['Bron','Open-Meteo (modeldata) · opgehaald '+dateTime(weather.received)],['Modeltijd',dateTime(weather.current.at)],
    ['Wind',weather.current.speed+' km/u uit '+weather.current.direction+'°'],['Volgend modeluur',weather.hours[0]?dateTime(weather.hours[0].at)+' · '+weather.hours[0].speed+' km/u uit '+weather.hours[0].direction+'°':'—']])
  else put('p','Geen actuele, bijpassende meteorologie opgenomen.')
  put('h2','Omgevingsanalyse')
  if(analysis){put('p',analysis.radius+' m · '+dateTime(analysis.at)+' · afstanden indicatief.');table(resultRows(analysis))}
  else put('p','Geen analyse op deze locatie opgenomen.')
  put('h2','Bronnen')
  config.layers.filter(l=>l.active||l.id===config.baseline).forEach(l=>put('p',[l.name,l.credit,l.license,l.url].filter(Boolean).join(' · ')))
  put('p','Lokale demonstratieregistratie. Indicatieve kaartobjecten en brondekking vragen controle.')
  tab.focus()
}
