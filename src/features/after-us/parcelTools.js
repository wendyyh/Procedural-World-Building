import { buildingDamage } from './buildingModel.js'
import { fitStoreys } from './housingDesigns.js'
import { plantVigor } from './plantHabitat.js'
import { buildingDraft, validateSeedSite } from './builderModel.js'
import { buildingShade, cellAt, clamp, GRID, plantGrowth, railZ, siteLight, waterHeight } from './worldModel.js'

export function fernOutcome({ model, snapshot }, config, seed) {
  const root = model.candidates.shrubs.find(p => p.sourceId === seed.id && p.distance === 0)
  const light = clamp(model.light[cellAt(seed.x, seed.z)] * (.22 + config.sunlight * 1.1))
  return { growth: root ? plantGrowth(root, 'shrubs', snapshot, config) : 0, light }
}

export function roomFootprint(start, end, shape) {
  const corner = (a, b) => {
    const origin = Math.round(a * 2) / 2
    const delta = Math.round(b * 2) / 2 - origin
    const size = clamp(Math.abs(delta), 2, 9)
    return { center: origin + (delta < 0 ? -1 : 1) * size / 2, size }
  }
  const x = corner(start.x, end.x), z = corner(start.z, end.z)
  const floors = shape.targetArea ? fitStoreys(x.size, z.size, shape.targetArea).floors : shape.floors
  return { ...buildingDraft('room', x.center, z.center), ...shape, floors: floors ?? 1, x: x.center, z: z.center, width: x.size, depth: z.size }
}

// Use the same light field as district generation. Overlapping shadows take
// their maximum, so an already shaded site may show very little change.
export function shadeChanges(model, config, { draft, before } = {}) {
  if (!draft && !before) return []
  const building = draft && { ...draft, height: draft.height ?? draft.floors * 1.95 }
  const result = []
  for (let i = 0; i < model.light.length; i++) {
    const x = i % GRID - 12, z = Math.floor(i / GRID) - 12
    if (model.heights[i] < waterHeight(config) || Math.abs(x) >= 12 || Math.abs(z) >= 12) continue
    const nearRail = Math.abs(model.oz + z - railZ(model.ox + x, model.oz + z)) < 1.1
    const original = before ? before.light[i] : model.light[i]
    const light = building ? Math.min(model.light[i], siteLight(buildingShade(building, x, z), nearRail)) : model.light[i]
    const difference = original - light
    if (Math.abs(difference) >= .05) result.push({ x, z, y: Math.max(.71, model.heights[i] + .08), difference })
  }
  return result
}

export function fernSites(model, config) {
  const sites = []
  for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) {
    if (validateSeedSite(model, 'fern', x, z, null, config)) continue
    const i = (z + 12) * GRID + x + 12
    const vigor = plantVigor({ species: 'fern', siteLight: model.light[i], siteMoisture: model.moisture[i] }, config)
    sites.push({ x, z, y: Math.max(.71, model.heights[i] + .08), vigor })
  }
  return sites
}

export function samplePlantGrowth({ model, snapshot }, config, source) {
  if (source.kind === 'ivy' && source.buildingId) {
    const samples = snapshot.ivySamples[source.id]
    return { attached: true, potential: snapshot.ivyGrowth[source.id] ?? 0,
      supported: samples?.supported ?? 0, count: samples?.count ?? 0,
      growth: samples?.count ? samples.totalGrowth / samples.count : 0 }
  }
  let sample, layer
  for (const [type, candidates] of Object.entries(model.candidates)) {
    for (const candidate of candidates) {
      if (candidate.sourceId !== source.id || (sample && candidate.distance >= sample.distance)) continue
      sample = candidate
      layer = type
    }
  }
  if (!sample) return null
  const trace = {}
  const growth = plantGrowth(sample, layer, snapshot, config, trace)
  return { ...trace, growth, x: sample.x, z: sample.z, layer, year: snapshot.year }
}

export function compareWallDamage({ model, snapshot }, config, building) {
  const trace = {}
  const damage = buildingDamage(building, model, config, snapshot.year, trace)
  const alternate = building.material === 'brick' ? 'concrete' : 'brick'
  const otherDamage = buildingDamage({ ...building, material: alternate }, model, config, snapshot.year)
  return { ...trace, damage, alternate, otherDamage }
}
