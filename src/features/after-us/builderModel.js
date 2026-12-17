import { oldRoadDistance } from './oldRoads.js'
import { canalX, railZ, districtGroundAt, waterHeight, DEFAULT_WORLD } from './worldModel.js'
import { SEEDS } from './plantedEcology.js'
import { ivyWallPoint, validWallAnchor } from './ivyWall.js'

import { MAX_ROOM_FLOORS, ROOF_LABELS, housingDesigns } from './housingDesigns.js'
import { WALL_SITE } from './wallGardenModel.js'
import { naturalGround } from './neighborhoodTerrain.js'

export const SAVE_KEY = 'after-us-player-world-v1'
export const BUILD_KIT = Object.freeze({
  room: { name: 'Living room', type: 'apartment', variant: 'terrace', width: 4, depth: 3, floors: 1, roofForm: 'flat', material: 'brick', hint: 'Start with one room. Add storeys and choose a roof after placing it.' },
  workshop: { name: 'Workshop', type: 'utility', variant: 'workshop', width: 4.5, depth: 3, height: 2.7, roofForm: 'sawtooth', material: 'brick', hint: 'A low industrial shell with a sawtooth roof and space for a garden beside it.' },
  glasshouse: { name: 'Glasshouse', type: 'greenhouse', variant: 'glasshouse', width: 3.5, depth: 4, height: 2.6, roofForm: 'flat', material: 'steel', hint: 'A curved frame that gives climbing plants a place to grow.' },
  ruin: { name: 'Garden ruin', type: 'ruin', variant: 'broken-hall', width: 3, depth: 3, height: 2.5, roofForm: 'flat', material: 'brick', hint: 'Salvaged walls and an open frame. Plant ivy to reclaim their edges.' },
})
export const EMPTY_PARCEL = Object.freeze({ buildings: [], plants: [] })

export function editBuilding(building, patch) {
  const edited = { ...building, ...patch, customized: true }
  if (building.kind === 'room' && patch.floors !== undefined) {
    // Older homes may keep their height or lose a storey at a time.
    const ceiling = Math.max(MAX_ROOM_FLOORS, building.floors)
    edited.floors = Math.max(1, Math.min(ceiling, patch.floors))
  }
  return edited
}

export function newPlayerWorld() {
  return { version: 1, seed: 'after-us-city', year: 0, districts: {} }
}

export function buildingDraft(kind, x, z, turned = false) {
  const kit = BUILD_KIT[kind]
  return { ...kit, kind, x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2, width: turned ? kit.depth : kit.width, depth: turned ? kit.width : kit.depth }
}

// Check the original land designation even where an old save has a level pad.
function landscapeIssue(model, draft) {
  if (!model.landform) return null
  const { x, z, width, depth } = draft
  if (model.wallGarden && Math.abs(x - WALL_SITE.x) < width / 2 + 2.45 && Math.abs(z - WALL_SITE.z + .5) < depth / 2 + 1.7)
    return 'Keep the old garden wall, fruiting shrub and seed bed clear.'
  const nx = Math.max(1, Math.ceil(width)), nz = Math.max(1, Math.ceil(depth))
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const wx = model.ox + x + (i / nx - .5) * (width + .4)
    const wz = model.oz + z + (j / nz - .5) * (depth + .4)
    if (naturalGround(wx, wz, model.seed)) return 'Keep hills and shorelines open. Choose level ground for the whole footprint.'
  }
  return null
}

export function validateBuilding(model, draft) {
  if (!model || !draft || ![draft.x, draft.z, draft.width, draft.depth].every(Number.isFinite)) return 'Choose a place to build.'
  return landscapeIssue(model, draft)
}

export function validateSeed(model, kind, x, z, host, config, anchor) {
  if (kind === 'ivy' && host && anchor === null) return 'Choose a spot on a standing side wall.'
  return !model || !SEEDS[kind] || ![x, z].every(Number.isFinite)
    ? 'Choose a seed and a place to plant.' : null
}

