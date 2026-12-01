import {cellAt, districtGroundAt, habitat, randomFactory, waterHeight} from './worldModel.js'
export const WALL_SITE = { x: -4, z: -3 }
const occupied = (model, x, z) => model.buildings.some(b => Math.abs(b.x-x) < b.width/2+.15 && Math.abs(b.z-z) < b.depth/2+.15)

export function gardenLayout(model, config, random = randomFactory(model.tileSeed ^ 27541)) {
  const ground = (x,z) => districtGroundAt(model,x,z)
  const wall = { ...WALL_SITE, y: ground(WALL_SITE.x,WALL_SITE.z) }
  const post = { x: 2+random()*5, z: -8+random()*5, kind: 'fence post' }
  post.y = ground(post.x,post.z)
  const shrubs = []
  for (let i=0; i<32 && shrubs.length<2; i++) {
    const x = -8+random()*16, z = -9+random()*9
    const y = ground(x,z), cell = cellAt(x,z)
    if (y <= waterHeight(config) || occupied(model,x,z) || model.barrier[cell]>.6 ||
        Math.hypot(x-wall.x,z-wall.z)<2 || Math.hypot(x-post.x,z-post.z)<1 ||
        shrubs.some(s=>Math.hypot(s.x-x,s.z-z)<3)) continue
    shrubs.push({ x,y,z, fruit: habitat(model,cell,config).wetness + random()*.3, name: 'shrub '+(shrubs.length+1) })
  }
  const standingPost = post.y > waterHeight(config) && !occupied(model,post.x,post.z) ? post : null
  return { wall, post:standingPost, shrubs }
}
