import { nearestX, canonicalX, WORLD_WIDTH } from './districtBounds.js'
import { remnantHabitat, seedDrop } from './dispersal.js'
import { CHUNK_SIZE, treeSize, districtGroundAt, districtKey, plantGrowth, requestedDistricts } from './worldModel.js'
import { roofIndexAt, roofSurfaceAt, structureSupport } from './buildingModel.js'
import { moveAlongBirdRoute, planBirdRoute, routeNeedsClearance } from './birdFlight.js'

export const MEADOW_FOOD_THRESHOLD = .25
export const MAX_BIRDS = 12
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const parcelCoord = value => Math.round(value / CHUNK_SIZE)
const parcelAt = point => districtKey(parcelCoord(canonicalX(point.x)), parcelCoord(point.z))

// Habitat uses the same growth and structural support rules as the visible world.
export function createBirdHabitat(tiles, config) {
  const food = [], perches = [], obstacles = []
  for (const { model, snapshot } of tiles) {
    const point = (id, kind, x, y, z, placementId) => ({ id: `${model.key}/${id}`, kind, periodic:!!config.neighborhoodRemnants, parcel: model.key, x: x + model.ox, y, z: z + model.oz, source: placementId ? { parcel: model.key, id: placementId, type: kind === 'roof' ? 'building' : 'planting' } : null })
    if (model.authored && config.neighborhoodRemnants) remnantHabitat(model,config,point,food,perches)
    const patches = new Set()
    for (const [i, plant] of model.candidates.pioneers.entries()) {
      if (plant.kind !== 'meadow' || plantGrowth(plant, 'pioneers', snapshot, config) < MEADOW_FOOD_THRESHOLD) continue
      // Three distinct feeding spots per source keep large patches bounded.
      const slot = `${plant.sourceId}/${i % 3}`
      if (patches.has(slot)) continue
      if (model.buildings.some(b => Math.abs(plant.x - b.x) < b.width / 2 + .3 && Math.abs(plant.z - b.z) < b.depth / 2 + .3)) continue
      patches.add(slot)
      food.push(point(`food/${slot}`, 'meadow', plant.x, plant.y + .14, plant.z, plant.sourceId))
    }
    for (const [i, plant] of model.candidates.trees.entries()) {
      const growth = plantGrowth(plant, 'trees', snapshot, config)
      if (growth < .3) continue
      const size = treeSize(plant,growth,snapshot.year,config)
      const lean = plant.species === 'birch' ? .08 : -.04
      const x = lean * 1.7 * size, z = .015 * size
      perches.push(point(`tree/${plant.sourceId ?? i}`, 'tree', plant.x + x * Math.cos(plant.rotation) + z * Math.sin(plant.rotation), plant.y + 1.32 * size + .13, plant.z - x * Math.sin(plant.rotation) + z * Math.cos(plant.rotation), plant.sourceId))
    }
    for (const b of model.buildings) {
      const roofId = model.key + '/building/' + (b.authoredId ?? b.id)
      obstacles.push({ roofId, type: b.type, variant: b.variant, roofForm: b.roofForm, roofRise: b.roofRise, base: b.base, height: b.height, x: b.x + model.ox, z: b.z + model.oz, width: b.width, depth: b.depth, top: b.base + b.height + (b.roofRise || 0) + 1 })
      if (b.type === 'ruin' || b.type === 'greenhouse') continue
      for (const side of [-1, 1]) {
        const x = b.x, z = b.z + side * b.depth * .41
        if (!structureSupport({ building: b.id, roofIndex: roofIndexAt(b, x, z) }, snapshot)) continue
        perches.push({ ...point(`roof/${b.authoredId ?? b.id}/${side}`, 'roof', x, roofSurfaceAt(b, x, z) + .16, z, b.authoredId), roofId, eave: side })
      }
    }
  }
  const sites = [...food, ...perches]
  const terrain = new Map(tiles.map(({ model }) => [model.key, model]))
  const mappedX=x=>config.neighborhoodRemnants?canonicalX(x):x
  if(config.neighborhoodRemnants) for(const b of [...obstacles]){
    obstacles.push({...b,x:b.x-WORLD_WIDTH},{...b,x:b.x+WORLD_WIDTH})
  }
  const groundAt = (x, z) => {
    x=mappedX(x)
    const tile = terrain.get(districtKey(parcelCoord(x), parcelCoord(z)))
    return tile ? districtGroundAt(tile, x - tile.ox, z - tile.oz) : 0
  }
  return { mappedX, tileAt: (x,z) => terrain.get(districtKey(parcelCoord(mappedX(x)),parcelCoord(z))), config, food, perches, obstacles, groundAt, sites: new Map(sites.map(p => [p.id, p])), capacity: Math.min(MAX_BIRDS, food.length, perches.length) }
}

export function createBirdSimulation(seed = 1) {
  return { seed, birds: [], elapsed: 0, arrival: 0, serial: 0, nextFruitAt:0, shrubReady:new Map(), falling:[] }
}

