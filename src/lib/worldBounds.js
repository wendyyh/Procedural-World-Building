// Stable parcel coordinates keep existing seeds and saved placements reproducible.
export function makeWorldBounds(WORLD_RADIUS){
const WORLD_TILE_COUNT = (2 * WORLD_RADIUS + 1) ** 2
const inWorld = (x,z) => Math.abs(x)<=WORLD_RADIUS && Math.abs(z)<=WORLD_RADIUS
const boundCoordinate = value => Math.max(-WORLD_RADIUS,Math.min(WORLD_RADIUS,value))

function nearbyTiles(center, radius = WORLD_RADIUS) {
  const cx=boundCoordinate(center.x), cz=boundCoordinate(center.z)
  const tiles=[]
  for(let z=Math.max(-WORLD_RADIUS,cz-radius); z<=Math.min(WORLD_RADIUS,cz+radius); z++){
    for(let x=Math.max(-WORLD_RADIUS,cx-radius); x<=Math.min(WORLD_RADIUS,cx+radius); x++){
      tiles.push({x,z,distance:Math.hypot(x-cx,z-cz)})
    }
  }
  return tiles.sort((a,b)=>a.distance-b.distance)
}

function constrainCamera(camera, target, tileSize) {
  const limit=(WORLD_RADIUS+.49)*tileSize
  for(const axis of ['x','z']){
    const bounded=Math.max(-limit,Math.min(limit,target[axis]))
    camera.position[axis]+=bounded-target[axis]
    target[axis]=bounded
  }
}

return {WORLD_RADIUS,WORLD_TILE_COUNT,inWorld,boundCoordinate,nearbyTiles,constrainCamera}
}
export const {nearbyTiles,constrainCamera}=makeWorldBounds(2)
