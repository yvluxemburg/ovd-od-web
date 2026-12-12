import type {Layer} from '../../config'

export type Resolution=100|500
export const reportYear=2024
export const populationCategory='Bevolking en kwetsbaarheid'
export const cbsSource='CBS Vierkantstatistieken · PDOK'
export const cbsPage='https://www.cbs.nl/nl-nl/dossier/nederland-regionaal/geografische-data/kaart-van-100-meter-bij-100-meter-met-statistieken'
export const populationFields={
  aantalInwoners:'Inwoners',
  aantalInwoners0Tot15Jaar:'0–14 jaar',
  aantalInwoners15Tot25Jaar:'15–24 jaar',
  aantalInwoners25Tot45Jaar:'25–44 jaar',
  aantalInwoners45Tot65Jaar:'45–64 jaar',
  aantalInwoners65JaarEnOuder:'65 jaar en ouder',
  aantalMannen:'Mannen',
  aantalVrouwen:'Vrouwen',
  aantalPartHuishoudens:'Particuliere huishoudens',
  aantalEenpersoonshuishoudens:'Eenpersoonshuishoudens',
  aantalMeerpersoonshuishoudensZonderKind:'Meerpersoonshuishoudens zonder kinderen',
  aantalEenouderhuishoudens:'Eenouderhuishoudens',
  aantalTweeouderhuishoudens:'Tweeouderhuishoudens',
  aantalWoningen:'Woningen',
}
export type PopulationField=keyof typeof populationFields
export const fieldKeys=Object.keys(populationFields) as PopulationField[]
export const gridKey=(size:Resolution)=>'crs28992res'+size+'m'
export const wmsLayer=(size:Resolution)=>'vierkant_'+size+'m'
const base=(size:Resolution)=>'https://service.pdok.nl/cbs/vierkantstatistieken'+size+'m/'+reportYear+'/'
export const cbsWfs=(size:Resolution)=>base(size)+'wfs/v1_0'
export const cbsType=(size:Resolution)=>size===100?'vierkantstatistieken100m:vierkant_100m':'vierkantstatistieken500m:Vierkant500M2024'

const populationStyles=[
  ['population-100','Bevolkingsdichtheid · 100 m',100,'aantal_inwoners'],
  ['population-500','Bevolkingsdichtheid · 500 m',500,'aantal_inwoners'],
  ['population-young','Inwoners jonger dan 15 jaar',100,'aantal_inwoners_0_tot_15_jaar'],
  ['population-old','Inwoners van 65 jaar en ouder',100,'aantal_inwoners_65_jaar_en_ouder'],
  ['population-households','Particuliere huishoudens',100,'aantal_part_huishoudens'],
  ['population-homes','Woningen',100,'aantal_woningen'],
] as const
export const populationLayers:Layer[]=populationStyles.map(([id,name,size,style])=>({
  id,name,category:populationCategory,protocol:'WMS',url:base(size)+'wms/v1_0',layer:wmsLayer(size),
  wmsStyle:(size===100?'cbsvierkant100m_':'cbsvierkanten500m_')+style,
  minZoom:size===100?13:8,credit:cbsSource,license:'CC BY 4.0',sourcePage:cbsPage,active:false,favorite:false,opacity:.65,
  sourceNote:'Peildatum 1 januari '+reportYear+' · '+size+' × '+size+' m · zichtbaar vanaf zoom '+(size===100?14:9)+
    '. De bronlegenda toont aantallen per vierkant. Kaartvlakken zonder kleur kunnen ontbreken of afgeschermd zijn.',
}))
export const populationLayerSize=(source:Pick<Layer,'id'> & Partial<Pick<Layer,'url'>>):Resolution|undefined=>
  populationLayers.some(layer=>layer.id===source.id&&layer.url===source.url)?source.id==='population-500'?500:100:undefined
export function populationLegend(layer:Layer){
  const size=populationLayerSize(layer)
  if(size&&populationLayers.some(item=>item.id===layer.id&&item.wmsStyle===layer.wmsStyle))return layer.url+'/legend/'+wmsLayer(size)+'/'+layer.wmsStyle+'.png'
}

export type PublishedValue=number|'withheld'|'unavailable'
export function readPublished(raw:unknown):PublishedValue{
  const value=typeof raw==='number'||typeof raw==='string'&&/^-?\d+$/.test(raw)?Number(raw):NaN
  if(Number.isSafeInteger(value)&&value>=0)return value
  return value===-99997?'withheld':'unavailable'
}
export const valueLabel=(value:PublishedValue)=>typeof value==='number'?value.toLocaleString('nl-NL'):
  value==='withheld'?'Niet gepubliceerd (geheimhouding of laag aantal)':'Geen gepubliceerde waarde'
