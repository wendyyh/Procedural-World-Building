import { gardenNote, planGardenVisit } from './wallGardenModel.js'
import { useGardenClock } from './WallGarden.jsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { newPlayerWorld } from './builderModel.js'
import { createBirdHabitat, MAX_BIRDS } from './birdModel.js'
import { AfterUsScene } from './AfterUsScene.jsx'
import { applyPlayerAction, choosePlayerAction, tour, tourParcel } from './virtualPlayer.js'
import { useDistrictStream } from './useDistrictStream.js'
import { housingDesigns, ROOF_LABELS } from './housingDesigns.js'
import { advanceWorld, cellAt, CHUNK_SIZE, createDistrict, DEFAULT_WORLD, districtGroundAt } from './worldModel.js'
import { createDayClock } from './dayNight.js'

const percent = value => Math.round(value * 100) + '%'
const actionNames = { room: 'Choose a house site', meadow: 'Sow a meadow', birch: 'Plant a birch', wait: 'Let the habitat grow', move: 'Visit the next parcel', relocate: 'Find another building lot' }

function EnvironmentReadout({ action, entry, config, priority, year, done }) {
  const [expanded, setExpanded] = useState(false)
  const index = action?.x !== undefined ? cellAt(action.x, action.z) : null
  const shape = action?.shape
  return <details className="player-environment" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>Environment parameters</summary>
    <section>
      <strong>{done ? 'Survey complete' : actionNames[action?.kind] || 'Reading the parcel…'}</strong>
      <dl>
        {index !== null && <><dt>Selected site</dt><dd>({action.x}, {action.z})</dd></>}
        {shape && <><dt>Site priority</dt><dd>{priority === 'light' ? 'Preserve daylight' : 'Near parcel centre'}</dd>
          <dt>Footprint</dt><dd>{shape.width} × {shape.depth} m</dd><dt>House</dt><dd>{shape.floors}F · {ROOF_LABELS[shape.roofForm]}</dd>
          <dt>{priority === 'light' ? 'Total added shade' : 'Distance to centre'}</dt><dd>{Math.abs(action.survey.winner.score).toFixed(2)}{priority === 'centre' && ' m'}</dd></>}
        {action?.kind === 'meadow' && <><dt>Site light</dt><dd>{percent(entry.model.light[index])}</dd></>}
        {action?.kind === 'birch' && <><dt>Site moisture</dt><dd>{percent(entry.model.moisture[index])}</dd></>}
        {action?.kind === 'wait' && <><dt>Simulation year</dt><dd>{year} → {year + action.years}</dd></>}
      </dl>
      {shape && priority === 'light' && <small>Light loss summed over affected survey cells.</small>}
      <small className="player-climate">Fixed for this run</small>
      <dl><dt>Sunlight</dt><dd>{percent(config.sunlight)}</dd><dt>Humidity</dt><dd>{percent(config.humidity)}</dd><dt>Soil quality</dt><dd>{percent(config.soilQuality)}</dd></dl>
    </section>
  </details>
}

