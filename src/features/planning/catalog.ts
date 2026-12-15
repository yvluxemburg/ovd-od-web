import type {Layer} from '../../config'

export const planningCategory='Planologie en omgevingsrecht'
export const planningWarning='Let op: deze informatie is indicatief en gebaseerd op periodiek bijgewerkte openbare datasets. Raadpleeg voor juridisch geldende regels en actuele omgevingsdocumenten altijd Regels op de kaart in het Omgevingsloket.'
export const planningScope='Puntbevraging. De bronnen geven hiermee geen inventarisatie of oppervlakte voor het gehele onderzoeksgebied.'
export const rulesMap='https://omgevingswet.overheid.nl/regels-op-de-kaart/'
export const planningSources={
  imro:{name:'Ruimtelijke plannen (IMRO)',service:'ruimtelijke-plannen',page:'ruimtelijke-plannen',
    note:'PDOK actualiseert deze Wro/Bro-dataset halfjaarlijks. De status en datum horen bij de bronregistratie.'},
  inspire:{name:'Gepland landgebruik (INSPIRE)',service:'ruimtelijke-plannen-gepland-landgebruik',page:'gepland-landgebruik-inspire-geharmoniseerd-',
    note:'Geharmoniseerd gepland landgebruik uit ruimtelijke plannen. Een geplande gebruiksfunctie zegt niets over het feitelijke gebruik.'},
  dso:{name:'Omgevingswet (DSO-LV)',service:'omgevingswet-planned-land-use',page:'gepland-landgebruik-dso-lv-omgevingswet-inspire-geharmoniseerd',
    note:'INSPIRE-product uit gepubliceerde omgevingsdocumenten. De kaart bevat een selectie van gebiedsaanwijzingen en regels.'},
} as const
export type PlanningSource=keyof typeof planningSources
const imroLayers=[
  ['enkelbestemming','Enkelbestemmingen','Bestemmingen'],['dubbelbestemming','Dubbelbestemmingen','Bestemmingen'],
  ['bouwvlak','Bouwvlakken','Aanduidingen'],['bouwaanduiding','Bouwaanduidingen','Aanduidingen'],['figuur','Figuren','Aanduidingen'],
  ['functieaanduiding','Functieaanduidingen','Aanduidingen'],['gebiedsaanduiding','Gebiedsaanduidingen','Aanduidingen'],
  ['lettertekenaanduiding','Lettertekenaanduidingen','Aanduidingen'],['maatvoering','Maatvoering','Aanduidingen'],
  ['bestemmingsplangebied','Bestemmingsplangrenzen','Plangrenzen','plangebied'],['plangebied','Plangebieden','Plangrenzen'],
  ['plangebied_pcp','Plangebieden PCP','Overige planobjecten','plangebied'],
  ['provinciaalcomplex','Provinciale complexen','Overige planobjecten','complex'],
  ['provinciaalgebied','Provinciale gebieden','Overige planobjecten','gebied'],
  ['provinciaalplangebied','Provinciale plangebieden','Overige planobjecten','plangebied'],
  ...(['besluitgebied','besluitsubvlak','besluitvlak'] as const).flatMap(type=>['a','p','x'].map(suffix=>[
    type+'_'+suffix,type[0].toUpperCase()+type.slice(1)+' ('+suffix.toUpperCase()+')','Besluitobjecten',type,
  ])),
  ...[['complex','gp'],['gebied','prg'],['plangebied','gpr'],['verklaring','p']].flatMap(([type,suffixes])=>
    [...suffixes].map(suffix=>['structuurvisie'+type+'_'+suffix,'Structuurvisie '+type+' ('+suffix.toUpperCase()+')','Structuurvisies',type==='verklaring'?'gebied':type])),
]
const inspireLayers=[
  ['LU.SpatialPlan','Plangebieden','SpatialPlan'],
  ['LU.ZoningElement','Gepland landgebruik','ZoningElement'],
  ['LU.SupplementaryRegulation','Aanvullende gebiedsregels','SupplementaryRegulation'],
]
type Entry={source:PlanningSource;group:string;layer:Layer}
function entry(source:PlanningSource,group:string,layer:string,name:string,wmsStyle:string):Entry{
  const spec=planningSources[source]
  return {source,group,layer:{id:'plan-'+source+'-'+layer.replace('LU.','').toLowerCase(),name,category:planningCategory,protocol:'WMS',
    url:'https://service.pdok.nl/kadaster/'+spec.service+'/wms/v1_0',layer,credit:'Kadaster · PDOK',
    sourcePage:'https://www.pdok.nl/ogc-webservices/-/article/'+spec.page,sourceNote:spec.note,wmsStyle,opacity:.65,active:false,favorite:false}}
}
export const planningCatalog=[
  ...imroLayers.map(([layer,name,group,style])=>entry('imro',group,layer,name,style??layer)),
  ...(['inspire','dso'] as const).flatMap(source=>inspireLayers.map(([layer,name,style])=>entry(source,'',layer,
    source==='dso'?['Omgevingsdocumenten','Gebiedsaanwijzingen','Aanvullende gebiedsaanwijzingen'][inspireLayers.findIndex(row=>row[0]===layer)]:name,
    'LandUse.'+style+'.Default'))),
]
export const planningLayers=planningCatalog.map(item=>item.layer)
const registered=new Map(planningCatalog.map(item=>[item.layer.id,item]))
export function planningEntry(layer:Pick<Layer,'id'> & Partial<Pick<Layer,'url'|'protocol'|'layer'>>){
  const item=registered.get(layer.id)
  return item&&layer.url===item.layer.url&&layer.layer===item.layer.layer&&layer.protocol==='WMS'?item:undefined
}
export function planningLegend(layer:Layer){
  const entry=planningEntry(layer)
  return entry?entry.layer.url+'/legend/'+entry.layer.layer+'/'+entry.layer.wmsStyle+'.png':undefined
}
