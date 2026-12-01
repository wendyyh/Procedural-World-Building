import { clamp, randomFactory, seedNumber } from './worldMath.js'
import { growWallIvy } from './ivyWall.js'

export const SEEDS = Object.freeze({
  meadow: { name: 'Wild meadow', species: 'clover', type: 'pioneers', color: '#a8af79', hint: 'A soft carpet of clover, grass, and small flowers. Give it open ground.' },
  fern: { name: 'Woodland fern', species: 'fern', type: 'shrubs', color: '#77966d', hint: 'Lush fronds favor damp ground and the shade beside your buildings.' },
  ivy: { name: 'Climbing ivy', species: 'ivy', type: 'vines', color: '#587d60', hint: 'Choose a spot on a wall. The ivy sends out runners from that point.' },
  birch: { name: 'Silver birch', species: 'birch', type: 'trees', color: '#bac399', hint: 'One seed becomes one tree. Leave space for its canopy and roots.' },
})

export const PLANT_SITES = Object.freeze({
  meadow: { target: 'Dry, open ground', preference: 'Sun preferred · spreads into low grass and flowers', radius: .35 },
  fern: { target: 'Open ground · outside building footprints', preference: 'Damp shade preferred · grows as separate feathered rosettes', radius: .6 },
  ivy: { target: 'Click a spot on a standing wall', preference: 'Runners follow the wall from the root you place', radius: .3 },
  birch: { target: 'Open ground with room to grow', preference: 'Keep 1.2 m from buildings and 2 m from railway tracks', radius: 1.2 },
})

// Authored plants keep their own random stream and planting time. Adding another
// seed never shuffles an existing patch, and an empty parcel never grows itself.
export function plantedCandidates(model, generated, stems, ground) {
  const candidates = { pioneers: [], shrubs: [], trees: [], vines: [], roof: [], flowers: [] }
  const activeStems = []
  for (const source of model.plantedSeeds) {
    const seed = SEEDS[source.kind]
    if (!seed) continue
    const random = randomFactory(seedNumber(`${model.tileSeed}/plant/${source.id}`))
    const common = { sourceId: source.id, plantedAt: source.plantedAt, initialAge: source.initialAge ?? 0, kind: source.kind, freePlacement: source.freePlacement === true, groundIvy: source.kind === 'ivy' && !source.buildingId, authored: true, rank: 0, species: seed.species }
    if (source.kind === 'ivy' && source.buildingId) {
      const host = model.buildings.find((b) => b.authoredId === source.buildingId)
      if (!host) continue
      if (source.wallAnchor) {
        growWallIvy(host, source.wallAnchor, random, common, candidates.vines, activeStems)
      } else {
        // Existing plantings predate wall selection and keep their original routes.
        candidates.vines.push(...generated.vines.filter((p) => p.building === host.id).map((p) => ({ ...p, ...common })))
        activeStems.push(...stems.filter((s) => s.building === host.id).map(s => ({ ...s, sourceId: source.id })))
      }
      continue
    }
    const count = source.kind === 'birch' ? 1 : source.kind === 'fern' ? 7 : source.kind === 'ivy' ? 24 : 120
    const radius = source.kind === 'fern' ? 2.2 : 3.5
    for (let n = 0; n < count; n += 1) {
      const angle = random() * Math.PI * 2, distance = n === 0 ? 0 : Math.sqrt(random()) * radius
      const x = source.x + Math.cos(angle) * distance, z = source.z + Math.sin(angle) * distance
      const variation = random(), rotation = random() * Math.PI * 2
      if (!source.freePlacement && Math.max(Math.abs(x), Math.abs(z)) > 9.2) continue
      const cell = clamp(Math.round(z + 12), 0, 24) * 25 + clamp(Math.round(x + 12), 0, 24)
      if (!source.freePlacement && (model.heights[cell] < -0.2 || model.barrier[cell] > 0.8)) continue
      const plant = { ...common, x, z, y: source.freePlacement && Number.isFinite(source.y) && source.y > .7 ? Math.max(source.y, ground(x, z)) : ground(x, z), cell, distance, variation, rotation, siteMoisture: model.moisture[cell], siteLight: model.light[cell] }
      if (source.kind === 'meadow' && n % 5 === 0) {
        candidates.flowers.push({ ...plant, flowerColor: n % 2 ? '#d7cfab' : '#c79e9b' })
      } else candidates[source.kind === 'ivy' ? 'pioneers' : seed.type].push({ ...plant, species: source.kind === 'meadow' && n % 3 === 0 ? 'grass' : seed.species })
    }
  }
  return { candidates, stems: activeStems }
}

export function communityWeight(kind, community) {
  const favored = { climbers: 'ivy', meadow: 'meadow', woodland: 'birch' }[community]
  return !favored ? 1 : kind === favored || community === 'woodland' && kind === 'fern' ? 1.25 : .7
}

export function seedMaturity(source, year, config) {
  if (year < source.plantedAt) return 0
  return clamp(0.1 + (1 - Math.exp(-(year - source.plantedAt + (source.initialAge ?? 0)) * 0.13 * config.growthRate)) * 0.9)
}

export function plantedGroundCover(model, config, year) {
  const cover = new Float32Array(625)
  for (const source of model.plantedSeeds) {
    if (source.kind === 'ivy' || source.kind === 'birch' || year < source.plantedAt) continue
    const maturity = seedMaturity(source, year, config), radius = 0.6 + maturity * (source.kind === 'fern' ? 2 : 3) * config.dispersal
    for (let i = 0; i < cover.length; i += 1) {
      if (model.barrier[i] > 0.8 || model.heights[i] < -0.75 + config.waterLevel * 1.05) continue
      const distance = Math.hypot(i % 25 - 12 - source.x, Math.floor(i / 25) - 12 - source.z)
      cover[i] = Math.max(cover[i], clamp(clamp(1 - distance / radius) * maturity * config.density * (.4 + config.soilQuality * .6) * communityWeight(source.kind, config.community)))
    }
  }
  return cover
}
