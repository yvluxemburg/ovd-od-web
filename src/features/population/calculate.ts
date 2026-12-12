import {booleanIntersects} from '@turf/boolean-intersects'
import type {Coordinate} from '../../config'
import {toRD} from '../geometry'
import {areaVertices,readSearchBoundary,type AreaGeometry} from '../researchArea'
import {fieldKeys,type PopulationField,type Resolution} from './catalog'
import type {Bounds,Cell,Home,Retrieval,RevObject,SourceState} from './sources'

export const calculationVersion=1
export const methods={auto:'Automatisch (BAG waar bruikbaar)',area:'Oppervlaktegewogen',bag:'BAG-gewogen met terugval',touched:'Volledige geraakte vierkanten'} as const
export type Method=keyof typeof methods
export type Plan={name:string;geometry:AreaGeometry;radius?:number;administrative?:true}
export type Metric={estimate:number|null;coverage:number;withheld:number;unavailable:number}
export type PopulationSummary={
  name:string;area:number;fields:Record<PopulationField,Metric>;areaResidents:number|null;low:number|null;high:number|null;
  intersected:number;full:number;bag:number;areaWeighted:number;revCounts:Record<RevObject['category'],number>|null;
  revUses?:{label:string;count:number}[];
}
export type PopulationResult={
  at:string;year:number;version:number;resolution:Resolution;method:Method;sources:{cbs:SourceState;bag:SourceState;rev:SourceState};
  plans:Plan[];summaries:PopulationSummary[];zones:PopulationSummary[];
}
export type Projected={geometry:AreaGeometry;rings:Coordinate[][][];bounds:Bounds;area:number}

function ringArea(ring:Coordinate[]){
  if(ring.length<3)return 0
  const [x0,y0]=ring[0]
  return Math.abs(ring.reduce((sum,[x,y],i)=>{
    const [nx,ny]=ring[(i+1)%ring.length]
    return sum+(x-x0)*(ny-y0)-(nx-x0)*(y-y0)
  },0)/2)
}
function polygonArea([outer,...holes]:Coordinate[][]){
  return Math.max(0,ringArea(outer)-holes.reduce((sum,hole)=>sum+ringArea(hole),0))
}
export function projectPopulationArea(area:AreaGeometry):Projected{
  const parts=area.type==='Polygon'?[area.coordinates]:area.coordinates
  const rings=parts.map(poly=>poly.map(path=>path.map(point=>toRD([point[0],point[1]]))))
  const geometry:AreaGeometry={type:'MultiPolygon',coordinates:rings}
  const vertices=areaVertices(geometry)
  const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1])
  const bounds:Bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
  const surface=rings.reduce((sum,poly)=>sum+polygonArea(poly),0)
  if(!bounds.every(Number.isFinite)||bounds[0]< -20000||bounds[1]<280000||bounds[2]>320000||bounds[3]>650000||surface<1){
    throw Error('Kies een geldig analysegebied binnen het Nederlandse RD-kaartgebied.')
  }
  return {rings,geometry,bounds,area:surface}
}

export function validatePopulationArea(area:AreaGeometry){
  const points=areaVertices(area)
  if(!points.length||points.length>110)throw Error('Gebruik een analysevlak met maximaal 80 hoekpunten, inclusief eventuele gaten.')
  const xs=points.map(point=>point[0]),ys=points.map(point=>point[1])
  readSearchBoundary(area,[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2])
}

