import assert from 'node:assert/strict'
import { birdFlightPath, createBirdHabitat, createBirdSimulation, stepBirds, MAX_BIRDS } from '../src/features/after-us/birdModel.js'
import { createDistrict, advanceWorld, CHUNK_SIZE, DEFAULT_WORLD, districtKey } from '../src/features/after-us/worldModel.js'
import { historyReducer, newPlayerWorld, removePlacement } from '../src/features/after-us/builderModel.js'
import { withStarterNeighborhood, withStarterPlanting } from '../src/features/after-us/starterWorld.js'
import { planBirdRoute, moveAlongBirdRoute, routeNeedsClearance } from '../src/features/after-us/birdFlight.js'

const world = withStarterPlanting(withStarterNeighborhood(newPlayerWorld()))
const config = { ...DEFAULT_WORLD, seed: world.seed, playerBuilt: true, districtEdits: world.districts }
const model = createDistrict(world.seed, 0, 0, config)
const snapshot = advanceWorld(model, config, 20)
const habitat = createBirdHabitat([{ model, snapshot }], config)
assert.ok(habitat.food.length > 0, 'Established meadows supply food')
assert.ok(habitat.perches.some(p => p.kind === 'tree'), 'Mature trees supply perches')
assert.ok(habitat.perches.some(p => p.kind === 'roof'), 'Supported roofs supply perches')
assert.ok(habitat.capacity <= MAX_BIRDS)
const emptyModel = createDistrict(world.seed, 0, 0, { ...config, districtEdits: {} })
const empty = createBirdHabitat([{ model: emptyModel, snapshot: advanceWorld(emptyModel, config, 20) }], config)
assert.equal(empty.capacity, 0)
const noMeadows = createBirdHabitat([{ model: { ...model, candidates: { ...model.candidates, pioneers: [] } }, snapshot }], config)
assert.equal(noMeadows.capacity, 0, 'Roofs alone do not sustain birds')
const flooded = createBirdHabitat([{ model, snapshot }], { ...config, waterLevel: 100 })
assert.equal(flooded.food.length, 0, 'Submerged meadows cannot feed birds')
const lostRoofs = createBirdHabitat([{ model, snapshot: { ...snapshot, structures: snapshot.structures.map(b => ({ ...b, roofLoss: b.roofLoss.map(() => 1) })) } }], config)
assert.ok(!lostRoofs.perches.some(p => p.kind === 'roof'), 'Missing roof panels cannot support birds')
const newMeadows = createBirdHabitat([{ model: { ...model, candidates: { ...model.candidates, pioneers: model.candidates.pioneers.map(p => ({ ...p, plantedAt: 20, initialAge: 0 })) } }, snapshot }], config)
assert.equal(newMeadows.food.length, 0, 'Newly sown meadow must mature before feeding birds')
const sim = createBirdSimulation(123), replay = createBirdSimulation(123), seen = new Set()
for (let i = 0; i < 6000; i++) {
  stepBirds(sim, habitat, .05); stepBirds(replay, habitat, .05)
  for (const b of sim.birds) { seen.add(b.state); assert.ok([b.x, b.y, b.z].every(Number.isFinite)) }
}
assert.deepEqual(sim, replay, 'Same inputs reproduce behavior')
assert.ok(seen.has('foraging') && seen.has('resting') && seen.has('flying'), 'Birds complete the feeding/resting cycle')
for (let i = 0; i < 2000; i++) stepBirds(sim, habitat, .05, 22)
assert.ok(sim.birds.every(b => b.state === 'resting'), 'Birds settle at night')
const bird = sim.birds[0], oldPosition = { x: bird.x, y: bird.y, z: bird.z }
const moved = { ...bird.target, x: bird.target.x + 3 }
const changed = { ...habitat, perches: habitat.perches.map(p => p.id === moved.id ? moved : p), sites: new Map(habitat.sites).set(moved.id, moved) }
stepBirds(sim, changed, .05, 22)
assert.equal(bird.state, 'flying', 'Moving a resting spot triggers a new flight')
assert.ok(Math.hypot(bird.x - oldPosition.x, bird.y - oldPosition.y, bird.z - oldPosition.z) <= .201, 'Editing does not teleport birds')
for (let i = 0; i < 2000; i++) stepBirds(sim, empty, .05)
assert.equal(sim.birds.length, 0, 'Birds leave when habitat is removed')
for (let i = 0; i < 200; i++) stepBirds(sim, habitat, .05)
assert.ok(sim.birds.length > 0, 'Restoring habitat attracts birds again')

