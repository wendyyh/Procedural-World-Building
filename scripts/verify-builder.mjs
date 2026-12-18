import { housingDesigns } from '../src/features/after-us/housingDesigns.js'
import { applyPlayerAction, choosePlayerAction, habitatAction, tour, tourParcel } from "../src/features/after-us/virtualPlayer.js"
import { ivyPlacement, ivyWallPoint, wallAnchorAt } from '../src/features/after-us/ivyWall.js'
import { naturalGround, landscapeHeight } from '../src/features/after-us/neighborhoodTerrain.js'
import { shorelineGeometry } from '../src/features/after-us/groundGeometry.js'
import { wallCondition } from '../src/features/after-us/buildingModel.js'
import { createArchitecture } from '../src/features/after-us/districtGeometry.js'
import { createBirdHabitat } from '../src/features/after-us/birdModel.js'
import { compareWallDamage, samplePlantGrowth, roomFootprint, shadeChanges, fernSites, fernOutcome } from '../src/features/after-us/parcelTools.js'
import { withStarterNeighborhood, withStarterPlanting, reshapeStarterBuildings } from '../src/features/after-us/starterWorld.js'
import assert from 'node:assert/strict'
import { advanceWorld, createDistrict, DEFAULT_WORLD, plantGrowth } from '../src/features/after-us/worldModel.js'
import { buildingDraft, changeParcel, editBuilding, historyReducer, newPlayerWorld, parsePlayerWorld, removePlacement, validateBuildingSite as validateBuilding, validateSeedSite as validateSeed, validateBuilding as validateFreeBuilding, validateSeed as validateFreeSeed } from '../src/features/after-us/builderModel.js'

const key = '0:0'
const configFor = (world) => ({ ...DEFAULT_WORLD, seed: world.seed, playerBuilt: true, districtEdits: world.districts })
const districtFor = (world, x = 0, z = 0) => createDistrict(world.seed, x, z, configFor(world))
let world = newPlayerWorld()
const blank = districtFor(world)
assert.equal(blank.buildings.length, 0, 'New parcels must wait for player construction')
assert.ok(Object.values(blank.candidates).every((plants) => plants.length === 0), 'No plants should appear before sowing')
assert.ok(advanceWorld(blank, configFor(world), 80).cover.every((v) => v === 0), 'Time alone cannot populate an unplanted parcel')

const room = { ...buildingDraft('room', -4, -4), id: 'room-1', createdAt: 0 }
assert.equal(editBuilding(room, { floors: 5 }).floors, 4)
assert.equal(editBuilding(room, { floors: 0 }).floors, 1)
const legacyRoom = { ...room, floors: 6 }
assert.equal(editBuilding(legacyRoom, { roofForm: 'gable' }).floors, 6)
assert.equal(editBuilding(legacyRoom, { floors: 7 }).floors, 6)
assert.equal(editBuilding(legacyRoom, { floors: 5 }).floors, 5)
assert.equal(validateBuilding(blank, room), null)
assert.match(validateBuilding(blank, buildingDraft('room', 11, 0)), /streets/)
assert.match(validateBuilding(blank, buildingDraft('room', 7, 0)), /canal/)
assert.match(validateBuilding(blank, buildingDraft('room', -4, 4)), /railway/)
world = changeParcel(world, key, (p) => ({ ...p, buildings: [room] }))
let model = districtFor(world)
assert.equal(model.buildings.length, 1)
assert.equal(model.buildings[0].authoredId, room.id)
assert.equal(model.buildings[0].x, room.x)
assert.equal(model.buildings[0].depth, room.depth)
assert.match(validateBuilding(model, room), /between buildings/)
assert.equal(validateBuilding(model, room, room.id), null, 'Moving an object must exclude itself from collision checks')
assert.match(validateSeed(model, 'ivy', 0, 0), /building/)
assert.equal(validateSeed(model, 'ivy', 0, 0, model.buildings[0]), null)
assert.match(validateSeed(model, 'birch', -4, -4), /roots/)
assert.match(validateSeed(blank, 'fern', NaN, 0), /current parcel/)
for (const kind of ['meadow', 'fern', 'birch']) {
  assert.match(validateSeed(blank, kind, -4, 4), /railway/, `${kind} must keep the railway clear`)
  assert.match(validateSeed(blank, kind, 7, 0), /dry ground/, `${kind} cannot be planted in water`)
}
assert.equal(validateSeed(blank, 'fern', -5, 0), null, 'Shade is a growth preference, not a placement restriction')

