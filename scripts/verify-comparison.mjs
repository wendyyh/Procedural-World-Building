import assert from 'node:assert/strict'
import { compareParcel, COMPARISON_PARAMETERS } from '../src/features/after-us/comparisonModel.js'
import { cellAt, habitat, plantGrowth, createDistrict, DEFAULT_WORLD } from '../src/features/after-us/worldModel.js'
import { newPlayerWorld } from '../src/features/after-us/builderModel.js'
import { withStarterNeighborhood, withStarterPlanting } from '../src/features/after-us/starterWorld.js'

const world = withStarterPlanting(withStarterNeighborhood(newPlayerWorld()))
const config = { ...DEFAULT_WORLD, playerBuilt: true, districtEdits: world.districts }
const model = createDistrict(config.seed, 0, 0, config)
const original = structuredClone({ model, config })
for (const [parameter, { min, max }] of Object.entries(COMPARISON_PARAMETERS)) {
  const equal = compareParcel(model, config, 40, parameter, config[parameter])
  assert.deepEqual(equal.a, equal.b, 'Matching the input reproduces the complete baseline')
  for (const value of [min, max]) {
    const { a, b } = compareParcel(model, config, 40, parameter, value)
    assert.deepEqual(Object.keys(config).filter(k => config[k] !== b.config[k]), [parameter])
    assert.equal(a.tiles[0].model, b.tiles[0].model, 'Plant candidates and building geometry remain identical')
    assert.equal(a.tiles[0].snapshot.structures, b.tiles[0].snapshot.structures, 'Building condition is fixed')
    assert.equal(a.tiles[0].snapshot.year, b.tiles[0].snapshot.year)
    assert.ok(b.capacity <= b.food && b.capacity <= b.perches && b.capacity <= 12)
    for (const stat of Object.values(b.stats)) assert.ok(Number.isFinite(stat))
  }
}
const dry = compareParcel(model, config, 20, 'humidity', .05)
assert.notEqual(dry.a.stats.facades, dry.b.stats.facades, 'Humidity produces a genuine growth response')
assert.deepEqual(compareParcel(model, config, 20, 'humidity', .05), dry, 'Repeating the experiment is deterministic')
assert.deepEqual({ model, config }, original, 'Experiments leave the captured world untouched')
const empty = createDistrict(config.seed, 4, 4, config)
const { b } = compareParcel(empty, config, 0, 'waterLevel', 1)
assert.equal(b.capacity, 0)
assert.equal(b.stats.coverage, 0)
console.log('Comparison verified: isolated input, fixed geometry and condition, deterministic results, habitat metrics, empty parcel.')

const { a: wetA, b: dryB } = dry
const root = model.candidates.shrubs.find(p => p.sourceId === wetA.probe.fernId && p.distance === 0)
assert.ok(root)
assert.equal(dryB.probe.fernId, root.sourceId)
for (const side of [wetA, dryB]) {
  const snapshot = side.tiles[0].snapshot
  assert.deepEqual([side.probe.x, side.probe.z], [root.x, root.z])
  assert.deepEqual(side.probe.field, habitat(model, cellAt(root.x, root.z), side.config, snapshot.environment))
  assert.equal(side.probe.growth, plantGrowth(root, 'shrubs', snapshot, side.config))
}
assert.ok(wetA.probe.field.wetness > dryB.probe.field.wetness)
assert.ok(wetA.probe.growth > dryB.probe.growth)
assert.equal(wetA.stats.coverage, dryB.stats.coverage)
assert.equal(b.probe.fernId, null)
assert.equal(b.probe.growth, null)
assert.equal(b.stats.integrity, null)
assert.equal(b.stats.facades, null)
const flooded = { ...empty, heights: new Float32Array(empty.heights.length).fill(-3) }
const underwater = compareParcel(flooded, config, 5, 'waterLevel', 1).b.stats
assert.equal(underwater.eligibleCells, 0)
assert.equal(underwater.coverage, null)
