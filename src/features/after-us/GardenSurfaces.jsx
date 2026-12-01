import { gardenMesh,berrySeed,berryMesh } from './gardenMesh.js'
import { memo, useEffect, useMemo } from 'react'
import { BufferGeometry, DoubleSide, BufferAttribute } from 'three'
import { weatheredSurface } from './siteMaterial.js'
import { remnantSites } from './parcelRemnants.js'

import { leafBreeze } from './WorldBreeze.jsx'

function gardenFinish(shader) {
  weatheredSurface(shader)
  leafBreeze(shader)
}

function fromAttributes(attributes){
  const mesh=new BufferGeometry()
  for(const [key,array] of Object.entries(attributes))mesh.setAttribute(key,new BufferAttribute(array,key==='flex'?1:3))
  return mesh
}

export const GardenSurfaces=memo(function GardenSurfaces({model,water,visit,detailed,year=0,prepared}){
  const batch=!detailed && prepared?.water===water && prepared.year===year ? prepared : null
  const geometry=useMemo(()=>batch ? fromAttributes(batch.attributes) : gardenMesh(model,water,visit,detailed),[model,water,visit,detailed,batch])
  const scrub=useMemo(()=>batch?.scrub && fromAttributes(batch.scrub),[batch])
  useEffect(()=>()=>scrub?.dispose(),[scrub])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  const bushes=useMemo(()=>[...remnantSites(model,water).filter(s=>s.kind==='scrub'),...(visit?.shrubs ?? [])],[model,water,visit])
  return <><mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors onBeforeCompile={gardenFinish} side={DoubleSide} roughness={.96}/></mesh>
    {scrub && <mesh geometry={scrub} castShadow receiveShadow><meshStandardMaterial side={DoubleSide} onBeforeCompile={leafBreeze} vertexColors roughness={.88}/></mesh>}
    {!batch && bushes.map(s=><BerryPlant key={s.x+','+s.z} site={s} age={8+year} detailed={detailed}/>)}</>
})

export const BerryPlant=memo(function BerryPlant({site,age,detailed=true}) {
  const season=Math.max(0,Math.floor(age))
  const seed=berrySeed(site)
  const geometry=useMemo(()=>berryMesh(seed,season,detailed),[seed,season,detailed])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  return <mesh position={[site.x,site.y,site.z]} geometry={geometry} castShadow receiveShadow><meshStandardMaterial side={DoubleSide} onBeforeCompile={leafBreeze} vertexColors roughness={.88}/></mesh>
})
