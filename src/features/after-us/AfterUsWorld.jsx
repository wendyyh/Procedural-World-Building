import { planetNeighbors, boundCoordinate, inWorld, WORLD_RADIUS } from './districtBounds.js'
import { NeighborhoodFlight } from './NeighborhoodFlight.jsx'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { EnvironmentComparison } from './EnvironmentComparison.jsx'
import { BuildingViewer } from './BuildingViewer.jsx'
import { DebugPanel } from './DebugPanel.jsx'
import { DisclosureChevron } from './DisclosureChevron.jsx'
import { DEBUG_DEFAULTS, debugOverlay } from './debugModel.js'
import { AfterUsScene } from './AfterUsScene.jsx'
import { seasonName } from './seasons.js'
import { EcosystemControls } from './EcosystemControls.jsx'
import { createDayClock, readDayClock } from './dayNight.js'
import { waterHeight, CHUNK_SIZE, DEFAULT_WORLD, districtKey } from './worldModel.js'
import { useDistrictStream } from './useDistrictStream.js'
import { BUILD_KIT, EMPTY_PARCEL, SAVE_KEY, buildingDraft, changeParcel, editBuilding, historyReducer, newPlayerWorld, parsePlayerWorld, removePlacement, validateBuilding, validateSeed } from './builderModel.js'
import { withStarterNeighborhood, withStarterPlanting, reshapeStarterBuildings, hasStarterLayout } from './starterWorld.js'
import { SEEDS } from './plantedEcology.js'
import { wallCondition } from './buildingModel.js'
import { ivyPlacement } from './ivyWall.js'
import { MAX_ROOM_FLOORS, ROOF_LABELS, housingDesigns, housingShape } from './housingDesigns.js'
import { GardenVisit, VirtualPlayerBuild } from './AutomaticPlay.jsx'
import { ParcelStudio } from './ParcelStudio.jsx'
import { KitIcon } from './KitIcon.jsx'
import './after-us.css'
import './builder.css'

function ToolIcon({ kind }) {
  const paths = {
    build: 'm3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9',
    plant: 'M12 21V10M12 15C5 15 3 11 3 6c6 0 9 3 9 9Zm0-5c0-5 3-8 9-8 0 5-3 8-9 8Z',
    select: 'm5 3 14 10-7 1-3 7Z',
    explore: 'M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4',
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]} /></svg>
}

const previewSeed = new URLSearchParams(window.location.search).get('seed')?.trim().slice(0, 100)
const flightMode=new URLSearchParams(location.search).get('watch')
const worldSaveKey = previewSeed ? SAVE_KEY + '/preview/' + previewSeed : SAVE_KEY

function loadHistory() {
  let present = null
  try { present = parsePlayerWorld(localStorage.getItem(worldSaveKey)) } catch { /* Storage may be unavailable. */ }
  if (!present) present = { ...newPlayerWorld(), ...(previewSeed ? { seed: previewSeed } : {}), emptyStart: true, wallGarden: true, studioParcel: [0, 0] }
  else if (present.emptyStart && present.year === 0 && !Object.keys(present.districts).length) present = { ...present, wallGarden: true }
  else if (!present.emptyStart) present = withStarterPlanting(withStarterNeighborhood(present))
  return { present, past: [], future: [] }
}
const MODES = [['build', 'Build'], ['plant', 'Plant'], ['select', 'Select'], ['explore', 'Explore']]


