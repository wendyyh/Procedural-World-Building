import { nearbyTiles, WORLD_RADIUS } from './districtBounds.js'
import { shadeChanges } from './parcelTools.js'
import { buildingDraft, changeParcel, validateBuildingSite, validateSeedSite } from './builderModel.js'
import { housingDesigns, housingShape } from './housingDesigns.js'
import { MEADOW_FOOD_THRESHOLD, createBirdHabitat } from './birdModel.js'
import { communityWeight } from './plantedEcology.js'
import { DEFAULT_WORLD, advanceWorld, cellAt, districtGroundAt } from './worldModel.js'

const parcels = [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
export const tour = housingDesigns.map((design, index) => ({ design, parcel: parcels[index] }))

// Food and perches each support one bird. Give existing roots time to mature,
// then leave a persistently unsuitable site available for a later visit.
export function habitatAction(model, habitat, year, config = DEFAULT_WORLD) {
  const food = habitat.food.length, perches = habitat.perches.length
  const needsFood = food === 0
  if (needsFood) {
    const ceiling = config.density * (.4 + config.soilQuality * .6) * communityWeight('meadow', config.community)
    if (ceiling < MEADOW_FOOD_THRESHOLD) return {
      kind: 'move', message: `Even at maturity, meadow growth is at most ${(ceiling * 100).toFixed(2)}%. Food needs ${MEADOW_FOOD_THRESHOLD * 100}%. Continue the survey.`,
    }
    if (model.authored && model.plantedSeeds.some(p => p.kind === 'meadow')) {
      const mature = advanceWorld(model, config, 9999)
      if (!createBirdHabitat([{ model, snapshot: mature }], config).food.length) return {
        kind: 'move', message: 'This meadow has no eligible feeding spot even at full maturity under current conditions. Continue the survey.',
      }
    }
  }
  const needsPerch = perches < Math.max(1, Math.min(food, 3))
  for (const [needed, kind, message] of [
    [needsFood, 'meadow', 'No feeding spots. Sow a meadow on bright, open ground.'],
    [needsPerch, 'birch', 'Resting spots are in short supply. Plant a birch with space for a canopy.'],
  ]) {
    if (needed && !model.plantedSeeds.some(p => p.kind === kind)) return { kind, message }
  }
  const pending = model.plantedSeeds.find(p => ((needsFood && p.kind === 'meadow') || (needsPerch && p.kind === 'birch')) && year - p.plantedAt < 15)
  if (pending) return { kind: 'wait', years: 5, message: pending.kind === 'meadow' ? 'The meadow has yet to feed birds. Give it five years and check again.' : 'The birch is still growing. Check for new perches in five years.' }
  return { kind: 'move', message: needsFood || needsPerch ? 'The parcel still has limited habitat after three growth checks. Continue the survey.' : 'Food and resting spots are available. Continue the survey.' }
}

// A protected hillside can occupy a planned stop. Survey a different parcel
// for this same design before advancing to the next one.
export function tourParcel(step, retry) {
  const [x, z] = tour[step].parcel
  const candidates=nearbyTiles({x,z},WORLD_RADIUS*2)
  const tile=candidates[retry]
  return tile ? [tile.x,tile.z] : null
}

export function choosePlayerAction(model, config, stop, built, habitat, year, priority = 'light') {
  const { design } = tour[stop]
  const decision = built ? habitatAction(model, habitat, year, config) : { kind: 'room' }
  const { kind } = decision
  if (kind === 'move' || kind === 'wait') return decision
  let site = null, runnerUp = null, eligible = 0
  const cells = []
  const rejected = {}
  const rule = { room: priority === 'light' ? '−sum of added shade over dry survey cells' : '−distance to parcel centre', meadow: 'light − 0.005 × distance to centre', birch: 'moisture − 0.12 × distance from the preferred 4 m meadow spacing' }[kind]
  const shape = { ...housingShape(design), width: design.width, depth: design.depth }
  const meadow = model.plantedSeeds.find(p => p.kind === 'meadow')
  for (let z = -8; z <= 8; z += 2) for (let x = -8; x <= 8; x += 2) {
    const i = cellAt(x, z)
    const draft = kind === 'room' ? { ...buildingDraft(kind, x, z), ...shape } : null
    const blocked = draft ? validateBuildingSite(model, draft) : validateSeedSite(model, kind, x, z, null, config)
    const cell = { x, z, y: districtGroundAt(model, x, z) + .09, eligible: !blocked }
    cells.push(cell)
    if (blocked) {
      rejected[blocked] = (rejected[blocked] ?? 0) + 1
      continue
    }
    eligible++
    const distance = meadow ? Math.hypot(x - meadow.x, z - meadow.z) : 4
    let score
    if (draft && priority === 'light') {
      const shadow = shadeChanges(model, config, { draft })
      score = -shadow.reduce((loss, p) => loss + p.difference, 0)
    } else if (draft) score = -Math.hypot(x, z)
    else if (kind === 'meadow') score = model.light[i] - Math.hypot(x, z) * .005
    else score = model.moisture[i] - Math.abs(distance - 4) * .12
    if (!site || score > site.score) {
      runnerUp = site
      site = { x, z, score }
    } else if (!runnerUp || score > runnerUp.score) runnerUp = { x, z, score }
  }
  const survey = { cells, eligible, rule, rejected, winner: site, runnerUp }
  if (!site && kind === 'room') return { kind: 'relocate', survey, message: 'Looking for a level lot large enough for ' + design.name + '.' }
  if (!site) return { kind: 'move', survey, message: 'No suitable ' + kind + ' site on this parcel. Continue the survey.' }
  if (kind === 'room') {
    const criterion = priority === 'light' ? 'adds the least shade' : 'is closest to the parcel centre'
    const message = eligible === 1 ? 'This is the only surveyed site that fits this house.' :
      `Of the ${eligible} sites that fit this house, this one ${criterion}.`
    return { kind, message, survey, x: site.x, z: site.z, shape }
  }
  return { ...decision, survey, x: site.x, z: site.z }
}

export function applyPlayerAction(world, key, action, step) {
  const { kind, x, z } = action
  if (kind === 'wait') return { ...world, year: world.year + action.years }
  if (kind === 'move' || kind === 'relocate') return world
  const id = 'observer-' + step + '-' + kind
  const building = kind === 'room'
  const item = building ? { ...buildingDraft(kind, x, z), ...action.shape, id, createdAt: world.year }
    : { id, kind, x, z, plantedAt: world.year }
  const group = building ? 'buildings' : 'plants'
  return changeParcel(world, key, parcel => ({ ...parcel, [group]: [...parcel[group], item] }))
}