// Remove real authored sources, keeping the selected bird alive across regeneration.
for (const kind of ['meadow', 'tree', 'roof']) {
  const target = [...habitat.sites.values()].find(p => p.kind === kind)
  assert.ok(target.source?.id, 'Every editable habitat maps back to its source')
  const selected = { id: 0, x: target.x, y: target.y, z: target.z, heading: 0, target, state: kind === 'meadow' ? 'foraging' : 'resting', energy: .8, timer: 5 }
  const demo = { ...createBirdSimulation(42), birds: [selected], arrival: Infinity }
  const edited = historyReducer({ present: world, past: [], future: [] }, { type: 'edit', update: w => removePlacement(w, target.source.parcel, target.source.id) })
  const changedConfig = { ...config, districtEdits: edited.present.districts }
  const changedModel = createDistrict(world.seed, 0, 0, changedConfig)
  const changedHabitat = createBirdHabitat([{ model: changedModel, snapshot: advanceWorld(changedModel, changedConfig, 20) }], changedConfig)
  assert.ok(![...changedHabitat.sites.values()].some(p => p.source?.id === target.source.id), 'All spots from a removed source disappear')
  stepBirds(demo, changedHabitat, .05)
  assert.equal(demo.birds[0], selected, 'Selection identity survives habitat edits')
  assert.notEqual(selected.target?.id, target.id)
  assert.match(selected.decision.trigger, /removed or no longer suitable/)
  assert.ok(selected.decision.available > 0)
  assert.deepEqual(birdFlightPath(selected).at(-1), [selected.target.x, selected.target.y, selected.target.z])
  assert.deepEqual(historyReducer(edited, { type: 'undo' }).present, world, 'Undo restores the exact source and attached plants')
  for (let i = 0; i < 200; i++) stepBirds(demo, changedHabitat, .05)
  assert.ok(selected.history.some(d => /removed or no longer suitable/.test(d.trigger)), 'The edit explanation survives arrival and later decisions')
  assert.ok(selected.history.length <= 4)
}

const near = { id: 'near', kind: 'meadow', x: 1, y: 0, z: 0 }, far = { ...near, id: 'far', x: 3 }
const occupied = { id: 1, x: 1, y: 0, z: 0, target: near, energy: .8, timer: 10, state: 'foraging' }
const chooser = { id: 0, x: 0, y: 0, z: 0, target: null, energy: .8, timer: 0, state: 'searching' }
const choiceSim = { ...createBirdSimulation(), birds: [chooser, occupied], arrival: Infinity }
stepBirds(choiceSim, { food: [near, far], perches: [], sites: new Map([[near.id, near], [far.id, far]]), capacity: 2, obstacles: [] }, .05)
assert.equal(chooser.target.id, 'far', 'Occupied nearer sites are excluded')
assert.equal(chooser.decision.available, 1)
assert.equal(chooser.decision.total, 2)
assert.deepEqual(birdFlightPath(chooser).at(-1), [far.x, far.y, far.z])

