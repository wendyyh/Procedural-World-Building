import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DoubleSide, Object3D, Quaternion, Vector3 } from 'three'
import { treeSize, clamp, climbingGrowth, plantGrowth } from './worldModel.js'
import { structureSupport } from './buildingModel.js'
import { SEASONS, seasonName, seasonalFoliage } from './seasons.js'
import { foliageAsset, foliageColor } from './foliageGeometry.js'

import { canopyBreeze } from './WorldBreeze.jsx'

function useSnapshotAnimation(snapshot, animation, apply) {
  const previous = useRef(-1)
  useLayoutEffect(() => { apply(snapshot); previous.current = -1 }, [snapshot, apply])
  useFrame(() => {
    if (!animation || previous.current === animation.current.tick) return
    apply(animation.current.snapshot); previous.current = animation.current.tick
  })
}

function updateInstances(mesh, count, animation) {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
  if (!animation && count) {
    mesh.computeBoundingSphere()
    // Include the shader's small wind displacement at the edge of the view.
    mesh.boundingSphere.radius = mesh.boundingSphere.radius * 1.04 + .2
  }
}

function PlantBatch({ plants, species, snapshot, config, detailed, animation }) {
  const ref = useRef(), dummy = useMemo(() => new Object3D(), [])
  const geometry = useMemo(() => foliageAsset(species, detailed), [species, detailed])
  const colors = useMemo(() => plants.map((plant) => seasonalFoliage(foliageColor(species, plant.variation, config.humidity), config.season, plant.variation, species)), [plants, species, config.humidity, config.season])
  const apply = useCallback((current) => {
    // Bind instance colors before the first draw, even when nothing has emerged yet.
    if (!ref.current.instanceColor && colors.length) ref.current.setColorAt(0, colors[0])
    let visible = 0
    plants.forEach((plant, i) => {
      const growth = plantGrowth(plant, plant.type, current, config)
      if (growth <= 0.025) return
      const reveal = clamp((growth - 0.025) / 0.16)
      let size = (0.5 + growth * 0.76) * (0.8 + plant.variation * 0.35) * reveal
      if (plant.type === 'shrubs') size *= 1.35
      if (plant.type === 'roof') size *= 0.72
      if (species === 'ivy') size *= 1.2
      if (config.season === 'winter') size *= .55
      dummy.position.set(plant.x, plant.y + 0.025, plant.z)
      // Local ivy faces +Z; keep its leaves outside the facade, aligned with
      // the host surface. Ground forms rotate only around their roots.
      dummy.rotation.set(plant.groundIvy ? -Math.PI / 2 : 0, species === 'ivy' && !plant.groundIvy ? (plant.facing ?? 0) : plant.rotation, 0)
      dummy.scale.setScalar(Math.max(0.0001, size))
      if (plant.kind === 'meadow') dummy.scale.y *= .45
      dummy.updateMatrix()
      ref.current.setMatrixAt(visible, dummy.matrix); ref.current.setColorAt(visible, colors[i]); visible += 1
    })
    updateInstances(ref.current, visible, animation)
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [plants, species, config, dummy, colors, animation])
  useSnapshotAnimation(snapshot, animation, apply)
  return <instancedMesh ref={ref} args={[geometry, null, plants.length]} frustumCulled={!animation} castShadow={detailed && species !== 'clover'} receiveShadow>
    <meshStandardMaterial onBeforeCompile={canopyBreeze} vertexColors roughness={0.92} side={DoubleSide} />
  </instancedMesh>
}

function VineStems({ model, snapshot, animation }) {
  const ref = useRef(), dummy = useMemo(() => new Object3D(), [])
  const segments = useMemo(() => model.stems.flatMap((stem) => stem.path.slice(1).map((point, i) => {
    const from = new Vector3(...stem.path[i]), delta = new Vector3(...point).sub(from)
    return { from, delta, x: point[0], y: point[1], z: point[2], length: delta.length(), rotation: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.clone().normalize()), progress: stem.hanging ? 0.28 + (i + 1) / 18 * 0.72 : (i + 1) / 18, building: stem.building, sourceId: stem.sourceId, wallSide: stem.wallSide, wallIndex: stem.wallIndices?.[i + 1], frameRib: stem.frameRib, frameProgress: (i + 1) / 18 * 0.9, roofIndex: stem.roofIndex, growthBias: stem.growthBias ?? 1 }
  })), [model])
  const apply = useCallback((current) => {
    let visible = 0
    segments.forEach(segment => {
      const growth = climbingGrowth(segment, current) * segment.growthBias
      const amount = structureSupport(segment, current) * (animation ? clamp((growth * 1.25 - segment.progress) * 18) : segment.progress < growth * 1.25 ? 1 : 0)
      if (amount <= 0) return
      dummy.position.copy(segment.from).addScaledVector(segment.delta, amount * 0.5); dummy.quaternion.copy(segment.rotation)
      dummy.scale.set(0.017, segment.length * amount, 0.017); dummy.updateMatrix(); ref.current.setMatrixAt(visible++, dummy.matrix)
    })
    updateInstances(ref.current, visible, animation)
  }, [segments, dummy, animation])
  useSnapshotAnimation(snapshot, animation, apply)
  return <instancedMesh ref={ref} args={[null, null, segments.length]} frustumCulled={!animation}><cylinderGeometry args={[0.7, 1, 1, 5]} /><meshStandardMaterial color="#637345" roughness={1} /></instancedMesh>
}

