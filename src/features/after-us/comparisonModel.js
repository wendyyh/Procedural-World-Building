import { advanceWorld } from './worldModel.js'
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
  const result = (config, snapshot) => {
    const tiles = [{ model, snapshot }]
    const habitat = createBirdHabitat(tiles, config)
    return { config, tiles, stats: snapshot.stats, food: habitat.food.length, perches: habitat.perches.length, capacity: habitat.capacity }
  }
  return { a: result(baseConfig, baseline), b: result(configB, variant) }
}