export function VirtualPlayerBuild({ seed, settings, season }) {
  const [world, setWorld] = useState(() => ({ ...newPlayerWorld(), seed }))
  const [step, setStep] = useState(0), [running, setRunning] = useState(false)
  const [message, setMessage] = useState('Surveying the starting parcel.')
  const [lastChange, setLastChange] = useState('')
  const [priority, setPriority] = useState('light')
  const [showRules, setShowRules] = useState(false)
  const [observe, setObserve] = useState(false)
  const [retry, setRetry] = useState(0)
  const [built, setBuilt] = useState([])
  const [review, setReview] = useState(null)
  const done = step >= tour.length
  const stop = Math.min(step, tour.length - 1)
  const [cx, cz] = review?.parcel ?? tourParcel(stop, retry)
  const design = review?.design ?? tour[stop].design
  const center = useMemo(() => ({ x: cx, z: cz }), [cx, cz])
  const focus = useMemo(() => ({ x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE }), [cx, cz])
  const [cameraFocus, setCameraFocus] = useState(focus)
  const clock = useRef(createDayClock(14))
  const config = useMemo(() => ({ ...DEFAULT_WORLD, ...settings, seed, season, playerBuilt: true, districtEdits: world.districts }), [settings, seed, season, world.districts])
  const stream = useDistrictStream(config, world.year, center)
  const entry = stream.active
  const house = built.find(item => item.design === design)
  const jump = useMemo(() => house ? { x: focus.x + house.x, z: focus.z + house.z } : focus, [house, focus])
  const signature = useMemo(() => JSON.stringify([config, world.year]), [config, world.year])
  const ready = !stream.pending && !stream.error && entry?.signature === signature
  const habitat = useMemo(() => entry && createBirdHabitat([entry], config), [entry, config])
  const action = useMemo(() => ready && !done ? choosePlayerAction(entry.model, config, stop, Boolean(house), habitat, world.year, priority) : null, [ready, done, entry, config, stop, house, habitat, world.year, priority])
  const survey = action?.survey
  const houseSurvey = action?.kind === 'room'
  function displayScore(score) {
    if (!houseSurvey) return score.toFixed(3)
    return Math.abs(score).toFixed(2) + (priority === 'centre' ? ' m' : '')
  }
  const marker = action?.x === undefined ? null : [focus.x + action.x, districtGroundAt(entry.model, action.x, action.z) + .13, focus.z + action.z]
  const next = useCallback(() => {
    if (!action) return
    if (action.kind === 'room') setLastChange(design.name + ' built. Its roof adds a place to perch.')
    if (action.kind === 'meadow' || action.kind === 'birch') setLastChange(action.kind === 'meadow' ? 'Meadow sown. It can feed birds as it matures.' : 'Birch planted. Its branches can become perches.')
    if (action.kind === 'wait') setLastChange('Year ' + world.year + ' → ' + (world.year + action.years) + '.')
    if (action.kind === 'relocate') {
      if (!tourParcel(step,retry+1)) {
        setStep(step+1)
        setRetry(0)
        setMessage('No suitable building lot in this neighborhood for '+design.name+'.')
        return
      }
      setRetry(current => current + 1)
      setMessage(action.message)
      return
    }
    if (action.kind === 'room') setBuilt(current => [...current, { design, parcel: [cx, cz], x: action.x, z: action.z }])
    if (action.kind === 'move' && step < tour.length - 1) setRetry(0)
    setWorld(current => applyPlayerAction(current, entry.model.key, action, step))
    setMessage(step === tour.length - 1 && action.kind === 'move' ? 'Survey complete. ' + action.message.replace('Continue the survey.', '').trim() : action.message + (action.x !== undefined ? ' (' + action.x + ', ' + action.z + ')' : ''))
    if (action.kind === 'move') setStep(step + 1)
  }, [action, entry, step, retry, design, cx, cz, world.year])
  useEffect(() => {
    if (!ready || done || !running || observe) return
    const timer = setTimeout(next, 2800)
    return () => clearTimeout(timer)
  }, [ready, done, running, observe, next])
  return <main className="after-world builder-world">
    <section className="after-stage builder-stage tool-explore" aria-label="Watch the virtual player build">
      <AfterUsScene tiles={stream.tiles} config={config} overlay="natural" siteMarker={marker} focus={cameraFocus} onFocus={setCameraFocus} jump={jump} dayClock={clock}
        debug={{ agents: observe }} editor={{ mode: 'explore', model: showRules && survey ? entry.model : null, fieldCells: showRules ? survey?.cells : undefined, habitatEditingDisabled: true, onObserve: () => setObserve(true), onCloseObserver: () => setObserve(false) }} />
    </section>
    {!observe && <EnvironmentReadout action={action} entry={entry} config={config} priority={priority} year={world.year} done={done} />}
    <aside className="virtual-player-panel">
      <small>Virtual player · {built.length} / {housingDesigns.length} designs built</small>
      <h2>{done ? design.name : actionNames[action?.kind] || 'Surveying the parcel'}</h2>
      <small>{design.name} · Parcel {cx}, {cz} · Year {world.year}</small>
      <small>Temporary world · This player surveys land for homes, food and perches.</small>
      <p role="status">{stream.error || action?.message || message}</p>
      {lastChange && <p className="player-last-change"><b>Last change</b> · {lastChange}</p>}
      <small>{ready ? habitat.food.length + ' feeding spots · ' + habitat.perches.length + ' perches in this parcel' : 'Reading habitat…'}</small>
      <details className="tour-rules" open={showRules} onToggle={e => setShowRules(e.currentTarget.open)}>
        <summary>Trace decision</summary>
        {ready && <><small>World seed · {world.seed}</small>
          {action?.kind === 'room' && <label>House site priority <select value={priority} onChange={e => { setRunning(false); setPriority(e.target.value) }}>
            <option value="light">Preserve daylight</option><option value="centre">Near parcel centre</option></select></label>}
          {survey ? <>
            <p>{survey.eligible} of {survey.cells.length} sites pass the placement rules. Green passes · clay fails.</p>
            <small>{houseSurvey ? (priority === 'light' ? 'Total added shade' : 'Distance to parcel centre') + ' · lower is better' : 'Maximize ' + survey.rule}</small>
            {survey.winner && <p>Chosen ({survey.winner.x}, {survey.winner.z}) · {displayScore(survey.winner.score)}
              {survey.runnerUp && <small>Next ({survey.runnerUp.x}, {survey.runnerUp.z}) · {displayScore(survey.runnerUp.score)}</small>}</p>}
            {Object.entries(survey.rejected).sort((a,b) => b[1]-a[1]).slice(0,1).map(([reason, count]) => <small key={reason}>{count} sites · {reason}</small>)}
          </> : <p>Local bird capacity = min({habitat.food.length} food, {habitat.perches.length} perches, {MAX_BIRDS} birds) = {habitat.capacity}.</p>}
        </>}
      </details>
      {done && built.length>0 && <label>Revisit a building <select value={design.name} onChange={event => setReview(built.find(item => item.design.name === event.target.value))}>
        {built.map(item => <option key={item.design.name}>{item.design.name}</option>)}</select></label>}
      <div>{!done && <button onClick={() => setRunning(!running)}>{running ? 'Pause player' : 'Run player'}</button>}
        {!running && !done && <button disabled={!ready || observe} onClick={next}>Next action</button>}
        <button onClick={() => { location.hash = 'world' }}>Back to neighborhood</button></div>
    </aside>
  </main>
}

