import type {Config} from '../config'
import type {Incident} from '../storage'
import type {Weather} from '../services/sources'
import type {Analysis} from './environment'
import {coordinateLabel} from './geometry'
import {analysisBoundary,describeAnalysisArea,boundaryGeometry,boundarySize} from './researchArea'
import {actionRows,bobFields} from './incidents/incidentWork'
import {snapshotAnalysisSummary,snapshotGeo,snapshotRange,snapshotWind} from './incidents/incidentSnapshots'
import {populationLine,populationMetric,type EnvironmentPopulation} from './environmentPopulation'
import {sampleFeatures,sampleNotice,sampleRD,sampleRows} from './incidents/incidentSamples'
import {incidentMapFeatures} from './incidents/incidentMapObjects'
import {photoUrl} from './incidents/incidentPhotos'
import {populationFeatures,populationRows} from './population/report'
import {classificationCounts,summarizeEnvironment} from './summarizeEnvironment'
import {terrainSummaryLines} from './terrainAnalysis'
import {terrainNote} from '../services/terrainManagement'
import {planningReport} from './planning/location'
import {planningWarning} from './planning/catalog'
import {p2000ContextLabel,p2000LinkedAlerts,p2000Notice,p2000Services,p2000Title,type P2000Attachment} from '../services/p2000'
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
export const logRows=(incident:Incident)=>[['ID','Tijdstip','Categorie','Notitie','Correctie op','Actie-ID','Momentopname-ID',
  ...(incident.samples?.length?['Monster-ID']:[]),...(incident.mapObjects?.length?['Kaartobject-ID']:[])],
  ...incident.log.map(e=>[e.id,e.at,e.category,e.text,e.correctionOf,e.actionItemId,e.snapshotId,...(incident.samples?.length?[e.sampleId]:[]),
    ...(incident.mapObjects?.length?[e.mapObjectId]:[])])]
