import assert from 'node:assert/strict'
import { DEBUG_DEFAULTS, HABITAT_FIELDS, STRUCTURE_STAGES, debugOverlay, habitatFieldSummary, structureDebugParts } from '../src/features/after-us/debugModel.js'
import { createDistrict, advanceWorld, DEFAULT_WORLD, habitat } from '../src/features/after-us/worldModel.js'
import { createArchitecture } from '../src/features/after-us/districtGeometry.js'

const config = { ...DEFAULT_WORLD }, model = createDistrict(config.seed, 0, 0, config)
const entry = { model, snapshot: advanceWorld(model, config, 20) }
const original = structuredClone({ entry, config })
assert.deepEqual(DEBUG_DEFAULTS, { habitat: false, structure: false, agents: false })
for (const [field, { key }] of Object.entries(HABITAT_FIELDS)) {
  for (const structure of [false, true]) for (const agents of [false, true]) {
    assert.equal(debugOverlay({ habitat: false, structure, agents }, field), 'natural')
    assert.equal(debugOverlay({ habitat: true, structure, agents }, field), field)
  }
  const values = Array.from(model.heights, (_, i) => habitat(model, i, config, entry.snapshot.environment)[key])
  assert.deepEqual(habitatFieldSummary(entry, config, field), {
    min: Math.round(Math.min(...values) * 100),
    mean: Math.round(values.reduce((a, b) => a + b, 0) / values.length * 100),
    max: Math.round(Math.max(...values) * 100),
  }, 'Field summary matches the simulation values used by the map')
}
assert.equal(habitatFieldSummary(null, config, 'light'), null)
assert.ok(habitatFieldSummary(entry, { ...config, humidity: 1 }, 'moisture').mean > habitatFieldSummary(entry, { ...config, humidity: 0 }, 'moisture').mean)
const generated = createArchitecture(model, true, entry.snapshot), copy = structuredClone(generated)
const colored = structureDebugParts(generated)
let coloredCount = 0
for (const [key, parts] of Object.entries(generated)) {
  assert.equal(colored[key].length, parts.length)
  parts.forEach((part, i) => {
    if (part.building === undefined || part.color === undefined) assert.equal(colored[key][i], part, 'Infrastructure stays unchanged')
    else {
      coloredCount++
      assert.ok(STRUCTURE_STAGES.some(stage => stage.color === colored[key][i].color))
      assert.deepEqual({ ...colored[key][i], color: part.color }, part, 'Only component color changes; geometry and provenance stay intact')
    }
  })
}
assert.ok(coloredCount > 0)
assert.deepEqual(generated, copy, 'Cached world geometry is not mutated')
assert.deepEqual({ entry, config }, original, 'Debug leaves simulation inputs and state untouched')
console.log('Debug verified: independent views, actual habitat values, humidity response, preserved geometry and immutable world state.')