export function GardenVisit({ world, seed, settings, season }) {
  const [year, setYear] = useState(0)
  const clock = useGardenClock(year, setYear, true)
  const dayClock = useRef(createDayClock(15))
  const config = useMemo(() => ({ ...DEFAULT_WORLD, ...settings, season, seed, districtEdits: world?.districts, playerBuilt: true, wallGarden: true }), [settings, season, seed, world?.districts])
  const model = useMemo(() => createDistrict(seed, 0, 0, config), [seed, config])
  const focus = useMemo(() => ({ x: 0, z: 0 }), [])
  const visit = useMemo(() => world?.gardenVisit ?? planGardenVisit(model, config), [world?.gardenVisit, model, config])
  const shownYear = Math.floor(clock.time)
  const tiles = useMemo(() => [{ model, snapshot: advanceWorld(model, config, shownYear) }], [model, config, shownYear])
  return <main className="after-world builder-world">
    <section className="after-stage builder-stage"><AfterUsScene parcelView tiles={tiles} config={config} focus={focus} dayClock={dayClock} gardenVisit={visit} gardenTime={clock.time} /></section>
    <aside className="virtual-player-panel"><small>Parcel 0, 0 · Temporary observation · Year {shownYear}</small><h2>The old garden wall</h2>
      <p role="status">{gardenNote(clock.time, visit)}</p>
      <div>{!clock.running && <button onClick={clock.start}>Watch five more years</button>}
        <button onClick={() => { location.hash = 'parcel' }}>Open my saved parcel</button>
        <button onClick={() => { location.hash = 'world' }}>Return to neighborhood</button></div>
    </aside></main>
}
