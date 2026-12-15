import {asbestosCredit,asbestosLayerId,asbestosMetadata,asbestosNote,asbestosService} from './services/asbestos'
import {populationCategory,populationLayers} from './features/population/catalog'
import {isTerrainLayer,terrainCredit,terrainId,terrainNote,terrainService,type TerrainFilters} from './services/terrainManagement'
import {planningLayers} from './features/planning/catalog'

export type Coordinate = [number, number]
export const protocols = ['WMS','WMTS','WFS','GeoJSON','KML','XYZ','OGC API Features','ArcGIS FeatureServer','ArcGIS MapServer','Vector tiles'] as const
export type Layer = {
  id:string; name:string; category:string; protocol:typeof protocols[number]; url:string;
  layer:string; credit:string; license?:string; base?:boolean; dark?:boolean;
  active:boolean; opacity:number; favorite:boolean; analysisType?:string; maxZoom?:number; wfsAxis?:'latlon';
  sourcePage?:string; sourceNote?:string; wmsStyle?:string; minZoom?:number; terrainFilters?:TerrainFilters
}
export const profileAnalysisModes=['circle','upwind','downwind'] as const
export type ProfileAnalysis={radius:number;mode:typeof profileAnalysisModes[number];angle:number}
export type Profile = {id:string; name:string; steps:string[]; layers:string[];analysis?:ProfileAnalysis}
export type Config = {
  version:1; catalogRevision?:1|2|3|4|5|6; name:string; organization:string; logo:string; primary:string; secondary:string;
  mapProfiles?:Profile[];
  center:Coordinate; zoom:number; baseline:string; theme:'light'|'dark'|'system'; units:'metric'|'imperial';
  distances:number[]; layers:Layer[]; incidentTypes:Profile[]; complaintTypes:Profile[]; reportTitle:string; reportMap:boolean; weather:boolean;
}
const layer = (id:string,name:string,category:string,protocol:Layer['protocol'],url:string,key:string,credit:string,extra:Partial<Layer>={}):Layer =>
  ({id,name,category,protocol,url,layer:key,credit,active:false,opacity:1,favorite:false,...extra})