export function validateBuildingSite(model, draft, ignoreId) {
  if (!model || !draft) return 'Choose a place in the current parcel.'
  const { x, z, width, depth } = draft
  if (![x, z, width, depth].every(Number.isFinite)) return 'Choose a place in the current parcel.'
  if (Math.abs(x) + width / 2 > 9.15 || Math.abs(z) + depth / 2 > 9.55) return 'Keep the streets around the parcel open.'
  if(model.landform){
    for(let dz=-depth/2; dz<=depth/2+.01; dz+=.5)for(let dx=-width/2; dx<=width/2+.01; dx+=.5)
      if(oldRoadDistance(model.ox+x+dx,model.oz+z+dz,model.seed)<.24)return 'Keep the old road clear.'
  }
  if ([-depth / 2, 0, depth / 2].some((dz) => Math.abs(model.ox + x - canalX(model.ox + x, model.oz + z + dz, model.seed)) < width / 2 + 1.5)) return 'Leave space beside the canal.'
  if ([-width / 2, 0, width / 2].some((dx) => Math.abs(model.oz + z - railZ(model.ox + x + dx, model.oz + z)) < depth / 2 + 1.35)) return 'Keep the railway corridor clear.'
  if (model.buildings.some((b) => b.authoredId !== ignoreId && Math.abs(x - b.x) < (width + b.width) / 2 + 0.55 && Math.abs(z - b.z) < (depth + b.depth) / 2 + 0.55)) return 'Leave a little room between buildings.'
  if (model.plantedSeeds?.some((p) => p.kind !== 'ivy' && Math.abs(x - p.x) < width / 2 + (p.kind === 'birch' ? 1.2 : 0.3) && Math.abs(z - p.z) < depth / 2 + (p.kind === 'birch' ? 1.2 : 0.3))) return 'There is a planted seed here. Choose another spot.'
  return landscapeIssue(model, draft)
}

export function validateSeedSite(model, kind, x, z, host, config = DEFAULT_WORLD, anchor) {
  if (!model || !SEEDS[kind]) return 'Choose a seed and a place to plant.'
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'Choose a place in the current parcel.'
  if (kind === 'ivy') {
    if (!host) return 'Click a building to give ivy a climbing surface.'
    if (anchor === null) return 'Choose a spot on a standing side wall.'
    const existing = model.plantedSeeds.filter(p => p.buildingId === host.authoredId)
    if (anchor) {
      const [x, y, z] = ivyWallPoint(host, anchor)
      if (existing.some(p => {
        if (p.wallAnchor?.side !== anchor.side) return false
        const [px, py, pz] = ivyWallPoint(host, p.wallAnchor)
        return Math.hypot(px - x, py - y, pz - z) < .35
      })) return 'Give the two ivy roots a little space.'
    } else if (existing.length) return 'Ivy is already growing on this building.'
    return null
  }
  if (host) return 'Plant this seed on open ground.'
  if(model.landform && oldRoadDistance(model.ox+x,model.oz+z,model.seed)<=.15)return 'Plant on open ground beside the road.'
  if (Math.max(Math.abs(x), Math.abs(z)) > 9.2) return 'Plant inside the parcel, away from the street.'
  if (districtGroundAt(model, x, z) < Math.max(-0.2, waterHeight(config))) return 'These roots need dry ground beside the water.'
  const clearance = kind === 'birch' ? 1.2 : 0.2
  if (model.buildings.some((b) => Math.abs(x - b.x) < b.width / 2 + clearance && Math.abs(z - b.z) < b.depth / 2 + clearance)) return kind === 'birch' ? 'Leave room for the tree’s roots and canopy.' : 'Plant outside the building footprint.'
  if (Math.abs(model.oz + z - railZ(model.ox + x, model.oz + z)) < (kind === 'birch' ? 2 : 1)) return kind === 'birch' ? 'The tree needs room away from the railway.' : 'Keep the railway corridor clear.'
  if (model.plantedSeeds.some((p) => p.kind !== 'ivy' && Math.hypot(p.x - x, p.z - z) < (kind === 'birch' || p.kind === 'birch' ? 1.6 : 0.6))) return 'Give this seed a little more space.'
  return null
}

export function changeParcel(world, key, update) {
  return { ...world, districts: { ...world.districts, [key]: update(world.districts[key] ?? EMPTY_PARCEL) } }
}