export function AfterUsWorld({ view }) {
  const [history, dispatch] = useReducer(historyReducer, undefined, loadHistory)
  const world = history.present
  const [season, setSeason] = useState(() => seasonName(world.season))
  const [settings, setSettings] = useState(() => world.settings ?? { ...DEFAULT_WORLD, weatheringRate: .55 })
  const [studio, setStudio] = useState(() => {
    const coords = world.studioParcel
    return Array.isArray(coords) && coords.length === 2 && coords.every(Number.isSafeInteger) ? coords : [0, 0]
  })
  const [returnPoint, setReturnPoint] = useState(()=>flightMode==='seam' ? [WORLD_RADIUS,0] : [0,0])
  const [saveStatus, setSaveStatus] = useState('Saving your world…')
  const initialPreview=useRef({world,settings,season,studio})
  useEffect(() => {
    const initial=initialPreview.current
    if(previewSeed && initial && initial.world===world && initial.settings===settings && initial.season===season && initial.studio===studio){
      setSaveStatus('Viewing seed preview')
      return
    }
    initialPreview.current=null
    try {
      localStorage.setItem(worldSaveKey, JSON.stringify({ ...world, settings, season, studioParcel: studio }))
      setSaveStatus('Saved on this device')
    } catch { setSaveStatus('Storage unavailable · keep this tab open') }
  }, [world, settings, season, studio])
  if (view === 'virtual-player') return <VirtualPlayerBuild seed={world.seed} settings={settings} season={season} />
  if (view === 'garden-visit') return <GardenVisit world={world} seed={world.seed} settings={settings} season={season} />
  if (view === 'parcel') return <ParcelStudio history={history} dispatch={dispatch} center={studio}
    settings={settings} season={season} saveStatus={saveStatus} onWatchGarden={() => { location.hash = 'garden-visit' }}
    onClose={() => { setReturnPoint(studio.map(boundCoordinate)); location.hash = 'world' }} />
  return <Neighborhood history={history} dispatch={dispatch} season={season} setSeason={setSeason}
    settings={settings} setSettings={setSettings} homeParcel={studio} rememberParcel={setReturnPoint}
    openStudio={coords => { setStudio(coords); location.hash = 'parcel' }} returnPoint={returnPoint} saveStatus={saveStatus} />
}