const meadow = { id: 'meadow-1', kind: 'meadow', x: -5, z: 0, plantedAt: 0 }
const ivy = { id: 'ivy-1', kind: 'ivy', x: -4, z: -2.2, plantedAt: 0, buildingId: room.id }
assert.equal(validateSeed(model, 'meadow', meadow.x, meadow.z), null)
world = changeParcel(world, key, (p) => ({ ...p, plants: [meadow, ivy] }))
model = districtFor(world)
const fresh = advanceWorld(model, configFor(world), 0), mature = advanceWorld(model, configFor(world), 20)
const studioClimate = { ...configFor(world), weatheringRate: .55 }
const firstFive = advanceWorld(model, studioClimate, 5)
assert.equal(wallCondition(model.buildings[0], fresh.structures[0]), 'Fresh walls')
assert.match(wallCondition(model.buildings[0], firstFive.structures[0]), /Brick showing/)
for (const detail of [false, true]) {
  const partsAt = snapshot => createArchitecture(model, detail, snapshot)
  assert.ok(!partsAt(fresh).surfaces.some(p => p.kind === 'spall'))
  assert.ok(partsAt(firstFive).surfaces.some(p => p.kind === 'spall'), 'Both neighborhood detail levels show early plaster loss')
}
const habitatAt = snapshot => createBirdHabitat([{ model, snapshot }], studioClimate)
assert.equal(habitatAt(fresh).capacity, 0, 'Planting a meadow alone does not instantly summon birds')
assert.ok(habitatAt(firstFive).capacity > 0, 'A drawn room and a grown meadow on one parcel can sustain birds')
assert.ok(mature.stats.coverage > fresh.stats.coverage, 'The planted patch must spread visibly over time')
assert.ok(mature.stats.facades > fresh.stats.facades, 'The player’s ivy must climb the chosen building')
assert.ok(mature.cover[24] === 0, 'Unseeded ground outside the patch must remain bare')
assert.ok(model.candidates.vines.length > 0 && model.stems.length > 0)
assert.match(validateBuilding(model, buildingDraft('room', -5, 0)), /planted seed/)
assert.match(validateSeed(model, 'ivy', 0, 0, model.buildings[0]), /already/)

const initialSeed = model.buildings[0].seed
const initialPatch = model.candidates.pioneers.filter((p) => p.sourceId === meadow.id)
world = { ...world, year: 20 }
world = changeParcel(world, key, (p) => ({ ...p, buildings: p.buildings.map((b) => ({ ...b, floors: 3, roofForm: 'gable', material: 'concrete' })), plants: [...p.plants, { id: 'fern-2', kind: 'fern', x: 0, z: -6, plantedAt: 20 }] }))
model = districtFor(world)
assert.equal(model.buildings[0].seed, initialSeed, 'Editing a building keeps its procedural identity')
assert.equal(model.buildings[0].floors, 3)
assert.equal(model.buildings[0].roofForm, 'gable')
assert.equal(model.buildings[0].material, 'concrete')
assert.deepEqual(model.candidates.pioneers.filter((p) => p.sourceId === meadow.id).map(({ siteLight, siteMoisture, ...p }) => p), initialPatch.map(({ siteLight, siteMoisture, ...p }) => p), 'Adding another seed keeps the first patch in place')
const lateFern = model.candidates.shrubs.find((p) => p.sourceId === 'fern-2' && p.distance === 0)
assert.ok(lateFern)
assert.equal(plantGrowth(lateFern, 'shrubs', advanceWorld(model, configFor(world), 19), configFor(world)), 0)
assert.ok(plantGrowth(lateFern, 'shrubs', advanceWorld(model, configFor(world), 40), configFor(world)) > plantGrowth(lateFern, 'shrubs', advanceWorld(model, configFor(world), 20), configFor(world)) + 0.3, 'A late planting grows from its own age')
assert.deepEqual(districtFor(world), districtFor(world), 'Revisiting restores exactly the same authored parcel')
const east = districtFor(world, 1, 0)
assert.equal(east.buildings.length, 0, 'An edit must not leak into neighboring parcels')
assert.notEqual(east.tileSeed, model.tileSeed)
for (let row = 0; row < 25; row++) assert.equal(model.heights[row * 25 + 24], east.heights[row * 25], 'Terrain must remain continuous across parcel edges')