// A rested bird leaves a perfectly good local meadow for an actual neighboring
// planting, and crosses the parcel boundary in flight before landing there.
const diagonalModel = createDistrict(world.seed, -1, 1, config)
const diagonal = { model: diagonalModel, snapshot: advanceWorld(diagonalModel, config, 20) }
const neighborhood = createBirdHabitat([{ model, snapshot }, diagonal], config)
const perch = habitat.perches[0]
function startAtPerch(energy = .9) {
  return { ...createBirdSimulation(123), arrival: Infinity, birds: [{
    id: 0, x: perch.x, y: perch.y, z: perch.z, heading: 0, target: perch, state: 'resting', timer: 0, energy,
  }] }
}
const travelerSim = startAtPerch(), traveler = travelerSim.birds[0]
stepBirds(travelerSim, neighborhood, .05)
assert.equal(traveler.decision.fromParcel, model.key)
assert.equal(traveler.target.parcel, diagonalModel.key)
assert.ok(traveler.decision.exploring)
let crossedInFlight = false
for (let i = 0; i < 1000 && traveler.state === 'flying'; i++) {
  const previous = [traveler.x, traveler.y, traveler.z]
  stepBirds(travelerSim, neighborhood, .05)
  assert.ok(Math.hypot(traveler.x - previous[0], traveler.y - previous[1], traveler.z - previous[2]) <= .171)
  const key = districtKey(Math.round(traveler.x / CHUNK_SIZE), Math.round(traveler.z / CHUNK_SIZE))
  if (traveler.state === 'flying' && key === diagonalModel.key) crossedInFlight = true
}
assert.ok(crossedInFlight)
assert.equal(traveler.state, 'foraging')
assert.equal(traveler.previousParcel, model.key)
assert.deepEqual([traveler.x, traveler.y, traveler.z], [traveler.target.x, traveler.target.y, traveler.target.z])

const onwardModel = createDistrict(world.seed, 0, 1, config)
const onward = { model: onwardModel, snapshot: advanceWorld(onwardModel, config, 20) }
const thirdParcel = createBirdHabitat([{ model, snapshot }, diagonal, onward], config)
traveler.energy = .8
traveler.timer = 0
stepBirds(travelerSim, thirdParcel, .05)
assert.equal(traveler.target.parcel, onwardModel.key, 'An energetic bird chooses an onward perch before doubling back')

const reroute = startAtPerch()
stepBirds(reroute, neighborhood, .05)
stepBirds(reroute, habitat, .05)
assert.equal(reroute.birds[0].target.parcel, model.key, 'A disappearing neighbor releases the destination')
assert.match(reroute.birds[0].decision.trigger, /removed or no longer suitable/)
const local = startAtPerch()
stepBirds(local, habitat, .05)
assert.equal(local.birds[0].target.parcel, model.key, 'One planted parcel still supports local trips')
for (const [energy, hour] of [[.3, 14], [.9, 22]]) {
  const roost = startAtPerch(energy)
  stepBirds(roost, neighborhood, .05, hour)
  assert.equal(roost.birds[0].target.id, perch.id, 'Tired and nighttime birds prefer the closest perch')
}
const origin = { id: 1, x: 0, y: 1, z: 0, heading: 0 }, destination = { x: 12, y: 1, z: 0 }
const openRoute = planBirdRoute(origin, destination, [], 123)
assert.equal(openRoute.style, 'Open-air arc')
assert.ok(openRoute.points.some(p => Math.abs(p.z) > .2), 'Open flights bend laterally')
assert.deepEqual(planBirdRoute(origin, destination, [], 123), openRoute, 'Routes replay deterministically')
assert.notDeepEqual(planBirdRoute({ ...origin, id: 2 }, destination, [], 123).points, openRoute.points, 'Birds have distinct route bends')
const obstacle = { x: 6, z: 0, width: 4, depth: 8, top: 9 }
const blockedRoute = planBirdRoute(origin, destination, [obstacle], 123)
assert.equal(blockedRoute.style, 'Building-clearance arc')
assert.ok(blockedRoute.points[0].x > origin.x && blockedRoute.points[0].y < obstacle.top, 'Begin climbing on approach')
assert.ok(blockedRoute.points.at(-2).x < destination.x && blockedRoute.points.at(-2).y < obstacle.top, 'Glide down beyond the roof')
assert.ok(blockedRoute.points.filter(p => p.phase === 'cross').every(p => p.y > obstacle.top))
assert.deepEqual(planBirdRoute(origin, destination, [{ ...obstacle, x: 100, top: 100 }], 123), openRoute, 'Unrelated tall buildings do not change flight height')
const flyer = { ...origin, route: openRoute, routeIndex: 0 }
assert.ok(routeNeedsClearance(flyer, [obstacle]), 'New obstructions trigger replanning')
let arrived = false
for (let i = 0; i < 2000 && !arrived; i++) {
  const previous = { ...flyer }
  arrived = moveAlongBirdRoute(flyer, .05)
  assert.ok(Math.hypot(flyer.x - previous.x, flyer.y - previous.y, flyer.z - previous.z) <= .201, 'Curved flights never teleport between samples')
}
assert.ok(arrived)
assert.ok(Math.hypot(flyer.x - destination.x, flyer.y - destination.y, flyer.z - destination.z) < .0001)
console.log('Bird checks passed: habitat, growth, flooding, deterministic behavior, day/night, source removal and undo, decision history, occupied targets, cross-parcel flights and landings, departure and return.')

