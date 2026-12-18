import { habitat } from './worldModel.js'

export const DEBUG_DEFAULTS = { habitat: false, structure: false, agents: false }
export const HABITAT_FIELDS = {
  light: { label: 'Model light', key: 'light', low: '#737f8a', high: '#e8cd8b' },
  moisture: { label: 'Moisture', key: 'wetness', low: '#c2a879', high: '#4b9c98' },
  soil: { label: 'Soil', key: 'soil', low: '#a6a7a2', high: '#7f9554' },
}
export const STRUCTURE_STAGES = [
  { label: 'Foundation', color: '#b69a72' },
  { label: 'Floors & frame', color: '#8b9c7e' },
  { label: 'Facade', color: '#bd9377' },
  { label: 'Roof', color: '#6f9591' },
]
export const debugOverlay = (debug, field) => debug.habitat && HABITAT_FIELDS[field] ? field : 'natural'

export function habitatFieldSummary(entry, config, field) {
  if (!entry || !HABITAT_FIELDS[field]) return null
  const { model, snapshot } = entry, key = HABITAT_FIELDS[field].key
  const values = Array.from(model.heights, (_, i) => habitat(model, i, config, snapshot.environment)[key])
  return { min: Math.round(Math.min(...values) * 100), mean: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 100), max: Math.round(Math.max(...values) * 100) }
}

export function structureDebugParts(parts) {
  return Object.fromEntries(Object.entries(parts).map(([key, values]) => [key, values.map(part => {
    if (part.building === undefined || part.color === undefined) return part
    const stage = part.stage ?? (part.kind === 'foundation' ? 1 : part.support === 'roof' ? 4 : part.support === 'frame' ? 2 : 3)
    return { ...part, color: STRUCTURE_STAGES[stage - 1]?.color ?? '#b4baa8' }
  })]))
}
