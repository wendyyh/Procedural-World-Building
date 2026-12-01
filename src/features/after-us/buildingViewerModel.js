import { generateBuildings } from './buildingModel.js'
import { createArchitecture } from './districtGeometry.js'
import { seedNumber } from './worldMath.js'

export const VIEWER_DEFAULTS = { width: 4, depth: 3, floors: 2, roofForm: 'flat', material: 'brick', variant: 'terrace', identity: 'viewer-building' }
export const BUILD_STAGES = ['Footprint', 'Floors', 'Facade bays', 'Roof']
import { frontBayCount, housingDesigns, housingShape } from './housingDesigns.js'
export { ROOF_LABELS } from './housingDesigns.js'

export function createBuildingVariants(seed, mode = 'parameters', base = VIEWER_DEFAULTS) {
  const common = { ...VIEWER_DEFAULTS, ...base }
  if (mode === 'designs') return housingDesigns.map(design => ({ ...common, ...housingShape(design), width: design.width, depth: design.depth, seed }))
  const changes = [{}, { width: common.width < 6 ? 6.5 : 4 }, { floors: common.floors === 4 ? 1 : 4 }, { roofForm: common.roofForm === 'gable' ? 'flat' : 'gable' }, { roofForm: common.roofForm === 'sawtooth' ? 'flat' : 'sawtooth' }, { material: common.material === 'brick' ? 'concrete' : 'brick' }]
  return changes.map((patch, i) => ({ ...common, ...(mode === 'parameters' ? patch : {}), seed: mode === 'seeds' ? `${seed}/${i + 1}` : seed }))
}

export function buildViewerSample(parameters) {
  const p = { ...VIEWER_DEFAULTS, ...parameters }, tileSeed = seedNumber(p.seed)
  const buildings = generateBuildings({ tileSeed, kind: 'housing', hero: true, ground: () => 0, canal: () => 1000, rail: () => 1000 }, {
    authoredBuildings: [{ id: p.identity, createdAt: 0, type: 'apartment', variant: p.variant, x: 0, z: 0, width: p.width, depth: p.depth, floors: p.floors, roofForm: p.roofForm, material: p.material }],
  })
  const model = { buildings, tileSeed, seed: tileSeed, ox: 0, oz: 0, cx: 0, cz: 0 }
  const architecture = createArchitecture(model, true)
  const parts = Object.fromEntries(Object.entries(architecture).map(([key, values]) => [key, values.filter(part => part.building === 0)]))
  const building = buildings[0]
  const frontBays = frontBayCount(building.width, building.variant)
  return { parameters: p, building, parts, frontBays, sideBays: 3, facadeWindows: (frontBays + 3) * building.floors + (building.variant === 'arcade' ? Math.max(2, Math.floor(building.width / 1.8)) : 0) }
}

export function partsThroughStage(sample, stage) {
  return Object.fromEntries(Object.entries(sample.parts).map(([key, values]) => [key, values.filter(part => part.stage <= stage)]))
}

export function describeVariant(p, baseline) {
  const labels = { width: 'width', depth: 'depth', floors: 'floors', roofForm: 'roof', material: 'material', seed: 'seed' }
  const differences = Object.keys(labels).filter(key => p[key] !== baseline[key])
  return differences.length ? differences.map(key => key === 'seed' ? 'Different seed' : `${labels[key]}: ${baseline[key]} → ${p[key]}`).join(' · ') : 'Baseline parameters'
}