function clipRing(ring:Coordinate[],[x0,y0,x1,y1]:Bounds){
  const planes:[[0|1,number,number],[0|1,number,number],[0|1,number,number],[0|1,number,number]]=[[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]
  for(const [axis,edge,direction] of planes){
    if(!ring.length)break
    const result:Coordinate[]=[]
    let a=ring[ring.length-1]
    for(const b of ring){
      const inside=(b[axis]-edge)*direction>=0, previous=(a[axis]-edge)*direction>=0
      if(previous!==inside){
        const t=(edge-a[axis])/(b[axis]-a[axis])
        result.push(axis===0?[edge,a[1]+(b[1]-a[1])*t]:[a[0]+(b[0]-a[0])*t,edge])
      }
      if(inside)result.push(b)
      a=b
    }
    ring=result
  }
  return ring
}

export function overlapWithCell(rings:Coordinate[][][],bounds:Bounds){
  return rings.reduce((sum,polygon)=>sum+polygonArea(polygon.map(path=>clipRing(path,bounds))),0)
}
function overlaps([x0,y0,x1,y1]:Bounds,[a0,b0,a1,b1]:Bounds){return x0<a1&&x1>a0&&y0<b1&&y1>b0}
function contains(area:Projected,point:Coordinate){
  return booleanIntersects(area.geometry,{type:'Point',coordinates:point})
}
export const cellToken=(x:number,y:number)=>x+'/'+y
export function indexHomes(homes:Home[],resolution:Resolution){
  const index=new Map<string,Coordinate[]>()
  for(const {point} of new Map(homes.map(home=>[home.id,home])).values()){
    const key=cellToken(Math.floor(point[0]/resolution)*resolution,Math.floor(point[1]/resolution)*resolution)
    const points=index.get(key)??[]
    points.push(point);index.set(key,points)
  }
  return index
}

export function summarizePopulation(name:string,outer:Projected,inner:Projected|undefined,size:Resolution,method:Method,
  cbs:Retrieval<Cell>,homes:Map<string,Coordinate[]>,rev:Retrieval<RevObject>):PopulationSummary{
  const area=outer.area-(inner?.area??0)
  const fields=Object.fromEntries(fieldKeys.map(key=>[key,{estimate:null,coverage:0,withheld:0,unavailable:0}])) as PopulationSummary['fields']
  let low:number|null=null, high:number|null=null,areaResidents:number|null=null,intersected=0,full=0,bag=0,areaWeighted=0
  const cellArea=size*size
  for(const cell of cbs.items){
    if(!overlaps(outer.bounds,cell.bounds))continue
    const m2=overlapWithCell(outer.rings,cell.bounds)-(inner&&overlaps(inner.bounds,cell.bounds)?overlapWithCell(inner.rings,cell.bounds):0)
    if(m2<=.001)continue
    intersected++
    const fraction=Math.min(1,m2/cellArea)
    const complete=cellArea-m2<=.1
    const points=homes.get(cellToken(cell.bounds[0],cell.bounds[1]))
    let weight=complete||method==='touched'?1:fraction
    if(complete)full++
    else if((method==='auto'||method==='bag')&&points?.length&&typeof cell.values.aantalInwoners==='number'){
      weight=points.filter(point=>contains(outer,point)&&(!inner||!contains(inner,point))).length/points.length
      bag++
    }else if(method!=='touched')areaWeighted++
    for(const key of fieldKeys){
      const value=cell.values[key], metric=fields[key]
      if(typeof value==='number'){
        metric.coverage+=m2
        metric.estimate=(metric.estimate??0)+value*(key==='aantalInwoners'||key.startsWith('aantalInwoners')||key==='aantalMannen'||key==='aantalVrouwen'?weight:
          (method==='touched'||complete?1:fraction))
      }else if(value==='withheld')metric.withheld++
      else metric.unavailable++
    }
    if(typeof cell.values.aantalInwoners==='number'){
      const value=cell.values.aantalInwoners
      areaResidents=(areaResidents??0)+value*fraction
      high=(high??0)+value
      low=(low??0)+(complete?value:0)
    }
  }
  if(cbs.state!=='complete'||fields.aantalInwoners.coverage<area-Math.max(.1,area*1e-8))high=null
  const revCounts=rev.state==='failed'||rev.state==='skipped'?null:{kwetsbaar:0,'zeer kwetsbaar':0,'beperkt kwetsbaar':0,Onbekend:0}
  const functions=new Map<string,number>()
  if(revCounts)for(const item of rev.items){
    try{
      if(booleanIntersects(outer.geometry,item.geometry)&&(!inner||!booleanIntersects(inner.geometry,item.geometry))){
        revCounts[item.category]++
        if(item.use)functions.set(item.use,(functions.get(item.use)??0)+1)
      }
    }catch{revCounts.Onbekend++}
  }
  const revUses=[...functions].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count).slice(0,20)
  return {name,area,fields,low,high,intersected,full,bag,areaWeighted,areaResidents,revCounts,revUses}
}
