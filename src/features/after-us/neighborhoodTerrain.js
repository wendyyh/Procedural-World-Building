import { province } from './planetTerrain.js'
import { getTerrainField } from '../terrain/generation/terrainFieldCache.js'
import { clamp } from './worldMath.js'

export const CHUNK_SIZE = 24
export const GRID = CHUNK_SIZE + 1
export const localCoordinate = value => value - Math.round(value / CHUNK_SIZE) * CHUNK_SIZE
export function canalX(x, z, seed) { const base = 7 + Math.sin(z * .055 + seed % 79 * .02) * 1.15; return base + Math.round((x - base) / 72) * 72 }
export function railZ(x) { return 4.4 + Math.sin(x * Math.PI / 60) * .55 }

const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t) }
export const landformOf = mode => ['lowland', 'rolling'].includes(mode) ? mode : 'terraced'
const grids = new Map()

// One connected wetland and ridge in each larger region. Coordinates are global
// so neither the reserve nor its shoreline repeats at parcel boundaries.
function reserveShape(x, z, seed) {
  const gx = Math.round((x - 20) / 72), gz = Math.round((z + 15) / 52)
  const phase = (seed % 73) * .19 + gx * 17.3 + gz * 9.61
  const dx = x - (gx * 72 + 20 + Math.sin(phase) * 3.6)
  const dz = z - (gz * 52 - 15 + Math.cos(phase * 1.3) * 3)
  const u = dx + .23 * dz + 1.5 * Math.sin(dz * .24 + phase)
  const v = dz + 1.65 * Math.sin(dx * .23 - phase)
  const radius = Math.hypot(u / (19 + 2 * Math.sin(phase)), v / (14 + 1.8 * Math.cos(phase)))
  const lake = Math.hypot((u + 4.4) / (7.1 + 1.6 * Math.cos(phase)), (v + 1.4 * Math.sin(u * .48)) / (5.1 + Math.sin(phase)))
  return { reserve: 1 - smooth(.7, 1.1, radius), lake, ridge: smooth(-4, 8, u) }
}

export const reserveCover = (x, z, seed) => reserveShape(x, z, seed).reserve

// The old engineered channel opens into a winding inlet at each wetland.
export function riverCenter(x, z, seed) {
  const center = canalX(x, z, seed)
  return center + reserveCover(center, z, seed) * (2.6 * Math.sin(z * .22 + seed % 13) + 1.35 * Math.sin(z * .43))
}

export function naturalGround(x, z, seed) {
  // Keep urban footprints out of the shrinking latitude rings at both poles.
  if(Math.abs(x)<=60 && Math.abs(z)>=52+1.5*Math.cos(x*Math.PI/18) && Math.abs(z)<=63) return true
  if(Math.max(Math.abs(x),Math.abs(z))<=60){
    const {ridge,coast}=province(x,z,seed)
    if(ridge>.6 || coast>.2) return true
  }
  return reserveShape(x, z, seed).reserve > .055 || Math.abs(x - riverCenter(x, z, seed)) < 1.5
}

export function buildingPads(districts, cx, cz) {
  const pads = []
  for (const [key, parcel] of Object.entries(districts ?? {})) {
    const [px, pz] = key.split(':').map(Number)
    for (const b of parcel.buildings) {
      const x = px * CHUNK_SIZE + b.x, z = pz * CHUNK_SIZE + b.z
      if (Math.abs(x - cx * CHUNK_SIZE) < b.width / 2 + 28 && Math.abs(z - cz * CHUNK_SIZE) < b.depth / 2 + 28)
        pads.push({ x, z, w: b.width / 2, d: b.depth / 2 })
    }
  }
  return pads
}

function clearBuildingPads(height, wx, wz, pads) {
  let blend = 1
  for (const pad of pads) {
    const distance = Math.hypot(Math.max(0, Math.abs(wx - pad.x) - pad.w), Math.max(0, Math.abs(wz - pad.z) - pad.d))
    blend = Math.min(blend, smooth(2, 6, distance))
  }
  return mix(.36, height, blend)
}

export function settledGrid(tile) {
  const original = landscapeGrid(tile.seed, tile.cx, tile.cz, tile.landform)
  if (!tile.pads.length) return original
  return original.map((h, i) => clearBuildingPads(h, tile.ox + i % GRID - 12, tile.oz + Math.floor(i / GRID) - 12, tile.pads))
}

