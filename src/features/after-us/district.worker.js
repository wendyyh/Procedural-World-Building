import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { remnantSites } from './parcelRemnants.js'
import { gardenMesh,berryMesh,berrySeed } from './gardenMesh.js'
import { nearbyTiles, WORLD_RADIUS, planetNeighbors, WORLD_TILE_COUNT } from './districtBounds.js'
import { waterHeight, advanceWorld, createDistrict, districtKey, requestedDistricts, DISTRICT_RADIUS } from './worldModel.js'
import { buildingSignature } from './buildingModel.js'

const geometry = new Map()
const snapshots = new Map()
let view = null
let queue = []
let scheduled = false


function trim(map, limit) { while (map.size > limit) map.delete(map.keys().next().value) }
function tick() {
  scheduled = false
  const job = queue.shift()
  if (!job || !view) return
  const current = view
  const key = districtKey(job.x, job.z)
  const start = performance.now()
  const geometryKey = `${current.generation}/${key}`
  let model = geometry.get(geometryKey)
  if (!model) { model = createDistrict(current.seed, job.x, job.z, current.config); geometry.set(geometryKey, model); trim(geometry, WORLD_TILE_COUNT) }
  else { geometry.delete(geometryKey); geometry.set(geometryKey, model) }
  const snapshotKey = `${key}/${current.signature}`
  let snapshot = snapshots.get(snapshotKey)
  if (!snapshot) { snapshot = advanceWorld(model, current.config, current.year); snapshots.set(snapshotKey, snapshot); trim(snapshots, WORLD_TILE_COUNT) }
  let prepared
  const transfers=[]
  const gardenYear = current.gardenYears?.[key]
  if(current.full && !model.wallGarden && gardenYear !== current.year){
    const water=waterHeight(current.config)
    function transferAttributes(geometry){
      const attributes={}
      for(const [name,attribute] of Object.entries(geometry.attributes)){
        attributes[name]=attribute.array
        transfers.push(attribute.array.buffer)
      }
      return attributes
    }
    const bushes=remnantSites(model,water).filter(site=>site.kind==='scrub').map(site=>
      berryMesh(berrySeed(site),Math.floor(8+current.year),false).translate(site.x,site.y,site.z))
    const scrub=bushes.length ? mergeGeometries(bushes) : null
    prepared={water,year:current.year,scrub:scrub && transferAttributes(scrub)}
    // Soil, masonry and reeds depend on terrain and water, not simulated age.
    if (gardenYear === undefined) prepared.attributes = transferAttributes(gardenMesh(model,water,null,false))

  }
  self.postMessage({ prepared, type: 'district', epoch: current.epoch, key, x: job.x, z: job.z, model: current.known.includes(key) ? undefined : model, snapshot, computeMs: performance.now() - start, cachedDistricts: geometry.size, cachedSnapshots: snapshots.size },transfers)
  if (queue.length) { scheduled = true; setTimeout(tick, 0) }
}

self.onmessage = ({ data }) => {
  if (data.type !== 'view') return
  view = { ...data, generation: buildingSignature({ ...data.config, seed: data.seed }), signature: JSON.stringify([data.config, data.year]) }
  queue = (data.full ? nearbyTiles(data.center,WORLD_RADIUS*2) : (data.config.neighborhoodRemnants?planetNeighbors:requestedDistricts)(data.center,DISTRICT_RADIUS)).filter(job=>!data.ready?.includes(districtKey(job.x,job.z)))
  if (!scheduled) { scheduled = true; setTimeout(tick, 0) }
}
