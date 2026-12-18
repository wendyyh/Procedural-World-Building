import { useEffect, useMemo, useRef, useState } from 'react'
import { AfterUsScene } from './AfterUsScene.jsx'
import { createDayClock, formatTimeOfDay } from './dayNight.js'
import { compareParcel, COMPARISON_PARAMETERS } from './comparisonModel.js'
import { districtGroundAt, waterHeight } from './worldModel.js'
import './comparison.css'

const percent = value => `${Math.round(value * 100)}%`
const reading = (parameter, probe) => {
  if (parameter === 'waterLevel') return probe.waterDepth > 0 ? probe.waterDepth.toFixed(2) + ' m submerged' : (-probe.waterDepth).toFixed(2) + ' m above water'
  const key = { humidity: 'wetness', sunlight: 'light', soilQuality: 'soil' }[parameter]
  return percent(probe.field[key])
}
const fieldNames = { humidity: 'Surface wetness', sunlight: 'Model light', soilQuality: 'Soil suitability', waterLevel: 'Ground at waterline' }

function Result({ label, result, parameter, focus, view, overlay, dayClock }) {
  const { probe, stats } = result
  const model = result.tiles[0].model
  const marker = [model.ox + probe.x, Math.max(districtGroundAt(model, probe.x, probe.z), waterHeight(result.config)) + .1, model.oz + probe.z]
  return <section className="comparison-result" aria-label={label}>
    <header><h2>{label}</h2><span>{COMPARISON_PARAMETERS[parameter].label} <strong>{percent(result.config[parameter])}</strong></span></header>
    <div className="comparison-canvas"><AfterUsScene tiles={result.tiles} config={result.config} overlay={overlay} focus={focus} dayClock={dayClock} comparisonView={view} siteMarker={marker} /></div>
    <dl className="comparison-metrics">
      <div><dt>{fieldNames[parameter]}</dt><dd>{reading(parameter, probe)}</dd></div>
      {probe.fernId && <div><dt>Fern root growth</dt><dd>{percent(probe.growth)}</dd></div>}
      <div><dt>Planted ground cover</dt><dd>{stats.coverage == null ? '—' : stats.coverage + '%'}</dd></div>
    </dl>
    <p className="comparison-sites">{stats.eligibleCells} eligible ground cells · {stats.buildings ? 'Facade growth ' + stats.facades + '%' : 'No measured structures'} · Capacity {result.capacity} birds</p>
  </section>
}

export function EnvironmentComparison({ experiment, onClose }) {
  const { model, config, year, hour } = experiment
  const [parameter, setParameter] = useState('humidity')
  const [value, setValue] = useState(config.humidity > .5 ? .2 : .8)
  const [overlay, setOverlay] = useState('natural')
  const [view, setView] = useState({ angle: Math.PI / 4, zoom: 1 })
  const dayClock = useRef(createDayClock(hour)), closeButton = useRef(null)
  const focus = useMemo(() => ({ x: model.ox, z: model.oz }), [model])
  const { a, b } = useMemo(() => compareParcel(model, config, year, parameter, value), [model, config, year, parameter, value])
  useEffect(() => { closeButton.current?.focus() }, [])
  const limits = COMPARISON_PARAMETERS[parameter]
  return <main className="environment-comparison">
    <header className="comparison-heading"><div><p className="comparison-eyebrow">AFTER US / CONTROLLED EXPERIMENT</p><h1>One place. Two conditions.</h1><p>Change one environmental input and compare its effect on the same parcel.</p></div><button ref={closeButton} type="button" onClick={onClose}>Back to world</button></header>
    <div className="comparison-locks"><span>Seed <strong>{config.seed}</strong></span><span>Parcel <strong>{model.cx}, {model.cz}</strong></span><span>Year <strong>{year}</strong></span><span>Time of day <strong>{formatTimeOfDay(hour)}</strong></span><span><strong>{model.buildings.length}</strong> buildings · <strong>{model.plantedSeeds?.length ?? 0}</strong> plantings</span></div>
    <div className="comparison-controls">
      <label>Change in B<select value={parameter} onChange={e => { const key = e.target.value; setParameter(key); setValue(config[key]) }}>{Object.entries(COMPARISON_PARAMETERS).map(([key, p]) => <option key={key} value={key}>{p.label}</option>)}</select></label>
      <label className="comparison-range">B · {limits.label} <strong>{percent(value)}</strong><input type="range" aria-label={`B ${limits.label}`} min={limits.min} max={limits.max} step={.05} value={value} onChange={e => setValue(Number(e.target.value))} /></label>
      <button type="button" onClick={() => setValue(config[parameter])}>Match A</button>
      <label>View layer<select value={overlay} onChange={e => setOverlay(e.target.value)}><option value="natural">Natural</option><option value="moisture">Moisture</option><option value="light">Model light</option><option value="soil">Soil health</option></select></label>
      <div className="comparison-camera" role="group" aria-label="Shared camera"><button type="button" aria-label="Rotate both views left" onClick={() => setView(v => ({ ...v, angle: v.angle - Math.PI / 4 }))}>↶</button><button type="button" aria-label="Rotate both views right" onClick={() => setView(v => ({ ...v, angle: v.angle + Math.PI / 4 }))}>↷</button><button type="button" aria-label="Zoom both views out" disabled={view.zoom <= .7} onClick={() => setView(v => ({ ...v, zoom: Math.max(.7, v.zoom - .2) }))}>−</button><button type="button" aria-label="Zoom both views in" disabled={view.zoom >= 2} onClick={() => setView(v => ({ ...v, zoom: Math.min(2, v.zoom + .2) }))}>+</button><button type="button" onClick={() => setView({ angle: Math.PI / 4, zoom: 1 })}>Reset view</button></div>
    </div>
    <div className="comparison-pair">{[['A · Baseline', a], ['B · Experiment', b]].map(([label, result]) => <Result key={label} {...{ label, result, parameter, focus, view, overlay, dayClock }} />)}</div>
    <p className="comparison-difference" role="status">At the {a.probe.fernId ? 'marked fern root' : 'parcel centre'} ({a.probe.x.toFixed(1)}, {a.probe.z.toFixed(1)}) · {fieldNames[parameter]} {reading(parameter, a.probe)} → {reading(parameter, b.probe)}
      {a.probe.fernId && <span>Fern growth {percent(a.probe.growth)} → {percent(b.probe.growth)}</span>}
    </p>
    {!(model.plantedSeeds?.length) && <p className="comparison-empty">This parcel has no plantings. Plant meadow, fern or ivy in the world, then reopen the comparison to observe growth responses.</p>}
    <p className="comparison-note">Both views share the captured seed, plantings, year, season, building condition and camera. All other inputs are fixed. Return to the world and reopen to capture a new setup.</p>
    <p className="comparison-note">The ring marks the same sample in both views. Planted ground cover averages meadow and fern cover over eligible dry cells in each run. A changing waterline can change that area. Capacity counts potential birds from food and perches.</p>
  </main>
}
