import { useEffect, useMemo, useRef, useState } from 'react'
import { districtKey, DISTRICT_RADIUS, waterHeight } from './worldModel.js'
import { nearestX } from './districtBounds.js'
import { buildingSignature } from './buildingModel.js'

export function useDistrictStream(config, year, center, full=false) {
  const worker = useRef(null), cache = useRef(new Map()), epoch = useRef(0), frame = useRef(null)
  const centerRef = useRef(center), start = useRef(0), signature = useRef(''), warm = useRef(false)
  const [revision, setRevision] = useState(0)
  const [pending, setPending] = useState(true)
  const [error, setError] = useState(null)
  const [latency, setLatency] = useState(0)
  centerRef.current = center
  const currentSignature = useMemo(() => JSON.stringify([config, year]), [config, year])

  useEffect(() => {
    cache.current.clear(); setRevision((value) => value + 1); setPending(true); setError(null)
    const instance = new Worker(new URL('./district.worker.js', import.meta.url), { type: 'module' })
    worker.current = instance
    instance.onmessage = ({ data }) => {
      if (data.type !== 'district' || data.epoch !== epoch.current) return
      const previous = cache.current.get(data.key)
      const model = data.model || previous?.model
      if (!model) return
      const changed = !previous?.snapshot || (data.epoch === epoch.current && previous.signature !== signature.current)
      const entry = previous && !changed ? previous : { ...previous, model }
      if (changed) {
        const retained = data.model ? undefined : previous?.prepared
        entry.prepared = data.prepared ? { ...retained, ...data.prepared } : retained
        entry.snapshot = data.snapshot
        entry.signature = signature.current
      }
      cache.current.set(data.key, entry)
      const current = centerRef.current
      if (changed && (full || (config.neighborhoodRemnants || Math.abs(data.x - current.x) <= DISTRICT_RADIUS) && Math.abs(data.z - current.z) <= DISTRICT_RADIUS) && frame.current === null) frame.current = requestAnimationFrame(() => { frame.current = null; setRevision((value) => value + 1) })
      if (data.epoch === epoch.current && data.x === current.x && data.z === current.z) { setPending(false); if (!warm.current) setLatency(Math.round(performance.now() - start.current)) }
    }
    instance.onerror = () => { setError('This district could not be prepared. Use “Generate New World” to retry.'); setPending(false) }
    return () => { instance.terminate(); if (frame.current !== null) { cancelAnimationFrame(frame.current); frame.current = null } if (worker.current === instance) worker.current = null }
  }, [config.seed,full])

  const viewX=full?0:center.x, viewZ=full?0:center.z
  useEffect(() => {
    const currentEpoch = ++epoch.current
    signature.current = currentSignature
    start.current = performance.now()
    warm.current = cache.current.get(districtKey(center.x, center.z))?.signature === signature.current
    setPending(!warm.current)
    if (warm.current) setLatency(0)
    const generation = buildingSignature(config)
    const known = [...cache.current.entries()].filter(([, entry]) => entry.model.generation === generation).map(([key]) => key)
    const gardenYears = {}
    if (full) for (const key of known) {
      const prepared = cache.current.get(key).prepared
      if (prepared?.water === waterHeight(config)) gardenYears[key] = prepared.year
    }
    const ready = [...cache.current].filter(([, entry]) => entry.signature === currentSignature).map(([key]) => key)
    worker.current?.postMessage({ full,ready, type: 'view', epoch: currentEpoch, seed: config.seed, center, config, year, known, gardenYears })
  }, [config,year,viewX,viewZ,full,currentSignature])

  const tiles = useMemo(() => [...cache.current.values()].filter((entry) => entry.snapshot && (full || (Math.abs((config.neighborhoodRemnants ? nearestX(entry.model.ox,center.x*24)/24 : entry.model.cx) - center.x) <= DISTRICT_RADIUS) && Math.abs(entry.model.cz - center.z) <= DISTRICT_RADIUS)), [revision, viewX,viewZ,full,config.neighborhoodRemnants])
  const active = tiles.find(({ model }) => model.key === districtKey(center.x, center.z))
  return { tiles, active, pending:full?tiles.length<25:pending, error, latency, cached: cache.current.size }
}
