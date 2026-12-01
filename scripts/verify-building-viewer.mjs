import { roofSurfaceAt } from '../src/features/after-us/buildingModel.js'
import assert from 'node:assert/strict'
import { BUILD_STAGES, VIEWER_DEFAULTS, buildViewerSample, createBuildingVariants, partsThroughStage } from '../src/features/after-us/buildingViewerModel.js'

const seed = 'architecture-01', variants = createBuildingVariants(seed), samples = variants.map(buildViewerSample)
assert.equal(variants.length, 6)
assert.deepEqual(samples, variants.map(buildViewerSample), 'Same inputs reproduce geometry and finishes')
for (let i = 1; i < variants.length; i++) {
  assert.equal(Object.keys(variants[0]).filter(key => variants[i][key] !== variants[0][key]).length, 1, 'Each preset varies exactly one parameter')
}
for (const sample of samples) {
  let previous = 0
  for (let stage = 1; stage <= BUILD_STAGES.length; stage++) {
    const parts = Object.values(partsThroughStage(sample, stage)).flat()
    assert.ok(parts.length > previous, 'Each stage adds real geometry')
    assert.ok(parts.every(p => p.building === 0 && p.stage <= stage), 'No district infrastructure or future stages leak in')
    if (stage === 1) assert.ok(parts.every(p => p.kind === 'foundation'))
    if (stage === 2) assert.ok(!parts.some(p => p.kind === 'wall' || p.kind === 'window'))
    previous = parts.length
  }
  assert.deepEqual(partsThroughStage(sample, 4), sample.parts, 'The four stages reconstruct the complete isolated building')
  assert.equal(sample.parts.boxes.filter(p => p.kind === 'window' && p.stage === 3).length, sample.facadeWindows, 'Facade count matches generated windows')
  assert.equal(new Set(sample.parts.surfaces.filter(p => p.stage === 2).map(p => p.floor)).size, sample.parameters.floors, 'Floor repetition matches the requested count')
}
assert.ok(samples[1].frontBays > samples[0].frontBays, 'A wider footprint changes the repeated facade bays')
assert.ok(samples[2].building.height > samples[0].building.height)
assert.ok(samples[3].parts.surfaces.some(p => p.kind === 'gable' && p.stage === 4))
assert.notEqual(samples[0].parts.surfaces.find(p => p.kind === 'wall').color, samples[5].parts.surfaces.find(p => p.kind === 'wall').color)
const seeded = createBuildingVariants(seed, 'seeds').map(buildViewerSample)
assert.equal(new Set(seeded.map(s => s.parameters.seed)).size, 6)
for (const s of seeded) for (const key of ['width', 'depth', 'height', 'floors', 'roofForm', 'material']) assert.equal(s.building[key], seeded[0].building[key], `Seed mode fixes ${key}`)
assert.ok(new Set(seeded.map(s => JSON.stringify(s.parts))).size > 1, 'Seeds change actual output detail')
const original = { ...VIEWER_DEFAULTS, width: 5.5, floors: 3, seed, identity: 'starter/0:0/1' }, copy = structuredClone(original)
buildViewerSample(original)
assert.deepEqual(original, copy, 'Viewer never mutates captured parameters')
console.log('Building viewer verified: deterministic six-way variation, isolated seed comparison, cumulative geometry stages, facade counts, floor repetition, roof forms, material and immutable inputs.')

const designs = createBuildingVariants(seed, 'designs').map(buildViewerSample)
for (const sample of designs) {
  assert.equal(sample.parts.boxes.filter(p => p.kind === 'window' && p.stage === 3).length, sample.facadeWindows)
  assert.ok(sample.parts.surfaces.every(p => p.vertices.every(Number.isFinite)))
}
for (const roof of ['shed', 'butterfly']) {
  const b = designs.find(sample => sample.building.roofForm === roof).building
  const [left, mid, right] = [-.5, 0, .5].map(f => roofSurfaceAt(b, b.x + f * b.width, b.z))
  assert.ok(right > mid)
  assert.ok(roof === 'shed' ? left < mid : left > mid)
}