const bobRows=(incident:Incident)=>bobFields.flatMap(([key,label])=>incident.bob?.[key]?.trim()?[[label,incident.bob[key]]]:[])
const mapObjectRows=(incident:Incident,formatTime:(time:string)=>string)=>[
  ['Object-ID','Object','Kaartlaag','Bron','Bevraagd','Vastgelegd','Bevraagd kaartpunt WGS84','Kenmerken'],
  ...(incident.mapObjects??[]).map(({id,object,source,observedAt,savedAt,position})=>[
    id,object.title,source.name,source.credit,formatTime(observedAt),formatTime(savedAt),coordinateLabel(position),
    object.fields.map(({label,value})=>label+' · '+value).join('\n'),
  ]),
]
function snapshotRows(incident:Incident,formatTime:(time:string)=>string){
  return [
    ['Momentopname','Vastgelegd','Incidentlocatie bij vastleggen','Modelweer bij vastleggen','Omgevingsanalyse bij vastleggen','Kaartlagen'],
    ...(incident.snapshots??[]).map(({id,at,label,address,location,weather,analysis,layers,planning})=>[
      label||id.slice(0,8),formatTime(at),address||coordinateLabel(location),
      weather?[weather.source,formatTime(weather.current.at),snapshotWind(weather),weather.staleAtCapture&&'al verouderd bij vastleggen'].filter(Boolean).join(' · '):'Geen modelweer vastgelegd',
      [analysis?[formatTime(analysis.at),snapshotRange(analysis),snapshotAnalysisSummary(analysis),...(analysis.terrain?terrainSummaryLines(analysis.terrain):[]),
        ...analysis.coverage.map(source=>source.source+' · '+source.status)].join('\n'):'Geen omgevingsanalyse vastgelegd',
      ...(planning??[]).flatMap(planningReport)].join('\n'),
      layers.map(layer=>[layer.name,Math.round(layer.opacity*100)+'%',layer.source,layer.license].filter(Boolean).join(' · ')).join('\n'),
    ]),
  ]
}
function environmentPopulationRows(population:EnvironmentPopulation|undefined){
  if(!population)return []
  if(population.status==='unavailable')return [['Bevolking',populationLine(population),population.message],[]]
  return [['Bevolking','CBS Vierkantstatistieken · PDOK','Peildatum 1 januari '+population.year,population.resolution+' m'],
    ['Statistiek','Schatting','Geografische dekking'],...population.fields.map(field=>{
      const {label,value,coverage}=populationMetric(field)
      return [label,value,coverage]
    }),[]]
}
export const resultRows=(analysis:Analysis)=>[
  ...(analysis.polygon?[['Onderzoeksgebied',Array.isArray(analysis.polygon)?'Getekend zoekgebied':'Samengesteld zoekgebied'],['Oppervlakte (m²)',Math.round(boundarySize(analysis.polygon))],
    ['Afstandsreferentie WGS84',coordinateLabel(analysis.center)],['Grens WGS84 (GeoJSON)',JSON.stringify(boundaryGeometry(analysis.polygon))],[]]:[]),
  ...(analysis.sector?[['Indicatieve sector',analysis.sector.mode==='upwind'?'Herkomst':'Verspreiding'],['Richting naar (°)',analysis.sector.direction],['Openingshoek (°)',analysis.sector.angle],['Open-Meteo modeltijd',analysis.sector.weatherAt],['Doel','Eerste beeldvorming'],[]]:[]),
  ...environmentPopulationRows(analysis.population),
  ...(analysis.planning?[...planningReport(analysis.planning).map(line=>[line]),[]]:[]),
  ...(analysis.terrain?[[...terrainSummaryLines(analysis.terrain).slice(0,2)],
    ['Terreinbeheerder','Polygonen','Oppervlakte binnen zoekgebied (m²)','Percentage','Natuurbeheertypen','Status','Op incidentlocatie'],
    ...analysis.terrain.rows.map(row=>[row.name,row.polygons,Math.round(row.m2),row.percent.toFixed(2),row.types.join(' · '),row.statuses.join(' · '),row.atIncident?'Ja':'Nee']),
    ['Overlap verschillende beheerders (m²)',Math.round(analysis.terrain.overlapM2)],['SNL-dekking',terrainNote],[]]:[]),
  ['Type','Naam','Afstand (m)','Lengtegraad','Breedtegraad','Bron','Actualiteit','Bron-ID','Classificaties'],
  ...analysis.results.map(r=>[r.type,r.name,r.meters,...r.position,r.source,r.updated,r.reference,r.classifications?.join(' · ')]),
  [],['Dekking','Bron','Status'],...analysis.coverage.map(c=>['Bronstatus',c.source,c.status])]
