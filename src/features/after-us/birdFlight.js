import { roofSurfaceAt } from './buildingModel.js'

const lerp = (a, b, t) => a + (b - a) * t
const inside = (p, b, margin = .5) => Math.abs(p.x - b.x) < b.width / 2 + margin && Math.abs(p.z - b.z) < b.depth / 2 + margin

// Along an eave the bird can fly below its host's conservative bounding box.
// The actual roof profile still constrains every sample of that maneuver.
function obstacleFloor(point, obstacle) {
  return point.contactRoof && point.contactRoof === obstacle.roofId
    ? roofSurfaceAt(obstacle, point.x, point.z) + .14
    : obstacle.top + .65
}

export function planBirdRoute(bird, target, obstacles, seed = 0, groundAt) {
  const dx = target.x - bird.x, dz = target.z - bird.z, length = Math.hypot(dx, dz)
  const variation = Math.sin(seed * .01 + bird.id * 2.399 + target.x * .71 + target.z * .37)
  const bend = variation * Math.min(3, length * .2)
  const takeoff = obstacles.find(b => b.roofId && inside(bird, b, .12) && bird.y <= b.top + .65 && bird.y >= roofSurfaceAt(b, bird.x, bird.z) - .1)
  const landing = target.roofId && obstacles.find(b => b.roofId === target.roofId && inside(target, b, .12))
  const reach = Math.min(3.4, Math.max(.8, length * .32))
  const out = takeoff ? Math.sign(bird.z - takeoff.z) || 1 : 0
  const approach = landing ? target.eave || Math.sign(target.z - landing.z) || 1 : 0
  const steps = Math.max(20, Math.ceil((length + (takeoff || landing ? 2 * reach : 0)) / .28))
  const arc = Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps, s = 1 - t, lift = Math.sin(Math.PI * t)
    // Cubic endpoint tangents point out over the launching eave and back in
    // over the receiving eave. A small sideways bow rounds the return turn.
    const w1 = 3 * s * s * t, w2 = 3 * s * t * t
    const bow = takeoff || landing ? lift * lift : lift
    const x = lerp(bird.x, target.x, t) - (out ? w1 * dx / 3 : 0) + (approach ? w2 * dx / 3 : 0)
      - dz / (length || 1) * bend * bow + (out || approach ? (.7 + .35 * variation) * bow : 0)
    const z = lerp(bird.z, target.z, t) + (out ? w1 * (out * reach - dz / 3) : 0)
      + (approach ? w2 * (approach * reach + dz / 3) : 0) + dx / (length || 1) * bend * bow
    const contact = t < .5 && takeoff && inside({ x, z }, takeoff) ? takeoff : landing && inside({ x, z }, landing) ? landing : null
    const loft = Math.min(4, .8 + length * .13)
    const altitude = takeoff || landing
      ? lerp(bird.y, target.y, t) + w1 * (out ? reach * .55 - (target.y - bird.y) / 3 : loft)
        + w2 * (approach ? reach * .32 + (target.y - bird.y) / 3 : loft) + lift * lift * loft
      : lerp(bird.y, target.y, t) + lift * loft
    const point = { x, z, y: Math.max(altitude, groundAt ? groundAt(x, z) + .12 : -Infinity), phase: t < .2 ? 'rise' : t > .8 ? 'land' : 'cross' }
    if (contact) {
      point.contactRoof = contact.roofId
      point.y = Math.max(point.y, obstacleFloor(point, contact))
    }
    return point
  })
  // Retain exact target coordinates even for a moved perch.
  Object.assign(arc.at(-1), { x: target.x, y: target.y, z: target.z })
  const nearObstacle = p => obstacles.filter(b => inside(p, b, .85) && (!p.contactRoof || p.contactRoof !== b.roofId) && p.y < b.top + .65)
  const required = arc.map(p => nearObstacle(p).reduce((h, b) => Math.max(h, b.top + .85), -Infinity))
  const first = required.findIndex(Number.isFinite), last = required.findLastIndex(Number.isFinite)
  if (first < 0) return { points: arc, style: takeoff || landing ? 'Eave approach' : 'Open-air arc', bend, clearance: null }
  const clearance = Math.max(...required, ...arc.map(p => p.y))
  const ease = t => t * t * (3 - 2 * t)
  for (let i = 0; i < steps - 1; i++) {
    const p = arc[i], rise = i < first, land = i > last
    const weight = rise ? ease((i + 1) / (first + 1)) : land ? ease((steps - 1 - i) / (steps - 1 - last)) : 1
    p.y = lerp(p.y, clearance + .2 * Math.sin(Math.PI * (i + 1) / steps), weight)
    p.phase = rise ? 'rise' : land ? 'land' : 'cross'
  }
  return { points: arc, style: 'Building-clearance arc', bend, clearance }
}

export function routeNeedsClearance(bird, obstacles, groundAt) {
  return bird.route.points.slice(bird.routeIndex).some(p =>
    (groundAt && p.y < groundAt(p.x, p.z) + .06) || obstacles.some(b => inside(p, b) && p.y + .005 < obstacleFloor(p, b)))
}

export function moveAlongBirdRoute(bird, dt) {
  const progress = bird.routeIndex / bird.route.points.length
  const pace = .64 + .36 * Math.sin(Math.PI * progress)
  let remaining = dt * (3.4 + (bird.id % 4) * .25) * pace
  while (bird.routeIndex < bird.route.points.length) {
    const p = bird.route.points[bird.routeIndex], dx = p.x - bird.x, dy = p.y - bird.y, dz = p.z - bird.z
    const distance = Math.hypot(dx, dy, dz), step = Math.min(distance, remaining)
    bird.phase = p.phase
    if (distance > .00001) {
      if (Math.hypot(dx, dz) > .001) {
        const desired = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(desired - bird.heading), Math.cos(desired - bird.heading))
        bird.heading += turn * Math.min(1, dt * 9)
      }
      const pitch = Math.atan2(dy, Math.hypot(dx, dz))
      bird.pitch = lerp(bird.pitch || 0, Math.max(-.45, Math.min(.55, pitch)), 1 - Math.exp(-step * 3))
      bird.flightDistance = (bird.flightDistance || 0) + step
      if (distance <= remaining) Object.assign(bird, { x: p.x, y: p.y, z: p.z })
      else { bird.x += dx / distance * step; bird.y += dy / distance * step; bird.z += dz / distance * step }
    }
    remaining -= step
    if (distance <= step + .00001) bird.routeIndex++
    else break
    if (remaining <= .00001) break
  }
  return bird.routeIndex >= bird.route.points.length
}