// Exercise both ends of an actual roof flight, including a taller building in between.
const fromRoof = habitat.perches.find(p => p.kind === 'roof')
const hostRoof = habitat.obstacles.find(b => b.roofId === fromRoof.roofId)
const nextRoof = { ...hostRoof, roofId: 'next', x: hostRoof.x + 18 }
const toRoof = { ...fromRoof, roofId: 'next', x: fromRoof.x + 18 }
const fromBird = { ...fromRoof, id: 2, heading: 0 }
for (const obstacles of [[hostRoof, nextRoof], [hostRoof, nextRoof, { x: hostRoof.x + 9, z: fromRoof.z, width: 3, depth: 12, top: 15 }]]) {
  const route = planBirdRoute(fromBird, toRoof, obstacles)
  const first = route.points[0], beforeTouchdown = route.points.at(-2)
  assert.ok((first.z - fromRoof.z) * fromRoof.eave > 0 && first.y > fromRoof.y, 'Leave over the eave at an upward angle')
  assert.ok((beforeTouchdown.z - toRoof.z) * toRoof.eave > 0 && beforeTouchdown.y > toRoof.y, 'Glide inward from the eave')
  assert.ok(!routeNeedsClearance({ ...fromBird, route, routeIndex: 0 }, obstacles), 'Flight clears the host roof and neighboring structures')
  const tip = route.points.at(-1)
  assert.deepEqual([tip.x, tip.y, tip.z], [toRoof.x, toRoof.y, toRoof.z])
}

{
  const { planGardenVisit } = await import('../src/features/after-us/wallGardenModel.js')
  const visits = ['after-us-city', 'wetland-9', 'river-walk'].map(seed => {
    const config = { ...DEFAULT_WORLD, seed, playerBuilt: true, wallGarden: true }
    const tile = createDistrict(seed, 0, 0, config)
    const visit = planGardenVisit(tile, config)
    assert.deepEqual(visit, planGardenVisit(tile, config))
    assert.equal(visit.path.at(-1).x, visit.perch.x)
    assert.equal(visit.path.at(-1).z, visit.perch.z)
    return visit
  })
  assert.deepEqual(visits.map(v => v.perch.name), ['old wall', 'fence post', 'old wall'])
  assert.equal(new Set(visits.map(v => v.landing.x)).size, 3)
  assert.ok(visits[0].sprout && visits[1].sprout)
  assert.equal(visits[2].sprout, null)
  assert.match(visits[2].reason, /wall coping/)

  for (const seed of ['courtyard-8', 'after-us-city', 'wetland-9', 'river-walk']) {
    const config = { ...DEFAULT_WORLD, seed, playerBuilt: true, wallGarden: true, season: 'summer' }
    const tile = createDistrict(seed, 0, 0, config)
    const allowed = planGardenVisit(tile, config)
    const excluded = planGardenVisit(tile, config, { wallPerches: false })
    assert.deepEqual(excluded.shrubs, allowed.shrubs)
    assert.deepEqual(excluded.wall, allowed.wall)
    assert.deepEqual(excluded.post, allowed.post)
    assert.deepEqual(excluded, planGardenVisit(tile, config, { wallPerches: false }))
    assert.notEqual(excluded.perch?.name, 'old wall')
    if (seed === 'courtyard-8') {
      assert.deepEqual(excluded.source, allowed.source)
      assert.equal(allowed.landing.surface, 'wall coping')
      assert.equal(excluded.landing.surface, 'soil')
      assert.match(allowed.reason, /wall coping/)
      assert.equal(excluded.sprout, 3)
    } else if (seed === 'after-us-city') {
      assert.equal(allowed.sprout, 3)
      assert.equal(excluded.landing, undefined)
      assert.match(excluded.reason, /perch/)
    } else if (seed === 'wetland-9') {
      assert.deepEqual(excluded, allowed)
    } else {
      assert.match(allowed.reason, /wall coping/)
      assert.match(excluded.reason, /underwater/)
      assert.equal(excluded.landing.surface, 'water')
    }
  }
}