export function environmentPrintText(analysis:Analysis,units:Config['units'],incidentNumber?:string){
  const {attention,context}=summarizeEnvironment(analysis)
  const population=analysis.population
  const counts=[...attention,...context].flatMap(group=>{
    const total=group.objects.length
    if(!total)return []
    const breakdown=classificationCounts(group.objects).map(row=>row.label+' '+row.count)
    const showBreakdown=breakdown.length>1||breakdown.length===1&&['bag','asbestos','groundwater','vulnerable','other'].includes(group.id)
    return [group.label+' · '+total+(group.coverage==='partial'?' in het deelresultaat':''),
      ...(showBreakdown?[breakdown.join(' · ')]:[])]
  })
  return [
    'OMGEVINGSANALYSE',
    incidentNumber?'Incident '+incidentNumber:'',
    'Onderzocht op '+dateTime(analysis.at),
    'Onderzoeksgebied '+describeAnalysisArea(analysis,units)+' · WGS84 '+coordinateLabel(analysis.center),
    analysis.sector?'Indicatieve '+(analysis.sector.mode==='upwind'?'herkomstsector':'verspreidingssector')+' naar '+analysis.sector.direction+'°, openingshoek '+analysis.sector.angle+'°. Modeltijd '+dateTime(analysis.sector.weatherAt)+'.':'',
    '',
    'Bevolking',
    populationLine(population)||'Geen bevolkingsanalyse beschikbaar.',
    ...(population?.status==='available'?[
      'CBS Vierkantstatistieken · peildatum 1 januari '+population.year+' · '+population.resolution+' m',
      'Geregistreerde woonbevolking op de peildatum. Het aantal aanwezige personen is onbekend.',
      ...population.fields.filter(field=>field.key!=='aantalInwoners').map(field=>{
        const {label,value,coverage}=populationMetric(field)
        return label+' · '+value+' · '+coverage+' dekking'
      }),
    ]:population?.status==='unavailable'?[population.message]:[]),
    '',
    'Bevindingen',
    ...(counts.length?counts:['Geen treffers in de ontvangen bronselectie. Raadpleeg de brondekking.']),
    'De Utrechtse ODU-inventarisatie toont verdenkingen. Het aantal bevestigde asbestdaken is onbekend.',
    ...(analysis.terrain?['',...terrainSummaryLines(analysis.terrain)]:[]),
    ...(analysis.planning?['',...planningReport(analysis.planning)]:[]),
    '',
    'Brondekking en beperkingen',
    ...analysis.coverage.map(source=>source.source+' · '+source.status),
  ].join('\n')
}
function p2000Rows(attachment:P2000Attachment){
  return [
    ['P2000-bronstatus',p2000ContextLabel(attachment),attachment.at,attachment.cluster?.url??attachment.alert.url],
    ...(attachment.cluster?[['Meldingen in broncluster',attachment.cluster.alerts.length,attachment.cluster.count]]:[]),
    ['Meldingstijd','P2000-melding','Prioriteit','Genoemde namen','Bron Zwaailicht.nl'],
    ...p2000LinkedAlerts(attachment).map(alert=>[alert.at,p2000Title(alert),alert.priority,alert.units.join(' / '),alert.url]),
    ['Eenheid, post of ontvanger','Hulpdienst','Bron Zwaailicht.nl'],
    ...attachment.units.map(unit=>[unit.name,unit.services.map(id=>p2000Services[id].name).join(' / '),unit.url??attachment.alert.url]),
  ]
}
export function reportRows(config:Config,incident:Incident,weather:Weather|null,analysis:Analysis|null){
  return [
    ['Organisatie',config.organization],['Gegenereerd',new Date().toISOString()],['Incidentnummer',incident.number],
    ['Type',config.incidentTypes.find(t=>t.id===incident.type)?.name??incident.type],['Datum',incident.date],['Aanvangstijd',incident.start],
    ['Adres',incident.address],['Lengtegraad',incident.location[0]],['Breedtegraad',incident.location[1]],['Status',incident.status],
    ['Opschaling',incident.escalation],['Betrokken organisaties',incident.organizations],['Omschrijving',incident.description],
    ['Handelingen',incident.actions],['Waarnemingen',incident.observations],['Besluiten',incident.decisions],['Aandachtspunten',incident.concerns],
    ['Afgesloten',incident.closed],...(incident.archivedAt?[['Gearchiveerd op',incident.archivedAt]]:[]),['Checklist',incident.checklist.join('\n')],[],
    ...(weather?[['Weerbron','Open-Meteo'],['Modeltijd',weather.current.at],['Ophaaltijd',weather.received],
      ['Wind (km/u)',weather.current.speed],['Wind uit (graden)',weather.current.direction],[]]:[]),
    ...logRows(incident),[],
    ...(analysis?[...(analysis.polygon?[]:[['Onderzoeksafstand (m)',analysis.radius]]),['Analyse uitgevoerd',analysis.at],...resultRows(analysis)]:[]),
    ...(incident.p2000?.length?[[],['P2000-alarmeringen',p2000Notice],...incident.p2000.flatMap(p2000Rows)]:[]),
    ...(incident.actionItems?.length?[[],['Actielijst'],...actionRows(incident)]:[]),
    ...(bobRows(incident).length?[[],['BOB'],...bobRows(incident)]:[]),
    ...(incident.sitrep?.text.trim()?[[],['SITRAP-concept',incident.sitrep.updatedAt],['Concepttekst',incident.sitrep.text]]:[]),
    ...(incident.snapshots?.length?[[],['Historische bronmomentopnamen'],...snapshotRows(incident,time=>time)]:[]),
    ...(incident.samples?.length?[[],['Monsterneming',sampleNotice],...sampleRows(incident.samples)]:[]),
    ...(incident.photos?.length?[[],['Testfoto’s'],...photoRows(incident)]:[]),
    ...(incident.documents?.length?[[],['Testdocumenten'],...documentRows(incident)]:[]),
    ...(incident.mapObjects?.length?[[],['Vastgelegde kaartobjecten'],...mapObjectRows(incident,time=>time)]:[]),
    ...(incident.population??[]).flatMap(snapshot=>[[],['Bevolkingsanalyse',snapshot.savedAt],['Notitie',snapshot.notes],...populationRows(snapshot.result)]),
    ...(incident.handover?.text.trim()?[[],['Overdrachtsconcept',incident.handover.updatedAt],['Concepttekst',incident.handover.text]]:[]),
  ]
}
export function analysisFeatures(analysis:Analysis){
  const features:{type:string;geometry:unknown;properties:Record<string,unknown>}[]=analysis.results.map(({geometry,...properties})=>({type:'Feature',geometry,properties}))
  if(analysis.planning)features.unshift({type:'Feature',geometry:{type:'Point',coordinates:analysis.planning.position},
    properties:{kind:'Planologische puntbevraging',planning:analysis.planning,planningWarning}})
  if(!analysis.polygon&&!analysis.terrain)return features
  return [{type:'Feature',geometry:analysisBoundary(analysis.center,analysis.radius,analysis.sector,analysis.polygon),
    properties:{kind:'Onderzoeksgebied',distanceFrom:analysis.center,coverage:analysis.coverage,terrain:analysis.terrain}},...features]
}
export function reportGeo(incident:Incident,analysis:Analysis|null){
  const alerts=(incident.p2000??[]).flatMap(attachment=>p2000LinkedAlerts(attachment).map(({position,...fields})=>({
    type:'Feature',geometry:position?{type:'Point',coordinates:position}:null,
    properties:{...fields,kind:'P2000-alarmering',source:'Zwaailicht.nl',context:p2000Notice,
      attachmentId:attachment.alert.id,obtainedAt:attachment.at,contextStatus:attachment.contextStatus,
      clusterUrl:attachment.cluster?.url,linkedUnits:attachment.units},
  })))
  return {type:'FeatureCollection',...(analysis?{analysisCoverage:analysis.coverage,terrain:analysis.terrain}:{}),features:[{type:'Feature',geometry:{type:'Point',coordinates:incident.location},
    properties:{number:incident.number,type:incident.type,address:incident.address,...(incident.archivedAt?{archivedAt:incident.archivedAt}:{})}},...(analysis?analysisFeatures(analysis):[]),...alerts,
    ...(incident.snapshots??[]).flatMap(snapshot=>snapshotGeo(snapshot).features),...sampleFeatures(incident.samples??[]),
    ...incidentMapFeatures(incident.mapObjects??[]),...(incident.population??[]).flatMap(snapshot=>populationFeatures(snapshot.result))]}
}
export function reserveReport(){
  const tab=window.open('','_blank')
  if(!tab)throw Error('Sta pop-ups toe om het afdrukvenster te openen.')
  tab.opener=null
  tab.document.title='Rapport voorbereiden'
  tab.document.body.textContent='Rapport voorbereiden…'
  return tab
}
export function printTextReport(title:string,text:string,options?:{tab:Window;image?:string}){
  const tab=options?.tab??reserveReport(),doc=tab.document
  doc.title=title
  doc.documentElement.lang='nl'
  const css=doc.createElement('style')
  css.textContent='body{font:14px/1.5 system-ui;color:#17283b;max-width:780px;margin:2rem auto;padding:0 1rem}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}img{display:block;max-width:100%;max-height:430px;object-fit:contain;break-inside:avoid}@media print{button{display:none}}'
  const print=doc.createElement('button')
  print.textContent='Afdrukken / opslaan als PDF'
  print.onclick=()=>tab.print()
  const pre=doc.createElement('pre')
  pre.textContent=text
  doc.head.append(css)
  doc.body.replaceChildren(print,pre)
  if(options?.image){
    const image=doc.createElement('img');image.alt='Kaartbeeld zoals zichtbaar bij export';image.src=options.image
    doc.body.append(image)
  }
  tab.focus()
}
const photoRows=(incident:Incident)=>[['Titel','Vastgelegd (UTC)','Breedte (px)','Hoogte (px)'],
  ...(incident.photos??[]).map(photo=>[photo.title,photo.at,photo.width,photo.height])]