const saved = parsePlayerWorld(JSON.stringify(world))
assert.deepEqual(saved, world, 'A save/reload preserves all choices and timestamps')
assert.equal(parsePlayerWorld('{bad'), null)
assert.equal(parsePlayerWorld(JSON.stringify({ ...world, year: -10 })), null)
assert.equal(parsePlayerWorld(JSON.stringify({ ...world, districts: { [key]: { buildings: [], plants: [ivy] } } })), null, 'Orphan ivy cannot enter the generator')
let history = { present: world, past: [], future: [] }
history = historyReducer(history, { type: 'edit', update: (w) => removePlacement(w, key, room.id) })
assert.equal(history.present.districts[key].buildings.length, 0)
assert.ok(!history.present.districts[key].plants.some((p) => p.kind === 'ivy'), 'Removing a host removes its attached ivy')
assert.ok(history.present.districts[key].plants.some((p) => p.id === meadow.id), 'Removing a building preserves nearby planting')
history = historyReducer(history, { type: 'undo' })
assert.deepEqual(history.present, world, 'Undo restores structures and attached seeds together')
history = historyReducer(history, { type: 'redo' })
assert.equal(history.present.districts[key].buildings.length, 0)

const lateRoom = { ...room, createdAt: 40 }
const lateWorld = changeParcel({ ...newPlayerWorld(), year: 40 }, key, (p) => ({ ...p, buildings: [lateRoom] }))
assert.equal(advanceWorld(districtFor(lateWorld), configFor(lateWorld), 40).structures[0].damage, 0, 'New buildings must not inherit the world’s elapsed age')
console.log('Player building, seeded growth, placement constraints, stable identity, parcel continuity, persistence, and undo/redo verified.')

const starter = withStarterNeighborhood(newPlayerWorld())
assert.ok(starter.districts['0:0'].buildings.length >= 2, 'The starting parcel has ready-made houses')
assert.deepEqual(parsePlayerWorld(JSON.stringify(starter)), starter)
for (const [key, parcel] of Object.entries(starter.districts)) {
  const [x, z] = key.split(':').map(Number)
  const model = districtFor(starter, x, z)
  assert.equal(model.buildings.length, parcel.buildings.length, 'All starter houses survive generation constraints')
  for (const b of parcel.buildings) assert.equal(validateBuilding(model, b, b.id), null)
}
const removedStarter = removePlacement(starter, '0:0', starter.districts['0:0'].buildings[0].id)
assert.equal(withStarterNeighborhood(removedStarter), removedStarter, 'Removed starter houses must not respawn')
const migrated = withStarterNeighborhood(world)
for (const [key, parcel] of Object.entries(world.districts)) {
  for (const building of parcel.buildings) assert.deepEqual(migrated.districts[key].buildings.find(b => b.id === building.id), building)
  assert.deepEqual(migrated.districts[key].plants, parcel.plants, 'Migration preserves planting')
}
console.log('Starter neighborhood placement, save migration, and persistent removal verified.')

const garden = withStarterPlanting(starter)
assert.deepEqual(parsePlayerWorld(JSON.stringify(garden)), garden, 'Established plants survive save/reload')
assert.equal(withStarterPlanting(garden), garden, 'Plant migration runs only once')
const gardenModel = districtFor(garden)
const gardenSnapshot = advanceWorld(gardenModel, configFor(garden), 0)
assert.ok(gardenSnapshot.structures.every(s => s.damage > 0), 'Inherited buildings already have visible weathering')
assert.ok(gardenSnapshot.stats.coverage > 0, 'Default planting is already visible in year zero')
for (const kind of ['meadow', 'fern', 'birch', 'ivy']) assert.ok(garden.districts['0:0'].plants.some(p => p.kind === kind))
assert.ok(gardenModel.candidates.trees.some(p => plantGrowth(p, 'trees', gardenSnapshot, configFor(garden)) > 0.3), 'Default trees start established')
const removedPlant = removePlacement(garden, '0:0', garden.districts['0:0'].plants[0].id)
assert.equal(withStarterPlanting(removedPlant), removedPlant, 'Deleted default plants do not respawn')
const plantedMigration = withStarterPlanting(world)
for (const [key, parcel] of Object.entries(world.districts)) {
  assert.deepEqual(plantedMigration.districts[key].buildings, parcel.buildings)
  for (const plant of parcel.plants) assert.deepEqual(plantedMigration.districts[key].plants.find(p => p.id === plant.id), plant)
}
console.log('Established greenery, migration preservation, and persistent removal verified.')