// A preview must select a flight the live flock can complete across longitude ±60.
{
  const {watchDispersal}=await import('../src/features/after-us/dispersal.js')
  const {chooseBirdSite}=await import('../src/features/after-us/birdModel.js')
  const config={...DEFAULT_WORLD,seed:'wetland-9',playerBuilt:true,neighborhoodRemnants:true,wallGarden:true}
  const tiles=[]
  for(let x=-2;x<=2;x++) for(let z=-2;z<=2;z++){
    const model=createDistrict(config.seed,x,z,config)
    tiles.push({model,snapshot:advanceWorld(model,config,0)})
  }
  const habitat=createBirdHabitat(tiles,config)
  const visit=watchDispersal(habitat,config,{x:0,z:0},chooseBirdSite,true)
  assert.equal(visit.source.parcel,'2:0')
  assert.equal(visit.perch.parcel,'-2:0')
  assert.ok(visit.source.x<60 && visit.perch.x>60)
  const flock=createBirdSimulation(9)
  flock.arrival=999
  flock.birds=[{...visit.source,id:0,target:visit.source,state:'foraging',timer:0,energy:.85}]
  let drop
  flock.onSeedDrop=v=>{drop??=v}
  let release
  for(let frame=0;frame<1000&&!drop;frame++){
    stepBirds(flock,habitat,.1,14,{x:54,z:-2})
    const fall=flock.falling[0]
    if(fall && !release){
      release={at:flock.elapsed,duration:fall.duration}
      assert.ok(Math.hypot(fall.start.x-fall.visit.landing.x,fall.start.z-fall.visit.landing.z)<.101)
      assert.equal(drop,undefined)
    }
  }
  assert.ok(release && flock.elapsed-release.at+.00001>=release.duration)
  let lastPickup=flock.nextFruitAt-45
  const regrowth=new Map(flock.shrubReady)
  for(let frame=0;frame<1800;frame++){
    const cooldown=flock.nextFruitAt
    stepBirds(flock,habitat,.1,14,{x:54,z:-2})
    assert.ok(flock.birds.filter(b=>b.carriedFrom).length<=1)
    if(flock.nextFruitAt!==cooldown){
      assert.ok(flock.elapsed-lastPickup>=45-1e-6)
      lastPickup=flock.elapsed
      for(const [shrub,ready] of flock.shrubReady){
        if(regrowth.get(shrub)===ready)continue
        assert.ok(flock.elapsed>=(regrowth.get(shrub)??0))
        regrowth.set(shrub,ready)
      }
    }
  }
  assert.equal(drop.perch.id,visit.perch.id)
  assert.equal(drop.landingParcel,'-2:0')
  assert.equal(drop.landing.x,visit.landing.x-120)
  assert.equal(drop.sprout,visit.sprout)
}