export const birdTargetLabel = (target, includeParcel = true) => !target ? 'No target' : `${({ meadow: 'Meadow food spot', tree: 'Tree perch', roof: 'Roof perch', exit: 'Outside this habitat' })[target.kind] ?? target.kind}${includeParcel && target.parcel ? ` · parcel ${target.parcel}` : ''}`

// Render the remaining samples of the actual flight route.
export function birdFlightPath(bird) {
  if (!bird?.route || bird.state !== 'flying') return []
  return [[bird.x, bird.y, bird.z], ...bird.route.points.slice(bird.routeIndex).map(p => [p.x, p.y, p.z])]
}

function fly(bird, target, habitat, reason, sim, trigger, choice) {
  bird.pendingTrigger = null
  if (bird.state !== 'flying') { bird.flightDistance = 0; bird.pitch = 0 }
  bird.target = target
  bird.state = 'flying'
  bird.reason = reason
  bird.phase = 'rise'
  bird.route = planBirdRoute(bird, target, habitat.obstacles, sim.seed, habitat.groundAt)
  bird.routeIndex = 0
  bird.routeObstacles = habitat.obstacles
  bird.decision = { trigger, reason, target: birdTargetLabel(target), targetId: target.id, fromParcel: parcelAt(bird), toParcel: target.parcel, exploring: Boolean(choice?.exploring), at: sim.elapsed, energy: bird.energy, available: choice?.available ?? 0, total: choice?.total ?? 0, distance: distance(bird, target) }
  bird.history = [...(bird.history ?? []), bird.decision].slice(-4)
}

export function chooseBirdSite(bird, sites, birds, explore = false) {
  const occupied = new Set(birds.filter(b => b !== bird).map(b => b.target?.id))
  const available = sites.filter(p => !occupied.has(p.id)).map(p=>p.periodic?{...p,x:nearestX(p.x,bird.x)}:p).sort((a, b) => distance(bird, a) - distance(bird, b) || a.id.localeCompare(b.id))
  let neighbor
  if (explore && available.length) {
    const center = { x: parcelCoord(bird.x), z: parcelCoord(bird.z) }
    const neighbors = new Set(requestedDistricts(center, 1).filter(p => p.distance > 0).map(p => districtKey(p.x, p.z)))
    const options = available.filter(site => site.periodic
      ? site.parcel!==parcelAt(bird) && Math.abs(parcelCoord(site.x)-center.x)<=1 && Math.abs(parcelCoord(site.z)-center.z)<=1
      : neighbors.has(site.parcel))
    // Continue through the neighborhood before doubling back, when habitat allows.
    neighbor = options.find(site => site.parcel !== bird.previousParcel) ?? options[0]
  }
  return { target: neighbor ?? available[0], exploring: Boolean(neighbor), available: available.length, total: sites.length }
}

