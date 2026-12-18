import { advanceWorld, cellAt, habitat, plantGrowth, waterHeight } from './worldModel.js'
import { createBirdHabitat } from './birdModel.js'

export const COMPARISON_PARAMETERS = {
  humidity: { label: 'Humidity', min: .05, max: 1 },
  sunlight: { label: 'Sunlight', min: .1, max: 1 },
  soilQuality: { label: 'Soil health', min: .05, max: 1 },
  waterLevel: { label: 'Water level', min: 0, max: 1 },
}

// Reuse the exact geometry, plant candidates and building condition in both runs.
// Only the selected environmental input changes; no random draws or save writes.
export function compareParcel(model, baseConfig, year, parameter, value) {
  if (!COMPARISON_PARAMETERS[parameter]) throw new Error('Unknown comparison parameter')
  const configB = { ...baseConfig, [parameter]: value }
  const baseline = advanceWorld(model, baseConfig, year)
  const variant = advanceWorld(model, configB, year, baseline.structures)
  const root = model.candidates.shrubs.find(p => p.kind === 'fern' && p.distance === 0 && p.plantedAt <= year)
  const x = root?.x ?? 0, z = root?.z ?? 0, cell = cellAt(x, z)
  const result = (config, snapshot) => {
    const tiles = [{ model, snapshot }]
    const birds = createBirdHabitat(tiles, config)
    const field = habitat(model, cell, config, snapshot.environment)
    const probe = { x, z, field, waterDepth: waterHeight(config) - model.heights[cell],
      fernId: root?.sourceId ?? null, growth: root ? plantGrowth(root, 'shrubs', snapshot, config) : null }
    return { config, tiles, probe, stats: snapshot.stats, food: birds.food.length, perches: birds.perches.length, capacity: birds.capacity }
  }
  return { a: result(baseConfig, baseline), b: result(configB, variant) }
}