const documentRows=(incident:Incident)=>[['Bestandsnaam','Formaat','Grootte (bytes)','Vastgelegd (UTC)'],
  ...(incident.documents??[]).map(document=>[document.name,document.format.toUpperCase(),document.size,document.at])]
export function printReport(tab:Window,config:Config,incident:Incident,image:string|undefined,weather:Weather|null,analysis:Analysis|null,includePhotos=false){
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
  if(incident.archivedAt)rows.push(['Gearchiveerd op',dateTime(incident.archivedAt)])
  const table=(rows:unknown[][])=>{
    const element=put('table','')
    rows.forEach(row=>{const tr=put('tr','',element);row.forEach(cell=>put('td',String(cell??'—'),tr))})
  }
  table(rows.map(([label,value])=>[label,value||'—']))
  if(config.reportMap&&!incident.archivedAt){
    put('h2','Kaartuitsnede')
    if(image){const pic=doc.createElement('img');pic.alt='Kaartbeeld zoals zichtbaar bij export';pic.src=image;doc.body.append(pic)}
    else put('p','Kaartbeeld niet beschikbaar.')
  }
  put('h2','Tijdlijn')
  table([['Tijdstip','Categorie','Notitie','Regel-ID','Correctie op','Actie-ID','Momentopname-ID',...(incident.samples?.length?['Monster-ID']:[]),
    ...(incident.mapObjects?.length?['Kaartobject-ID']:[])],
    ...[...incident.log].sort((a,b)=>a.at.localeCompare(b.at)).map(e=>[dateTime(e.at),e.category,e.text,e.id,e.correctionOf??'',e.actionItemId??'',e.snapshotId??'',
      ...(incident.samples?.length?[e.sampleId??'']:[]),...(incident.mapObjects?.length?[e.mapObjectId??'']:[])])])
  if(incident.actionItems?.length){put('h2','Actielijst');table(actionRows(incident))}
  if(incident.photos?.length){
    put('h2','Testfoto’s')
    table(photoRows(incident))
    if(includePhotos)for(const photo of incident.photos){
      put('h3',photo.title)
      const picture=doc.createElement('img');picture.alt=photo.title;picture.src=photoUrl(photo);doc.body.append(picture)
    }
  }
  if(incident.documents?.length){put('h2','Testdocumenten');table(documentRows(incident))}
  const bob=bobRows(incident)
  if(bob.length){put('h2','Beeld-, oordeel- en besluitvorming');table(bob)}
  if(incident.sitrep?.text.trim()){put('h2','SITRAP-concept');put('p',incident.sitrep.text)}
  if(incident.snapshots?.length){put('h2','Historische bronmomentopnamen');table(snapshotRows(incident,dateTime))}
  if(incident.mapObjects?.length){put('h2','Vastgelegde kaartobjecten');table(mapObjectRows(incident,dateTime))}
  if(incident.population?.length){
    put('h2','Vastgelegde bevolkingsanalyses')
    incident.population.forEach(snapshot=>{
      put('h3',dateTime(snapshot.savedAt)+' · CBS '+snapshot.result.resolution+' m')
      if(snapshot.notes)put('p',snapshot.notes)
      table(populationRows(snapshot.result))
    })
  }
  if(incident.samples?.length){
    put('h2','Monsterneming')
    put('p',sampleNotice)
    incident.samples.forEach(sample=>{
      put('h3',sample.number+' · '+sample.kind)
      table([['Genomen op',dateTime(sample.takenAt)],['WGS84',coordinateLabel(sample.position)],['RD',sampleRD(sample.position)?.join(', ')??'—'],['Omschrijving',sample.description||'—'],
        ['Omstandigheden',sample.conditions||'—'],['Bevindingen',sample.observations||'—'],['Overdrachtsnotitie',sample.transfer||'—']])
    })
  }
  if(incident.handover?.text.trim()){put('h2','Overdrachtsconcept');put('p',incident.handover.text)}
  if(!incident.archivedAt){
    put('h2','Meteorologie')
    if(weather) table([['Bron','Open-Meteo (modeldata) · opgehaald '+dateTime(weather.received)],['Modeltijd',dateTime(weather.current.at)],
      ['Wind',weather.current.speed+' km/u uit '+weather.current.direction+'°'],['Volgend modeluur',weather.hours[0]?dateTime(weather.hours[0].at)+' · '+weather.hours[0].speed+' km/u uit '+weather.hours[0].direction+'°':'—']])
    else put('p','Geen actuele, bijpassende meteorologie opgenomen.')
    put('h2','Omgevingsanalyse')
    if(analysis){put('p',describeAnalysisArea(analysis,config.units)+' · '+dateTime(analysis.at)+' · afstanden indicatief.');table(resultRows(analysis))}
    else put('p','Geen analyse op deze locatie opgenomen.')
  }
  if(incident.p2000?.length){
    put('h2','Gekoppelde P2000-alarmeringen')
    put('p',p2000Notice)
    const link=(text:string,url:string,parent:HTMLElement)=>{
      const node=doc.createElement('a');node.textContent=text;node.href=url;node.target='_blank';node.rel='noreferrer';parent.append(node)
    }
    incident.p2000.forEach(attachment=>{
      put('h3',p2000Title(attachment.alert))
      put('p',p2000ContextLabel(attachment)+' · opgehaald '+dateTime(attachment.at))
      if(attachment.cluster){
        const paragraph=put('p',attachment.cluster.alerts.length+' van '+attachment.cluster.count+' meldingen in het broncluster · ')
        link('Broncluster op Zwaailicht.nl',attachment.cluster.url,paragraph)
      }
      const items=put('ul','')
      p2000LinkedAlerts(attachment).forEach(alert=>{
        const item=put('li',[dateTime(alert.at),p2000Title(alert),alert.priority,alert.units.join(', ')].filter(Boolean).join(' · ')+' · ',items)
        link('Melding op Zwaailicht.nl',alert.url,item)
      })
      if(attachment.units.length){
        put('p','Genoemde eenheden, posten of ontvangers')
        const units=put('ul','')
        attachment.units.forEach(unit=>{
          const item=put('li',unit.name+(unit.services.length?' · '+unit.services.map(id=>p2000Services[id].name).join(', '):''),units)
          if(unit.url){item.append(' · ');link('Eenheid op Zwaailicht.nl',unit.url,item)}
        })
      }else put('p','De bron vermeldt geen namen van eenheden, posten of ontvangers.')
    })
  }
  if(!incident.archivedAt){
    put('h2','Bronnen')
    config.layers.filter(l=>l.active||l.id===config.baseline).forEach(l=>put('p',[l.name,l.credit,l.license,l.url].filter(Boolean).join(' · ')))
  }
  put('p','Lokale demonstratieregistratie. Indicatieve kaartobjecten en brondekking vragen controle.')
  tab.focus()
}
