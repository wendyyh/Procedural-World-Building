import { gardenNote, planGardenVisit } from './wallGardenModel.js'
import { useGardenClock } from './WallGarden.jsx'
import { advanceWorld, createDistrict } from './worldModel.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { newPlayerWorld } from './builderModel.js'
import { createBirdHabitat, MAX_BIRDS } from './birdModel.js'
import { AfterUsScene } from './AfterUsScene.jsx'
import { applyPlayerAction, choosePlayerAction, tour, tourParcel } from './virtualPlayer.js'
import { useDistrictStream } from './useDistrictStream.js'
import { housingDesigns } from './housingDesigns.js'
import { CHUNK_SIZE, DEFAULT_WORLD, districtGroundAt } from './worldModel.js'
import { createDayClock } from './dayNight.js'

function HousingSurvey({ seed, settings, season, onClose }) {
  const [world, setWorld] = useState(() => ({ ...newPlayerWorld(), seed }))
  const [step, setStep] = useState(0), [running, setRunning] = useState(true)
  const [message, setMessage] = useState('Surveying the starting parcel.')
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
  const marker = action?.x === undefined ? null : [focus.x + action.x, districtGroundAt(entry.model, action.x, action.z) + .13, focus.z + action.z]
  const next = useCallback(() => {
    if (!action) return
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
  }, [action, entry, step, retry, design, cx, cz])
  useEffect(() => {
    if (!ready || done || !running || observe) return
    const timer = setTimeout(next, 2800)
    return () => clearTimeout(timer)
  }, [ready, done, running, observe, next])
  return <main className="after-world builder-world">
    <section className="after-stage builder-stage tool-explore" aria-label="Virtual player habitat survey">
      <AfterUsScene tiles={stream.tiles} config={config} overlay="natural" siteMarker={marker} focus={cameraFocus} onFocus={setCameraFocus} jump={jump} dayClock={clock}
        debug={{ agents: observe }} editor={{ mode: 'explore', model: showRules && survey ? entry.model : null, fieldCells: showRules ? survey?.cells : undefined, habitatEditingDisabled: true, onObserve: () => setObserve(true), onCloseObserver: () => setObserve(false) }} />
    </section>
    <aside className="virtual-player-panel">
      <small>Virtual player · {built.length} / {housingDesigns.length} designs built</small>
      <h2>{design.name}</h2>
      <small>Parcel {cx}, {cz} · Year {world.year} · Temporary world</small>
      <p role="status">{stream.error || action?.message || message}</p>
      <small>{ready ? habitat.food.length + ' feeding spots · ' + habitat.perches.length + ' perches in this parcel' : 'Reading habitat…'}</small>
      <details className="tour-rules" open={showRules} onToggle={e => setShowRules(e.currentTarget.open)}>
        <summary>Trace decision</summary>
        {ready && <><small>World seed · {world.seed}</small>
          {action?.kind === 'room' && <label>House site priority <select value={priority} onChange={e => { setRunning(false); setPriority(e.target.value) }}>
            <option value="light">Preserve daylight</option><option value="centre">Near parcel centre</option></select></label>}
          {survey ? <>
            <p>{survey.eligible} of {survey.cells.length} sites pass the placement rules. Green passes · clay fails.</p>
            <small>Maximize {survey.rule}</small>
            {survey.winner && <p>Chosen ({survey.winner.x}, {survey.winner.z}) · {survey.winner.score.toFixed(3)}
              {survey.runnerUp && <small>Next ({survey.runnerUp.x}, {survey.runnerUp.z}) · {survey.runnerUp.score.toFixed(3)}</small>}</p>}
            {Object.entries(survey.rejected).sort((a,b) => b[1]-a[1]).slice(0,1).map(([reason, count]) => <small key={reason}>{count} sites · {reason}</small>)}
          </> : <p>Local bird capacity = min({habitat.food.length} food, {habitat.perches.length} perches, {MAX_BIRDS} birds) = {habitat.capacity}.</p>}
        </>}
      </details>
      {done && built.length>0 && <label>Revisit a building <select value={design.name} onChange={event => setReview(built.find(item => item.design.name === event.target.value))}>
        {built.map(item => <option key={item.design.name}>{item.design.name}</option>)}</select></label>}
      <div>{!done && <button onClick={() => setRunning(!running)}>{running ? 'Pause player' : 'Resume player'}</button>}
        {!running && !done && <button disabled={!ready || observe} onClick={next}>Next action</button>}
        <button onClick={onClose}>Play as human</button></div>
    </aside>
  </main>
}

export function AutomaticPlay(props) {
  const [survey, setSurvey] = useState(false)
  return survey ? <HousingSurvey {...props} /> : <GardenVisit {...props} onSurvey={() => setSurvey(true)} />
}

function GardenVisit({ world, seed, settings, season, onClose, onSurvey }) {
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
    <aside className="virtual-player-panel"><small>Automatic observation · Year {shownYear}</small><h2>The old garden wall</h2>
      <p role="status">{gardenNote(clock.time, visit)}</p>
      <div>{!clock.running && <button onClick={clock.start}>Watch five more years</button>}
        <button onClick={onClose}>Return to my parcel</button><button onClick={onSurvey}>Housing survey</button></div>
    </aside></main>
}
