import { gardenNote, planGardenVisit } from './wallGardenModel.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AfterUsBrand } from '../../AfterUsBrand.jsx'
import { AfterUsScene } from './AfterUsScene.jsx'
import { changeParcel, editBuilding, EMPTY_PARCEL, removePlacement, validateBuildingSite, validateSeedSite } from './builderModel.js'
import { wallCondition } from './buildingModel.js'
import { createBirdHabitat } from './birdModel.js'
import { createDayClock } from './dayNight.js'
import { ivyPlacement } from './ivyWall.js'
import { KitIcon } from './KitIcon.jsx'
import { compareWallDamage, samplePlantGrowth, fernOutcome, fernSites, roomFootprint, shadeChanges } from './parcelTools.js'
import { plantVigor } from './plantHabitat.js'
import { SEEDS } from './plantedEcology.js'
import { advanceWorld, cellAt, CHUNK_SIZE, createDistrict, DEFAULT_WORLD, districtKey, habitat } from './worldModel.js'
import { ROOF_LABELS, fitStoreys, frontBayCount, housingDesigns, housingShape } from './housingDesigns.js'
import { useGardenClock } from './WallGarden.jsx'
import './parcel-studio.css'

const tools = [['room', 'Draw room'], ['fern', 'Woodland fern'], ['ivy', 'Climbing ivy'], ['meadow', 'Wild meadow'], ['birch', 'Silver birch']]

const emptyCells = []
const guideKey = 'after-us.parcel-guide.v1'
const guideSteps = {
  room: ['1/3 · Draw a room', 'Tap two corners on level ground to build a room. Birds can rest on its roof.'],
  meadow: ['2/3 · Plant a meadow', 'Choose Wild meadow and tap sunny ground beside the room. A mature meadow feeds birds.'],
  grow: ['3/3 · Let it grow', 'Choose Advance parcel 5 years to see how the meadow grows in this spot.'],
  done: ['Your first habitat', 'Open Birdwatching to look for visitors.'],
}

function initialGuide(parcel, year) {
  try { if (localStorage.getItem(guideKey)) return null } catch { /* The guide also works without storage. */ }
  const room = parcel.buildings.find(b => b.kind === 'room')
  const meadow = parcel.plants.find(p => p.kind === 'meadow')
  if (room && meadow && year > meadow.plantedAt) return null
  return { roomId: room?.id, meadowId: meadow?.id }
}

function rememberGuide() {
  try { localStorage.setItem(guideKey, 'seen') } catch { /* Keep the current session usable. */ }
}

