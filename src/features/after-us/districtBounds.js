import { makeWorldBounds } from '../../lib/worldBounds.js'
export const {WORLD_RADIUS,WORLD_TILE_COUNT,inWorld,boundCoordinate,nearbyTiles,constrainCamera}=makeWorldBounds(2)

export const WORLD_WIDTH=(2*WORLD_RADIUS+1)*24
export const nearestX=(x,reference)=>x+WORLD_WIDTH*Math.round((reference-x)/WORLD_WIDTH)
export const canonicalX=x=>x-WORLD_WIDTH*Math.floor((x+WORLD_WIDTH/2)/WORLD_WIDTH)
export function planetNeighbors(center,radius=1){
  const tiles=nearbyTiles(center,2*WORLD_RADIUS)
  return tiles.map(t=>{
    const dx=nearestX(t.x*24,center.x*24)/24-center.x
    return {...t,dx,distance:Math.hypot(dx,t.z-center.z)}
  }).filter(t=>Math.abs(t.dx)<=radius && Math.abs(t.z-center.z)<=radius).sort((a,b)=>a.distance-b.distance)
}