function Neighborhood({ history, dispatch, settings, setSettings, season, setSeason, openStudio, returnPoint, saveStatus, rememberParcel, homeParcel }) {
  const world = history.present
  const [frameReady,setFrameReady]=useState(false)
  const [flight,setFlight]=useState(()=>['dispersal','seam'].includes(flightMode))
  const [comparison, setComparison] = useState(null)
  const [buildingViewer, setBuildingViewer] = useState(null)
  const [previewYear, setPreviewYear] = useState(null), [speed, setSpeed] = useState(2)
  const year = previewYear ?? world.year
  const updateSetting = (key, value) => setSettings(current => ({ ...current, [key]: value }))
  const changeYear = (value) => { setPlaying(false); setPreviewYear(value === world.year ? null : value) }
  const prepareEdit = () => { setPreviewYear(null); setPlaying(false) }

  const [mode, setMode] = useState('explore'), [buildKind, setBuildKind] = useState('room'), [seedKind, setSeedKind] = useState('meadow')
  const [houseStyle, setHouseStyle] = useState('')
  const [turned, setTurned] = useState(false), [hover, setHover] = useState(null), [selectedId, setSelectedId] = useState(null)
  const [focus, setFocus] = useState({ x: returnPoint[0] * CHUNK_SIZE, z: returnPoint[1] * CHUNK_SIZE }), [jump, setJump] = useState(focus), [cameraRevision, setCameraRevision] = useState(0)
  const [playing, setPlaying] = useState(false), [notice, setNotice] = useState('')
  const [ecosystemExpanded, setEcosystemExpanded] = useState(false)
  const [debug, setDebug] = useState(DEBUG_DEFAULTS), [habitatField, setHabitatField] = useState('light')
  const overlay = debugOverlay(debug, habitatField)
  useEffect(() => { if (debug.agents) { setMode('explore'); setSelectedId(null); setHover(null) } }, [debug.agents])
  const dayClock = useRef(createDayClock(14))
  const center = useMemo(() => ({ x: Math.round(focus.x / CHUNK_SIZE), z: Math.round(focus.z / CHUNK_SIZE) }), [focus.x, focus.z])
  const key = districtKey(center.x, center.z), parcel = world.districts[key] ?? EMPTY_PARCEL
  const [destination, setDestination] = useState('')
  const [picked,setPicked]=useState(null)
  const selectedParcel=picked ?? [center.x,center.z]
  const enterSelected=()=>openStudio(selectedParcel)
  const legacyLots=Object.keys(world.districts).filter(id=>!inWorld(...id.split(':').map(Number)))
  const config = useMemo(() => ({ ...DEFAULT_WORLD, ...settings, seed: world.seed, playerBuilt: true, neighborhoodRemnants:true, wallGarden: world.wallGarden, districtEdits: world.districts }), [world.seed, world.wallGarden, world.districts, settings])
  const sceneConfig = useMemo(() => ({ ...config, season, neighborhoodRemnants:true, wallGarden: world.wallGarden }), [config, season, world.wallGarden])
  const stream = useDistrictStream(config, year, center,!flight), model = stream.active?.model
  const stops=useMemo(()=>{
    if(stream.tiles.length !== 25)return []
    const stops=[]
    for(const [label,accept,score] of [
      ['Western high ground',(x,z)=>x< -28 && z<0,h=>h],
      ['Eastern inlet',(x,z)=>x>28 && z>8,h=>-Math.abs(h-waterHeight(config))],
      ['Southern wetlands',(x,z)=>z>35 && Math.abs(x)<25,h=>-Math.abs(h-waterHeight(config))],
      ['Northern ridge',(x,z)=>z< -35 && Math.abs(x)<25,h=>h],
    ]){
      let best
      for(const {model:t} of stream.tiles)for(let j=2;j<24;j+=3)for(let i=2;i<24;i+=3){
        const x=t.ox+i-12,z=t.oz+j-12,h=t.heights[j*25+i]
        if(!accept(x,z))continue
        const rank=score(h)
        if(!best || rank>best.rank)best={x,z,rank}
      }
      if(best)stops.push({label,...best})
    }
    return stops
  },[stream.tiles,config])
  const selectedBuilding = parcel.buildings.find((b) => b.id === selectedId), selectedPlant = parcel.plants.find((p) => p.id === selectedId)
  const draftAt = point => {
    const draft = buildingDraft(buildKind, point.x, point.z, turned)
    const design = buildKind === 'room' && housingDesigns.find(item => item.name === houseStyle)
    return design ? { ...draft, ...housingShape(design), width: turned ? design.depth : design.width, depth: turned ? design.width : design.depth } : draft
  }
  const ghostAt = (point) => !point ? null : mode === 'move' && selectedBuilding ? { ...selectedBuilding, x: Math.round(point.x * 2) / 2, z: Math.round(point.z * 2) / 2 } : mode === 'build' ? draftAt(point) : null
  const ghost = ghostAt(hover)
  const host = model?.buildings.find((b) => b.authoredId === hover?.buildingId)
  const invalid = ghost ? validateBuilding(model, ghost, mode === 'move' ? selectedId : undefined) : hover && mode === 'plant' ? validateSeed(model, seedKind, hover.x, hover.z, host, config, hover.wallAnchor) : null

  const inspectedStructure = model?.buildings.find(b => b.authoredId === selectedId)
  const condition = inspectedStructure && wallCondition(inspectedStructure, stream.active.snapshot.structures.find(s => s.id === inspectedStructure.id))
  const stats = stream.active?.snapshot.stats
  const allParcels = Object.values(world.districts), totalBuildings = allParcels.reduce((sum, p) => sum + p.buildings.length, 0), totalPlants = allParcels.reduce((sum, p) => sum + p.plants.length, 0)

  useEffect(() => {
    if (!playing || year >= 9999) return undefined
    const timer = setInterval(() => setPreviewYear(current => Math.min(9999, (current ?? world.year) + speed)), 1000)
    return () => clearInterval(timer)
  }, [playing, world.year, year >= 9999, speed])
  useEffect(() => { setHover(null); setSelectedId(null); setMode((current) => current === 'move' ? 'select' : current) }, [key])
  const onFocus = useCallback((value) => {setFocus(value);setPicked(null)}, [])
  const chooseMode = (value) => { setMode(value); setHover(null); setNotice(''); prepareEdit() }
  const edit = (update) => { prepareEdit(); dispatch({ type: 'edit', update }) }
  const updateBuilding = (patch) => {
    const dimensionsChanged = 'floors' in patch || 'width' in patch || 'depth' in patch
    edit(current => changeParcel(current, key, parcel => ({
      ...parcel,
      buildings: parcel.buildings.map(building => {
        if (building.id !== selectedId) return building
        return editBuilding(building, building.targetArea && dimensionsChanged ? { ...patch, targetArea: null } : patch)
      }),
    })))
    setNotice('Your building changed. Its shape changes the shade and surfaces around it.')
  }
  const removeSelected = () => {
    edit((current) => removePlacement(current, key, selectedId)); setSelectedId(null); setMode('select'); setNotice('Removed. Undo will bring it back.')
  }
  const navigate = (dx, dz, home = false) => {
    setPlaying(false); setHover(null)
    setJump({ x: home ? 0 : boundCoordinate(center.x + dx) * CHUNK_SIZE, z: home ? 0 : boundCoordinate(center.z + dz) * CHUNK_SIZE, revision: Date.now() })
  }
  const onAction = (point) => {
    if (previewYear !== null) { prepareEdit(); setNotice('Returned to the current year. Click again to edit.'); return }
    if (stream.pending || !model) { setNotice('Preparing the parcel…'); return }
    if (mode === 'select') { setSelectedId(point.seedId ?? point.buildingId ?? null); return }
    if (mode === 'build' || mode === 'move') {
      const draft = ghostAt(point), reason = validateBuilding(model, draft, mode === 'move' ? selectedId : undefined)
      if (reason) { setNotice(reason); return }
      if (mode === 'move') { updateBuilding({ x: draft.x, z: draft.z }); setMode('select'); setHover(null); setNotice('Building moved. Its ivy moves with it.'); return }
      const building = { ...draft, id: crypto.randomUUID(), createdAt: world.year }
      edit((current) => changeParcel(current, key, (p) => ({ ...p, buildings: [...p.buildings, building] })))
      setSelectedId(building.id); setMode('select'); setHover(null)
      setNotice(`${BUILD_KIT[buildKind].name} placed. Shape it below, or choose Plant to bring it to life.`)
    } else if (mode === 'plant') {
      const target = seedKind === 'ivy' ? model.buildings.find((b) => b.authoredId === point.buildingId) : undefined
      const reason = validateSeed(model, seedKind, point.x, point.z, target, config, point.wallAnchor)
      if (reason) { setHover(point); setNotice(reason); return }
      const plant = { id: crypto.randomUUID(), kind: seedKind, freePlacement: true, plantedAt: world.year, ...(target ? ivyPlacement(target, point.wallAnchor) : { x: point.x, ...(point.buildingId ? { y: point.y } : {}), z: point.z }) }
      edit((current) => changeParcel(current, key, (p) => ({ ...p, plants: [...p.plants, plant] })))
      setSelectedId(plant.id); setHover(null); setNotice(`${SEEDS[seedKind].name} planted. Advance five years to watch it grow.`)
    }
  }
  useEffect(() => {
    if (comparison || buildingViewer) return undefined
    const handleKey = (event) => {
      if (debug.agents) return
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement || event.target.isContentEditable) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); setPlaying(false); dispatch({ type: event.shiftKey ? 'redo' : 'undo' }); setSelectedId(null); setMode('select') }
      else if (!event.metaKey && !event.ctrlKey && /^[1-8]$/.test(event.key)) { const index = Number(event.key) - 1; if (index < 4) { chooseMode('build'); setBuildKind(Object.keys(BUILD_KIT)[index]) } else { chooseMode('plant'); setSeedKind(Object.keys(SEEDS)[index - 4]) } }
      else if (event.key === 'Escape') { chooseMode('select'); setSelectedId(null) }
      else if (!event.metaKey && !event.ctrlKey && event.key.toLowerCase() === 'r' && mode === 'build') setTurned((v) => !v)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [mode, comparison, buildingViewer, debug.agents])
  const undo = (type) => { prepareEdit(); dispatch({ type }); setSelectedId(null); setMode('select'); setHover(null); setNotice(type === 'undo' ? 'Your last change was undone.' : 'Your change was restored.') }

  const onRemoveHabitat = (source) => {
    if (stream.pending || previewYear !== null) return
    const sourceParcel = world.districts[source.parcel]
    if (!sourceParcel || ![...sourceParcel.plants, ...sourceParcel.buildings].some(item => item.id === source.id)) return
    edit(current => removePlacement(current, source.parcel, source.id))
    setSelectedId(null)
    setNotice('Target habitat removed. Watch the bird choose again; Undo restores the habitat.')
  }
  const streamSignature=useMemo(()=>JSON.stringify([config,year]),[config,year])
  const openBuildings = () => {
    setPlaying(false)
    const source = model && selectedBuilding?.type === 'apartment' ? selectedBuilding : null
    setBuildingViewer({ initial: source ? { seed: `${world.seed}/${model.cx}/${model.cz}`, parameters: { width: source.width, depth: source.depth, floors: source.floors, roofForm: source.roofForm, material: source.material, variant: source.variant, identity: source.id } } : undefined })
  }
  function applyStarterLayout(values) {
    const next = reshapeStarterBuildings(world, values)
    if (next === world) return 'The starter layout is already in this configuration.'
    edit(current => ({ ...current, districts: next.districts }))
    setSettings(current => ({ ...current, ...values }))
    return 'Starter layout updated. Undo restores the previous layout.'
  }
  const openComparison = () => {
    if (stream.pending || stream.active?.signature !== streamSignature) return
    setPlaying(false)
    setComparison({ config: structuredClone(sceneConfig), model: stream.active.model, year, hour: readDayClock(dayClock.current, performance.now()) })
  }
  const pickParcel=useCallback((x,z)=>setPicked([x,z]),[])
  const editor = { onPickParcel: pickParcel, model, structures: stream.active?.snapshot.structures, mode, seedKind, config, hover, ghost, invalid, selectedId, onHover: setHover, onAction, onRemoveHabitat, habitatEditingDisabled: stream.pending || previewYear !== null, onObserve: () => { setDebug(current => ({ ...current, agents: true })); setMode('explore'); setSelectedId(null); setHover(null) }, onCloseObserver: () => setDebug(current => ({ ...current, agents: false })), onUndo: () => undo('undo'), canUndo: history.past.length > 0 }

  if (flight && (stream.tiles.length!==planetNeighbors(center,1).length || stream.tiles.some(t=>t.signature!==streamSignature))) return <main className="after-world"><p role="status">{stream.error || 'Reading neighboring parcels…'}</p><button onClick={()=>setFlight(false)}>Return to neighborhood</button></main>
  if (flight) return <NeighborhoodFlight seam={flightMode==='seam'} tiles={stream.tiles} config={sceneConfig} year={year} center={center} onClose={()=>setFlight(false)} />
  if (comparison) return <EnvironmentComparison experiment={comparison} onClose={() => setComparison(null)} />
  if (buildingViewer) return <BuildingViewer initial={buildingViewer.initial} onClose={() => setBuildingViewer(null)}
    onApply={buildingViewer.initial && selectedBuilding ? ({ width, depth, floors, roofForm, material, variant }) => {
      const patch = { width, depth, floors, roofForm, material, variant }
      if (width !== selectedBuilding.width || depth !== selectedBuilding.depth) {
        const issue = validateBuilding(model, { ...selectedBuilding, ...patch })
        if (issue) return issue
      }
      updateBuilding(patch)
      setBuildingViewer(null)
      return null
    } : undefined} />

  return <main className="after-world builder-world">
        <section className={`after-stage builder-stage tool-${mode}`} aria-label="Build and plant your world" aria-busy={stream.pending || !frameReady} data-district-x={center.x} data-district-z={center.z} onPointerLeave={() => setHover(null)}>
          {stream.tiles.length===25 && <AfterUsScene inputReady={frameReady} onReady={setFrameReady} deposits={world.birdSeeds} onSeedDrop={previewYear===null ? visit=>dispatch({type:"seedDrop",visit}) : undefined} gardenVisit={world.gardenVisit} tiles={stream.tiles} config={sceneConfig} overlay={overlay} focus={focus} onFocus={onFocus} cameraRevision={cameraRevision} jump={jump} dayClock={dayClock} editor={editor} debug={debug} />}
          <div className="builder-parcel-label">
            <span><a className="world-overview-link" href="#overview">Overview</a> / 5 × 5 · {previewYear === null ? 'Year' : 'Preview year'} {year}</span>
            <strong>{(picked ? stream.tiles.find(t=>t.model.key===picked.join(':'))?.model : model)?.name ?? 'Reading parcel…'}</strong>
            <small>Viewing {center.x}, {center.z}{picked && picked.join(':') !== key && ' · Selected ' + picked.join(', ')}</small>
            {world.wallGarden && <a className="neighborhood-demo" href="#garden-visit">Watch five years at the old wall</a>}
            <a className="neighborhood-demo" href="#virtual-player" onClick={() => rememberParcel(selectedParcel)}>Watch virtual player build</a>
          </div>
          {(stream.tiles.length<25 || !frameReady) && <div className="after-world-loading" role="status">{stream.error ?? (stream.tiles.length<25 ? `Preparing neighborhood · ${stream.tiles.length}/25 parcels` : 'Rendering neighborhood…')}</div>}
          {stream.error && stream.active && <div className="after-stream-error" role="alert">{stream.error}</div>}
          {(mode !== 'plant' && (invalid || mode === 'move')) && <div className={`builder-placement-hint ${invalid ? 'is-invalid' : ''}`} aria-live="polite">{hover && invalid ? invalid : mode === 'build' ? 'Click to place · R to rotate footprint' : mode === 'plant' ? seedKind === 'ivy' ? 'Ready · Click this building to plant ivy' : `Ready · Click to plant ${SEEDS[seedKind].name.toLowerCase()}` : mode === 'move' ? 'Click a new position · Esc to cancel' : mode === 'select' ? 'Click a building or seed marker to edit' : 'Arrow keys or drag to explore'}</div>}
          <div className="after-scene-toolbar"><select disabled={stream.pending || !frameReady} aria-label="Walk to a landmark" title="Last destination" value={destination} onChange={e=>{
            setDestination(e.target.value)
            const [x,z]=e.target.value.split(',').map(Number)
            setJump({x,z,walk:true})
          }}>
            <option value="" disabled>Walk to…</option><option value="0,4">Old railway</option>
            {world.seed==='wetland-9' && <option value="-30,-30">Ruined greenhouse</option>}
            {stops.map(stop=><option key={stop.label} value={stop.x+','+stop.z}>{stop.label}</option>)}
          </select><span>Click land to select · Drag to explore</span><button type="button" onClick={() => { setDestination(''); setPicked(null); setJump({x: homeParcel[0] * CHUNK_SIZE, z: homeParcel[1] * CHUNK_SIZE}); setCameraRevision(v => v + 1) }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6" /></svg><span>Return to my parcel</span></button></div>
        </section>
      <DebugPanel debug={debug} setDebug={setDebug} field={habitatField} setField={setHabitatField} entry={stream.active} config={config} pending={stream.pending} onCompare={openComparison} onBuildings={openBuildings} selectedResidential={selectedBuilding?.type === 'apartment'} />
      <aside className={`builder-panel${ecosystemExpanded ? '' : ' is-collapsed'}`} aria-label="Ecosystem controls">
        <button className="builder-panel-toggle world-disclosure" type="button" aria-expanded={ecosystemExpanded} aria-controls="ecosystem-panel-body" onClick={() => setEcosystemExpanded(value => !value)}><span>Ecosystem</span><DisclosureChevron /></button>
        <div className="builder-panel-body" id="ecosystem-panel-body" hidden={!ecosystemExpanded}>
        <div className="builder-panel-content">
          <EcosystemControls season={season} setSeason={setSeason} config={config} update={updateSetting} year={year} currentYear={world.year} setYear={changeYear} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} dayClock={dayClock} stats={stats} entry={stream.active} pending={stream.pending} canApplyBuildings={hasStarterLayout(world)} applyBuildings={applyStarterLayout} generateWorld={(seed) => { edit(() => world.wallGarden ? { ...newPlayerWorld(), seed, wallGarden: true, emptyStart: true } : withStarterPlanting(withStarterNeighborhood({ ...newPlayerWorld(), seed }))); navigate(0, 0, true); setNotice('New world generated. Undo restores your previous world.') }} />
          <details className="bird-guide"><summary>Birds & habitat</summary><p>Mature meadows provide food. Trees and intact roofs offer resting spots. Rested birds can cross into neighboring parcels to feed or perch. Plant a meadow across the street to give them a new daytime destination.</p><p>Build, plant, or remove a habitat to change their choices. Open Debug → Agent decisions, or click a bird in Explore or Select to inspect it.</p></details>
          <a href="#overview" aria-label="Back to home" title="Back to home" className="ecosystem-home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9" /></svg><span>Home</span></a>
          <div className="builder-save"><i />{saveStatus}<span>{totalBuildings} structures · {totalPlants} plantings</span></div>
        </div>
        </div>
      </aside>
      <button className="enter-parcel" onClick={enterSelected}>Open parcel {selectedParcel.join(', ')} ↗</button>
      <details className="builder-dock" aria-label="Build and plant quick access">
        <summary className="builder-dock-toggle world-disclosure"><span>Build & plant</span><DisclosureChevron /></summary>
          <div className="builder-toolbar"><div role="group" aria-label="World tools">{MODES.map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value || value === 'select' && mode === 'move'} onClick={() => chooseMode(value)}><ToolIcon kind={value} />{label}</button>)}</div><div className="builder-history" role="group" aria-label="Edit history"><span>Edit history</span><button type="button" aria-label="Undo last change" disabled={!history.past.length} onClick={() => undo('undo')}>Undo</button><button type="button" aria-label="Redo last change" disabled={!history.future.length} onClick={() => undo('redo')}>Redo</button></div></div>
        <button className="builder-secondary" onClick={()=>{setPlaying(false);setFlight(true)}}>Watch a seed cross parcels</button>
        <button className="builder-secondary" onClick={enterSelected}>Open parcel {selectedParcel.join(', ')} ↗</button>
        {legacyLots.length>0 && <label>Saved parcels outside the neighborhood <select value="" onChange={event=>openStudio(event.target.value.split(':').map(Number))}><option value="" disabled>Open saved parcel</option>{legacyLots.map(id=><option key={id}>{id}</option>)}</select></label>}
        <div className="builder-hotbar" role="group" aria-label="Quick slots">
          {[...Object.entries(BUILD_KIT), ...Object.entries(SEEDS)].map(([value, item], index) => <button key={value} type="button" title={`${index + 1} · ${item.name}`} aria-label={`${index + 1}: ${item.name}`} aria-pressed={(index < 4 ? mode === 'build' && buildKind === value : mode === 'plant' && seedKind === value)} onClick={() => { chooseMode(index < 4 ? 'build' : 'plant'); index < 4 ? setBuildKind(value) : setSeedKind(value) }}><kbd>{index + 1}</kbd><KitIcon kind={value} /><span>{item.name}</span></button>)}
        </div>
        {(mode === 'build' || mode === 'move') && <div className="builder-plant-guide"><strong>Neighborhood · Free building</strong><span>Footprints can overlap buildings, roots and tracks. Hills and shorelines stay open.</span><small aria-live="polite">{invalid}</small></div>}
        {mode === 'plant' && <div className="builder-plant-guide"><strong>Neighborhood · Free planting</strong><span>{seedKind === 'ivy' ? 'Click a spot on a wall to root the ivy there, or plant it on the ground to trail.' : 'Overlap plants, buildings, paths, or water. Placement limits are off.'}</span><small aria-live="polite">{hover ? invalid || `Ready · Click to plant ${SEEDS[seedKind].name.toLowerCase()}` : 'Click to plant · Undo to remove your last placement'}</small></div>}
        {mode === 'build' && buildKind === 'room' && <label className="after-select-label">House style<select value={houseStyle} onChange={event => setHouseStyle(event.target.value)}>
          <option value="">Basic room</option>{housingDesigns.map(design => <option key={design.name}>{design.name}</option>)}
        </select></label>}
        <div className="builder-dock-caption"><span>{mode === 'build' ? `${BUILD_KIT[buildKind].name} · Choose level ground` : mode === 'plant' ? `${SEEDS[seedKind].name} · Click to plant` : mode === 'explore' ? 'Arrow keys or drag to explore' : 'Click a structure or planting to edit'}</span>{mode === 'build' && <button type="button" onClick={() => setTurned(v => !v)}>Rotate · R · {turned ? '90°' : '0°'}</button>}<button type="button" onClick={() => navigate(0, 0, true)}>Starting parcel</button></div>
        {notice && <div className="builder-dock-notice" role="status">{notice}</div>}
      </details>
      {(mode === 'select' || mode === 'move') && (selectedBuilding || selectedPlant) && <aside className="builder-object-panel" aria-label="Selected object settings">
        <div className="builder-panel-heading"><h2>{mode === 'build' ? 'Building kit' : mode === 'plant' ? 'Planting kit' : mode === 'explore' ? 'Explore the neighborhood' : 'Edit selection'}</h2></div>
        {(mode === 'select' || mode === 'move') && (selectedBuilding ? <div className="builder-inspector"><div className="builder-selection-title"><KitIcon kind={selectedBuilding.kind} /><div><span>YOUR STRUCTURE</span><h3>{BUILD_KIT[selectedBuilding.kind].name}</h3><p>Placed in year {selectedBuilding.createdAt}</p>{condition && <p>{condition}</p>}</div></div>{selectedBuilding.type === 'apartment' && <><button className="builder-secondary" onClick={openBuildings}>Inspect building grammar</button><div className="builder-storeys"><span>Storeys</span><div><button type="button" aria-label="Remove a storey" disabled={selectedBuilding.floors <= 1 || stream.pending} onClick={() => updateBuilding({ floors: selectedBuilding.floors - 1 })}>−</button><strong>{selectedBuilding.floors}</strong><button type="button" aria-label="Add a storey" disabled={stream.pending || selectedBuilding.floors >= MAX_ROOM_FLOORS} onClick={() => updateBuilding({ floors: selectedBuilding.floors + 1 })}>+</button></div></div><label className="after-select-label">Roof shape<select value={selectedBuilding.roofForm} onChange={(e) => updateBuilding({ roofForm: e.target.value })}>{Object.entries(ROOF_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></>}{selectedBuilding.type !== 'greenhouse' && <label className="after-select-label">Material<select value={selectedBuilding.material} onChange={(e) => updateBuilding({ material: e.target.value })}><option value="brick">Warm brick & plaster</option><option value="concrete">Pale concrete</option></select></label>}<p className="builder-kit-hint">{selectedBuilding.type === 'apartment' ? 'Each storey adds windows and casts more shade. Ferns enjoy the sheltered ground; ivy can climb the walls.' : BUILD_KIT[selectedBuilding.kind].hint}</p><div className="builder-edit-actions"><button className="builder-secondary" type="button" onClick={() => { setMode(mode === 'move' ? 'select' : 'move'); setHover(null) }}>{mode === 'move' ? 'Cancel move' : 'Move structure'}</button><button className="builder-remove" type="button" onClick={removeSelected}>Remove</button></div><button className="builder-primary" type="button" onClick={() => { chooseMode('plant'); setSeedKind('ivy') }}>Plant something here ↗</button></div> : selectedPlant ? <div className="builder-inspector"><div className="builder-selection-title"><KitIcon kind={selectedPlant.kind} /><div><span>YOUR SEED</span><h3>{SEEDS[selectedPlant.kind].name}</h3><p>{selectedPlant.initialAge ? 'Established planting' : `Planted in year ${selectedPlant.plantedAt}`}</p></div></div><p className="builder-kit-hint">{SEEDS[selectedPlant.kind].hint}</p><button className="builder-remove" type="button" onClick={removeSelected}>Remove seed and its growth</button></div> : <div className="builder-empty-selection"><span>↖</span><p>Choose a building to add storeys, change its roof, or move it. Choose a seed marker to inspect your planting.</p><button className="builder-primary" type="button" onClick={() => chooseMode('build')}>Add a building piece</button></div>)}
      </aside>}
  </main>
}
