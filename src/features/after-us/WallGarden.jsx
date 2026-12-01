import { BerryPlant } from './GardenSurfaces.jsx'
import { useEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { clamp } from './worldModel.js'

import { flightPoint } from './wallGardenModel.js'
export function useGardenClock(year, onFinish, autoplay = false) {
  const [time, setTime] = useState(null)
  const [running, setRunning] = useState(autoplay)
  const finish = useRef(onFinish)
  finish.current = onFinish
  useEffect(() => {
    if (!running) return
    let elapsed = year
    let previous = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      elapsed += Math.min(now - previous, 250) / (elapsed < 1.8 ? 3800 : 1300)
      previous = now
      if (elapsed >= year + 5) {
        clearInterval(timer)
        finish.current(year + 5)
        setTime(null)
        setRunning(false)
      } else setTime(elapsed)
    }, 80)
    return () => clearInterval(timer)
  }, [running, year])
  function stop() {
    setRunning(false)
    setTime(null)
  }
  return { time: time ?? year, running, start: () => setRunning(true), stop }
}

function Oval({ at, size, color }) {
  return <mesh position={at} scale={size} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={color} /></mesh>
}

export function WallGarden({ year, label, visit }) {
  const {camera,controls} = useThree()
  const overview=useRef(null)
  function inspectGrowth(){
    if(!controls || !landing) return
    if(overview.current){
      camera.position.copy(overview.current.position)
      controls.target.copy(overview.current.target)
      camera.zoom=overview.current.zoom
      overview.current=null
    }else{
      overview.current={position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom}
      const dx=landing.x-visit.perch.x,dz=landing.z-visit.perch.z,r=Math.hypot(dx,dz)||1
      controls.target.set(landing.x,landing.y+.7,landing.z)
      camera.position.set(landing.x+24*dx/r,landing.y+16,landing.z+24*dz/r)
      camera.zoom=controls.maxZoom
    }
    camera.updateProjectionMatrix()
    controls.update()
  }
  const { source, landing, sprout, path, heading } = visit
  const flight = clamp((year - .45) / .55), leave = clamp((year - 1.26) / .5)
  const drop = clamp((year - 1.04) / .18)
  const pos = path && flightPoint(path,flight)
  const bx = pos && pos.x + leave*4*Math.cos(heading)
  const bz = pos && pos.z + leave*4*Math.sin(heading)
  const by = pos && pos.y + leave*3
  const growth = sprout != null && year >= sprout ? .32 + clamp((year - sprout) / 7) * .85 : 0
  return <group>
    {source && year >= .15 && year < 1.76 && <group position={[bx,by,bz]} rotation={[0,-heading,0]}>
      <Oval at={[0,0,0]} size={[.36,.24,.22]} color="#665147"/><Oval at={[.24,.19,.04]} size={[.18,.18,.16]} color="#413a37"/>
      <Oval at={[.42,.17,.06]} size={[.13,.055,.06]} color="#cf9854"/><Oval at={[-.33,.02,0]} size={[.25,.07,.11]} color="#453c36"/>
      {[-1,1].map(side=><group key={side} rotation={[side*Math.sin(year*100)*.65,0,0]}><Oval at={[-.08,.03,side*.2]} size={[.24,.085,.18]} color="#856c58"/></group>)}
    </group>}
    {landing && year >= .45 && !growth && <Oval at={[(bx+.38*Math.cos(heading))*(1-drop)+landing.x*drop,(by+.12)*(1-drop*drop)+(landing.y+.075)*drop*drop,(bz+.38*Math.sin(heading))*(1-drop)+landing.z*drop]} size={[.1,.075,.09]} color="#ad6533"/>}
    {growth > 0 && <BerryPlant site={landing} age={year-sprout}/>}
    {landing && label && year >= 1.22 && <Html position={[landing.x,landing.y+(growth ? .5+1.6*(1-Math.exp(-(year-sprout)/7)) : .3),landing.z]} center style={{pointerEvents:controls?'auto':'none',whiteSpace:'nowrap',fontSize:11,background:'#fbf4de',color:'#454938',padding:'2px 7px',borderRadius:8}}><button type="button" title="Toggle close-up of this plant" onClick={inspectGrowth} style={{background:'none',border:0,padding:0,color:'inherit',font:'inherit',cursor:controls?'zoom-in':'default'}}>{!growth?'Berry seed':`${year-sprout>=5?'Berry shrub':'Berry seedling'} · age ${Math.floor(year)-sprout} yr`}</button></Html>}
  </group>
}