const changedLayout = reshapeStarterBuildings(garden, { ...DEFAULT_WORLD, buildingLayout: 'streets', buildingDensity: 2, buildingHeight: 1.5, buildingMaterial: 'concrete' })
assert.ok(parsePlayerWorld(JSON.stringify(changedLayout)), 'Applied starter layout is a valid save')
assert.notDeepEqual(changedLayout.districts['0:0'].buildings, garden.districts['0:0'].buildings, 'Layout settings reshape starter structures')
const emptyLayout = newPlayerWorld()
assert.equal(reshapeStarterBuildings(emptyLayout, DEFAULT_WORLD), emptyLayout)
const protectedWorld = reshapeStarterBuildings(world, { ...DEFAULT_WORLD, buildingLayout: 'clustered' })
assert.equal(protectedWorld, world, 'Custom parcels stay out of starter layout generation')
for (const [key, parcel] of Object.entries(world.districts)) {
  for (const b of parcel.buildings) assert.deepEqual(protectedWorld.districts[key].buildings.find(v => v.id === b.id), b)
  for (const p of parcel.plants) assert.deepEqual(protectedWorld.districts[key].plants.find(v => v.id === p.id), p)
}
const sparseConfig = { ...configFor(garden), density: .2, dispersal: .2, soilQuality: .1 }
const lushConfig = { ...configFor(garden), density: 1.5, dispersal: 1.8, soilQuality: 1 }
assert.ok(advanceWorld(gardenModel, lushConfig, 20).stats.coverage > advanceWorld(gardenModel, sparseConfig, 20).stats.coverage, 'Restored vegetation controls affect authored greenery')
console.log('Starter layout settings, custom work preservation, and ecosystem controls verified.')

// Sandbox placements must survive generation and save/reload, not only validation.
const freeWorld = newPlayerWorld()
const freeBuildings = Array.from({ length: 42 }, (_, i) => ({ ...buildingDraft('room', 11, 4), id: `free-house-${i}`, createdAt: 0 }))
const freePlants = Array.from({ length: 152 }, (_, i) => ({ id: `free-plant-${i}`, kind: ['meadow', 'fern', 'birch', 'ivy'][i % 4], x: 11, z: 4, y: .74, freePlacement: true, plantedAt: 0 }))
const freeSave = changeParcel(freeWorld, key, p => ({ ...p, buildings: freeBuildings, plants: freePlants }))
const freeModel = districtFor(freeSave)
assert.equal(validateFreeBuilding(blank, buildingDraft('room', -6, 0)), null)
assert.match(validateFreeBuilding(blank, freeBuildings[0]), /hills and shorelines/, 'A new footprint must fit entirely on town land')
for (const kind of ['meadow', 'fern', 'birch', 'ivy']) assert.equal(validateFreeSeed(freeModel, kind, 11, 4), null)
assert.equal(freeModel.buildings.length, 42, 'Overlapping and roadside buildings must all render')
assert.deepEqual(parsePlayerWorld(JSON.stringify(freeSave)), freeSave, 'Unlimited sandbox placements must persist')
for (const seed of freePlants.slice(0, 4)) {
  const candidate = Object.values(freeModel.candidates).flat().find(p => p.sourceId === seed.id)
  assert.ok(candidate, `${seed.kind} must not be filtered out by terrain or building footprints`)
  assert.ok(Number.isFinite(candidate.y))
}
assert.ok(freeModel.candidates.pioneers.some(p => p.groundIvy), 'Ivy without a host becomes ground cover')
console.log('Free placement, overlap, uncapped counts, ground ivy, and sandbox persistence verified.')

