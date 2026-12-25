import * as T from 'three'

// Shared by all looks at the hands.
// Lengths in drawings are millimetres around the thumb. Meshes use metres.
export const EMERALD='#4dffa4', BRIGHT='#d9ffe9'
export const TECH='#62dcff', ICE='#e4faff', GOLD='#ffc163'

export type Light=T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
/** Paint once, then only move, tint and fade it. That costs far less than painting every frame. */
export function picture(size:number,px:number,paint:(g:CanvasRenderingContext2D)=>void,ink=EMERALD){
  const k=document.createElement('canvas'), g=k.getContext('2d')!
  k.width=k.height=px
  g.setTransform(px/size,0,0,px/size,px/2,px/2);g.lineCap='round';g.lineJoin='round'
  g.strokeStyle=g.fillStyle=ink;g.shadowColor=ink;g.shadowBlur=px/90
  paint(g)
  return canvasMap(k)
}
export const spot=(inner:string,outer:string,at=1)=>picture(100,256,g=>{
  const fill=g.createRadialGradient(0,0,0,0,0,50)
  fill.addColorStop(0,inner);fill.addColorStop(at*.7,inner);fill.addColorStop(1,outer)
  g.shadowBlur=0;g.fillStyle=fill;g.fillRect(-50,-50,100,100)
})
export function canvasMap(k:HTMLCanvasElement){
  const map=new T.CanvasTexture(k)
  map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter
  return map
}
export const circle=(g:CanvasRenderingContext2D,r:number,w:number,x=0,y=0)=>{g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke()}
export const around=(g:CanvasRenderingContext2D,n:number,each:(i:number)=>void)=>{for(let i=0;i<n;i++){g.save();g.rotate(i/n*2*Math.PI);each(i);g.restore()}}
/** `solid` covers what is behind it. Everything else adds light. */
export function lamp(map:T.Texture|null,shape:T.BufferGeometry,order:number,solid=false):Light{
  const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,
    blending:solid?T.NormalBlending:T.AdditiveBlending}))
  mesh.renderOrder=order;mesh.frustumCulled=false;mesh.visible=false
  return mesh
}
/** A slice of a ring, cut out of a drawing. It covers no empty space, which a headset would pay for. */
export function slice(r0:number,r1:number,from:number,length:number,width:number,height=width,middle=height/2,parts=Math.max(3,Math.ceil(length*9))){
  const shape=r0?new T.RingGeometry(r0/1000,r1/1000,parts,1,from,length):new T.CircleGeometry(r1/1000,parts,from,length)
  cut(shape,width,height,middle)
  return shape
}
/** Point a flat shape at the matching part of a drawing. `middle` is how far down its centre lies. */
export function cut(shape:T.BufferGeometry,width:number,height:number,middle:number){
  const {position,uv}=shape.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)*1000/width,(height-middle+position.getY(i)*1000)/height)
}
export const ease=(t:number)=>t*t*(3-2*t)
export const clamp=(t:number)=>Math.max(0,Math.min(1,t))
