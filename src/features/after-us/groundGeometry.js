import { BufferAttribute, BufferGeometry } from 'three'
import { GRID, naturalGround } from './neighborhoodTerrain.js'

export function groundGeometry(heights) {
  const positions = [], indices = []
  for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
    const i = z * GRID + x
    positions.push(x - 12, heights[i], z - 12)
    if (x < GRID - 1 && z < GRID - 1) indices.push(i, i + GRID, i + 1, i + 1, i + GRID, i + GRID + 1)
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

export function buildingGrid(model) {
  const { heights } = model
  const points = [], point = (x, z) => [x, heights[(z + 12) * GRID + x + 12] + .045, z]
  for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) {
    if (model.landform && naturalGround(model.ox + x, model.oz + z, model.seed)) continue
    if (x < 9) points.push(...point(x, z), ...point(x + 1, z))
    if (z < 9) points.push(...point(x, z), ...point(x, z + 1))
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  return mesh
}

// Clip the water against exactly the same two triangles used by the ground.
// The contour remains continuous as water rises or the next parcel loads.
export function shorelineGeometry(heights, level) {
  const positions = [], depths = []
  function clip(indices) {
    const shore = []
    for (let i = 0; i < 3; i++) {
      const a = indices[i], b = indices[(i + 1) % 3]
      const ax = a % GRID - 12, az = Math.floor(a / GRID) - 12
      if (heights[a] < level) shore.push([ax, level - heights[a], az])
      if ((heights[a] < level) === (heights[b] < level)) continue
      const t = (level - heights[a]) / (heights[b] - heights[a])
      shore.push([ax + (b % GRID - 12 - ax) * t, 0, az + (Math.floor(b / GRID) - 12 - az) * t])
    }
    for (let i = 1; i + 1 < shore.length; i++) for (const [x, depth, z] of [shore[0], shore[i], shore[i + 1]]) {
      positions.push(x, 0, z); depths.push(depth)
    }
  }
  for (let z = 0; z < GRID - 1; z++) for (let x = 0; x < GRID - 1; x++) {
    const i = z * GRID + x
    if (Math.min(heights[i], heights[i + GRID], heights[i + 1], heights[i + GRID + 1]) >= level) continue
    clip([i, i + GRID, i + 1])
    clip([i + 1, i + GRID, i + GRID + 1])
  }
  if (!positions.length) return null
  const result = new BufferGeometry()
  result.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  result.setAttribute('waterDepth', new BufferAttribute(new Float32Array(depths), 1))
  return result
}