// A sketched footprint and its habitat preview must agree with the committed parcel.
const cornerA = { x: -7, z: -7 }, cornerB = { x: -2, z: -4 }
const shape = { floors: 2, roofForm: 'gable' }
const drawn = roomFootprint(cornerA, cornerB, shape)
assert.deepEqual(roomFootprint(cornerB, cornerA, shape), drawn)
assert.deepEqual([drawn.x, drawn.z, drawn.width, drawn.depth], [-4.5, -5.5, 5, 3])
const sketchWorld = newPlayerWorld()
const built = changeParcel(sketchWorld, key, p => ({ ...p, buildings: [{ ...drawn, id: 'sketch-1', createdAt: 0 }] }))
const builtModel = districtFor(built)
const preview = shadeChanges(blank, configFor(sketchWorld), { draft: drawn })
assert.ok(preview.length > 0)
const actual = shadeChanges(builtModel, configFor(built), { before: blank })
assert.deepEqual(preview.map(c => [c.x, c.z]), actual.map(c => [c.x, c.z]))
assert.ok(preview.every((c, i) => Math.abs(c.difference - actual[i].difference) < 1e-6))
const sites = fernSites(builtModel, configFor(built))
assert.ok(sites.length > 0 && Math.max(...sites.map(s => s.vigor)) > Math.min(...sites.map(s => s.vigor)) + .1)
assert.ok(sites.every(s => !validateSeed(builtModel, 'fern', s.x, s.z)))
console.log('Drawn footprint, predicted light changes and fern planting sites verified.')

// Keep one fern, seed, year, and camera-independent reading while the layout changes.
const fern = { id: 'fern-study', kind: 'fern', x: -3, z: -2.5, plantedAt: 0 }
const studyRoom = { ...buildingDraft('room', -3, -5), id: 'study-room', createdAt: 0 }
const studyWorld = changeParcel({ ...newPlayerWorld(), year: 5 }, key, () => ({ buildings: [studyRoom], plants: [fern] }))
function studyEntry(world) {
  const model = districtFor(world), config = configFor(world)
  return { model, snapshot: advanceWorld(model, config, world.year) }
}
const baseline = studyEntry(studyWorld), pinned = fernOutcome(baseline, configFor(studyWorld), fern)
const taller = changeParcel(studyWorld, key, p => ({ ...p, buildings: [{ ...studyRoom, floors: 3 }] }))
const alternate = studyEntry(taller), outcome = fernOutcome(alternate, configFor(taller), fern)
assert.equal(baseline.snapshot.year, alternate.snapshot.year)
assert.ok(outcome.light > pinned.light && outcome.growth < pinned.growth)
assert.deepEqual(fernOutcome(baseline, configFor(studyWorld), fern), pinned)
assert.ok(shadeChanges(alternate.model, configFor(taller), { before: baseline.model }).length)

// Hit, persist and regrow each facade, including the back wall. All branches
// start at the clicked point and keep their own seed's age on a shared host.
const host = baseline.model.buildings[0]
const anchoredIvy = []
for (const [side, normal] of [{ z: 1 }, { x: 1 }, { z: -1 }, { x: -1 }].entries()) {
  const expected = { side, u: .3, height: .75 }
  const [x, y, z] = ivyWallPoint(host, expected)
  const anchor = wallAnchorAt(host, { x, y, z }, { x: 0, y: 0, z: 0, ...normal }, baseline.snapshot.structures[0])
  assert.equal(anchor.side, side)
  assert.ok(Math.abs(anchor.u - expected.u) < 1e-9 && Math.abs(anchor.height - expected.height) < 1e-9)
  anchoredIvy.push({ id: 'wall-' + side, kind: 'ivy', plantedAt: side === 0 ? 5 : 0, ...ivyPlacement(host, anchor) })
}
assert.equal(wallAnchorAt(host, host, { x: 0, y: 1, z: 0 }), null)
const ivyWorld = changeParcel(studyWorld, key, p => ({ ...p, plants: anchoredIvy }))
const wallEntry = studyEntry(ivyWorld)
for (const source of anchoredIvy) {
  const stems = wallEntry.model.stems.filter(s => s.sourceId === source.id)
  assert.ok(stems.length > 0)
  const root = ivyWallPoint(host, source.wallAnchor)
  for (const stem of stems) {
    assert.deepEqual(stem.path[0], root)
    const axis = source.wallAnchor.side % 2 ? 0 : 2
    assert.ok(stem.path.every(point => point[axis] === root[axis]))
  }
  assert.deepEqual(ivyWallPoint(alternate.model.buildings[0], source.wallAnchor), root, 'Adding floors leaves the root on its original floor')
  const moved = ivyWallPoint({ ...host, x: host.x + 4 }, source.wallAnchor)
  assert.ok(Math.abs(moved[0] - root[0] - 4) < 1e-9)
}
assert.ok(wallEntry.snapshot.ivyGrowth['wall-0'] < wallEntry.snapshot.ivyGrowth['wall-1'])
assert.deepEqual(parsePlayerWorld(JSON.stringify(ivyWorld)), ivyWorld)
const badAnchor = changeParcel(ivyWorld, key, p => ({ ...p, plants: [{ ...anchoredIvy[0], wallAnchor: { side: 5, u: 2, height: -.2 } }] }))
assert.equal(parsePlayerWorld(JSON.stringify(badAnchor)), null)
assert.equal(removePlacement(ivyWorld, key, host.authoredId).districts[key].plants.length, 0)
console.log('Same-year fern comparison, clicked ivy walls and root positions, host edits, individual ages and save compatibility verified.')