export function stepBirds(sim, habitat, dt, hour = 14, focus = { x: 0, z: 0 }) {
  // No catch-up jump after a background tab resumes.
  dt = Math.max(0, Math.min(dt, .1))
  sim.elapsed += dt; sim.arrival -= dt
  for(const fall of sim.falling){
    fall.time+=dt
    if(fall.time>=fall.duration){
      const v=fall.visit
      sim.onSeedDrop?.({...v,landing:{...v.landing,x:habitat.mappedX(v.landing.x)}})
    }
  }
  sim.falling=sim.falling.filter(f=>f.time<f.duration)
  const night = hour < 6 || hour >= 19
  if (sim.birds.length < habitat.capacity && sim.arrival <= 0) {
    const id = sim.serial++, angle = (id + sim.seed % 100) * 2.399
    sim.birds.push({ id, x: focus.x + Math.cos(angle) * 18, y: 14, z: focus.z + Math.sin(angle) * 18, heading: angle, state: 'searching', reason: 'New habitat nearby', energy: .35 + (id % 4) * .12, timer: 0, target: null })
    sim.arrival = 3
  }
  for (const [index, bird] of sim.birds.entries()) {
    if(habitat.config?.neighborhoodRemnants){
      const shift=nearestX(bird.x,focus.x)-bird.x
      if(Math.abs(shift)>1){
        bird.x+=shift
        if(bird.target) bird.target={...bird.target,x:bird.target.x+shift}
        if(bird.carriedFrom) bird.carriedFrom={...bird.carriedFrom,x:bird.carriedFrom.x+shift}
        if(bird.route) bird.route={...bird.route,points:bird.route.points.map(p=>({...p,x:p.x+shift}))}
      }
    }
    bird.timer -= dt
    let trigger = bird.pendingTrigger ?? (bird.state === 'searching' ? 'New habitat nearby' : 'Activity finished')
    const current = bird.target && habitat.sites.get(bird.target.id)
    if (bird.target && bird.target.kind !== 'exit' && (!current || distance(current.periodic?{...current,x:nearestX(current.x,bird.target.x)}:current, bird.target) > .08)) {
      trigger = `${birdTargetLabel(bird.target)} ${current ? 'moved' : 'removed or no longer suitable'}`
      bird.pendingTrigger = trigger
      bird.target = null; bird.state = 'searching'; bird.reason = 'Habitat changed; choosing a new spot'
    }
    if (index >= habitat.capacity && bird.target?.kind !== 'exit') {
      fly(bird, { id: `exit/${bird.id}`, kind: 'exit', x: focus.x + 38, y: 18, z: focus.z + (bird.id % 5 - 2) * 6 }, habitat, 'Leaving to find more habitat', sim, `${trigger}. Habitat capacity is ${habitat.capacity}`)
    } else if (bird.state !== 'flying' && (bird.state === 'searching' || bird.timer <= 0 || (night && bird.state === 'foraging'))) {
      const resting = night || bird.energy < .4 || bird.state === 'foraging'
      const berryTrip = bird.state === 'foraging' && bird.target?.kind === 'berry shrub'
      if(berryTrip && !night && !bird.carriedFrom && sim.elapsed>=sim.nextFruitAt &&
          sim.elapsed>=(sim.shrubReady.get(bird.target.id)??0) && !sim.birds.some(b=>b.carriedFrom)){
        bird.carriedFrom=bird.target
        sim.nextFruitAt=sim.elapsed+45
        sim.shrubReady.set(bird.target.id,sim.elapsed+90)
      }
      const explore = !night && (berryTrip || bird.energy >= .6) && (bird.state === 'resting' || bird.state === 'foraging')
      let choice = chooseBirdSite(bird, resting ? habitat.perches : habitat.food, sim.birds, explore)
      const fallback = !choice.target && !resting
      if (fallback) choice = chooseBirdSite(bird, habitat.perches, sim.birds)
      const reason = fallback ? 'No unoccupied food spot; using a resting spot' : night ? 'Nighttime (19:00–06:00); seeking a roost' : bird.energy < .4 ? 'Energy below 40%; seeking rest' : bird.state === 'foraging' ? 'Feeding trip complete; seeking rest' : 'Enough energy; seeking food'
      if (bird.state === 'resting' && choice.target?.id === bird.target?.id && choice.target) {
        bird.timer = 2
      } else if (choice.target) fly(bird, choice.target, habitat, reason, sim, trigger, choice)
      else {
        bird.state = 'searching'; bird.timer = 1; bird.reason = 'No unoccupied suitable spot; waiting'
        if (bird.decision?.targetId !== null) {
          bird.decision = { trigger, reason: bird.reason, target: 'No available target', targetId: null, at: sim.elapsed, available: 0, total: choice.total }
          bird.history = [...(bird.history ?? []), bird.decision].slice(-4)
        }
      }
    }
    if (night && bird.state === 'flying' && ['meadow','berry shrub'].includes(bird.target?.kind)) {
      const choice = chooseBirdSite(bird, habitat.perches, sim.birds)
      if (choice.target) fly(bird, choice.target, habitat, 'Nighttime (19:00–06:00); seeking a roost', sim, 'Night began during a feeding flight', choice)
    }
    if (bird.state === 'flying') {
      const p = bird.target
      if (bird.routeObstacles !== habitat.obstacles) {
        if (routeNeedsClearance(bird, habitat.obstacles, habitat.groundAt)) { bird.route = planBirdRoute(bird, p, habitat.obstacles, sim.seed, habitat.groundAt); bird.routeIndex = 0 }
        bird.routeObstacles = habitat.obstacles
      }
      if (moveAlongBirdRoute(bird, dt)) {
        if (p.kind === 'exit') bird.departed = true
        else {
          if (p.parcel && p.parcel !== bird.decision.fromParcel) bird.previousParcel = bird.decision.fromParcel
          const food = ['berry shrub','meadow'].includes(p.kind)
          bird.lastDrop=null
          if (!food && bird.carriedFrom) {
            bird.lastDrop = seedDrop(bird.carriedFrom,p,habitat,habitat.config)
            if(bird.lastDrop){
              const v=bird.lastDrop
              bird.heading=Math.PI/2-v.heading
              const start={x:bird.x+.30*Math.cos(v.heading),y:bird.y+.1,z:bird.z+.30*Math.sin(v.heading)}
              sim.falling.push({visit:v,start,time:0,duration:Math.max(.24,Math.sqrt(2*Math.max(0,start.y-v.landing.y)/5.5))})
            }
            bird.carriedFrom = null
          }
          bird.state = food ? 'foraging' : 'resting'; bird.timer = 5 + bird.id % 5; bird.reason = p.kind === 'berry shrub' ? 'Eating a berry' : bird.lastDrop && !food ? 'Dropped a berry seed from parcel '+bird.lastDrop.source.parcel : p.kind === 'meadow' ? 'Feeding on meadow seeds' : night ? 'Roosting until morning' : `Resting on a ${p.kind}`
        }
      }
      bird.energy = Math.max(0, bird.energy - dt * .012)
    } else if (bird.state === 'resting') {
      bird.energy = Math.min(1, bird.energy + dt * .09)
      if (night) bird.timer = 2
    } else if (bird.state === 'foraging') bird.energy = Math.max(0, bird.energy - dt * .025)
  }
  sim.birds = sim.birds.filter(b => !b.departed)
  return sim
}