export function removePlacement(world, key, id) {
  return changeParcel(world, key, (parcel) => ({
    buildings: parcel.buildings.filter((b) => b.id !== id),
    plants: parcel.plants.filter((p) => p.id !== id && p.buildingId !== id),
  }))
}

export function historyReducer(state, action) {
  if (action.type === 'seedDrop') {
    const {source,perch,landing,sprout}=action.visit
    const id=source.id+'>'+perch.id
    const seeds=state.present.birdSeeds ?? []
    const existing=seeds.find(s=>s.id===id)
    if(existing){
      if(!action.tracked || existing.tracked) return state
      return {...state,present:{...state.present,birdSeeds:seeds.map(s=>s===existing?{...s,tracked:true}:s)}}
    }
    const deposit={id,landing,sprout,...(action.tracked?{tracked:true}:{}),year:state.present.year,parcel:action.visit.landingParcel??perch.parcel}
    return {...state,present:{...state.present,birdSeeds:[...seeds,deposit]}}
  }
  if (action.type === 'edit') {
    const next = action.update(state.present)
    if (next === state.present) return state
    return { present: next, past: [...state.past.slice(-39), state.present], future: [] }
  }
  if (action.type === 'year') return { ...state, present: { ...state.present, year: Math.min(9999, state.present.year + action.amount) } }
  if (action.type === 'undo' && state.past.length) return { present: state.past.at(-1), past: state.past.slice(0, -1), future: [state.present, ...state.future] }
  if (action.type === 'redo' && state.future.length) return { present: state.future[0], past: [...state.past, state.present], future: state.future.slice(1) }
  return state
}

// Validate a saved document before it can become worker/generator input.
export function parsePlayerWorld(value) {
  try {
    const world = JSON.parse(value)
    if (world?.version !== 1 || typeof world.seed !== 'string' || !Number.isFinite(world.year) || world.year < 0 || world.year > 9999 || !world.districts || Array.isArray(world.districts)) return null
    for (const [key, parcel] of Object.entries(world.districts)) {
      if (!/^-?\d+:-?\d+$/.test(key) || !Array.isArray(parcel.buildings) || !Array.isArray(parcel.plants)) return null
      const ids = new Set()
      for (const b of parcel.buildings) {
        if (!BUILD_KIT[b.kind] || typeof b.id !== 'string' || ids.has(b.id) || ![b.x, b.z, b.width, b.depth, b.createdAt].every(Number.isFinite) || b.width <= 0 || b.depth <= 0 || b.createdAt < 0 || b.createdAt > world.year || !['brick', 'concrete', 'steel'].includes(b.material) || !Object.hasOwn(ROOF_LABELS, b.roofForm)) return null
        if (b.targetArea != null && (!Number.isFinite(b.targetArea) || b.targetArea <= 0)) return null
        const validVariant = b.variant === BUILD_KIT[b.kind].variant || (b.kind === 'room' && housingDesigns.some(design => design.variant === b.variant))
        if (b.type !== BUILD_KIT[b.kind].type || !validVariant || (b.type === 'apartment' && (!Number.isInteger(b.floors) || b.floors < 1))) return null
        ids.add(b.id)
      }
      for (const p of parcel.plants) {
        if (p.wallAnchor !== undefined && (p.kind !== 'ivy' || !p.buildingId || !validWallAnchor(p.wallAnchor))) return null
        if ((p.y !== undefined && !Number.isFinite(p.y)) || (p.freePlacement !== undefined && typeof p.freePlacement !== 'boolean') || (p.initialAge !== undefined && (!Number.isFinite(p.initialAge) || p.initialAge < 0 || p.initialAge > 100)) || !SEEDS[p.kind] || typeof p.id !== 'string' || ids.has(p.id) || ![p.x, p.z, p.plantedAt].every(Number.isFinite) || p.plantedAt < 0 || p.plantedAt > world.year || (p.buildingId !== undefined && !parcel.buildings.some((b) => b.id === p.buildingId))) return null
        ids.add(p.id)
      }
    }
    return world
  } catch { return null }
}