const hillside = districtFor(newPlayerWorld(), 1, -1)
const peak = hillside.heights.indexOf(Math.max(...hillside.heights))
const ridgeRoom = { ...room, x: peak % 25 - 12, z: Math.floor(peak / 25) - 12 }
assert.ok(Math.max(...hillside.heights) > 3 && Math.min(...hillside.heights) < -1)
assert.match(validateFreeBuilding(hillside, ridgeRoom), /hills and shorelines/)
const preserved = changeParcel(newPlayerWorld(), hillside.key, p => ({ ...p, buildings: [ridgeRoom] }))
const preservedTile = districtFor(preserved, 1, -1)
for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
  const y = landscapeHeight(preservedTile, ridgeRoom.x + dx * ridgeRoom.width / 2, ridgeRoom.z + dz * ridgeRoom.depth / 2)
  assert.ok(Math.abs(y - .36) < 1e-5, 'Previously placed houses keep a level lot')
}
const eastOfRidge = districtFor(preserved, 2, -1), southOfRidge = districtFor(preserved, 1, 0)
for (let i = 0; i < 25; i++) {
  assert.equal(preservedTile.heights[i * 25 + 24], eastOfRidge.heights[i * 25])
  assert.equal(preservedTile.heights[600 + i], southOfRidge.heights[i])
}
const lake = shorelineGeometry(hillside.heights, -.28)
const depths = lake.getAttribute('waterDepth').array
assert.ok(depths.includes(0) && depths.some(d => d > .8), 'Water spans a shallow shoreline and a deeper basin')
lake.dispose()
let town = 0
for (let z = -26; z < 26; z++) for (let x = -36; x < 36; x++) town += !naturalGround(x, z, hillside.seed)
assert.ok(town / (72 * 52) > .7, 'Most of the region stays available as level town land')
console.log('Reserved hills and water, level historic plots, shoreline geometry and shared terrain seams verified.')

{
  for (const seed of ['after-us-city', 'rail-garden', 'river-walk']) {
    let survey = { ...newPlayerWorld(), seed }
    let matureFood = 0, retry = 0
    let built = false, decisions = 0
    for (let step = 0; step < tour.length;) {
      assert.ok(++decisions < 100, 'The survey must make progress')
      const [cx, cz] = tourParcel(step, retry)
      const tile = districtFor(survey, cx, cz), config = configFor(survey)
      const habitat = createBirdHabitat([{ model: tile, snapshot: advanceWorld(tile, config, survey.year) }], config)
      const decide = () => choosePlayerAction(tile, config, step, built, habitat, survey.year)
      const action = decide()
      assert.deepEqual(decide(), action)
      if (action.survey) {
        const { cells, eligible, winner, runnerUp, rejected } = action.survey
        assert.equal(cells.length, 81)
        assert.equal(eligible, cells.filter(c => c.eligible).length)
        assert.equal(eligible + Object.values(rejected).reduce((a, b) => a + b, 0), cells.length)
        assert.ok(!runnerUp || winner.score >= runnerUp.score)
        if (winner) assert.deepEqual([winner.x, winner.z], [action.x, action.z])
      }
      if (action.kind === 'relocate') {
        assert.ok(++retry < 8, 'Find a legal alternate lot')
        continue
      }
      if (action.kind === 'move') {
        matureFood += habitat.food.length
        built = false
        step++
        retry = 0
      }
      survey = applyPlayerAction(survey, tile.key, action, step)
      if (action.kind === 'room') {
        assert.equal(built, false)
        built = true
        const building = survey.districts[tile.key].buildings.at(-1)
        assert.equal(validateBuilding(tile, building), null)
        for (const key of ['width', 'depth', 'floors', 'roofForm', 'material', 'variant']) assert.equal(building[key], tour[step].design[key])
      }
    }
    assert.ok(survey.year > 0)
    assert.equal(Object.values(survey.districts).flatMap(p => p.buildings).length, housingDesigns.length)
    assert.ok(matureFood > 0)
    assert.deepEqual(parsePlayerWorld(JSON.stringify(survey)), survey)
  }
  console.log('All housing designs built on valid ground, food established and saves round-tripped across three tour seeds.')
}

