import type Map from 'ol/Map'
import TileLayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import {getRenderPixel} from 'ol/render'
import TileState from 'ol/TileState'

export const aerialPhotos={
  '2016':{layer:'2016_ortho25',label:'2016',depth:'25 cm'},
  '2017':{layer:'2017_ortho25',label:'2017',depth:'25 cm'},
  '2018':{layer:'2018_ortho25',label:'2018',depth:'25 cm'},
  '2019':{layer:'2019_ortho25',label:'2019',depth:'25 cm'},
  '2020':{layer:'2020_ortho25',label:'2020',depth:'25 cm'},
  '2021':{layer:'2021_orthoHR',label:'2021',depth:'hoge resolutie'},
  '2022':{layer:'2022_ortho25',label:'2022',depth:'25 cm'},
  '2023':{layer:'2023_ortho25',label:'2023',depth:'25 cm'},
  '2024':{layer:'2024_ortho25',label:'2024',depth:'25 cm'},
  '2025':{layer:'2025_ortho25',label:'2025',depth:'25 cm'},
  '2026':{layer:'2026_orthoHR',label:'2026',depth:'hoge resolutie'},
  current:{layer:'Actueel_ortho25',label:'Actueel',depth:'25 cm'},
} as const
export type AerialPhoto=keyof typeof aerialPhotos
export type AerialPair={left:AerialPhoto;right:AerialPhoto}
export type AerialComparison=AerialPair&{split:number}
export type AerialTileStatus='loading'|'ready'|'partial'|'failure'
export const aerialCredit='Luchtfoto’s · Beeldmateriaal / PDOK · CC BY 4.0'
export const aerialSourcePage='https://www.pdok.nl/ogc-webservices/-/article/pdok-luchtfoto-rgb-open-'
export const aerialDefault:AerialComparison={left:'2016',right:'current',split:50}

export function aerialTileUrl(photo:AerialPhoto){
  return 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/'+aerialPhotos[photo].layer+'/OGC:1.0:GoogleMapsCompatible/{z}/{x}/{y}.jpeg'
}

export function addAerialLayer(map:Map,photo:AerialPhoto,side:keyof AerialPair,split:()=>number,report:(status:AerialTileStatus)=>void){
  const source=new XYZ({url:aerialTileUrl(photo),maxZoom:21,wrapX:false,crossOrigin:'anonymous',attributions:aerialCredit})
  const layer=new TileLayer({source,className:'ol-layer aerial-'+side,zIndex:side==='left'?.1:.2,cacheSize:128,preload:0})
  let success=false
  let failed=false
  let status:AerialTileStatus='loading'
  const update=()=>{
    const next=failed?(success?'partial':'failure'):(success?'ready':'loading')
    if(next!==status){status=next;report(next)}
  }
  source.on('tileloaderror',()=>{failed=true;update()})
  source.on('tileloadend',event=>{
    if(event.tile.getState()===TileState.LOADED){success=true;update()}
  })
  layer.on('prerender',event=>{
    const ctx=event.context
    const size=event.frameState?.size
    if(!(ctx instanceof CanvasRenderingContext2D)||!size)return
    const dividingX=size[0]*split()/100
    const start=side==='left'?0:dividingX
    const end=side==='left'?dividingX:size[0]
    const corners=[[start,0],[end,0],[end,size[1]],[start,size[1]]]
    ctx.save()
    ctx.beginPath()
    corners.forEach((corner,index)=>{
      const [x,y]=getRenderPixel(event,corner)
      if(index===0)ctx.moveTo(x,y)
      else ctx.lineTo(x,y)
    })
    ctx.closePath()
    ctx.clip()
  })
  layer.on('postrender',event=>{
    if(event.frameState?.size&&event.context instanceof CanvasRenderingContext2D)event.context.restore()
  })
  map.addLayer(layer)
  return ()=>{
    map.removeLayer(layer)
    layer.dispose()
    source.dispose()
  }
}
