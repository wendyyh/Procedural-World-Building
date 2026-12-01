import { WORLD_RADIUS } from './districtBounds.js'
import { cellAt, habitat, railZ, seedNumber, waterHeight } from './worldModel.js'
import { remnantSites } from './parcelRemnants.js'
import { gardenLayout } from './gardenLayout.js'
import { roofSurfaceAt } from './buildingModel.js'
import { planBirdRoute } from './birdFlight.js'

export function remnantHabitat(model, config, point, food, perches) {
  const add = (site, kind, dx, height, dz, list) => list.push(point(kind+'/'+site.x+'/'+site.z,kind,site.x+dx,site.y+height,site.z+dz))
  for (const s of remnantSites(model,waterHeight(config))) {
    if (s.kind === 'scrub') add(s,'berry shrub',0,1,0,food)
    if (s.kind === 'footing') add(s,'ruined wall',-.9,.51,0,perches)
    if (s.kind === 'outbuilding') add(s,'ruined wall',0,2.39,0,perches)
    if (s.kind === 'fence') add(s,'fence rail',0,.62,0,perches)
  }
  if (model.key === '0:0' && config.wallGarden) {
    const { shrubs,wall,post } = gardenLayout(model,config)
    for(const shrub of shrubs) add(shrub,'berry shrub',0,1.25,0,food)
    add(wall,'ruined wall',-.8,1.25,0,perches)
    if(post) add(post,'fence post',0,1.44,0,perches)
  }
}

export function seedDrop(source,perch,world,config) {
  const heading = Math.atan2(perch.z-source.z,perch.x-source.x)
  const drift = .30 + (seedNumber(source.id+'>'+perch.id)%100)/1000
  const x = perch.x + drift*Math.cos(heading), z = perch.z + drift*Math.sin(heading)
  const tile = world.tileAt(x,z)
  if (!tile) return null
  const lx=world.mappedX(x)-tile.ox,lz=z-tile.oz,cell=cellAt(lx,lz),ground=world.groundAt(x,z)
  const field=habitat(tile,cell,config),water=waterHeight(config)
  const roof=world.obstacles.find(b=>Math.abs(x-b.x)<b.width/2 && Math.abs(z-b.z)<b.depth/2)
  const masonry=remnantSites(tile,water).some(s=>{
    const dx=lx-s.x,dz=lz-s.z
    if(s.kind==='footing') return dx>=-1.8 && dx<=.2 && Math.abs(dz)<.24
    if(s.kind!=='outbuilding') return false
    const u=dx*Math.cos(s.angle)+dz*Math.sin(s.angle),v=dz*Math.cos(s.angle)-dx*Math.sin(s.angle)
    return Math.abs(u)<1.9 && Math.abs(v)<.2 || Math.abs(u+1.64)<.2 && v>0 && v<2.3
  }) || (tile.key==='0:0' && config.wallGarden && Math.abs(lx+4)<1.8 && Math.abs(lz+3)<.23)
  const reason = roof || masonry ? 'The seed landed on masonry.' : ground<=water ? 'The landing site is underwater.' : tile.barrier[cell]>.6 || Math.abs(z-railZ(world.mappedX(x),z))<1 ? 'No rooting bed on this surface.' : field.soil<.32 ? 'The soil is too poor.' : field.wetness<.28 ? 'The soil is too dry.' : field.light<.18 ? 'Too little light reaches the seed.' : ''
  return { source,perch,heading,landingParcel:tile.key,landing:{x,z,y:roof?roofSurfaceAt(roof,x,z):masonry?Math.max(ground,perch.y-.15):Math.max(ground,water)},reason,sprout:reason?null:3+Number(field.wetness<.48)+Number(field.soil<.48) }
}

export function watchDispersal(world, config, focus, choose,seam=false) {
  const berries=world.food.filter(p=>p.kind==='berry shrub').sort((a,b)=>Math.hypot(a.x-focus.x,a.z-focus.z)-Math.hypot(b.x-focus.x,b.z-focus.z))
  for(const source of berries) {
    const {target}=choose(source,world.perches,[],true)
    if(!target || target.parcel===source.parcel) continue
    if(seam){
      const [sx,sz]=source.parcel.split(':').map(Number),[tx,tz]=target.parcel.split(':').map(Number)
      if(Math.abs(sx-tx)!==2*WORLD_RADIUS || sz!==tz || target.kind!=='ruined wall') continue
    }
    const visit=seedDrop(source,target,world,config)
    if(visit) return {...visit,path:[source,...planBirdRoute({...source,id:0},target,world.obstacles,seedNumber(config.seed),world.groundAt).points]}
  }
  return null
}
