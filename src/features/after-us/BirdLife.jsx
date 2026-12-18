import { nearestX } from './districtBounds.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { Color, Object3D } from 'three'
import { seedNumber } from './worldModel.js'
import { readDayClock } from './dayNight.js'
import { birdFlightPath, birdTargetLabel, createBirdHabitat, createBirdSimulation, MAX_BIRDS, stepBirds } from './birdModel.js'

const screenPosition = (_object, _camera, size) => [size.width / 2, size.height / 2]
const BIRD_COLORS = ['#b68a63', '#81968b', '#ba886f', '#9c9772', '#858ea1', '#b29879']
const birdName = bird => `Bird ${String(bird.id + 1).padStart(2, '0')}`

function BirdPortrait({ id }) {
  return <svg viewBox="0 0 64 48" aria-hidden="true"><path d="M9 30 2 20l17 4" fill="#665f52" /><ellipse cx="29" cy="28" rx="19" ry="12" fill={BIRD_COLORS[id % BIRD_COLORS.length]} /><path d="M16 26q13-9 22 1l-15 8Z" fill="#665f52" /><circle cx="45" cy="17" r="10" fill="#554b43" /><path d="m54 16 9 4-10 2Z" fill="#d8b77e" /><circle cx="48" cy="15" r="1.8" fill="#f9f4e6" /><path d="M27 39v5m9-6v6" stroke="#745536" strokeWidth="2" /></svg>
}

