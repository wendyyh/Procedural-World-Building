// Survey lines of three former service roads. A finite centreline gives each
// abandoned end a rounded footprint. Coordinates are shared across parcels.
export function oldRoadDistance(x,z,seed) {
  const phase=(seed%97)/97*2
  const east=Math.max(-48,Math.min(41,x))
  const yard=Math.max(-25,Math.min(22,z))
  const farm=Math.max(-38,Math.min(-7,x))
  const railLane=Math.hypot(x-east,z-(10+3*Math.sin(east*.067+phase))) - 1.05
  const yardLane=Math.hypot(z-yard,x-(-17+.28*yard+2*Math.sin(yard*.11+phase))) - .88
  const farmLane=Math.hypot(x-farm,z-(-19+.16*farm+2*Math.sin(farm*.14+phase))) - .73
  return Math.min(railLane,yardLane,farmLane)
}
