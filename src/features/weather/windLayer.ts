import Layer from 'ol/layer/Layer'
import {fromLonLat} from 'ol/proj'
import {apply} from 'ol/transform'
import {windStops,type WindVector} from './windField'

type Sample={x:number;y:number;u:number;v:number;speed:number}
type Particle={x:number;y:number;life:number}

function interpolate(samples:Sample[],x:number,y:number){
  let u=0,v=0,speed=0,total=0
  for(const sample of samples){
    const weight=1/Math.max(1,(sample.x-x)**2+(sample.y-y)**2)
    u+=sample.u*weight
    v+=sample.v*weight
    speed+=sample.speed*weight
    total+=weight
  }
  return {u:u/total,v:v/total,speed:speed/total}
}

function shade(speed:number){
  const index=windStops.findIndex(stop=>stop.speed>speed)
  if(index<0)return windStops[windStops.length-1].rgb
  const low=windStops[index-1],high=windStops[index]
  const ratio=(speed-low.speed)/(high.speed-low.speed)
  return low.rgb.map((value,i)=>value+(high.rgb[i]-value)*ratio)
}

export function createWindLayer(vectors:WindVector[],paused:boolean){
  const container=document.createElement('div')
  container.className='ol-layer wind-flow-layer'
  container.setAttribute('aria-hidden','true')
  const canvas=document.createElement('canvas')
  const colors=document.createElement('canvas')
  container.append(canvas)
  const context=canvas.getContext('2d')
  const raster=colors.getContext('2d')
  const points=vectors.map(vector=>({...vector,coordinate:fromLonLat(vector.position)}))
  let frame=0,last=0,signature=''

  const layer=new Layer({zIndex:295,render:state=>{
    if(!context||!raster)return container
    const {size,coordinateToPixelTransform,viewState,viewHints}=state
    const [width,height]=size
    if(!width||!height)return container
    const moving=Boolean(viewHints[0]||viewHints[1])
    if(moving){
      cancelAnimationFrame(frame)
      signature=''
      context.clearRect(0,0,canvas.width,canvas.height)
      return container
    }
    const key=[...size,...coordinateToPixelTransform].join(',')
    if(key===signature)return container
    signature=key
    cancelAnimationFrame(frame)
    canvas.width=width
    canvas.height=height
    colors.width=Math.ceil(width/12)
    colors.height=Math.ceil(height/12)
    const samples=points.map(({coordinate,direction,speed})=>{
      const [x,y]=apply(coordinateToPixelTransform,coordinate.slice())
      const angle=direction*Math.PI/180+viewState.rotation
      return {x,y,u:Math.sin(angle)*speed,v:-Math.cos(angle)*speed,speed}
    })
    const pixels=raster.createImageData(colors.width,colors.height)
    for(let row=0;row<colors.height;row++)for(let col=0;col<colors.width;col++){
      const {speed}=interpolate(samples,(col+.5)*width/colors.width,(row+.5)*height/colors.height)
      const offset=4*(row*colors.width+col)
      pixels.data.set([...shade(speed),112],offset)
    }
    raster.putImageData(pixels,0,0)
    const paintColors=()=>{
      context.clearRect(0,0,width,height)
      context.drawImage(colors,0,0,width,height)
    }
    const stroke=()=>{
      context.lineCap='round'
      context.lineWidth=4.2
      context.strokeStyle='rgba(12,30,47,.65)'
      context.stroke()
      context.lineWidth=2.2
      context.strokeStyle='#fff'
      context.stroke()
    }
    paintColors()
    if(paused){
      context.beginPath()
      for(let y=26;y<height;y+=49)for(let x=26;x<width;x+=49){
        const {u,v}=interpolate(samples,x,y)
        const length=Math.hypot(u,v)
        if(length<.5)continue
        const dx=u/length,dy=v/length
        context.moveTo(x-7*dx,y-7*dy)
        context.lineTo(x+7*dx,y+7*dy)
        context.lineTo(x+2*dx-3*dy,y+2*dy+3*dx)
        context.moveTo(x+7*dx,y+7*dy)
        context.lineTo(x+2*dx+3*dy,y+2*dy-3*dx)
      }
      stroke()
      return container
    }
    const seed=():Particle=>({x:Math.random()*width,y:Math.random()*height,life:32+Math.random()*60})
    const particles=Array.from({length:Math.min(450,Math.ceil(width*height/2400))},seed)
    last=0
    const tick=(time:number)=>{
      frame=requestAnimationFrame(tick)
      if(time-last<32)return
      const seconds=last?Math.min(.06,(time-last)/1000):.034
      last=time
      paintColors()
      context.beginPath()
      for(let i=0;i<particles.length;i++){
        const particle=particles[i]
        if(particle.life--<=0||particle.x<0||particle.x>width||particle.y<0||particle.y>height){
          particles[i]=seed()
          continue
        }
        const {u,v,speed}=interpolate(samples,particle.x,particle.y)
        const magnitude=Math.hypot(u,v)
        if(magnitude<.5)continue
        const wind= Math.max(0,Math.min(speed,80))
        // Cubic response leaves calm and light winds nearly still, then
        // increasingly opens the scale as the forecast wind strengthens.
        const progress=Math.max(0,Math.min(1,wind/60))
        const pixelsPerSecond=.08+Math.pow(progress,2.4)*3.2
        particle.x+=u/magnitude*pixelsPerSecond*seconds*60
        particle.y+=v/magnitude*pixelsPerSecond*seconds*60

        const step=(12+Math.min(speed,65)*.55)/6
        let {x,y}=particle
        context.moveTo(x,y)
        for(let segment=0;segment<6;segment++){
          const direction=interpolate(samples,x,y)
          const length=Math.hypot(direction.u,direction.v)
          if(length<.5)break
          x-=direction.u/length*step
          y-=direction.v/length*step
          context.lineTo(x,y)
        }
      }
      stroke()
    }
    frame=requestAnimationFrame(tick)
    return container
  }})
  return {layer,stop:()=>cancelAnimationFrame(frame)}
}
