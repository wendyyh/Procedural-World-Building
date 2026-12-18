import { useMemo, useRef, useState } from 'react'
import { Html, Line } from '@react-three/drei'
import { AfterUsScene } from './AfterUsScene.jsx'
import { useGardenClock } from './WallGarden.jsx'
import { createDayClock } from './dayNight.js'
import { flightPoint, gardenNote, planGardenVisit } from './wallGardenModel.js'
import { advanceWorld, createDistrict, DEFAULT_WORLD } from './worldModel.js'
import './perch-study.css'

const examples = ['courtyard-8', 'after-us-city', 'wetland-9', 'river-walk']
const gardenNames = ['Courtyard garden', 'City garden', 'Wetland garden', 'Riverside garden']
const conditions = ['Wall available', 'Wall excluded']
const focus = { x: 0, z: -3 }
const view = { angle: -2.53, zoom: 2.05 }
const studyYear = 5

function outcome(visit) {
  if (!visit.landing) return 'No seed delivered'
  if (visit.sprout == null) return 'No germination'
  return 'First leaves in year ' + visit.sprout
}

function FlightTrace({ visit, previous = false, time = studyYear }) {
  const flight = useMemo(() => visit.path?.map(p => [p.x, p.y + 0.08, p.z]), [visit])
  if (!flight) return null
  const { landing, perch, source } = visit
  const ink = previous ? '#345a68' : '#874222'
  const flying = !previous && time >= .15 && time < 1.04
  const bird = flying && flightPoint(visit.path, Math.min(1, Math.max(0, (time - .45) / .55)))
  return <group>
    {bird && <Html position={[bird.x, bird.y + 1.5, bird.z]} center zIndexRange={[2, 1]} style={{pointerEvents: 'none'}}>
      <span className="perch-map-label perch-map-source">{time < .45 ? 'Bird at berry shrub' : 'Bird carrying berry'}</span>
    </Html>}
    {!previous && !flying && (time < 1.04 || time >= 1.6) && <Html position={[source.x, source.y + 1.6, source.z]} center zIndexRange={[2, 1]} style={{ pointerEvents: 'none' }}>
      <span className="perch-map-label perch-map-source">Berry shrub</span>
    </Html>}
    {(previous || time >= 1) && <Line points={flight} color={ink} lineWidth={previous ? 2 : 3} dashed={previous} dashSize={0.35} gapSize={0.22} />}
    {(previous || time >= 1.22) && <>
      <Line points={[[perch.x, perch.y, perch.z], [landing.x, landing.y + 0.08, landing.z]]}
        color={ink} lineWidth={previous ? 1.5 : 2} dashed dashSize={0.14} gapSize={0.12} />
      <mesh position={[landing.x, landing.y + 0.09, landing.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={previous ? [0.58, 0.72, 4] : [0.42, 0.57, 40]} /><meshBasicMaterial color={ink} depthTest={false} />
      </mesh>
    </>}
    {!previous && time >= 1.04 && time < 1.6 && <Html position={[perch.x, perch.y + 1.6, perch.z]} center zIndexRange={[2, 1]} style={{pointerEvents:'none'}}><span className="perch-map-label perch-map-source">{perch.name}</span></Html>}
    {!previous && time >= 1.6 && <Html position={[landing.x, landing.y + 0.08, landing.z]} center zIndexRange={[2, 1]} style={{ pointerEvents: 'none' }}>
      <span className="perch-map-label perch-map-landing">{visit.sprout != null && time >= visit.sprout
        ? 'First leaves · year ' + visit.sprout : 'Seed on ' + landing.surface}</span>
    </Html>}
  </group>
}

export function PerchStudy() {
  const initialSeed = new URLSearchParams(location.search).get('seed')?.trim().slice(0, 100) || examples[0]
  const [seed, setSeed] = useState(initialSeed)
  const [condition, setCondition] = useState(0)
  const [animateArrival] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [year, setYear] = useState(animateArrival ? 0 : studyYear)
  const [compared, setCompared] = useState(false)
  const [trace, setTrace] = useState(true)
  const clock = useGardenClock(year, setYear, animateArrival)
  const dayClock = useRef(createDayClock(15))
  const config = useMemo(() => ({ ...DEFAULT_WORLD, seed, wallGarden: true, playerBuilt: true, season: 'summer' }), [seed])
  const model = useMemo(() => createDistrict(seed, 0, 0, config), [seed, config])
  const visits = useMemo(() => [planGardenVisit(model, config), planGardenVisit(model, config, { wallPerches: false })], [model, config])
  const visit = visits[condition]
  const previous = visits[1 - condition]
  const sharedFlight = Boolean(visit.path && previous.path && ['x', 'y', 'z'].every(axis =>
      visit.source[axis] === previous.source[axis] && visit.perch[axis] === previous.perch[axis] &&
      visit.landing[axis] === previous.landing[axis]))
  const shownYear = Math.floor(clock.time)
  const tiles = useMemo(() => [{ model, snapshot: advanceWorld(model, config, shownYear) }], [model, config, shownYear])
  const seeds = examples.includes(initialSeed) ? examples : [initialSeed, ...examples]

  function finish() {
    clock.stop()
    setYear(studyYear)
  }

  return <main className="perch-study">
    <header className="perch-heading">
      <div><p className="perch-kicker">Garden wall field study</p><h1>Where does the berry land?</h1></div>
      <a href="#parcel">Build a parcel ↗</a>
    </header>
    <div className="perch-spread">
      <figure className="perch-figure">
        <div className="perch-scene" aria-label="Garden reconstruction with the selected perch condition">
          <AfterUsScene tiles={tiles} config={config} overlay="natural" focus={focus} comparisonView={view}
            dayClock={dayClock} gardenVisit={visit} gardenTime={clock.time}>
            {trace && compared && !sharedFlight && <FlightTrace visit={previous} previous />}
            {trace && <FlightTrace visit={visit} time={clock.time} />}
          </AfterUsScene>
          <div className="perch-scene-tag">{conditions[condition]}<span>Year {shownYear}</span></div>
        </div>
        <figcaption><div className="perch-caption"><span className="perch-kicker">Field observation · Fixed view</span><p>{clock.time < 1 || !visit.landing ? gardenNote(clock.time, visit) : clock.time < 1.22 ? 'The bird rests on ' + visit.perch.name + ' and releases the berry.' : 'From ' + visit.perch.name + ' to ' + visit.landing.surface + '. ' + (clock.time < studyYear ? 'Watch what takes root.' : visit.reason || outcome(visit) + '.')}</p></div>
          <button type="button" disabled={!visit.path && !clock.running} onClick={() => {
            if (clock.running) finish()
            else { setYear(0); clock.start() }
          }}>{clock.running ? 'See both outcomes' : 'Replay flight'}</button>
        </figcaption>
        {trace && compared && <div className="perch-key" role="status">
          {sharedFlight ? <span><i className="current" /> Both conditions · one flight path</span> :
            [visit, previous].map((run, index) => <span key={index}>
              {run.path && <i className={index ? 'previous' : 'current'} />}
              {index ? 'Previous' : 'Current'} · {conditions[index ? 1 - condition : condition]} · {run.perch?.name ?? 'no flight'}
            </span>)}
        </div>}
      </figure>
      <aside className="perch-notes" aria-label="Perch experiment">
        <label className="perch-seed">Study garden
          <select value={seed} onChange={event => { finish(); setCompared(false); setSeed(event.target.value) }}>
            {seeds.map(value => <option key={value} value={value}>{gardenNames[examples.indexOf(value)] ?? value}</option>)}
          </select>
        </label>
        <fieldset className="perch-conditions"><legend>Can the bird perch on the wall?</legend>
          <p>Keep the same shrub and ground. Let the bird rest on the wall, then exclude that perch and follow the berry again.</p>
          <div>{conditions.map((label, index) => <button key={label} type="button" aria-pressed={condition === index}
            onClick={() => {
              if (condition === index) return
              finish()
              setCompared(true)
              setCondition(index)
            }}>{label}</button>)}</div>
        </fieldset>
        <label className="perch-trace"><input type="checkbox" checked={trace} onChange={event => setTrace(event.target.checked)} /> Trace the flight and seed landing</label>
        {!clock.running && <section className="perch-results" aria-label="Year 5 comparison"><h2>Year 5 comparison</h2>
          <table><thead><tr><th scope="col">Wall access</th><th scope="col">Perch → landing</th><th scope="col">Seed outcome</th></tr></thead>
            <tbody>{visits.map((v, i) => <tr key={conditions[i]} data-selected={condition === i}><th scope="row">{i === 0 ? 'Available' : 'Excluded'}</th>
              <td>{v.perch ? <>{v.perch.name}<br /><small>→ {v.landing.surface}</small></> : 'No perch selected'}</td><td>{outcome(v)}</td></tr>)}</tbody>
          </table>
          {sharedFlight && <p className="perch-same">The bird uses the same perch in both runs. The berry reaches the same spot.</p>}
        </section>}
        <details className="perch-method"><summary>Method and sources</summary>
          <p>World seed <code>{seed}</code>. Each run uses the same ground, fruit, and random draws. Shrub fruit value and flight distance rank possible trips. The landing surface, water, soil, moisture and light determine whether the seed sprouts.</p>
          <p>In a Costa Rican pasture, Holl found more seeds beneath branch perches, while seedling counts were similar across treatments. Here a bird can deliver one berry to a place where it cannot grow. Flight scores and germination thresholds are design assumptions. <a href="https://doi.org/10.1046/j.1526-100X.1998.00638.x" target="_blank" rel="noreferrer">Holl, 1998 ↗</a></p>
          <p><i>Cloud Gardens</i> pairs planted seeds with discarded objects in a miniature landscape. Here the same wall can deliver a berry to bare soil or catch it on masonry. The paired runs let you inspect that difference. <a href="https://store.steampowered.com/app/1372320/Cloud_Gardens/" target="_blank" rel="noreferrer">Noio, 2021 ↗</a></p>
        </details>
      </aside>
    </div>
  </main>
}
