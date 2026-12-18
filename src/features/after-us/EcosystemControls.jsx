import { useState } from 'react'
import { DayNightControls } from './DayNightControls.jsx'
import { SEASONS } from './seasons.js'
import { DEFAULT_WORLD, cellAt, habitat, waterHeight } from './worldModel.js'

function Range({ label, value, onChange, min = 0, max = 1, step = .05, unit = '%' }) {
  return <label className="after-range"><span className="after-range-heading"><span>{label}</span><strong>{unit === '%' ? Math.round(value * 100) : unit === 'yr' ? value : value.toFixed(2)}{unit}</strong></span><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} style={{ '--range-progress': `${(value - min) / (max - min) * 100}%` }} /></label>
}
function Group({ title, children }) {
  return <details className="ecosystem-group" open><summary>{title}</summary><div>{children}</div></details>
}
export function EcosystemControls({ season, setSeason, config, update, year, currentYear, setYear, playing, setPlaying, speed, setSpeed, dayClock, stats, entry, pending, canApplyBuildings, applyBuildings, generateWorld }) {
  const [layoutMessage, setLayoutMessage] = useState('')
  const [seed, setSeed] = useState(config.seed)
  const [buildings, setBuildings] = useState({ buildingDensity: config.buildingDensity, buildingLayout: config.buildingLayout, buildingHeight: config.buildingHeight, buildingMaterial: config.buildingMaterial })
  const sampleCell = cellAt(0, 0)
  const tile = !pending && entry?.snapshot.year === year ? entry : null
  const sample = tile && habitat(tile.model, sampleCell, config, tile.snapshot.environment)
  const field = (key, label, min, max, unit) => <Range key={key} label={label} value={config[key]} min={min} max={max} unit={unit} onChange={v => update(key, v)} />
  return <>
    <Group title="Time & evolution">
      <Range label="Elapsed years" value={year} min={0} max={Math.max(80, currentYear, year)} step={1} unit="yr" onChange={setYear} />
      {year !== currentYear && <p className="after-overlay-note">Previewing year {year}. Building and planting return to your saved year.</p>}
      <div className="after-play-row"><button className="after-play" type="button" aria-pressed={playing} onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play simulation'}</button><button className="after-step" type="button" onClick={() => setYear(Math.min(9999, year + 5))}>+ 5 years</button></div>
      <label className="after-select-label">Preview speed<select value={speed} onChange={e => setSpeed(Number(e.target.value))}><option value={1}>1 year / second</option><option value={2}>2 years / second</option><option value={8}>8 years / second</option></select></label>
      {year !== currentYear && <button className="builder-secondary" type="button" onClick={() => setYear(currentYear)}>Return to current year ({currentYear})</button>}
      <p className="after-overlay-note">Plantings and bird deliveries keep their dates. Previewing a year recalculates growth from age and the current environment.</p>
      <DayNightControls clock={dayClock} />
    </Group>
    <Group title="Environmental conditions">
      {field('sunlight', 'Sunlight', .1, 1)}{field('humidity', 'Humidity', .05, 1)}{field('soilQuality', 'Soil health', .05, 1)}{field('waterLevel', 'Water level', 0, 1)}
      <details className="ecosystem-probe"><summary>Trace parcel centre</summary>
        {sample ? <><p>Parcel {tile.model.key} · local (0, 0) · Year {year}</p>
          <p>Model light {Math.round(sample.light * 100)}% · wetness {Math.round(sample.wetness * 100)}% · soil {Math.round(sample.soil * 100)}%</p>
          <p>Ground {tile.model.heights[sampleCell].toFixed(2)} m · waterline {waterHeight(config).toFixed(2)} m · {tile.model.heights[sampleCell] < waterHeight(config) ? 'submerged' : 'above water'}</p>
        </> : <p>Sampling current parcel…</p>}
      </details>
      <button className="after-text-button" type="button" onClick={() => ['sunlight', 'humidity', 'soilQuality', 'waterLevel'].forEach(k => update(k, DEFAULT_WORLD[k]))}>Reset environment</button>
    </Group>
    <Group title="Visual season"><section className="ecosystem-seasons" aria-label="Season">
      <div role="group" aria-label="Choose season">{Object.entries(SEASONS).map(([key, value]) => <button type="button" key={key} aria-pressed={season === key} onClick={() => setSeason(key)}>{value.label}</button>)}</div>
      <p className="after-overlay-note">{SEASONS[season].note}</p>
      <p className="after-overlay-note">Visual season · independent of elapsed years.</p>
    </section></Group>
    <Group title="Buildings & decay">
      <p className="after-overlay-note">Layout settings reshape starter buildings. Your custom buildings and plantings are kept.</p>
      <Range label="Building density" value={buildings.buildingDensity} min={.35} max={2} unit="×" onChange={v => setBuildings(b => ({ ...b, buildingDensity: v }))} />
      <label className="after-select-label">Building layout<select value={buildings.buildingLayout} onChange={e => setBuildings(b => ({ ...b, buildingLayout: e.target.value }))}><option value="courtyard">Open courtyards</option><option value="streets">Street rows</option><option value="clustered">Irregular clusters</option></select></label>
      <Range label="Building height" value={buildings.buildingHeight} min={.6} max={1.5} step={.1} unit="×" onChange={v => setBuildings(b => ({ ...b, buildingHeight: v }))} />
      <label className="after-select-label">Building material<select value={buildings.buildingMaterial} onChange={e => setBuildings(b => ({ ...b, buildingMaterial: e.target.value }))}><option value="mixed">Mixed materials</option><option value="brick">Brick & plaster</option><option value="concrete">Reinforced concrete</option></select></label>
      <button className="builder-secondary" type="button" disabled={!canApplyBuildings} onClick={() => setLayoutMessage(applyBuildings(buildings))}>Apply to starter buildings</button>
      <small role="status">{canApplyBuildings ? layoutMessage : 'No editable starter buildings in this neighborhood.'}</small>
      {field('weatheringRate', 'Weathering rate', .4, 1.8, '×')}
      <div className="after-aging-checkpoints"><span>Aging checkpoints</span><div>{[0,20,40,60,80].map(v => <button key={v} type="button" aria-pressed={year === v} onClick={() => setYear(v)}>{v}<small>yr</small></button>)}</div></div>
      <p className="after-overlay-note">Structure condition: {pending ? 'Updating…' : stats?.integrity == null ? 'No measured structures' : stats.integrity + '%'}</p>
    </Group>
    <Group title="Vegetation & growth">
      <label className="after-select-label">Plant community<select value={config.community} onChange={e => update('community', e.target.value)}><option value="balanced">Mixed planting</option><option value="climbers">Climbers & roof gardens</option><option value="meadow">Pioneers & wildflowers</option><option value="woodland">Shrubs & young woodland</option></select></label>
      {field('density', 'Seed abundance & plant growth', .2, 1.5, '×')}{field('growthRate', 'Growth rate', .2, 2, '×')}{field('dispersal', 'Ground plant spread', .1, 1.8, '×')}
    </Group>
    <Group title="World generation">
<label className="after-select-label">Neighborhood terrain<select value={config.landform ?? 'terraced'} onChange={e => update('landform', e.target.value)}>
      <option value="terraced">Terraced ridges</option><option value="rolling">Rolling hills</option><option value="lowland">Low wetlands</option>
    </select></label>
      <label className="after-select-label">World seed<input className="ecosystem-seed" value={seed} onChange={e => setSeed(e.target.value)} /></label>
      <p className="after-overlay-note">Start a new neighborhood with this seed. Undo restores your previous world.</p>
      <button className="builder-secondary" type="button" disabled={!seed.trim()} onClick={() => generateWorld(seed.trim())}>Generate world</button>
    </Group>
  </>
}