// The Terrain exercise samples a continuous simplex field and erodes a padded
// tile before cropping. Both adjoining districts therefore own the same edge.
export function landscapeGrid(seed, cx, cz, landform) {
  const key = [seed, cx, cz, landform].join('/')
  if (grids.has(key)) return grids.get(key)
  const terrace = landform === 'terraced'
  const field = getTerrainField({ seed, resolution: CHUNK_SIZE, originX: cx, originY: cz,
    worldMode: 'streaming', frequency: 3.6, octaves: 3, persistence: .4, lacunarity: 2,
    shaping: terrace ? 'terrace' : 'linear', shapeAmount: 10,
    erosionEnabled: true, erosionIterations: 3, erosionTalus: .023, erosionStrength: .21 })
  const heights = new Float32Array(GRID * GRID)
  const amplitude = landform === 'lowland' ? .7 : 7.8
  for (let row = 0; row < GRID; row++) for (let col = 0; col < GRID; col++) {
    const i = row * GRID + col, x = cx * CHUNK_SIZE + col - 12, z = cz * CHUNK_SIZE + row - 12
    const bank = Math.abs(x - riverCenter(x, z, seed)), rail = Math.abs(z - railZ(x, z))
    const { reserve, lake, ridge } = reserveShape(x, z, seed)
    const hills = (.48 + clamp((field.values[i] - .25) / .56) * .52) * amplitude * ridge
    const cutting = mix(Math.min(1.05, hills), hills, smooth(1.45, 5.5, rail))
    const floodplain = .36 + reserve * cutting * smooth(.8, 1.7, lake) * smooth(1.7, 5.5, bank)
    const channelWidth = 1.4 + reserve * (1.6 + Math.sin(z * .31))
    const channel = floodplain - 1.7 * Math.exp(-bank * bank / channelWidth)
    const basin = mix(-1.55, floodplain, smooth(.55, 1.17, lake))
    const localHeight=Math.min(channel, mix(floodplain, basin, reserve))
    if(Math.max(Math.abs(x),Math.abs(z))<=60){
      const {ridge,delta,coast}=province(x,z,seed)
      const streamBank=smooth(1.4,7,bank)
      const upland=ridge*streamBank*(2.3+5.6*field.values[i])
      // Tidal runnels branch across the southern flats; exposed northern
      // shelves break up the ridge away from the western masonry garden.
      const tide = Math.abs(Math.sin(x*.23+z*.11+1.1*Math.sin(z*.24+seed%9)))
      const marsh=delta*(.39+1.26*Math.exp(-bank*.14)+1.25*(1-smooth(.08,.49,tide)))
      const shelf=ridge*smooth(-16,0,x)*streamBank*(.28+1.35*smooth(.32,.62,Math.sin(z*.76+x*.27)))

      heights[i]=mix(localHeight+upland+shelf-marsh,-2.2,coast)
      if(Math.abs(x)>46) {
        const embankment=smooth(46,52,Math.abs(x))*(1-smooth(3.6,6.2,rail))
        heights[i]=mix(heights[i],.36,embankment)
      }
      // All longitudes meet at each pole. The opposite edges of the map
      // share one gently graded rail embankment on the back of the globe.
      {
        const seam=smooth(31,36,Math.abs(x))*(1-smooth(36,41,Math.abs(x)))
        const cap=smooth(27,34.5,Math.abs(z))*(1-smooth(36,40,Math.abs(z)))
        heights[i]=mix(mix(heights[i],.36,seam),z<0?1.8:-.85,cap)
        const outerSeam=smooth(56,60,Math.abs(x)), polarCap=smooth(52,59,Math.abs(z))
        heights[i]=mix(mix(heights[i],.36,outerSeam),z<0?2.1:-1.2,polarCap)
      }
    } else heights[i]=localHeight
    heights[i]=mix(Math.min(heights[i],2.25),heights[i],smooth(1.6,4.5,rail))
  }
  if (grids.size >= 72) grids.delete(grids.keys().next().value)
  grids.set(key, heights)
  return heights
}

// Match the diagonal used by the rendered triangles (and the editor raycast).
export function landscapeHeight(tile, x, z) {
  let heights = tile.heights, ox = tile.ox, oz = tile.oz
  const outside = Math.abs(x) > 12 || Math.abs(z) > 12
  if (outside) {
    const dx = Math.round(x / CHUNK_SIZE), dz = Math.round(z / CHUNK_SIZE)
    heights = landscapeGrid(tile.seed, tile.cx + dx, tile.cz + dz, tile.landform)
    ox += dx * CHUNK_SIZE; oz += dz * CHUNK_SIZE
    x -= dx * CHUNK_SIZE; z -= dz * CHUNK_SIZE
  }
  const col = Math.min(23, Math.floor(x + 12)), row = Math.min(23, Math.floor(z + 12))
  const tx = x + 12 - col, tz = z + 12 - row, i = row * GRID + col
  const read = index => outside && tile.pads?.length ? clearBuildingPads(heights[index], ox + index % GRID - 12, oz + Math.floor(index / GRID) - 12, tile.pads) : heights[index]
  const a = read(i), b = read(i + 1), c = read(i + GRID), d = read(i + GRID + 1)
  return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz)
}

export function groundSlope(tile, x, z) {
  return [(landscapeHeight(tile, x + .5, z) - landscapeHeight(tile, x - .5, z)), (landscapeHeight(tile, x, z + .5) - landscapeHeight(tile, x, z - .5))]
}
