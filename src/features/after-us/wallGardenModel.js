import { advanceWorld, cellAt, clamp, districtGroundAt, habitat, railZ, randomFactory, waterHeight } from './worldModel.js'
import { createBirdHabitat } from './birdModel.js'
import { roofSurfaceAt } from './buildingModel.js'
import { planBirdRoute } from './birdFlight.js'

import { gardenLayout, WALL_SITE } from './gardenLayout.js'
export { WALL_SITE }
const occupied = (model, x, z) => model.buildings.some(b => Math.abs(b.x-x) < b.width/2+.15 && Math.abs(b.z-z) < b.depth/2+.15)

export function planGardenVisit(model, config, { wallPerches = true } = {}) {
  const random = randomFactory(model.tileSeed ^ 27541)
  const ground = (x,z) => districtGroundAt(model,x,z)
  const base = gardenLayout(model,config,random)
  const {wall,post,shrubs} = base
  const standingPost = post
  const wildlife = createBirdHabitat([{ model, snapshot:advanceWorld(model,config,1) }],config)
  const perches = wildlife.perches.map(p=>({...p, name:p.kind+' perch'}))
  if (wallPerches) {
    for (const dx of [-1.32, .44]) {
      if (!occupied(model, wall.x + dx, wall.z)) {
        perches.push({ x: wall.x + dx, y: wall.y + 1.35, z: wall.z, name: 'old wall' })
      }
    }
  }
  if(standingPost) perches.push({...post,y:post.y+1.5,name:'fence post'})
  if (!shrubs.length) return { ...base, reason: 'No fruiting shrub on dry open ground.' }
  if (!perches.length) return { ...base, reason: 'No accessible perch.' }
  let best = -Infinity, source, perch
  for(const shrub of shrubs) for(const p of perches) {
    const distance = Math.hypot(p.x-shrub.x,p.z-shrub.z,p.y-shrub.y)
    const score = shrub.fruit - distance*.14
    if(score>best){best=score;source=shrub;perch=p}
  }
  const start = {...source,y:source.y+1.25,id:1}
  const path = [start,...planBirdRoute(start,perch,wildlife.obstacles,model.tileSeed,ground).points]
  const heading = Math.atan2(perch.z-source.z,perch.x-source.x) + (random()-.5)*1.35
  const carry = .42+random()*.08
  const x = perch.x+Math.cos(heading)*carry, z = perch.z+Math.sin(heading)*carry
  const cell=cellAt(x,z), y=ground(x,z), field=habitat(model,cell,config)
  let reason = ''
  const wallColumn = Math.round((x-wall.x)/.88+1.5)
  const onWall = wallColumn>=0 && wallColumn<4 && Math.abs(z-wall.z)<=.23
  let surface = 'soil'
  if (onWall) {
    surface = 'wall coping'
    reason = 'The seed landed on the wall coping.'
  } else if (occupied(model,x,z)) {
    surface = 'building'
    reason = 'The seed landed on a building.'
  } else if (y <= waterHeight(config)) {
    surface = 'water'
    reason = 'The landing site is underwater.'
  } else if (model.barrier[cell] > .6 || Math.abs(z-railZ(x,z)) < 1) {
    surface = 'paving or track'
    reason = 'There is no rooting bed on this paved or track surface.'
  }
  else if(field.soil<.32) reason='The soil is too poor for germination.'
  else if(field.wetness<.28) reason='The soil is too dry for germination.'
  else if(field.light<.18) reason='Too little light reaches the seed.'
  const roof = wildlife.obstacles.find(b=>Math.abs(x-b.x)<b.width/2 && Math.abs(z-b.z)<b.depth/2)
  const landing={x,z,surface,y:roof ? roofSurfaceAt(roof,x,z) : onWall ? wall.y+(wallColumn===3?.76:1.14) : Math.max(y,waterHeight(config)),field}
  return {...base,source,perch,path,heading,landing,reason,sprout:reason?null:3+Number(field.wetness<.48)+Number(field.soil<.48)}
}

export function flightPoint(path,t) {
  const u=clamp(t)*(path.length-1), i=Math.min(path.length-2,Math.floor(u)), f=u-i
  return Object.fromEntries(['x','y','z'].map(k=>[k,path[i][k]*(1-f)+path[i+1][k]*f]))
}

export function gardenNote(year,visit) {
  if(!visit.source) return visit.reason
  const {source,perch,landing,reason,sprout}=visit
  const origin=source.name+' → '+perch.name
  const spot='('+landing.x.toFixed(1)+', '+landing.z.toFixed(1)+')'
  if(year<.45) return 'Year 0 · Maintenance ends. Berry shrubs remain near the old wall.'
  if(year<1) return 'Carrying a berry · '+origin
  if(year<1.6) return 'Seed dropping · '+origin+' · '+spot
  if(reason) return 'No germination at '+spot+' · '+reason
  if(year<sprout) return 'Seed resting at '+spot+' · '+origin
  return (year-sprout>=5?'Berry shrub':'Berry seedling')+' at '+spot+' · '+origin+' · First leaves in Year '+sprout+'.'
}
