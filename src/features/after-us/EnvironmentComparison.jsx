import { useEffect, useMemo, useRef, useState } from 'react'
import { AfterUsScene } from './AfterUsScene.jsx'
import { createDayClock, formatTimeOfDay } from './dayNight.js'
import { compareParcel, COMPARISON_PARAMETERS } from './comparisonModel.js'
import './comparison.css'

const percent = value => `${Math.round(value * 100)}%`
const delta = (a, b, unit = '') => `${b - a > 0 ? '+' : ''}${b - a}${unit}`

function Result({ label, result, parameter, focus, view, overlay, dayClock }) {
  return <section className="comparison-result" aria-label={label}>
    <header><h2>{label}</h2><span>{COMPARISON_PARAMETERS[parameter].label} <strong>{percent(result.config[parameter])}</strong></span></header>
    <div className="comparison-canvas"><AfterUsScene tiles={result.tiles} config={result.config} overlay={overlay} focus={focus} dayClock={dayClock} comparisonView={view} /></div>
    <dl className="comparison-metrics">
      <div><dt>Ground cover</dt><dd>{result.stats.coverage}%</dd></div>
      <div><dt>Facade growth</dt><dd>{result.stats.facades}%</dd></div>
      <div><dt>Bird capacity</dt><dd>{result.capacity}<small> birds</small></dd></div>
    </dl>
    <p className="comparison-sites">{result.food} feeding spots · {result.perches} resting spots</p>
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
    <div className="comparison-locks"><span>Seed <strong>{config.seed}</strong></span><span>Parcel <strong>{model.cx}, {model.cz}</strong></span><span>Year <strong>{year}</strong></span><span>Light <strong>{formatTimeOfDay(hour)}</strong></span><span><strong>{model.buildings.length}</strong> buildings · <strong>{model.plantedSeeds?.length ?? 0}</strong> plantings</span></div>
    <div className="comparison-controls">
      <label>Change in B<select value={parameter} onChange={e => { const key = e.target.value; setParameter(key); setValue(config[key]) }}>{Object.entries(COMPARISON_PARAMETERS).map(([key, p]) => <option key={key} value={key}>{p.label}</option>)}</select></label>
      <label className="comparison-range">B · {limits.label} <strong>{percent(value)}</strong><input type="range" aria-label={`B ${limits.label}`} min={limits.min} max={limits.max} step={.05} value={value} onChange={e => setValue(Number(e.target.value))} /></label>
      <button type="button" onClick={() => setValue(config[parameter])}>Match A</button>
      <label>View layer<select value={overlay} onChange={e => setOverlay(e.target.value)}><option value="natural">Natural</option><option value="moisture">Moisture</option><option value="light">Sun & shade</option><option value="soil">Soil health</option></select></label>
      <div className="comparison-camera" role="group" aria-label="Shared camera"><button type="button" aria-label="Rotate both views left" onClick={() => setView(v => ({ ...v, angle: v.angle - Math.PI / 4 }))}>↶</button><button type="button" aria-label="Rotate both views right" onClick={() => setView(v => ({ ...v, angle: v.angle + Math.PI / 4 }))}>↷</button><button type="button" aria-label="Zoom both views out" disabled={view.zoom <= .7} onClick={() => setView(v => ({ ...v, zoom: Math.max(.7, v.zoom - .2) }))}>−</button><button type="button" aria-label="Zoom both views in" disabled={view.zoom >= 2} onClick={() => setView(v => ({ ...v, zoom: Math.min(2, v.zoom + .2) }))}>+</button><button type="button" onClick={() => setView({ angle: Math.PI / 4, zoom: 1 })}>Reset view</button></div>
    </div>
    <div className="comparison-pair">{[['A · Baseline', a], ['B · Experiment', b]].map(([label, result]) => <Result key={label} {...{ label, result, parameter, focus, view, overlay, dayClock }} />)}</div>
    <div className="comparison-difference" role="status">B − A <span>Ground cover <strong>{delta(a.stats.coverage, b.stats.coverage, ' pp')}</strong></span><span>Facade growth <strong>{delta(a.stats.facades, b.stats.facades, ' pp')}</strong></span><span>Bird capacity <strong>{delta(a.capacity, b.capacity)}</strong></span></div>
    {!(model.plantedSeeds?.length) && <p className="comparison-empty">This parcel has no plantings. Plant meadow, fern or ivy in the world, then reopen the comparison to observe growth responses.</p>}
    <p className="comparison-note">Both views share the captured seed, plantings, year, season, building condition and camera. All other inputs are fixed. Return to the world and reopen to capture a new setup.</p>
    <p className="comparison-note">Ground cover averages eligible dry ground; facade growth averages the modeled climbing coverage across buildings. Bird capacity is the smaller of feeding and resting spot counts, capped at 12; it is habitat potential, not a live bird count. pp = percentage points. Some metrics may stay unchanged under a parameter. These are simplified ecological rules.</p>
  </main>
}
