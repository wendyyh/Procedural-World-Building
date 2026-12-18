import { buildingDraft, EMPTY_PARCEL, validateBuildingSite as validateBuilding, validateSeedSite as validateSeed } from './builderModel.js'
import { MAX_ROOM_FLOORS } from './housingDesigns.js'
import { createDistrict, DEFAULT_WORLD, districtKey } from './worldModel.js'

// Apply once, including to existing saves; removed starter houses stay removed.
export function withStarterNeighborhood(world) {
  if (world.starterNeighborhood === 1) return world
  const districts = { ...world.districts }
  for (let z = -1; z <= 1; z += 1) for (let x = -1; x <= 1; x += 1) {
    const key = districtKey(x, z), parcel = districts[key] ?? EMPTY_PARCEL
    const buildings = [...parcel.buildings]
    const model = createDistrict(world.seed, x, z, { ...DEFAULT_WORLD, playerBuilt: true, districtEdits: districts })
    let added = 0
    for (const [px, pz] of [[-5, -5], [1, -5], [-5, 0], [1, 0], [-5, 7], [1, 7], [6, -5]]) {
      if (added >= 3 || buildings.length >= 40) break
      const kind = added === 2 ? 'workshop' : 'room'
      const draft = { ...buildingDraft(kind, px, pz), ...(kind === 'room' ? { floors: added === 0 ? 2 : 1, roofForm: added === 0 ? 'gable' : 'flat' } : {}), id: `starter/${key}/${added}`, createdAt: world.year }
      if (validateBuilding(model, draft)) continue
      buildings.push(draft)
      model.buildings.push({ ...draft, authoredId: draft.id })
      added += 1
    }
    districts[key] = { ...parcel, buildings }
  }
  return { ...world, districts, starterNeighborhood: 1 }
}

// Independent migration lets existing neighborhoods receive greenery without
// recreating houses or any plants the user has subsequently removed.
export function withStarterPlanting(world) {
  if (world.starterPlanting === 1) return world
  const districts = { ...world.districts }
  for (let z = -1; z <= 1; z += 1) for (let x = -1; x <= 1; x += 1) {
    const key = districtKey(x, z), parcel = districts[key] ?? EMPTY_PARCEL
    const plants = [...parcel.plants]
    const model = createDistrict(world.seed, x, z, { ...DEFAULT_WORLD, playerBuilt: true, districtEdits: districts })
    model.plantedSeeds = plants
    const add = (kind, px, pz, host) => {
      if (plants.length >= 150 || validateSeed(model, kind, px, pz, host)) return false
      plants.push({ id: `starter-plant/${key}/${plants.length}`, kind, x: px, z: pz, plantedAt: world.year, initialAge: 16, ...(host ? { buildingId: host.authoredId } : {}) })
      return true
    }
    for (const host of model.buildings.slice(0, 3)) add('ivy', host.x, host.z + host.depth / 2 + 0.3, host)
    for (const kind of ['birch', 'fern', 'meadow']) {
      let added = 0
      for (const [px, pz] of [[-8, -7], [-8, -1], [-2, -1], [3, 1], [-7, 7], [-2, 7], [3, 7], [8, -7], [-2, -8], [3, -8], [8, 7]]) {
        if (add(kind, px, pz)) added += 1
        if (added >= (kind === 'meadow' ? 4 : 2)) break
      }
    }
    districts[key] = { ...parcel, plants }
  }
  return { ...world, districts, starterPlanting: 1 }
}

function replaceableStarters(parcel) {
  const hosts = new Set(parcel.plants.filter(p => p.kind === 'ivy' && !p.id.startsWith('starter-plant/')).map(p => p.buildingId))
  return parcel.buildings.filter(b => b.id.startsWith('starter/') && !b.customized && !hosts.has(b.id))
}

export function hasStarterLayout(world) {
  return Object.values(world.districts).some(parcel => replaceableStarters(parcel).length > 0)
}

export function reshapeStarterBuildings(world, settings) {
  let changed = false
  const districts = { ...world.districts }
  for (const [key, parcel] of Object.entries(districts)) {
    const [x, z] = key.split(':').map(Number)
    const replaceable = replaceableStarters(parcel)
    if (!replaceable.length) continue
    const buildings = parcel.buildings.filter(b => !replaceable.includes(b))
    const plants = parcel.plants.filter(p => !p.buildingId || buildings.some(b => b.id === p.buildingId))
    const generated = createDistrict(world.seed, x, z, { ...DEFAULT_WORLD, ...settings })
    const model = createDistrict(world.seed, x, z, { ...DEFAULT_WORLD, playerBuilt: true, districtEdits: { [key]: { buildings, plants } } })
    for (const b of generated.buildings) {
      const kind = { apartment: 'room', utility: 'workshop', greenhouse: 'glasshouse', ruin: 'ruin' }[b.type]
      const draft = { ...buildingDraft(kind, b.x, b.z), width: b.width, depth: b.depth, floors: Math.min(MAX_ROOM_FLOORS, b.floors), height: b.height, material: b.material, roofForm: b.roofForm, createdAt: world.year, id: `starter/${key}/layout-${b.id}` }
      if (buildings.some(v => v.id === draft.id) || validateBuilding(model, draft)) continue
      buildings.push(draft); model.buildings.push({ ...draft, authoredId: draft.id })
      const ivy = parcel.plants.find(p => p.kind === 'ivy' && !plants.some(q => q.id === p.id))
      if (ivy) plants.push({ ...ivy, buildingId: draft.id, x: draft.x, z: draft.z + draft.depth / 2 + .3 })
    }
    if (JSON.stringify([buildings, plants]) === JSON.stringify([parcel.buildings, parcel.plants])) continue
    changed = true
    districts[key] = { ...parcel, buildings, plants }
  }
  return changed ? { ...world, districts } : world
}