function TreeBatch({ plants, species, snapshot, config, detailed, animation, sizeForTree }) {
  const trunks = useRef(), crowns = useRef(), dummy = useMemo(() => new Object3D(), [])
  const geometry = useMemo(() => foliageAsset(species, detailed), [species, detailed])
  const colors = useMemo(() => plants.map((plant) => seasonalFoliage(foliageColor(species, plant.variation, config.humidity), config.season, plant.variation, species)), [plants, species, config.humidity, config.season])
  const apply = useCallback((current) => {
    if (!crowns.current.instanceColor && colors.length) crowns.current.setColorAt(0, colors[0])
    let visible = 0
    plants.forEach((plant, i) => {
      const growth = plantGrowth(plant, 'trees', current, config)
      if (growth <= 0.1) return
      const size = sizeForTree(plant, growth, current.year, config)
      if (size <= 0) return
      dummy.position.set(plant.x, plant.y, plant.z); dummy.rotation.set(0, plant.rotation, 0)
      dummy.scale.setScalar(Math.max(0.0001, size)); dummy.updateMatrix()
      trunks.current.setMatrixAt(visible, dummy.matrix); crowns.current.setMatrixAt(visible, dummy.matrix)
      crowns.current.setColorAt(visible, colors[i]); visible += 1
    })
    updateInstances(trunks.current, visible, animation)
    updateInstances(crowns.current, config.season === 'winter' ? 0 : visible, animation)
    if (crowns.current.instanceColor) crowns.current.instanceColor.needsUpdate = true
  }, [plants, config, dummy, colors, sizeForTree, animation])
  useSnapshotAnimation(snapshot, animation, apply)
  return <group>
    <instancedMesh ref={trunks} args={[geometry.wood, null, plants.length]} frustumCulled={!animation} castShadow={detailed}><meshStandardMaterial color={species === 'birch' ? '#eee9db' : '#84755e'} vertexColors roughness={1} /></instancedMesh>
    <instancedMesh ref={crowns} args={[geometry.leaves, null, plants.length]} frustumCulled={!animation} castShadow={detailed} receiveShadow><meshStandardMaterial onBeforeCompile={canopyBreeze} vertexColors side={DoubleSide} roughness={0.94} /></instancedMesh>
  </group>
}

function Flowers({ plants, snapshot, config, animation }) {
  const flowers = useRef(), stems = useRef(), dummy = useMemo(() => new Object3D(), [])
  const colors = useMemo(() => plants.map(plant => new Color(plant.flowerColor || '#d3c9aa')), [plants])
  const apply = useCallback((current) => {
    if (!flowers.current.instanceColor && colors.length) flowers.current.setColorAt(0, colors[0])
    let visible = 0
    plants.forEach((plant, i) => {
      const growth = plantGrowth(plant, 'flowers', current, config), reveal = clamp((growth - 0.12) / 0.2) * SEASONS[seasonName(config.season)].bloom
      if (reveal <= 0) return
      for (let bloom = 0; bloom < 3; bloom += 1) {
        const angle = bloom * 2.399 + plant.rotation, x = plant.x + Math.cos(angle) * 0.1, z = plant.z + Math.sin(angle) * 0.1
        const height = (0.14 + growth * 0.2 + bloom * 0.035) * reveal, radius = Math.max(0.0001, (0.045 + plant.variation * 0.025) * reveal)
        dummy.position.set(x, plant.y + height, z); dummy.rotation.set(0, angle, 0)
        dummy.scale.set(radius, radius * 0.65, radius); dummy.updateMatrix(); flowers.current.setMatrixAt(visible, dummy.matrix)
        flowers.current.setColorAt(visible, colors[i])
        dummy.position.set(x, plant.y + height / 2, z); dummy.scale.set(0.008 * reveal + 0.0001, Math.max(0.0001, height), 0.008 * reveal + 0.0001)
        dummy.updateMatrix(); stems.current.setMatrixAt(visible++, dummy.matrix)
      }
    })
    updateInstances(flowers.current, visible, animation)
    updateInstances(stems.current, visible, animation)
    if (flowers.current.instanceColor) flowers.current.instanceColor.needsUpdate = true
  }, [plants, config, dummy, animation, colors])
  useSnapshotAnimation(snapshot, animation, apply)
  return <group>
    <instancedMesh ref={flowers} args={[null, null, plants.length * 3]} frustumCulled={!animation}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
    <instancedMesh ref={stems} args={[null, null, plants.length * 3]} frustumCulled={!animation}><cylinderGeometry args={[0.65, 1, 1, 4]} /><meshStandardMaterial color="#7c8b63" roughness={1} /></instancedMesh>
  </group>
}

export function UrbanFoliage({ model, snapshot, config, detailed, animation, sizeForTree = treeSize }) {
  const groups = useMemo(() => {
    const result = {}
    for (const type of ['pioneers', 'shrubs', 'vines', 'roof', 'trees']) model.candidates[type].forEach((plant, i) => {
      if (!detailed && type !== 'trees' && i % 3 !== 0) return
      const species = plant.species || (type === 'vines' ? 'ivy' : type === 'trees' ? 'broadleaf' : 'clover')
      ;(result[species] ||= []).push({ ...plant, type })
    })
    return result
  }, [model, detailed])
  return <group>
    {Object.entries(groups).map(([species, plants]) => ['broadleaf', 'birch', 'willow'].includes(species)
      ? <TreeBatch key={species} plants={plants} species={species} snapshot={snapshot} config={config} detailed={detailed} animation={animation} sizeForTree={sizeForTree} />
      : <PlantBatch key={species} plants={plants} species={species} snapshot={snapshot} config={config} detailed={detailed} animation={animation} />)}
    {detailed && <><VineStems model={model} snapshot={snapshot} animation={animation} /><Flowers plants={model.candidates.flowers} snapshot={snapshot} config={config} animation={animation} /></>}
  </group>
}
