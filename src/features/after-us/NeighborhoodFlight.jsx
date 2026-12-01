import { useMemo, useRef, useState } from 'react'
import { AfterUsScene } from './AfterUsScene.jsx'
import { createBirdHabitat, chooseBirdSite } from './birdModel.js'
import { watchDispersal } from './dispersal.js'
import { createDayClock } from './dayNight.js'
import { advanceWorld, clamp } from './worldModel.js'
import { flightPoint } from './wallGardenModel.js'
import { useGardenClock } from './WallGarden.jsx'

export function NeighborhoodFlight({ config, year, center, tiles, seam, onClose }) {
  const dayClock=useRef(createDayClock(14))
  const [end,setEnd]=useState(0)
  const clock=useGardenClock(end,setEnd,true)
  const visit=useMemo(()=>watchDispersal(createBirdHabitat(tiles,config),config,{x:center.x*24,z:center.z*24},chooseBirdSite,seam),[tiles,config,center,seam])
  const t=clock.time
  const displayYear=year+Math.floor(t)
  const visibleTiles=useMemo(()=>displayYear===year ? tiles : tiles.map(({model})=>({model,snapshot:advanceWorld(model,config,displayYear)})),[displayYear,year,tiles,config])
  const focus=visit ? flightPoint(visit.path,clamp((t-.45)/.55)) : {x:center.x*24,z:center.z*24}
  const status=!visit ? 'No fruiting shrub with a neighboring perch here.' : t<.45 ? 'Eating fruit' : t<1 ? 'Carrying a berry seed' : t<1.22 ? 'Dropping the seed' : t<1.6 ? 'Seed landed' : visit.reason || (t<visit.sprout ? 'Seed resting in the soil' : 'First leaves in year '+(year+visit.sprout))
  return <main className="after-world builder-world"><section className="after-stage builder-stage" aria-label="Neighborhood seed dispersal">
    <AfterUsScene tiles={visibleTiles} config={config} overlay="natural" dayClock={dayClock} focus={focus} comparisonView={{angle:-2.5,zoom:2.4}} dispersal={visit} gardenTime={t}/>
    <div className="builder-parcel-label"><span>{seam?'ACROSS THE NEIGHBORHOOD EDGE':'NEIGHBORHOOD'} · YEAR {year+Math.floor(t)}</span><strong role="status">{status}</strong>
    {visit && <small>Berry shrub {visit.source.parcel} → {visit.perch.kind} {visit.perch.parcel}</small>}</div>
    <div className="after-scene-toolbar"><button onClick={onClose}>Return to neighborhood</button>{visit && !clock.running && <button onClick={clock.start}>Watch five more years</button>}{visit && !clock.running && <button onClick={()=>{setEnd(0);clock.start()}}>Replay flight</button>}</div>
  </section></main>
}
