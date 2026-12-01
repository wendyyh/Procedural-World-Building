import { facadeHeight, facadePoint, wallIndexAt } from './buildingModel.js'
import { clamp } from './worldMath.js'

export function validWallAnchor(anchor) {
  return anchor && Number.isInteger(anchor.side) && anchor.side >= 0 && anchor.side < 4
    && Number.isFinite(anchor.u) && anchor.u >= 0 && anchor.u <= 1
    && Number.isFinite(anchor.height) && anchor.height >= 0
}

// Side numbering follows the architecture. Height is measured from the base so
// adding a storey above a root never lifts that root off its original floor.
export function wallAnchorAt(host, point, normal, structure) {
  if (!normal || Math.abs(normal.y) > .5) return null
  const side = Math.abs(normal.z) > .5 ? (normal.z > 0 ? 0 : 2) : (normal.x > 0 ? 1 : 3)
  const u = clamp(.5 + (side % 2 ? (point.z - host.z) / host.depth : (point.x - host.x) / host.width))
  const height = wallHeight(host, side, u)
  const aboveBase = point.y - host.base
  if (aboveBase > Math.min(height, facadeHeight(host, structure, point.x, point.z, side)) + .1) return null
  return { side, u, height: clamp(aboveBase, 0, height) }
}

function wallHeight(host, side, u) {
  if (host.type === 'greenhouse' && side % 2 === 0) return .4 + host.height * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2))
  return host.height
}

export function ivyWallPoint(host, { side, u, height: plantedHeight }) {
  const height = Math.min(plantedHeight, wallHeight(host, side, u))
  const position = facadePoint(host, side, u, height, .12)
  if (host.type === 'greenhouse' && side % 2) {
    const arc = Math.sqrt(1 - clamp((height - .4) / host.height) ** 2)
    position[0] = host.x + (side === 1 ? 1 : -1) * (arc * host.width / 2 + .08)
  }
  return position
}

export function ivyPlacement(host, wallAnchor) {
  const [x, y, z] = ivyWallPoint(host, wallAnchor)
  return { buildingId: host.authoredId, wallAnchor, x, y, z }
}

export function growWallIvy(host, anchor, random, common, candidates, stems) {
  const { side, u } = anchor
  const start = Math.min(anchor.height, wallHeight(host, side, u))
  const span = side % 2 ? host.depth : host.width
  const facing = side * Math.PI / 2
  for (let branch = -1; branch <= 1; branch++) {
    const path = [], wallIndices = []
    const bend = random() * Math.PI * 2, reach = .65 + .33 * random()
    for (let step = 0; step <= 18; step++) {
      const t = step / 18
      const lateral = t * (branch * Math.min(1.3, span * .35) + .15 * Math.sin(bend + t * 8))
      const along = clamp(u + lateral / span)
      // Near the eaves the runners spread sideways along the chosen wall.
      const rise = Math.min((wallHeight(host, side, u) - start) * reach, 3.8)
      const [x, y, z] = ivyWallPoint(host, { side, u: along, height: start + t * rise })
      const wallIndex = host.type === 'greenhouse' ? undefined : wallIndexAt(host, x, y, z, side)
      path.push([x, y, z])
      wallIndices.push(wallIndex)
      candidates.push({ ...common, x, y, z, building: host.id, wallSide: side, wallIndex, growthBias: reach, progress: t, facing, rotation: 0, variation: random() })
    }
    stems.push({ building: host.id, sourceId: common.sourceId, wallSide: side, path, wallIndices, growthBias: reach })
  }
}