export function BirdLife({ onSeedDrop, tiles, config, focus, dayClock, mode, onRemoveHabitat, habitatEditingDisabled, followRef, observationRef, onObserve, onUndo, canUndo, debugEnabled = false, onCloseObserver, parcelView = false, historical = false }) {
  const habitat = useMemo(() => createBirdHabitat(tiles, config), [tiles, config])
  const sim = useMemo(() => createBirdSimulation(seedNumber(config.seed)), [config.seed])
  const seeds=useRef()
  const hit = useRef(), body = useRef(), head = useRef(), wings = useRef(), beaks = useRef(), tails = useRef()
  const dummy = useMemo(() => new Object3D(), [])
  const selection = useRef(null), reportAt = useRef(0), rosterAt = useRef(0)
  const [report, setReport] = useState(null)
  const [roster, setRoster] = useState([])
  const open = debugEnabled && !historical
  const [following, setFollowing] = useState(false)
  const [paused, setPaused] = useState(false)
  useEffect(() => { observationRef.current = open; return () => { observationRef.current = false } }, [open, observationRef])
  const stopFollowing = () => { followRef.current = null; setFollowing(false) }
  const close = () => { stopFollowing(); onCloseObserver?.(); selection.current = null; setReport(null); setPaused(false) }
  const observe = bird => {
    if (!bird) return
    onObserve?.(); selection.current = bird.id; setReport({ ...bird })
    if (!parcelView) { setFollowing(true); followRef.current = { bird, stop: stopFollowing } }
  }
  useEffect(() => {
    if (!open) { stopFollowing(); selection.current = null; setReport(null); setPaused(false) }
  }, [open])
  useEffect(() => { selection.current = null; reportAt.current = 0; rosterAt.current = 0; setReport(null); setPaused(false); stopFollowing() }, [sim])
  useEffect(() => {
    if (!open) return
    const escape = event => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open])
  const colors = useMemo(() => BIRD_COLORS.map(color => new Color(color)), [])
  useFrame(({ clock }, delta) => {
    if (historical) return
    sim.onSeedDrop = onSeedDrop
    if (!paused) stepBirds(sim, habitat, delta, readDayClock(dayClock.current, performance.now()), focus)
    const put = (ref, index, bird, offset, scale, roll = 0) => {
      const c = Math.cos(bird.heading), s = Math.sin(bird.heading)
      const size = parcelView ? 1.35 : 1
      const pitch = bird.state === 'flying' ? bird.pitch || 0 : 0
      const up = offset[1] * Math.cos(pitch) + offset[2] * Math.sin(pitch)
      const forward = offset[2] * Math.cos(pitch) - offset[1] * Math.sin(pitch)
      dummy.position.set(bird.x + (offset[0] * c + forward * s) * size, bird.y + up * size, bird.z + (-offset[0] * s + forward * c) * size)
      dummy.rotation.set(-pitch, bird.heading, roll, 'YXZ'); dummy.scale.set(...scale).multiplyScalar(size); dummy.updateMatrix(); ref.current.setMatrixAt(index, dummy.matrix)
    }
    let seedCount=0
    sim.birds.forEach((bird, i) => {
      const flying = bird.state === 'flying', peck = bird.state === 'foraging' ? Math.max(0, Math.sin(sim.elapsed * 7 + bird.id)) * .09 : 0
      put(hit, i, bird, [0, 0, 0], [.4, .4, .4])
      put(body, i, bird, [0, 0, 0], [.14, .12, .23])
      body.current.setColorAt(i, colors[bird.id % colors.length])
      put(head, i, bird, [0, .12 - peck, .17], [.1, .1, .1])
      put(beaks, i, bird, [0, .1 - peck, .28], [.045, .035, .09])
      if(bird.carriedFrom)put(seeds,seedCount++,bird,[0,.1-peck,.30],[.055,.046,.05])
      put(tails, i, bird, [0, .025, -.27], [.085, .035, .15])
      const beat = sim.elapsed * (21 + (bird.id % 5)) + bird.id
      const effort = bird.phase === 'cross' ? Math.max(0, Math.sin(sim.elapsed * 2.6 + bird.id)) : 1
      const toPerch = flying && bird.target.kind === 'roof' ? Math.hypot(bird.x - bird.target.x, bird.y - bird.target.y, bird.z - bird.target.z) : Infinity
      const spread = flying ? Math.min(1, (bird.flightDistance || 0) / .4, toPerch / .5) : 0
      const braking = Math.max(0, 1 - toPerch / 1.4)
      const flap = spread * (.08 + braking * .45 + Math.sin(beat) * .62 * effort * (1 - braking))
      for (const side of [-1, 1]) {
        put(wings, i * 2 + (side === 1 ? 1 : 0), bird, [side * (.115 + .135 * spread), .025 * (1 - spread) + Math.sin(flap) * .15, -.035], [.04 + .21 * spread, .09 - .055 * spread, .19 - .05 * spread], side * flap)
      }
    })
    for(const f of sim.falling){
      const t=f.time/f.duration, end=f.visit.landing
      dummy.position.set(f.start.x+(end.x-f.start.x)*t,f.start.y+(end.y+.05-f.start.y)*t*t,f.start.z+(end.z-f.start.z)*t)
      if(config.neighborhoodRemnants)dummy.position.x=nearestX(dummy.position.x,focus.x)
      dummy.scale.set(.055,.046,.05);dummy.updateMatrix()
      seeds.current.setMatrixAt(seedCount++,dummy.matrix)
    }
    seeds.current.count=seedCount;seeds.current.instanceMatrix.needsUpdate=true
    for (const ref of [hit, body, head, beaks, tails, wings]) { ref.current.count = sim.birds.length * (ref === wings ? 2 : 1); ref.current.instanceMatrix.needsUpdate = true }
    // Raycasting must use the flock's current bounds after it crosses a parcel.
    hit.current.boundingSphere = null
    body.current.boundingSphere = null
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true
    if (open && clock.elapsedTime >= rosterAt.current) {
      rosterAt.current = clock.elapsedTime + .4
      setRoster(sim.birds.map(bird => ({ id: bird.id, state: bird.state, energy: bird.energy, target: bird.target?.kind })))
    }
    if (open && clock.elapsedTime >= reportAt.current) {
      reportAt.current = clock.elapsedTime + .1
      let bird = sim.birds.find(b => b.id === selection.current)
      if (parcelView && !bird) {
        const hasHabitatTarget = b => b.target && b.target.kind !== 'exit' && b.state !== 'searching'
        bird = sim.birds.find(b => b.state === 'flying' && hasHabitatTarget(b))
          ?? sim.birds.find(hasHabitatTarget) ?? sim.birds[0]
        selection.current = bird?.id ?? null
        if (!bird) setReport(null)
      }
      if (bird) setReport({ ...bird })
      else if (selection.current !== null) {
        stopFollowing()
        selection.current = null
        setReport(previous => previous ? { ...previous, state: 'departed', reason: 'Left the visible habitat to find another place' } : null)
      }
    }
  })
  const inspect = (event) => {
    if (historical || mode !== 'explore' && mode !== 'select') return
    event.stopPropagation()
    const bird = sim.birds[event.instanceId]
    observe(bird)
  }
  const path = open ? birdFlightPath(report) : []
  const target = open && report?.state !== 'departed' && report?.state !== 'searching' && report?.target
  const placed = spots => spots.filter(spot => spot.source && !/^starter(?:-plant)?\//.test(spot.source.id)).length
  const destination = target && birdTargetLabel(target, false)
  return <group visible={!historical}>
    <instancedMesh ref={seeds} args={[null,null,MAX_BIRDS+1]} frustumCulled={false} raycast={()=>null}><sphereGeometry args={[1,8,6]}/><meshStandardMaterial color="#ad6533"/></instancedMesh>
    <instancedMesh ref={hit} args={[null, null, MAX_BIRDS]} frustumCulled={false} onClick={inspect}><sphereGeometry args={[1, 6, 4]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></instancedMesh>
    <instancedMesh ref={body} args={[null, null, MAX_BIRDS]} frustumCulled={false} onClick={inspect} castShadow><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffffff" roughness={1} /></instancedMesh>
    <instancedMesh ref={head} args={[null, null, MAX_BIRDS]} frustumCulled={false} raycast={() => null}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#554b43" roughness={1} /></instancedMesh>
    <instancedMesh ref={beaks} args={[null, null, MAX_BIRDS]} frustumCulled={false} raycast={() => null}><sphereGeometry args={[1, 4, 3]} /><meshStandardMaterial color="#d8b77e" /></instancedMesh>
    <instancedMesh ref={tails} args={[null, null, MAX_BIRDS]} frustumCulled={false} raycast={() => null}><boxGeometry /><meshStandardMaterial color="#494942" /></instancedMesh>
    <instancedMesh ref={wings} args={[null, null, MAX_BIRDS * 2]} frustumCulled={false} raycast={() => null}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color="#665f52" roughness={1} /></instancedMesh>
    {path.length > 1 && <Line points={path} color="#bd752f" lineWidth={2} dashed dashSize={.35} gapSize={.18} depthTest={false} raycast={() => null} />}
    {open && report && report.state !== 'departed' && <mesh position={[report.x, report.y + .3, report.z]} raycast={() => null} renderOrder={20}><sphereGeometry args={[.1, 10, 6]} /><meshBasicMaterial color="#bd752f" depthTest={false} /></mesh>}
    {target && <group position={[target.x, target.y + .05, target.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} renderOrder={20}><ringGeometry args={[.35, .43, 32]} /><meshBasicMaterial color="#bd752f" depthTest={false} /></mesh>
      <Html position={[0, .55, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}><span className="bird-target-label">{destination}</span></Html>
    </group>}
    {open && parcelView && <Html fullscreen calculatePosition={screenPosition} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
      <aside className="parcel-bird-notes" aria-label="Parcel birdwatching">
        <header><strong>Birdwatching · {roster.length}</strong><button aria-label="Close birdwatching" onClick={close}>×</button></header>
        <p>Your additions · {placed(habitat.food)} feeding spots · {placed(habitat.perches)} perches<br />
          Existing habitat · {habitat.food.length - placed(habitat.food)} feeding spots · {habitat.perches.length - placed(habitat.perches)} perches</p>
        {!habitat.food.length && <p>{tiles.some(({ model }) => model.plantedSeeds?.some(p => p.kind === 'meadow')) ? 'The meadow has no feeding spots yet. Let it grow on dry ground.' : 'Plant a wild meadow and let it grow for food.'}</p>}
        {!habitat.perches.length && <p>Build a room or grow a birch for a perch.</p>}
        {habitat.capacity > 0 && !roster.length && <p>Habitat is ready. Watch for an arrival.</p>}
        {roster.length > 0 && <div className="parcel-bird-roster" aria-label="Choose a bird">{roster.map(bird =>
          <button key={bird.id} aria-pressed={report?.id === bird.id} onClick={() => observe(sim.birds.find(b => b.id === bird.id))}>{birdName(bird)}</button>
        )}</div>}
        {report && <p className="parcel-bird-decision"><strong>{birdName(report)}{destination && ` · ${destination}`}</strong>
          <small>{report.state} · {target && report.decision?.targetId === target.id ? report.decision.reason : report.reason}</small></p>}
        {roster.length > 0 && <button aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume birds' : 'Pause birds'}</button>}
      </aside></Html>}
    {open && !parcelView && <Html fullscreen calculatePosition={screenPosition} style={{ pointerEvents: 'none' }} zIndexRange={[30, 0]}><aside className="bird-observation-panel" aria-label="Bird observation panel" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onWheel={event => event.stopPropagation()}>
      <header className="bird-panel-header"><div><small>AFTER US / FIELD NOTES</small><h2>Birdwatching <span>{roster.length}</span></h2></div><button type="button" onClick={close} aria-label="Back to world tools">×</button></header>
      <p className="bird-panel-intro">Choose a bird to bring it into view and follow its journey.</p>
      <div className="bird-roster" aria-label="Choose a bird">{roster.map(bird => <button key={bird.id} type="button" className="bird-card" aria-label={`Observe ${birdName(bird)}`} aria-pressed={report?.id === bird.id} onClick={() => observe(sim.birds.find(b => b.id === bird.id))}>
        <BirdPortrait id={bird.id} /><span><strong>{birdName(bird)}</strong><small>{bird.state} · {bird.target ?? 'searching'}</small><small>Energy {Math.round(bird.energy * 100)}%</small></span>
      </button>)}</div>
      {!roster.length && <p className="bird-panel-intro">No birds here yet. Mature meadows provide food; trees and intact roofs provide resting spots.</p>}
      <div className="bird-observer-actions"><button className="bird-pause" type="button" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume birds' : 'Pause birds to inspect'}</button><button className="bird-pause" type="button" disabled={!canUndo} onClick={onUndo}>Undo last edit</button></div>
      {report ? <section className="bird-inspector" aria-label="Bird decision inspector">
      <h2>{birdName(report)}</h2>
      <p className="bird-state">{report.state}{report.state === 'flying' ? ` · ${report.phase}` : ''} · Energy {Math.round(report.energy * 100)}%</p>
      <p className="bird-follow-status" role="status">{following ? `Following ${birdName(report)} · drag the canvas to take control` : report.state === 'departed' ? 'This bird has left. Choose another card.' : 'Camera is free · selection is retained'}</p>
      {report.state !== 'departed' && <button className="bird-pause" type="button" onClick={() => following ? stopFollowing() : observe(sim.birds.find(b => b.id === report.id))}>{following ? 'Stop following' : 'Follow this bird'}</button>}
      <dl><dt>Current activity</dt><dd>{report.reason}</dd><dt>Target</dt><dd>{report.state === 'departed' ? 'Left this habitat' : birdTargetLabel(report.target)}{target && <small>Position {target.x.toFixed(1)}, {target.y.toFixed(1)}, {target.z.toFixed(1)}</small>}</dd>
        {report.decision?.toParcel && report.decision.fromParcel !== report.decision.toParcel && <><dt>Parcel trip</dt><dd>{report.decision.fromParcel} → {report.decision.toParcel}</dd></>}
        {report.decision && <><dt>Why this target?</dt><dd>{report.decision.reason}{report.decision.available > 0 && <small>{report.decision.exploring ? 'Enough energy to visit a neighboring parcel.' : 'Nearest available spot.'} {report.decision.available} of {report.decision.total} suitable spots free · {report.decision.distance.toFixed(1)} world units at choice.</small>}</dd><dt>Triggered by</dt><dd>{report.decision.trigger}</dd></>}
      </dl>
      <p className="bird-route-key">Amber dot: selected bird · ring: target.<br />Dashed line: its actual remaining flight path.{report.route && <><br />{report.route.style} · {Math.abs(report.route.bend) < .1 ? 'straight approach' : report.route.bend > 0 ? 'left bend' : 'right bend'}{report.route.clearance !== null && ` · clearance height ${report.route.clearance.toFixed(1)}`}</>}</p>
      {target?.source && onRemoveHabitat && <><button className="bird-remove-habitat" type="button" disabled={habitatEditingDisabled} onClick={() => { onRemoveHabitat(target.source); setPaused(false) }}>Remove target {target.source.type}</button><small>{habitatEditingDisabled ? 'Return to the current year and wait for the parcel to load to edit.' : target.source.type === 'building' ? 'Removes the whole building and attached ivy. Undo restores them; birds resume.' : 'Removes the whole planting and its habitat spots. Undo restores it; birds resume.'}</small></>}
      {report.history?.length > 0 && <details className="bird-decisions" open><summary>Recent decisions</summary><ol>{[...report.history].reverse().map((decision, i) => <li key={`${decision.at}-${i}`}><strong>{decision.at.toFixed(1)}s · {decision.target}</strong><span>{decision.trigger}</span><small>{decision.reason}</small></li>)}</ol></details>}
    </section> : <p className="bird-panel-intro">Cards keep the same number throughout this visit. Nothing is selected automatically.</p>}
    </aside></Html>}
  </group>
}