const service = 'https://service.pdok.nl/'
const brt = service+'kadaster/brt-achtergrondkaart/wmts/v2_0'
const boundaries = service+'kadaster/brk-bestuurlijke-gebieden/wms/v1_0'
const photo = service+'hwh/luchtfotorgb/wmts/v1_0'
const standard = {base:true,license:'CC BY 4.0'}
const pdok = {license:'Zie bronmetadata PDOK'}
const utrecht='https://services.geodata-utrecht.nl/geoserver/'
const provincial=(id:string,name:string,serviceName:string,key:string,sourcePage:string,sourceNote:string)=>layer(
  id,name,'Provincie Utrecht','WMS',utrecht+serviceName+'/wms',key,'Provincie Utrecht',
  {license:'Publiek domein',opacity:.65,sourcePage,sourceNote},
)
const provincialLayers=[
  provincial('utrecht-waterzones','Grondwaterbeschermingszones','w01_2_grondwater','Grondwaterbeschermingszones',
    'https://data.overheid.nl/dataset/82249-grondwaterbeschermingszones','Provinciale dekking. Waterwingebieden, beschermingsgebieden, boringsvrije zones en 100-jaarsaandachtsgebieden.'),
  provincial('utrecht-soil','Bodemopbouw (kaart 2024)','m01_2_bodem','Bodemkaart_2024',
    'https://data.overheid.nl/dataset/83720-bodemkaart-2024','Provinciale uitsnede van de BRO-bodemkaart 2024. Geeft bodemopbouw en geen meting van verontreiniging op het perceel.'),
  provincial('utrecht-lead','Loodverwachting in de bodem','m01_2_bodem','Loodverwachtingskaart',
    'https://data.overheid.nl/en/dataset/66452-loodverwachtingskaart','Verwachting op gebiedsniveau. Voor uitsluitsel op een locatie is bodemonderzoek nodig.'),
  provincial('utrecht-groundwater-nuisance','Risicogebieden grondwateroverlast','w01_2_grondwater','Blauwe_Agenda_Risicogebieden_grondwateroverlast_huidig',
    'https://data.overheid.nl/dataset/75451-blauwe-agenda-risicogebieden-grondwateroverlast-huidig','Blauwe Agenda, modelperiode 2012–2019. Geeft een kansgebied en geen actuele waterstand.'),
]
const registered={license:'Zie REV-bronvoorwaarden',opacity:.65,sourcePage:'https://www.registerexterneveiligheid.nl/kaartbeelden',sourceNote:'Geregistreerd aandachtsgebied volgens het REV. Raadpleeg de actuele incidentinformatie voor verspreiding en maatregelen.'}
const hydro={license:'CC BY-NC-ND 4.0 (brondata)',sourcePage:'https://api.pdok.nl/hwh/waterschappen-hydrografie/ogc/v1'}
const operationalLayers=[
  layer('waterboards','Waterschapsgrenzen','Grenzen','WMS',service+'hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0','waterschap','Waterschappen · PDOK',{...pdok,opacity:.6,sourcePage:'https://www.pdok.nl/ogc-webservices/-/article/waterschappen-waterschapsgrenzen-imso'}),
  layer('hydro','Waterlopen en waterlichamen','Water','WMS',service+'hwh/waterschappen-hydrografie/wms/v2_0','HY.PhysicalWaters.Waterbodies','Waterschappen · PDOK',{...hydro,sourceNote:'Hydrografische geometrie. Stromingsrichting en hydrologische verbindingen vereisen aanvullende gegevens.'}),
  layer('hydro-works','Waterbouwkundige objecten','Water','WMS',service+'hwh/waterschappen-hydrografie/wms/v2_0','HY.PhysicalWaters.ManMadeObject','Waterschappen · PDOK',hydro),
  layer('bro-decisions','Bodemverontreiniging · geregistreerde BRO-locaties','Bodem','WMS',service+'tno/bro-overheidsbesluit-bodemverontreiniging/wms/v1_0','sld_soil_location','BRO · PDOK',{...pdok,opacity:.65,sourcePage:'https://www.pdok.nl/-/nieuwe-bro-dataset-overheidsbesluit-bodemverontreiniging-sld-bij-pdok-beschikbaar',sourceNote:'Historische besluiten worden nog aangeleverd. Een lege kaart sluit verontreiniging niet uit.'}),
  layer('ahn','Maaiveldhoogte (AHN/DTM)','Terrein','WMS',service+'rws/hoogte/dtm/wms/v1_0','EL.GridCoverage','Rijkswaterstaat · PDOK',{license:'CC0 1.0',opacity:.65,sourcePage:'https://data.overheid.nl/dataset/47b9ba38-d47c-44da-b4f0-f2b850039239'}),
  ...(['brand','explosie','gifwolk'] as const).map(kind=>layer('rev-area-'+kind,'REV · geregistreerd '+kind+'aandachtsgebied','Externe veiligheid','WMS','https://rev-portaal.nl/geoserver/wms',
    ['ev','bl','bn'].map(group=>'rev_public:'+group+'_'+kind+'aandachtsgebieden').join(','),'Register Externe Veiligheidsrisico’s',registered)),
]
export const operationalProfiles:Profile[]=[
  ['brand','Brand en rook',['rev','vulnerable','water','groundwater','bag']],
  ['geur','Geur',['rev','bgt','bag']],
  ['dumping','Afval en dumping',['parcel','bro-decisions','hydro','bag']],
  ['water','Waterverontreiniging',['hydro','hydro-works','waterboards','rws','groundwater']],
  ['geluid','Geluid',['quiet','rail','bgt','bag']],
  ['licht','Licht',['bag','nature','nnn']],
  ['trillingen','Trillingen',['rail','bgt','bag']],
  ['stof','Stof en asbest',['bag','vulnerable','bgt']],
  ['natuur','Natuurincident',['nature','nnn','hydro','groundwater']],
  ['natuurbrand','Natuurbrand',['nature','nnn','bgt','water','vulnerable']],
  ['stoffen','Gevaarlijke stoffen',['rev','vulnerable','rev-area-brand','rev-area-explosie','rev-area-gifwolk','water','groundwater']],
  ['bodem','Bodemverontreiniging',['bro-decisions','groundwater','parcel','hydro']],
].map(([id,name,layers])=>({id:'kaart-'+id,name:name as string,steps:[],layers:layers as string[]}))
const asbestosRoofs=layer(asbestosLayerId,'Asbestverdachte daken · Utrecht (ODU)','Asbest','ArcGIS FeatureServer',asbestosService,'',asbestosCredit,{
  opacity:.8,sourcePage:asbestosMetadata,sourceNote:asbestosNote+' Zoom in op gebouwen en tik op een dakcontour voor de gegevens.',
})
const terrainLayer=layer(terrainId,'Terreinbeheerders','Natuur en landschap','ArcGIS MapServer',terrainService,'1',terrainCredit,{
  opacity:.75,sourcePage:terrainService,sourceNote:terrainNote,license:'Publieke leesdienst · hergebruiklicentie niet vermeld',
})
export const defaults:Config = {
  version:1,catalogRevision:6,name:'OvD-OD',organization:'Omgevingsdienst',logo:'',primary:'#087f70',secondary:'#12283a',
  center:[5.20,52.09],zoom:10,baseline:'brt',theme:'system',units:'metric',distances:[100,250,500,1000,2000,5000,10000],
  weather:true,reportTitle:'Incidentrapport',reportMap:true,
  layers:[
    layer('brt','BRT Topografie','Achtergrond','WMTS',brt,'standaard','Kadaster · PDOK',standard),
    layer('dark','Donkere topografie','Achtergrond','WMTS',brt,'grijs','Kadaster · PDOK',{...standard,dark:true}),
    layer('osm','OpenStreetMap','Achtergrond','XYZ','https://tile.openstreetmap.org/{z}/{x}/{y}.png','','OpenStreetMap-bijdragers',{base:true,license:'ODbL · openstreetmap.org/copyright',maxZoom:19}),
    layer('photo','Actuele luchtfoto','Achtergrond','WMTS',photo,'Actueel_ortho25','Samenwerkingsverband Beeldmateriaal · PDOK',standard),
    layer('bag','BAG-panden','Gebouwen','WMS',service+'kadaster/bag/wms/v2_0','pand','Kadaster · PDOK',pdok),
    layer('bgt','BGT-wegdelen','Infrastructuur','OGC API Features','https://api.pdok.nl/lv/bgt/ogc/v1/collections/wegdeel/items','','Landelijke Voorziening BGT · PDOK',{...pdok,analysisType:'Wegdeel'}),
    layer('parcel','Kadastrale percelen','Grenzen','WMS',service+'kadaster/brk-kadastrale-kaart/wms/v5_0','Perceel','Kadaster · PDOK',pdok),
    layer('municipal','Gemeentegrenzen','Grenzen','WMS',boundaries,'Gemeentegebied','Kadaster · PDOK',pdok),
    layer('province','Provinciegrenzen','Grenzen','WMS',boundaries,'Provinciegebied','Kadaster · PDOK',pdok),
    layer('safety-regions','Veiligheidsregio’s (2025)','Grenzen','WMS',service+'cbs/gebiedsindelingen/2025/wms/v1_0','veiligheidsregio_gegeneraliseerd','CBS · PDOK',pdok),
    layer('nature','Natura 2000','Natuur','WMS',service+'rvo/natura2000/wms/v1_0','natura2000:lnv_natura2000','RVO · PDOK',pdok),
    layer('nature-vector','Natura 2000 (vector)','Natuur','WFS',service+'rvo/beschermde-gebieden/natura2000/wfs/v2_0','beschermde-gebieden:protectedsite','RVO · PDOK',{...pdok,analysisType:'Natura 2000-gebied',wfsAxis:'latlon'}),
    layer('cdda','Nationaal beschermde gebieden','Natuur','WMS',service+'rvo/nationaal-beschermde-gebieden-cdda/wms/v1_0','cdda','RVO · PDOK',pdok),
    layer('nnn','Natuurnetwerk Nederland','Natuur','WMS',service+'provincies/natuurnetwerk-nederland/wms/v1_0','PS.ProtectedSitesSpecialAreaOfConservation','Provincies · PDOK',pdok),
    layer('quiet','Stiltegebieden','Natuur','WMS',service+'provincies/stiltegebieden/wms/v1_0','ProtectedSitesNatureConservation','Provincies · PDOK',pdok),
    layer('groundwater','Grondwaterbeschermings- en waterwingebieden','Water','WMS',service+'provincies/grondwaterbeschermingsgebieden/wms/v1_0','AM.DrinkingWaterProtectionArea','Provincies · PDOK',pdok),
    layer('rail','Hoofdspoorwegen (Richtlijn Omgevingslawaai)','Infrastructuur','WMS',service+'ienw/hoofdspoorwegen-omgevingslawaai-geharmoniseerd/wms/v1_0','TN.RailTransportNetwork.RailwayLink','IenW · PDOK',pdok),
    layer('rev','Risicovolle activiteiten (REV)','Externe veiligheid','WFS','https://rev-portaal.nl/geoserver/wfs','rev_public:ev_locatie_activiteiten','Register Externe Veiligheidsrisico’s',{analysisType:'REV-locatie activiteit',license:'Zie REV-bronvoorwaarden'}),
    layer('vulnerable','Kwetsbare gebouwen en locaties (REV)',populationCategory,'WFS','https://rev-portaal.nl/geoserver/wfs','rev_public:kgl_public','Register Externe Veiligheidsrisico’s',{analysisType:'REV-registratie kwetsbare locatie',license:'Zie REV-bronvoorwaarden'}),
    layer('rws','Meetlocaties oppervlaktewater','Water','WMS','https://geo.rijkswaterstaat.nl/services/ogc/hws/DDAPI20/ows','locaties','Rijkswaterstaat',{license:'Zie metadata Rijkswaterstaat'}),
    layer('water','Waterdelen','Water','OGC API Features','https://api.pdok.nl/lv/bgt/ogc/v1/collections/waterdeel/items','','Landelijke Voorziening BGT · PDOK',{...pdok,analysisType:'Waterdeel'}),
    layer('buildings','BAG-panden (vector)','Gebouwen','OGC API Features','https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items','','Kadaster · PDOK',{license:'Public Domain Mark 1.0',analysisType:'BAG-pand'}),
    layer('brt-vector','BRT-vectorobjecten','Infrastructuur','Vector tiles','https://api.pdok.nl/kadaster/brt-achtergrondkaart/ogc/v1/tiles/WebMercatorQuad/{z}/{y}/{x}?f=mvt','','Kadaster · PDOK',{license:'CC BY 4.0',maxZoom:19}),
    ...provincialLayers,
    ...operationalLayers,
    asbestosRoofs,
    ...populationLayers,
    terrainLayer,
    ...planningLayers,
  ],
  incidentTypes:['Bedrijfsbrand','Natuurbrand','Bodemverontreiniging','Oppervlaktewaterverontreiniging','Drugsdumping','Asbestincident','Ongeval met gevaarlijke stoffen','Lekkage','Emissie naar de lucht','Geurincident','Illegale afvaldumping','Milieucriminaliteit','Overige incidenten'].map((name,i)=>({
    id:'incident-'+i,name,steps:['Bevestig locatie en aanvangstijd','Leg zichtbare waarnemingen vast','Noteer afspraken en vervolgacties'],
    layers:i===1?['nature']:i===3?['water','rws']:i===0||i===6?['bag','rev','vulnerable']:['bag'],
  })),
  complaintTypes:[
    ['Afval','Leg soort en locatie van het afval vast','bag'],
    ['Geluid','Noteer tijdstip, duur en karakter van het geluid','quiet'],
    ['Geur','Noteer geuraard, intensiteit en windrichting','bag'],
    ['Licht','Noteer richting en duur van de lichtbron','bag'],
    ['Trillingen','Noteer momenten, duur en mogelijke oorsprong','bgt'],
    ['Stof','Noteer zichtbaarheid, duur en windrichting','bag'],
  ].map(([name,step,id],i)=>({id:'complaint-'+i,name,steps:['Leg de klachtlocatie vast',step],layers:[id]})),
}
export function updateCatalog(config:Config):Config{
  if(config.catalogRevision===6)return config
  const additions=[...(config.catalogRevision===undefined?provincialLayers:[]),
    ...(config.catalogRevision===undefined||config.catalogRevision===1?operationalLayers:[]),
    ...(![4,5].includes(config.catalogRevision??0)?[...(config.catalogRevision===3?[]:[asbestosRoofs]),...populationLayers]:[]),
    ...(config.catalogRevision===5?[]:[terrainLayer]),...planningLayers]
  const extras=additions.filter(layer=>!config.layers.some(existing=>existing.id===layer.id))
  const layers=config.layers.map(layer=>layer.id==='vulnerable'&&layer.category==='Externe veiligheid'&&layer.url==='https://rev-portaal.nl/geoserver/wfs'
    ?{...layer,category:populationCategory}:layer)
  return {...config,catalogRevision:6,layers:[...layers,...extras.slice(0,100-layers.length)]}
}
const obj = (x:unknown): x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x)
const str = (x:unknown,max=200):x is string => typeof x==='string' && x.length<=max
const num = (x:unknown,min:number,max:number):x is number => typeof x==='number' && Number.isFinite(x) && x>=min && x<=max
const flag = (x:unknown):x is boolean => typeof x==='boolean'
const idPattern = /^[a-zA-Z0-9_-]+$/
export function safeUrl(s:unknown) {
  if (!str(s,2500)) return false
  try { const u=new URL(s); return u.protocol==='https:' && !u.username && !u.password && !u.hash } catch { return false }
}
export function validateConfig(x:unknown):Config {
  if(!obj(x) || x.version!==1 || (x.catalogRevision!==undefined&&![1,2,3,4,5,6].some(revision=>revision===x.catalogRevision)) || !str(x.name) || !x.name.trim() || !str(x.organization) || !str(x.reportTitle)
    || !str(x.logo,1_400_000) || (x.logo && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.logo))
    || ![x.primary,x.secondary].every(v=>str(v,7) && /^#[\da-f]{6}$/i.test(v))
    || !Array.isArray(x.center) || x.center.length!==2 || !num(x.center[0],-180,180) || !num(x.center[1],-85,85)
    || !num(x.zoom,2,21) || !['light','dark','system'].includes(String(x.theme)) || !['metric','imperial'].includes(String(x.units))
    || !flag(x.weather) || !flag(x.reportMap) || !Array.isArray(x.distances) || !x.distances.length || x.distances.length>25
    || !x.distances.every(v=>num(v,10,20000)) || !Array.isArray(x.layers) || x.layers.length>100) throw Error('Ongeldige configuratie of versie.')
  const ids=new Set<string>()
  for(const l of x.layers){
    if (!obj(l) || !str(l.id,80) || !idPattern.test(l.id) || ids.has(l.id) || !str(l.name) || !l.name.trim()
      || !str(l.category) || !str(l.layer) || !str(l.credit) || !safeUrl(l.url) || !protocols.some(p=>p===l.protocol)
      || !num(l.opacity,0,1) || !flag(l.active) || !flag(l.favorite) || (l.base!==undefined && !flag(l.base))
      || (l.dark!==undefined && !flag(l.dark)) || (l.maxZoom!==undefined && !num(l.maxZoom,0,24))
      || (l.minZoom!==undefined && !num(l.minZoom,0,21)) || (l.wmsStyle!==undefined&&(l.protocol!=='WMS'||!str(l.wmsStyle,150)))
      || (l.license!==undefined && !str(l.license)) || (l.analysisType!==undefined && !str(l.analysisType))
      || (l.sourcePage!==undefined&&!safeUrl(l.sourcePage)) || (l.sourceNote!==undefined&&!str(l.sourceNote,500))
      || (l.wfsAxis!==undefined && (l.protocol!=='WFS'||l.wfsAxis!=='latlon'))) throw Error('Ongeldige of dubbele kaartlaag.')
    ids.add(l.id)
    if(l.terrainFilters!==undefined&&(!isTerrainLayer(l as Layer)||!obj(l.terrainFilters)||!flag(l.terrainFilters.activeOnly)||
      !Array.isArray(l.terrainFilters.managers)||l.terrainFilters.managers.length>200||
      !l.terrainFilters.managers.every(name=>str(name,200)&&name.trim())))throw Error('Ongeldig terreinbeheerdersfilter.')
  }
  if (!x.layers.some(l=>l.id===x.baseline && l.base)) throw Error('Kies een bestaande standaardachtergrond.')
  for(const profiles of [x.incidentTypes,x.complaintTypes,x.mapProfiles??[]]){
    if(!Array.isArray(profiles) || profiles.length>50 || (!profiles.length&&(profiles===x.incidentTypes||profiles===x.complaintTypes))) throw Error('Ongeldige typen of thema’s.')
    const keys=new Set<string>()
    for(const p of profiles) {
      if(!obj(p) || !str(p.id,80) || !idPattern.test(p.id) || keys.has(p.id) || !str(p.name) || !p.name.trim()
        || !Array.isArray(p.steps) || p.steps.length>40 || !p.steps.every(s=>str(s,300))
        || !Array.isArray(p.layers) || p.layers.length>20 || !p.layers.every(id=>str(id) && ids.has(id))) throw Error('Ongeldig profiel of kaartlaagkoppeling.')
      const analysis=p.analysis
      if(analysis!==undefined&&(!obj(analysis)||!num(analysis.radius,10,20_000)||!Number.isInteger(analysis.radius)||
        !profileAnalysisModes.some(mode=>mode===analysis.mode)||!num(analysis.angle,1,180)||!Number.isInteger(analysis.angle))){
        throw Error('Ongeldig analysevoorstel bij '+p.name+'. Kies een afstand van 10 t/m 20.000 m en een openingshoek van 1 t/m 180 graden.')
      }
      keys.add(p.id)
    }
  }
  return x as unknown as Config
}