export function ParcelStudio({ history, dispatch, center, settings, season, saveStatus, onClose, onWatchGarden }) {
  const world = history.present
  const [cx, cz] = center
  const key = districtKey(cx, cz)
  const garden = world.wallGarden && key === '0:0'
  const clock = useGardenClock(world.year, year => dispatch({ type: 'edit', update: w => ({ ...w, year, gardenVisit: visit }) }))
  const liveParcel = world.districts[key] ?? EMPTY_PARCEL
  const [guide, setGuide] = useState(() => initialGuide(liveParcel, world.year))
  const guideRoom = guide && liveParcel.buildings.find(b => b.id === guide.roomId)
  const guideMeadow = guide && liveParcel.plants.find(p => p.id === guide.meadowId)
  const guideStep = !guideRoom ? 'room' : !guideMeadow ? 'meadow' : world.year <= guideMeadow.plantedAt ? 'grow' : 'done'
  useEffect(() => { if (guide && guideStep === 'done') rememberGuide() }, [guide, guideStep])
  const focus = useMemo(() => ({ x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE }), [cx, cz])
  const dayClock = useRef(createDayClock(15))
  const [tool, setTool] = useState(() => guide ? (guideRoom ? guideMeadow ? 'select' : 'meadow' : 'room') : liveParcel.buildings.length || liveParcel.plants.length ? 'select' : 'room')
  const [shape, setShape] = useState({ targetArea: 36, floors: 1, roofForm: 'flat', material: 'brick' })
  const [anchor, setAnchor] = useState(null), gesture = useRef(null)
  const [hover, setHover] = useState(null), [selected, setSelected] = useState(null)
  const [notice, setNotice] = useState('')
  const [birdwatching, setBirdwatching] = useState(false)
  const [showBefore, setShowBefore] = useState(false)
  const [growthYear, setGrowthYear] = useState(null)
  const [highlight, setHighlight] = useState(null)
  const [pin, setPin] = useState(null), [showPinned, setShowPinned] = useState(false)
  const pinnedFern = pin && world.districts[key]?.plants.find(p => p.id === pin.seed.id && p.kind === 'fern')
  const pinActive = Boolean(pinnedFern && world.year === pin.year && key === pin.key && world.seed === pin.worldSeed && pinnedFern.x === pin.seed.x && pinnedFern.z === pin.seed.z)
  const viewingPin = pinActive && showPinned
  useEffect(() => {
    if (pin && !pinActive) { setPin(null); setShowPinned(false) }
  }, [pin, pinActive])
  const growing = growthYear !== null || clock.running
  const previous = history.past.at(-1)
  const canCompare = previous?.seed === world.seed && (previous.year !== world.year || previous.districts[key] !== world.districts[key])
  const comparing = showBefore && canCompare
  const displayed = comparing ? previous : world
  const year = clock.running ? Math.floor(clock.time) : growthYear ?? displayed.year
  const parcel = displayed.districts[key] ?? EMPTY_PARCEL
  const config = useMemo(() => ({
    ...DEFAULT_WORLD, ...settings, wallGarden: displayed.wallGarden, seed: displayed.seed, season, playerBuilt: true,
    districtEdits: displayed.districts,
  }), [settings, displayed.seed, season, displayed.districts])
  const model = useMemo(() => createDistrict(config.seed, cx, cz, config), [config, cx, cz])
  const tiles = useMemo(() => [{ model, snapshot: advanceWorld(model, config, year) }], [model, config, year])
  const visibleTiles = viewingPin ? pin.tiles : tiles
  const visit = useMemo(() => garden ? displayed.gardenVisit ?? planGardenVisit(model, config) : null, [garden, displayed.gardenVisit, model, config])
  const guideComplete = Boolean(guide && guideStep === 'done')
  const watchingAvailable = !comparing && !viewingPin
  const habitatNote = useMemo(() => {
    if (!guideComplete || !watchingAvailable) return ''
    const { food, perches } = createBirdHabitat(tiles, config)
    const feeding = food.some(spot => spot.source?.id === guideMeadow.id)
    const resting = perches.some(spot => spot.kind === 'roof' && spot.source?.id === guideRoom.id)
    return [
      feeding ? 'Birds can feed in your meadow.' : 'Your meadow has no feeding spots yet.',
      resting ? 'They can rest on your roof.' : 'Your roof has no usable perch.',
    ].join(' ')
  }, [guideComplete, watchingAvailable, tiles, config, guideMeadow, guideRoom])
  const currentOutcome = useMemo(() => pinActive ? fernOutcome(tiles[0], config, pinnedFern) : null, [pinActive, tiles, config, pinnedFern])
  const locked = comparing || viewingPin || growing
  const room = parcel.buildings.find(b => b.id === selected && b.kind === 'room')
  const plant = parcel.plants.find(p => p.id === selected)
  const relocating = tool === 'relocate' && plant
  const kind = relocating ? plant.kind : tool
  const planting = Boolean(SEEDS[kind])
  const mode = locked || birdwatching ? 'explore' : tool === 'room' ? 'build' : planting ? 'plant' : 'select'
  const hostAt = p => model.buildings.find(b => b.authoredId === p?.buildingId)
  const plantModel = useMemo(() => relocating ? { ...model, plantedSeeds: model.plantedSeeds.filter(p => p.id !== selected) } : model, [model, relocating, selected])
  const seedIssue = p => validateSeedSite(plantModel, kind, p.x, p.z, hostAt(p), config, p.wallAnchor)
  const ghost = mode === 'build' && hover && anchor ? roomFootprint(anchor, hover, shape) : null
  const invalid = ghost ? validateBuildingSite(model, ghost) : mode === 'plant' && hover ? seedIssue(hover) : null
  const showFernSites = mode === 'plant' && kind === 'fern'
  const suitability = useMemo(() => showFernSites ? fernSites(plantModel, config) : emptyCells, [showFernSites, plantModel, config])
  const field = useMemo(() => {
    if (locked) return emptyCells
    if (showFernSites) return suitability
    if (ghost) return shadeChanges(model, config, { draft: ghost })
    if (highlight && model !== highlight) return shadeChanges(model, config, { before: highlight })
    return emptyCells
  }, [locked, model, config, ghost, highlight, showFernSites, suitability])

  useEffect(() => {
    if (!highlight) return
    const timer = setTimeout(() => setHighlight(null), 3000)
    return () => clearTimeout(timer)
  }, [highlight, model])
  useEffect(() => {
    if (growthYear === null) return
    const end = Math.min(world.year + 5, 9999)
    const timer = setTimeout(() => {
      if (growthYear < end) setGrowthYear(growthYear + 1)
      else {
        dispatch({ type: 'edit', update: w => ({ ...w, year: end }) })
        setGrowthYear(null)
        setNotice(plant?.kind === 'fern' ? 'Pin this outcome, then change a room to test its shade.' : 'Five years have passed. Choose Show before to compare.')
      }
    }, 450)
    return () => clearTimeout(timer)
  }, [growing, growthYear, world.year, dispatch, plant])

  function cancelOutline() {
    gesture.current = null
    setAnchor(null)
    setHover(null)
  }
  function openBirdwatching() {
    cancelOutline()
    setBirdwatching(true)
    if (guideComplete) setGuide(null)
  }
  function choose(next) {
    cancelOutline()
    setHighlight(null)
    setTool(next)
    setNotice('')
    setSelected(null)
    setShowBefore(false)
    setShowPinned(false)
    setBirdwatching(false)
  }
  function pinFern() {
    setPin({ year, key, worldSeed: world.seed, seed: plant, tiles, config, outcome: fernOutcome(tiles[0], config, plant) })
    setShowPinned(false)
    setNotice('Choose a room and change its floors to compare this fern.')
  }
  function travel(type) {
    choose('select')
    dispatch({ type })
  }
  useEffect(() => {
    function shortcut(event) {
      if (event.target.closest?.('input, select, textarea') || growing) return
      if (event.key === 'Escape') {
        setBirdwatching(false)
        cancelOutline()
        setShowBefore(false)
        setShowPinned(false)
        setNotice('')
        if (tool === 'relocate') setTool('select')
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        travel(event.shiftKey ? 'redo' : 'undo')
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [growing, tool])

  function edit(update) {
    dispatch({ type: 'edit', update: w => changeParcel(w, key, update) })
  }
  function begin(point) {
    gesture.current = { start: anchor ?? point, second: Boolean(anchor) }
    setAnchor(gesture.current.start)
    setHover(point)
    setNotice('')
    setHighlight(null)
  }
  function finish(point, dragged) {
    const drawing = gesture.current
    gesture.current = null
    if (!drawing || (!drawing.second && !dragged)) return
    const draft = roomFootprint(drawing.start, point, shape)
    const reason = validateBuildingSite(model, draft)
    if (reason) { setNotice(reason); return }
    const building = { ...draft, id: crypto.randomUUID(), createdAt: world.year }
    edit(p => ({ ...p, buildings: [...p.buildings, building] }))
    if (guide && !guideRoom) setGuide({ ...guide, roomId: building.id })
    choose('select')
    setSelected(building.id)
    setHighlight(model)
    setNotice(guide ? 'Room built.' : 'Room built. Advance parcel 5 years to see the walls weather.')
  }
  function action(point) {
    if (locked) return
    if (!planting) {
      setSelected(point.seedId ?? point.buildingId ?? null)
      setNotice('')
      return
    }
    const issue = seedIssue(point)
    if (issue) { setNotice(issue); return }
    const host = kind === 'ivy' ? hostAt(point) : null
    const seed = {
      ...(relocating ? plant : { id: crypto.randomUUID(), kind, plantedAt: world.year }),
      freePlacement: false, ...(host ? ivyPlacement(host, point.wallAnchor) : { x: point.x, z: point.z }),
    }
    edit(p => ({ ...p, plants: relocating ? p.plants.map(s => s.id === seed.id ? seed : s) : [...p.plants, seed] }))
    if (guide && !guideMeadow && !relocating && kind === 'meadow') setGuide({ ...guide, meadowId: seed.id })
    choose('select')
    setSelected(seed.id)
    setNotice(relocating ? 'Seed moved. Its age and identity are preserved.' : 'Seed planted. Advance parcel 5 years to see it spread.')
  }
  function changeShape(patch) {
    if (mode === 'build') setShape(current => ({ ...current, ...patch }))
    else if (room) {
      if (patch.targetArea) patch = { ...patch, floors: fitStoreys(room.width, room.depth, patch.targetArea).floors }
      setHighlight(pinActive ? pin.tiles[0].model : model)
      edit(p => ({ ...p, buildings: p.buildings.map(b => b.id === room.id ? editBuilding(b, patch) : b) }))
      setNotice('')
    }
  }
  const drawing = mode === 'build'
  const shapeInputs = viewingPin ? pin.tiles[0].model.buildings.find(b => b.authoredId === room?.id) : drawing ? shape : mode === 'select' ? room : null
  const measuredRoom = ghost ?? (viewingPin ? null : mode === 'select' ? room : null)
  const visibleRoom = visibleTiles[0].model.buildings.find(b => b.authoredId === selected)
  const shown = visibleTiles[0]
  const shownConfig = viewingPin ? pin.config ?? config : config
  const wall = visibleRoom && compareWallDamage(shown, shownConfig, visibleRoom)
  const growth = plant && samplePlantGrowth(shown, shownConfig, plant)
  const condition = visibleRoom && wallCondition(visibleRoom, visibleTiles[0].snapshot.structures.find(s => s.id === visibleRoom.id))
  const site = hover && planting && habitat(model, cellAt(hover.x, hover.z), config)
  const fernCell = showFernSites && hover && !invalid ? cellAt(hover.x, hover.z) : null
  const fernVigor = fernCell !== null ? plantVigor({ species: 'fern', siteLight: plantModel.light[fernCell], siteMoisture: plantModel.moisture[fernCell] }, config) : null
  let hint = notice || (pinActive && room ? 'Switch between Pinned and Current to compare the two layouts.' : 'Select a room or seed to edit it.')
  if (drawing) hint = anchor ? 'Choose the opposite corner to finish.' : 'Drag on open ground, or tap two corners to draw a room.'
  if (mode === 'plant') hint = { ivy: 'Choose a wall for the ivy to climb.', fern: 'Colored samples show available ground. Ferns favor damp shade.', meadow: 'Plant on open ground. A mature meadow feeds visiting birds.', birch: 'Leave room for the birch. Birds perch in its grown branches.' }[kind]
  if (drawing || mode === 'plant') hint = invalid ? 'Unavailable · ' + invalid : notice || hint
  if (comparing) hint = 'Showing the parcel before your last change.'
  if (viewingPin) hint = 'Pinned building layout. Switch to Current to edit.'
  if (growing) hint = 'Watching the parcel grow…'
  if (birdwatching && !growing) hint = ''
  let guideHint = guideSteps[guideStep][1]
  if (guideStep === 'grow' && pinActive) guideHint = 'Unpin your fern, then choose Advance parcel 5 years.'
  if (guideComplete) {
    guideHint = birdwatching ? habitatNote : [habitatNote, guideHint].join(' ')
    if (!watchingAvailable) guideHint = 'Return to the current view to open Birdwatching.'
  }
  const editor = { model: visibleTiles[0].model, mode, seedKind: kind, config, hover, ghost, invalid, selectedId: comparing ? null : selected, pinnedFernId: pinActive ? pin.seed.id : null,
    birdwatching, historical: comparing || viewingPin,
    onObserve: openBirdwatching, onCloseObserver: () => setBirdwatching(false),
    onHover: setHover, onAction: action, fieldCells: field, structures: tiles[0].snapshot.structures,
    onDrawStart: drawing ? begin : null, onDrawEnd: finish, onDrawCancel: cancelOutline }

  return <main className="parcel-studio">
    <header className="parcel-header">
      <div className="parcel-identity"><a href="#overview" aria-label="After Us overview"><AfterUsBrand /></a><h1>{model.name}</h1></div>
      <div className="parcel-location"><span>Parcel {cx}, {cz}</span><button className={guideComplete && !birdwatching ? 'guide-target' : undefined} aria-expanded={birdwatching} disabled={!watchingAvailable} onClick={() => birdwatching ? setBirdwatching(false) : openBirdwatching()}>Birdwatching</button><button onClick={onWatchGarden} disabled={comparing || viewingPin}>Replay garden visit</button><button onClick={onClose}>Neighborhood ↗</button></div>
    </header>
    <section className="parcel-stage" aria-label="Interactive parcel" onPointerLeave={() => { setHover(null); if (gesture.current) cancelOutline() }}>
      <AfterUsScene onSeedDrop={locked?undefined:visit=>dispatch({type:'seedDrop',visit})} deposits={displayed.birdSeeds} gardenVisit={visit} gardenTime={clock.running ? clock.time : visibleTiles[0].snapshot.year} parcelView tiles={visibleTiles} config={config} overlay="natural" focus={focus} dayClock={dayClock} editor={editor} />
      <div className="parcel-year"><span>Year</span><b>{String(year).padStart(2, '0')}</b>{(comparing || viewingPin) && <small>{viewingPin ? 'Pinned' : 'Before'}</small>}</div>
      {field.length > 0 && <div className="shade-key">{showFernSites
        ? <><i className="fern-scale" /> Fern sites · ochre: lower vigor · green: higher</>
        : <><i /> More shade{field.some(c => c.difference < 0) && ' · Gold = more light'}</>}</div>}
    </section>
    {garden && !guide && <aside className="parcel-guide"><strong>Field notes</strong><span>{gardenNote(clock.running ? clock.time : visibleTiles[0].snapshot.year, visit)}</span><a href="#field-study">Compare wall perches ↗</a></aside>}
    {guide && <aside className="parcel-guide" aria-label="Quick guide">
      <div role="status">
        <strong>{guideSteps[guideStep][0]}</strong>
        <span>{guideHint}</span>
      </div>
      <button onClick={() => { rememberGuide(); setGuide(null) }}>{guideStep === 'done' ? 'Done' : 'Skip guide'}</button>
    </aside>}
    <section className="parcel-bench" aria-label="Parcel building tools">
      <div className="parcel-tools">
        <div className="parcel-palette" role="group" aria-label="Construction and planting">
          {tools.map(([id, label]) => <button key={id} className={guide && guideStep === id ? 'guide-target' : undefined} aria-pressed={!locked && !birdwatching && tool === id} disabled={growing} onClick={() => choose(id)}><KitIcon kind={id} />{label}</button>)}
          <button aria-pressed={!locked && !birdwatching && tool === 'select'} disabled={growing} onClick={() => choose('select')}><KitIcon kind="inspect" />Inspect</button>
        </div>
        <div className="parcel-time">
          <button className={guide && guideStep === 'grow' ? 'parcel-grow guide-target' : 'parcel-grow'} disabled={locked || pinActive || world.year >= 9999 || (!garden && !parcel.plants.length && !parcel.buildings.length && !world.birdSeeds?.some(s=>s.parcel===key))} title={pinActive ? 'Unpin the fern to advance time' : undefined} onClick={() => {
            cancelOutline()
            setTool('select')
            setHighlight(null)
            if (garden) clock.start()
            else setGrowthYear(world.year)
          }}>Advance parcel 5 years ▸</button>
          <button disabled={!canCompare || growing || pinActive} aria-pressed={Boolean(comparing)} onClick={() => { cancelOutline(); setBirdwatching(false); setHighlight(null); setShowBefore(!comparing) }}>{comparing ? 'Show after' : 'Show before'}</button>
        </div>
      </div>
      <div className="parcel-settings">
      {(drawing || planting) && <p className="parcel-rule-readout">Parcel placement · Keep streets, tracks and roots clear. Build on level lots, sow on dry open ground, and attach ivy to a standing wall.</p>}
      {shapeInputs && <details className="parcel-rule-detail"><summary>Room settings · {shapeInputs.targetArea ? shapeInputs.targetArea + ' m² target' : shapeInputs.floors + (shapeInputs.floors === 1 ? ' floor' : ' floors')} · {shapeInputs.roofForm} roof</summary><div className="parcel-options">
        <label>Housing preset <select disabled={locked} value={shapeInputs.targetArea ? '' : housingDesigns.find(design => Object.entries(housingShape(design)).every(([key, value]) => (shapeInputs[key] ?? (key === 'variant' ? 'terrace' : undefined)) === value))?.name ?? ''}
          onChange={e => changeShape({ ...housingShape(housingDesigns.find(design => design.name === e.target.value)), targetArea: null })}>
          <option disabled value="">Custom</option>{housingDesigns.map(design => <option key={design.name}>{design.name}</option>)}
        </select></label>
        <label>Storey rule <select value={shapeInputs.targetArea ? 'area' : 'manual'} disabled={locked}
          onChange={e => changeShape({ targetArea: e.target.value === 'area' ? 36 : null })}>
          <option value="area">Fit floor area</option><option value="manual">Set floors</option>
        </select></label>
        {shapeInputs.targetArea ? <label>Target <select value={shapeInputs.targetArea} disabled={locked} onChange={e => changeShape({ targetArea: Number(e.target.value) })}>
          {[12, 24, 36, 48, 72].map(area => <option key={area} value={area}>{area} m²</option>)}
        </select></label> : <label>Floors <select disabled={locked} value={shapeInputs.floors} onChange={e => changeShape({ floors: Number(e.target.value) })}>
          {Array.from(new Set([1, 2, 3, 4, shapeInputs.floors])).map(n => <option key={n}>{n}</option>)}
        </select></label>}
        <label>Roof <select disabled={locked} value={shapeInputs.roofForm} onChange={e => changeShape({ roofForm: e.target.value })}>
          {Object.entries(ROOF_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Material <select disabled={locked} value={shapeInputs.material} onChange={e => changeShape({ material: e.target.value })}>
          <option value="brick">Brick & plaster</option><option value="concrete">Concrete</option>{shapeInputs.material === 'steel' && <option value="steel">Steel</option>}
        </select></label>
        {(ghost || room) && <span>{(ghost || room).width} × {(ghost || room).depth} m</span>}
      </div></details>}
      {anchor && <button onClick={cancelOutline}>Cancel outline</button>}
      {measuredRoom && <div className="parcel-rule-readout">
        <strong>{measuredRoom.targetArea ? 'Floor area rule' : 'Drawn footprint'}</strong>
        {measuredRoom.targetArea ? <span>{measuredRoom.targetArea} m² target ÷ {measuredRoom.width * measuredRoom.depth} m² footprint → {measuredRoom.floors} floors
          {measuredRoom.floors * measuredRoom.width * measuredRoom.depth < measuredRoom.targetArea ? ' (4-floor limit)' : ' (round up)'}</span> :
          <span>{measuredRoom.width} × {measuredRoom.depth} m · {measuredRoom.floors} floors</span>}
        <small>{frontBayCount(measuredRoom.width, measuredRoom.variant)} front bays per floor · {(measuredRoom.floors * 1.95).toFixed(2)} m to roof slab</small>
      </div>}
      {drawing && !measuredRoom && shape.targetArea && <small>Draw the footprint. Smaller footprints need more storeys to reach {shape.targetArea} m², up to four.</small>}
      {wall && <details className="parcel-rule-detail"><summary>Trace weathering · Year {shown.snapshot.year}</summary>
        <p>Age {wall.age} × weathering {wall.rate.toFixed(2)} × exposure {wall.exposure.toFixed(2)} ÷ {visibleRoom.material} resistance {wall.resistance.toFixed(2)}.</p>
        <p>Damage = 1 − exp(−0.016 × age × weathering × exposure ÷ resistance), capped at 94%.</p>
        <p>Current material · {(wall.damage * 100).toFixed(1)}% damage. Same site and year in {wall.alternate} · {(wall.otherDamage * 100).toFixed(1)}%.</p>
      </details>}
      {plant && <details className="parcel-rule-detail"><summary>Trace growth · {SEEDS[plant.kind].name} · Year {shown.snapshot.year}</summary>
        {!growth ? <p>No candidate survived the placement filters.</p> : growth.blocked ? <p>{growth.blocked} · 0% growth.</p> : growth.attached ?
          <p>Mean leaf growth {(growth.growth * 100).toFixed(1)}% · {growth.supported} of {growth.count} leaf sites have support. Climbing potential {(growth.potential * 100).toFixed(1)}%.</p> :
          <><p>Sample ({growth.x.toFixed(1)}, {growth.z.toFixed(1)}) · planted in year {plant.plantedAt}</p>
            <p>Maturity {growth.maturity.toFixed(2)} × reach {growth.spread.toFixed(2)} × site vigor {growth.vigor.toFixed(2)} × density {growth.density.toFixed(2)} × soil factor {growth.soil.toFixed(2)} × community {growth.community.toFixed(2)}</p>
            <p>Growth · {(growth.growth * 100).toFixed(1)}% after clamping to 0–100%.</p></>}
      </details>}
      {condition && <small className="parcel-wall-condition">{condition}</small>}
      {(mode === 'select' || viewingPin) && (room || plant) && <div className="parcel-selection">
        {plant && <><strong>{SEEDS[plant.kind].name}</strong><button disabled={locked} onClick={() => { setTool('relocate'); setNotice(''); setHover(null) }}>Move seed</button></>}
        {plant?.kind === 'fern' && !pinActive && <button onClick={pinFern}>Pin year {year} outcome</button>}
        <button disabled={locked} onClick={() => { dispatch({ type: 'edit', update: w => removePlacement(w, key, selected) }); choose('select') }}>Remove {plant ? 'seed' : 'room'}</button>
      </div>}
      {pinActive && <div className="fern-comparison" role="group" aria-label="Same-year fern comparison">
        <strong>Pinned fern · Year {pin.year}</strong>
        <div className="fern-views">{[[true, 'Pinned', pin.outcome], [false, 'Current', currentOutcome]].map(([baseline, label, outcome]) =>
          <button key={label} aria-pressed={viewingPin === baseline} onClick={() => {
            cancelOutline(); setBirdwatching(false); setTool('select'); setShowPinned(baseline); setHighlight(baseline ? null : pin.tiles[0].model)
          }}>{label} · {Math.round(outcome.growth * 100)}%</button>
        )}<button onClick={() => { setPin(null); setShowPinned(false); setNotice(''); setHighlight(null) }}>Unpin</button></div>
        <small>Light at the same root · Pinned {Math.round(pin.outcome.light * 100)}% → Current {Math.round(currentOutcome.light * 100)}%</small>
        <small>Both growth readings use this fern at year {pin.year}.</small>
      </div>}
      <div className="parcel-feedback" role="status">{hint}
        {fernVigor !== null && <span> · Site vigor {Math.round(100 * fernVigor)}%</span>}
        {site && !invalid && <span> · Ready to plant · Light {Math.round(site.light * 100)}% · Moisture {Math.round(site.wetness * 100)}%</span>}
      </div>
      </div>
      <footer><span>{saveStatus}</span><span className="parcel-camera-tip">Right-drag to orbit · Scroll to zoom</span><span className="parcel-touch-tip">Two fingers to orbit and zoom</span><div>{!guide && <button disabled={growing} onClick={() => { choose('room'); setGuide({}) }}>Quick guide</button>}<button disabled={growing || !history.past.length} onClick={() => travel('undo')}>Undo</button><button disabled={growing || !history.future.length} onClick={() => travel('redo')}>Redo</button></div></footer>
    </section>
  </main>
}