const pickHabitat = (food, perches, plantedSeeds = [], year = 0) => habitatAction({ plantedSeeds }, { food: Array(food), perches: Array(perches) }, year).kind
assert.equal(pickHabitat(0, 3), 'meadow')
assert.equal(pickHabitat(2, 0), 'birch')
assert.equal(pickHabitat(2, 2), 'move')
assert.equal(pickHabitat(0, 2, [{ kind: 'meadow', plantedAt: 0 }], 5), 'wait')
assert.equal(pickHabitat(0, 2, [{ kind: 'meadow', plantedAt: 0 }], 15), 'move')

{
  const start = { x: -8, z: -8 }, rule = { targetArea: 36, roofForm: 'flat' }
  const small = roomFootprint(start, { x: -4, z: -5 }, rule)
  const wide = roomFootprint(start, { x: -2, z: -5 }, rule)
  assert.deepEqual([small.floors, wide.floors, roomFootprint(start, start, rule).floors], [3, 2, 4])
  const source = newPlayerWorld(), planted = { kind: 'fern', id: 'trace-fern', plantedAt: 0, x: -4, z: 0 }
  const sampleWorld = changeParcel(source, '0:0', p => ({ ...p, buildings: [{ ...small, id: 'trace-house', createdAt: 0 }], plants: [planted] }))
  const config = configFor(sampleWorld), model = districtFor(sampleWorld)
  const entry = { model, snapshot: advanceWorld(model, config, 10) }
  const trace = samplePlantGrowth(entry, config, planted)
  assert.equal(trace.growth, fernOutcome(entry, config, planted).growth)
  assert.equal(trace.growth, Math.min(1, trace.maturity * trace.spread * trace.vigor * trace.density * trace.soil * trace.community))
  const wall = compareWallDamage(entry, config, model.buildings[0])
  assert.equal(wall.damage, entry.snapshot.structures[0].damage)
  assert.ok(wall.otherDamage < wall.damage)
  assert.deepEqual(parsePlayerWorld(JSON.stringify(sampleWorld)), sampleWorld)
}

{
  const config = configFor(ivyWorld)
  const collapsed = wallEntry.snapshot.structures.map(structure => ({
    ...structure, wallProfiles: structure.wallProfiles.map(profile => new Float32Array(profile.length)),
  }))
  const snapshot = advanceWorld(wallEntry.model, config, 80, collapsed)
  for (const source of anchoredIvy) {
    const trace = samplePlantGrowth({ model: wallEntry.model, snapshot }, config, source)
    assert.ok(trace.potential > 0 && trace.count > 0)
    assert.equal(trace.supported, 0)
    assert.equal(trace.growth, 0)
  }
  assert.equal(snapshot.stats.facades, 0)
  const noFood = { food: [], perches: [] }
  const sparse = { ...config, density: .2 }
  for (const model of [baseline.model, districtFor(world)]) {
    const action = choosePlayerAction(model, sparse, 0, true, noFood, 5)
    assert.equal(action.kind, 'move')
    assert.match(action.message, /Food needs 25%/)
  }
  const favored = { ...sparse, soilQuality: 1, community: 'meadow' }
  assert.equal(choosePlayerAction(baseline.model, favored, 0, true, noFood, 5).kind, 'meadow')
}
