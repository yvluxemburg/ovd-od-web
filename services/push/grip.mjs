const source='https://zwaailicht.nl/api/v1/'
const provinces='https://service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wms/v1_0'
const userAgent='OvD-OD Web Push (+https://github.com/yvluxemburg/ovd-od-web)'
export const provinceNames=new Map([
  ['20','Groningen'],['21','Fryslân'],['22','Drenthe'],['23','Overijssel'],['24','Flevoland'],['25','Gelderland'],
  ['26','Utrecht'],['27','Noord-Holland'],['28','Zuid-Holland'],['29','Zeeland'],['30','Noord-Brabant'],['31','Limburg'],
])
export const alertId=value=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(value)?value:null
const recognizableTest=/\b(?:oefen\w*|systeemtest\w*|proefalarm\w*|test(?:melding|alarm|bericht|oproep|signaal)?|afschal\w*|afgeschaald|einde grip)\b/i

async function json(url){
  const response=await fetch(url,{headers:{Accept:'application/json','User-Agent':userAgent},signal:AbortSignal.timeout(8000),redirect:'error'})
  if(response.status===404)return null
  if(!response.ok)throw Error('Bron gaf HTTP '+response.status)
  const reader=response.body?.getReader()
  if(!reader)throw Error('Leeg bronantwoord')
  const decoder=new TextDecoder()
  let bytes=0,text=''
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)return JSON.parse(text+decoder.decode())
      bytes+=value.length
      if(bytes>1_500_000){await reader.cancel();throw Error('Bronantwoord te groot')}
      text+=decoder.decode(value,{stream:true})
    }
  }finally{reader.releaseLock()}
}
export async function listGripCandidates(now){
  const url=new URL('alerts',source)
  url.search=new URLSearchParams({incident_type:'major',limit:'40',from:new Date(now-25*60_000).toISOString()}).toString()
  const reply=await json(url)
  if(!Array.isArray(reply?.results))throw Error('Onverwacht P2000-antwoord')
  return [...new Set(reply.results.slice(0,40).reverse().filter(row=>row.incident_type?.id==='grip')
    .map(row=>alertId(row.id)).filter(Boolean))]
}

export function normalizeGrip(detail,incident,province,now){
  const id=alertId(detail?.id)
  const level=detail?.grip_level
  const at=Date.parse(detail?.observed_at)
  if(!id||!Number.isInteger(level)||level<1||level>5||!Number.isFinite(at)||at<now-30*60_000||at>now+90_000
    ||!provinceNames.has(province)||recognizableTest.test([detail.title,detail.description,incident?.title].join(' ')))return null
  if(typeof detail._links?.html!=='string'||!detail._links.html)return null
  let sourceUrl
  try{
    const url=new URL(detail._links?.html,'https://zwaailicht.nl/')
    if(url.origin!=='https://zwaailicht.nl'||url.pathname.startsWith('/api/')||url.pathname==='/'||url.username||url.password)return null
    sourceUrl=url.href
  }catch{return null}
  const group=alertId(incident?.id)??id
  const city=typeof detail.location?.city==='string'?detail.location.city.trim().slice(0,75):''
  return {id,group,level,at,province,city,sourceUrl}
}

export async function findProvince(lon,lat){
  if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon<2||lon>8||lat<50||lat>55)return null
  const x=6378137*lon*Math.PI/180
  const y=6378137*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))
  const url=new URL(provinces)
  url.search=new URLSearchParams({SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',CRS:'EPSG:3857',
    BBOX:[x-5,y-5,x+5,y+5].join(','),WIDTH:'101',HEIGHT:'101',I:'50',J:'50',FORMAT:'image/png',
    INFO_FORMAT:'application/json',FEATURE_COUNT:'5',LAYERS:'Provinciegebied',QUERY_LAYERS:'Provinciegebied',
    PROPERTYNAME:'code,naam',buffer:'0'}).toString()
  const data=await json(url)
  if(!Array.isArray(data?.features))throw Error('Onverwacht antwoord bij provinciegrenzen')
  const matches=[...new Set(data.features.flatMap(item=>{
    const code=String(item.properties?.code??'')
    if(provinceNames.has(code))return [code]
    return [...provinceNames.entries()].filter(([,name])=>name===item.properties?.naam||
      (code===''&&name==='Fryslân'&&item.properties?.naam==='Friesland')).map(([id])=>id)
  }))]
  return matches.length===1?matches[0]:null
}

export async function getGrip(id,now){
  const detail=await json(new URL('alerts/'+id,source))
  if(detail?.id!==id||!Number.isInteger(detail.grip_level)||detail.grip_level<1||detail.grip_level>5)return null
  const incident=await json(new URL('alerts/'+id+'/incident',source))
  const province=await findProvince(detail.location?.longitude,detail.location?.latitude)
  return normalizeGrip(detail,incident,province,now)
}
