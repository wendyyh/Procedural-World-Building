import { Html } from '@react-three/drei'
import { nearestX, constrainCamera } from './districtBounds.js'
import { planGardenVisit } from './wallGardenModel.js'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { WorldBreeze } from './WorldBreeze.jsx'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MOUSE, Object3D, PCFShadowMap, Quaternion, TOUCH, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { SceneResolution } from './SceneResolution.jsx'
import { createArchitecture } from './districtGeometry.js'
import { ArchitectureSurfaces, DebrisInstances } from './ArchitectureSurfaces.jsx'
import { UrbanFoliage } from './UrbanFoliage.jsx'
import { createLightingState, readDayClock, sampleDayNight } from './dayNight.js'
import { canalX, CHUNK_SIZE, clamp, GRID, habitat, PALETTE, waterHeight } from './worldModel.js'
import { SEASONS, seasonName, seasonalLighting } from './seasons.js'
import { BirdLife } from './BirdLife.jsx'
import { BerryPlant, GardenSurfaces } from './GardenSurfaces.jsx'
import { soilFinish, exposedEarth } from './siteMaterial.js'
import { WallGarden } from './WallGarden.jsx'
import { DioramaSky } from './DioramaSky.jsx'
import { groundColor } from './groundPalette.js'
import { groundGeometry, shorelineGeometry } from './groundGeometry.js'
import { BuilderInteraction } from './BuilderInteraction.jsx'
import { DEBUG_DEFAULTS, HABITAT_FIELDS, structureDebugParts } from './debugModel.js'
import { StructureDebug } from './StructureDebug.jsx'

const SHADOW_SETTINGS = { type: PCFShadowMap }

function weatherShader(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeather;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeather = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeather;').replace('#include <color_fragment>', `#include <color_fragment>
    vec3 cell = floor(vWeather * 17.0);
    float fleck = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float stain = sin(floor(vWeather.x * 1.5) * 8.2 + floor(vWeather.z * 2.0) * 3.3) * 0.03;
    vec3 footprint = fwidth(vWeather) * 17.0;
    float visibleGrain = 1.0 - smoothstep(.35, 1.25, max(max(footprint.x, footprint.y), footprint.z));
    diffuseColor.rgb *= 1.0 + (fleck - .5) * .12 * visibleGrain + stain;
  `)
}

function partColor(part, overlay, config) {
  if (overlay === 'impact') return { road: '#b78479', rail: '#c4a167', bridge: '#aab17a', roof: '#c8b78a', window: '#819b99' }[part.kind] || '#a9a99a'
  if (overlay === 'light' && part.kind !== 'window') return part.kind === 'roof' ? new Color('#b3b9a8').lerp(new Color('#ead6a2'), config.sunlight) : '#a4a6a0'
  return part.color
}

export function BoxInstances({ parts, overlay, config, transparent = false, shadows = true }) {
  const ref = useRef(), dummy = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => {
    parts.forEach((part, i) => {
      dummy.position.set(...part.position); dummy.rotation.set(...(part.rotation || [0, 0, 0])); dummy.scale.set(...part.size); dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [parts, dummy])
  useLayoutEffect(() => {
    parts.forEach((part, i) => ref.current.setColorAt(i, new Color(partColor(part, overlay, config))))
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [parts, overlay, config.sunlight])
  return <instancedMesh ref={ref} args={[null, null, parts.length]} castShadow={shadows && !transparent} receiveShadow={!transparent}>
    <boxGeometry /><meshStandardMaterial roughness={0.97} transparent={transparent} opacity={transparent ? 0.23 : 1} depthWrite={!transparent} onBeforeCompile={transparent ? undefined : weatherShader} />
  </instancedMesh>
}

export function TubeInstances({ parts, overlay, config, shadows }) {
  const ref = useRef(), dummy = useMemo(() => new Object3D(), []), up = useMemo(() => new Vector3(0, 1, 0), [])
  useLayoutEffect(() => {
    parts.forEach((part, i) => {
      const a = new Vector3(...part.from), b = new Vector3(...part.to), delta = b.clone().sub(a)
      dummy.position.copy(a.clone().add(b).multiplyScalar(0.5)); dummy.quaternion.copy(new Quaternion().setFromUnitVectors(up, delta.clone().normalize())); dummy.scale.set(part.radius, delta.length(), part.radius); dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [parts, dummy, up])
  useLayoutEffect(() => {
    parts.forEach((part, i) => ref.current.setColorAt(i, new Color(partColor(part, overlay, config))))
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [parts, overlay, config.sunlight])
  return <instancedMesh ref={ref} args={[null, null, parts.length]} castShadow={shadows} receiveShadow><cylinderGeometry args={[1, 1, 1, 8]} /><meshStandardMaterial roughness={0.95} /></instancedMesh>
}

function Ground({ model, snapshot, config, overlay, pickParcel }) {
  const geometry = useMemo(() => {
    const colors = [], result = groundGeometry(model.heights)
    const normal = result.getAttribute('normal')
    for (let z = 0; z < GRID; z += 1) for (let x = 0; x < GRID; x += 1) {
      const i = z * GRID + x
      const h = HABITAT_FIELDS[overlay] && habitat(model, i, config, snapshot.environment)
      let color
      if (overlay === 'light') color = new Color('#737f8a').lerp(new Color('#e8cd8b'), h.light)
      else if (overlay === 'moisture') color = new Color('#c2a879').lerp(new Color('#4b9c98'), h.wetness)
      else if (overlay === 'soil') color = new Color('#a6a7a2').lerp(new Color('#7f9554'), h.soil)
      else if (overlay === 'impact') color = (snapshot.environment?.barrier || model.barrier)[i] > 0.5 ? new Color('#b78479') : model.moisture[i] > 0.6 ? new Color('#7eaaa0') : new Color('#a6b876')
      else {
        color = groundColor(model,snapshot,config,x,z,i,normal.getY(i))
      }
      colors.push(color.r, color.g, color.b)
    }
    result.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
    return result
  }, [model, snapshot, config, overlay])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} receiveShadow={!HABITAT_FIELDS[overlay]} onClick={pickParcel && (event=>{
    if(event.delta>4 || event.button!==0)return
    event.stopPropagation()
    pickParcel(model.cx,model.cz)
  })}>{HABITAT_FIELDS[overlay] ? <meshBasicMaterial vertexColors toneMapped={false} /> : <meshStandardMaterial vertexColors onBeforeCompile={soilFinish} roughness={1} />}</mesh>
}

function Canal({ model, config, lighting }) {
  const ref = useRef()
  const geometry = useMemo(() => {
    if (model.landform) return shorelineGeometry(model.heights, waterHeight(config))
    const center = canalX(model.ox, model.oz, model.seed) - model.ox
    if (Math.abs(center) > 14) return null
    const positions = [], indices = []
    for (let i = 0; i <= 32; i += 1) {
      const z = -12 + i / 32 * 24, x = canalX(model.ox, model.oz + z, model.seed) - model.ox, width = 0.68 + config.waterLevel * 0.65
      positions.push(x - width, 0, z, x + width, 0, z)
      if (i < 32) { const a = i * 2; indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    }
    const result = new BufferGeometry(); result.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)); result.setIndex(indices); result.setAttribute('waterDepth', new BufferAttribute(new Float32Array(positions.length / 3).fill(1), 1)); result.computeVertexNormals(); return result
  }, [model, config.waterLevel])
  useEffect(() => () => geometry?.dispose(), [geometry])
  useFrame(({ clock }) => {
    if (ref.current) { ref.current.uniforms.uTime.value = clock.elapsedTime; ref.current.uniforms.uColor.value.copy(lighting.water) }
  })
  const uniforms = useMemo(() => UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uOffset: { value: model.oz }, uColor: { value: new Color(PALETTE.water) } }]), [model.oz])
  if (!geometry) return null
  return <mesh geometry={geometry} position={[0, waterHeight(config), 0]}>
    <shaderMaterial ref={ref} side={DoubleSide} uniforms={uniforms} fog vertexShader={`varying vec2 vPoint; attribute float waterDepth; varying float vDepth;
      #include <fog_pars_vertex>
      void main(){vDepth=waterDepth; vPoint=position.xz; vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`} fragmentShader={`varying vec2 vPoint; varying float vDepth; uniform float uTime; uniform float uOffset; uniform vec3 uColor;
      #include <fog_pars_fragment>
      void main(){float t=vPoint.y+uOffset; float wave=sin(t*11.0+vPoint.x*2.8-uTime*1.3+1.6*sin(vPoint.x*2.+t*.83)); float glint=smoothstep(.87,1.,wave)*smoothstep(.4,.95,sin(t*2.7+vPoint.x*4.8+uTime*.6))*.035;vec3 water=mix(uColor*vec3(.89,.96,.69),uColor*vec3(.41,.61,.63),smoothstep(.0,1.1,vDepth));gl_FragColor=vec4(water+glint,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`} />
  </mesh>
}

const architectureCache = new WeakMap()
const District = memo(function District({ entry, detail, config, overlay, lighting, debugStructure, pickParcel }) {
  const { model, snapshot } = entry, detailed = detail === 2
  const generatedParts = useMemo(() => {
    let cached = architectureCache.get(model)
    if (!cached) { cached = new Map(); architectureCache.set(model, cached) }
    const key = `${detailed}/${snapshot.structures.map((b) => b.damage.toFixed(5)).join('/')}`
    if (!cached.has(key)) {
      cached.set(key, createArchitecture(model, detailed, snapshot))
      if (cached.size > 4) cached.delete(cached.keys().next().value)
    }
    return cached.get(key)
  }, [model, detailed, snapshot.structures])
  const parts = useMemo(() => debugStructure ? structureDebugParts(generatedParts) : generatedParts, [generatedParts, debugStructure])
  const surfaces = useMemo(() => {
    const buildings = [], roads = []
    for (const part of parts.surfaces) (part.kind === 'road' ? roads : buildings).push(part)
    return { buildings, roads }
  }, [parts.surfaces])
  const structureOverlay = debugStructure ? 'natural' : overlay
  return <group position={[model.ox, 0, model.oz]}>
    <Ground pickParcel={pickParcel} model={model} snapshot={snapshot} config={config} overlay={overlay} />
    <Canal model={model} config={config} lighting={lighting} />
    {surfaces.buildings.length > 0 && <ArchitectureSurfaces parts={surfaces.buildings} overlay={structureOverlay} config={config} shadows={detail > 0} />}
    {surfaces.roads.length > 0 && <ArchitectureSurfaces parts={surfaces.roads} overlay={structureOverlay} config={config} shadows={false} />}
    {detailed && parts.glazing.length > 0 && <ArchitectureSurfaces parts={parts.glazing} overlay={structureOverlay} config={config} transparent />}
    {parts.debris.length > 0 && <DebrisInstances parts={parts.debris} year={snapshot.year} overlay={structureOverlay} config={config} detailed={detailed} />}
    {parts.boxes.length > 0 && <BoxInstances parts={parts.boxes} overlay={structureOverlay} config={config} shadows={detail > 0} />}
    {detail > 0 && parts.tubes.length > 0 && <TubeInstances parts={parts.tubes} overlay={structureOverlay} config={config} shadows={detailed} />}
    {detailed && parts.glass.length > 0 && <BoxInstances parts={parts.glass} overlay={structureOverlay} config={config} transparent />}
    {detail > 0 && !HABITAT_FIELDS[overlay] && <UrbanFoliage model={model} snapshot={snapshot} config={config} detailed={detailed} />}
  </group>
})

function Lighting({ config, dayClock, lighting, walking, tiles }) {
  const sun = useRef(), moon = useRef(), ambient = useRef(), hemisphere = useRef()
  const target = useMemo(() => new Object3D(), [])
  const shadows=useRef({})
  useFrame(({ controls, scene }) => {
    const state = seasonalLighting(sampleDayNight(readDayClock(dayClock.current, performance.now()), config.sunlight, lighting), config.season)
    scene.fog.far = SEASONS[seasonName(config.season)].fog
    // The entire finite neighborhood fits in a fixed light frustum. Panning
    // the camera does not change the shadows cast by its rails and vegetation.
    const x=walking ? 0 : Math.round((controls?.target.x || 0) / 2) * 2
    const z=walking ? 0 : Math.round((controls?.target.z || 0) / 2) * 2
    const lightDistance=walking ? 4 : 1
    const previous=shadows.current
    const moonDominant=state.moonIntensity>state.sunIntensity
    const now = performance.now()
    // In close views only small moving cast shadows need a periodic refresh.
    const redraw=previous.moonDominant!==moonDominant || previous.tiles!==tiles || x!==previous.x || z!==previous.z || Math.abs(state.sunPosition[0]-previous.sun)>.15 || previous.season!==config.season || (!walking && now-previous.time>=100)
    if(redraw) shadows.current={tiles,x,z,moonDominant,sun:state.sunPosition[0],season:config.season,time:now}
    target.position.set(x, 0, z); target.updateMatrixWorld()
    // Keep a single shadow sampler in neighborhood materials throughout the day.
    // At dusk the moon takes over the shadow-casting light; both still illuminate the scene.
    const solar=moonDominant ? moon.current : sun.current
    const lunar=moonDominant ? sun.current : moon.current
    solar.position.set(x+lightDistance*state.sunPosition[0],lightDistance*state.sunPosition[1],z+lightDistance*state.sunPosition[2])
    lunar.position.set(x+lightDistance*state.moonPosition[0],lightDistance*state.moonPosition[1],z+lightDistance*state.moonPosition[2])
    solar.intensity=state.sunIntensity
    lunar.intensity=state.moonIntensity
    solar.color.copy(state.sun)
    lunar.color.set('#b7d0ff')
    for(const light of [solar,lunar]){
      if(light.castShadow) light.shadow.needsUpdate=!light.shadow.map || (redraw && light.intensity>.01)
    }
    ambient.current.color.copy(state.ambient); ambient.current.intensity = state.ambientIntensity
    hemisphere.current.color.copy(state.upper); hemisphere.current.groundColor.copy(state.ground); hemisphere.current.intensity = state.hemisphereIntensity
    scene.background.copy(state.sky); scene.fog.color.copy(state.sky)
  }, -1)
  return <>
    <primitive object={target} />
    <ambientLight ref={ambient} intensity={0.65} color="#dfd9df" />
    <hemisphereLight ref={hemisphere} args={['#eee3d3', '#7e8976', 1]} />
    <directionalLight ref={sun} target={target} position={[-14, 23, 16]} intensity={0} color="#ffe3c6" castShadow shadow-autoUpdate={false} shadow-mapSize={[2048,2048]} shadow-camera-left={walking ? -90 : -34} shadow-camera-right={walking ? 90 : 34} shadow-camera-top={walking ? 90 : 34} shadow-camera-bottom={walking ? -90 : -30} shadow-camera-far={walking ? 260 : 140} shadow-normalBias={0.025} shadow-bias={-0.0001} shadow-radius={walking ? 1.25 : 2} />
    <directionalLight ref={moon} target={target} position={[14, 23, -16]} intensity={0} color="#b7d0ff" />
  </>
}

function Navigation({ inputReady, revision, jump, onFocus, followRef, observationRef }) {
  const { camera, size, controls } = useThree()
  const destination = useRef(null), last = useRef({ x: 0, z: 0, t: 0 })
  const keys = useRef(new Set())
  const axes = useMemo(() => ({ forward: new Vector3(), right: new Vector3(), movement: new Vector3() }), [])
  const tracking = useMemo(() => ({ target: new Vector3(), right: new Vector3(), up: new Vector3() }), [])
  useEffect(() => {
    if (!controls) return
    const release = () => { followRef.current?.stop(); destination.current = null }
    const bound = () => constrainCamera(camera,controls.target,CHUNK_SIZE)
    controls.addEventListener('start', release)
    controls.addEventListener('change', bound)
    return () => {
      controls.removeEventListener('start', release)
      controls.removeEventListener('change', bound)
    }
  }, [camera, controls, followRef])
  useEffect(() => {
    if (!inputReady) return
    const clear = () => keys.current.clear()
    const keydown = (event) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
      if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, select, textarea, [contenteditable="true"], [role="slider"]')) { clear(); return }
      event.preventDefault()
      followRef.current?.stop()
      keys.current.add(event.key)
      destination.current = null
    }
    const keyup = (event) => keys.current.delete(event.key)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', clear)
    window.addEventListener('focusin', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', clear)
      window.removeEventListener('focusin', clear)
      document.removeEventListener('visibilitychange', clear)
    }
  }, [inputReady])
  useLayoutEffect(() => {
    if (!controls || observationRef.current) return
    followRef.current?.stop()
    destination.current = null
    const x = controls.target.x, z = controls.target.z
    camera.position.set(x + 75, 63, z + 84); controls.target.set(x, 2.1, z)
    camera.zoom = Math.min(size.width / 43, size.height / 29)
    controls.minZoom = Math.min(size.width / 178, size.height / 120)
    controls.maxZoom = Math.max(70, camera.zoom * 2.5)
    camera.updateProjectionMatrix(); controls.update()
  }, [camera, controls, size.width, size.height, revision])
  useEffect(() => { if (jump) { followRef.current?.stop(); destination.current = new Vector3(jump.x, 2.1, jump.z) } }, [jump])
  useFrame(({ clock }, delta) => {
    if (!controls) return
    const followed = followRef.current?.bird
    if (followed) {
      destination.current = null; keys.current.clear()
      const smoothing = 1 - Math.exp(-Math.min(delta, .1) * 6)
      const mobile = size.width <= 640
      const zoom = Math.max(22, Math.min(55, size.height / (mobile ? 21 : 15), (size.width - (mobile ? 0 : 360)) / 18))
      camera.zoom += (zoom - camera.zoom) * smoothing
      camera.updateProjectionMatrix()
      tracking.right.set(1, 0, 0).applyQuaternion(camera.quaternion)
      tracking.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      tracking.target.set(followed.x, followed.y, followed.z)
        .addScaledVector(tracking.right, mobile ? 0 : 180 / camera.zoom)
        .addScaledVector(tracking.up, mobile ? -size.height * .22 / camera.zoom : 0)
      axes.movement.copy(tracking.target).sub(controls.target).multiplyScalar(smoothing)
      controls.target.add(axes.movement); camera.position.add(axes.movement); controls.update()
      constrainCamera(camera,controls.target,CHUNK_SIZE)
      // Watching a bird must not move the habitat window and change its decisions.
      return
    }
    if (keys.current.size) {
      const horizontal = Number(keys.current.has('ArrowRight')) - Number(keys.current.has('ArrowLeft'))
      const vertical = Number(keys.current.has('ArrowUp')) - Number(keys.current.has('ArrowDown'))
      axes.forward.copy(controls.target).sub(camera.position).setY(0).normalize()
      axes.right.set(-axes.forward.z, 0, axes.forward.x)
      axes.movement.copy(axes.forward).multiplyScalar(vertical).addScaledVector(axes.right, horizontal)
      axes.movement.normalize().multiplyScalar(Math.min(delta, 0.05) * 14)
      controls.target.add(axes.movement)
      camera.position.add(axes.movement)
      controls.update()
    }
    if (destination.current) {
      const movement = destination.current.clone().sub(controls.target).multiplyScalar(1 - Math.exp(-delta * 7))
      if(jump?.walk) movement.clampLength(0, 17*Math.min(delta,.18))
      controls.target.add(movement); camera.position.add(movement); controls.update()
      if (movement.length() < 0.005) destination.current = null
    }
    constrainCamera(camera,controls.target,CHUNK_SIZE)
    if (observationRef.current) return
    const x = controls.target.x, z = controls.target.z
    if (clock.elapsedTime - last.current.t > 0.15 && Math.hypot(x - last.current.x, z - last.current.z) > 2.2) { last.current = { x, z, t: clock.elapsedTime }; onFocus({ x, z }) }
  })
  return null
}

function ParcelCamera({ focus, elevation, garden, landing }) {
  const { camera, controls, size } = useThree()
  const previous = useRef(null)
  useLayoutEffect(() => {
    if (!controls) return
    const fit = landing ? Math.min(size.width / 10, size.height / 7.2) : Math.min(size.width / 29, size.height / 19)
    if (previous.current?.focus !== focus || previous.current.controls !== controls) {
      const point = landing || focus
      if (landing) elevation = landing.y
      camera.position.set(point.x + (garden ? -25 : 27), 21 + elevation, point.z + (garden || landing ? -33 : 33))
      controls.target.set(point.x, .7 + elevation, point.z)
      camera.zoom = fit
    } else {
      camera.zoom *= fit / previous.current.fit
    }
    previous.current = { focus, controls, fit }
    controls.minZoom = Math.min(size.width / 29, size.height / 19) * .72
    controls.maxZoom = fit * 3
    camera.updateProjectionMatrix()
    controls.update()
  }, [camera, controls, size.width, size.height, focus, elevation, garden, landing])
  return null
}

// Follow the terrain edge, including the canal cut, down to the exposed soil.
function ParcelEdge({ model }) {
  const geometry = useMemo(() => {
    const pos = [], colors = []
    const rim = []
    for (let k = 0; k < 24; k++) rim.push([k, 0])
    for (let k = 0; k < 24; k++) rim.push([24, k])
    for (let k = 0; k < 24; k++) rim.push([24 - k, 24])
    for (let k = 0; k < 24; k++) rim.push([0, 24 - k])
    const shades = ['#af9680', '#92745d', '#726b61'].map(s => new Color(s))
    rim.forEach(([x, z], i) => {
      const [nx, nz] = rim[(i + 1) % rim.length]
      const section = (a, b) => [model.heights[b * GRID + a], -1.25, -1.68 + Math.sin(a + b * .4) * .08, -2.55]
      const left = section(x, z), right = section(nx, nz)
      shades.forEach((color, j) => {
        const a = [x - 12, left[j], z - 12], b = [nx - 12, right[j], nz - 12]
        const c = [nx - 12, right[j+1], nz - 12], d = [x - 12, left[j+1], z - 12]
        pos.push(...a, ...b, ...c, ...a, ...c, ...d)
        for (let v = 0; v < 6; v++) colors.push(color.r, color.g, color.b)
      })
    })
    const result = new BufferGeometry()
    result.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    result.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
    result.computeVertexNormals()
    return result
  }, [model])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh position={[model.ox, 0, model.oz]} geometry={geometry}>
    <meshStandardMaterial vertexColors onBeforeCompile={exposedEarth} side={DoubleSide} roughness={1} />
  </mesh>
}

function ComparisonCamera({ focus, view }) {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const angle = view.angle
    camera.position.set(focus.x + Math.sin(angle) * 110, 80, focus.z + Math.cos(angle) * 110)
    camera.lookAt(focus.x, 2.1, focus.z)
    camera.zoom = Math.min(size.width / 37, size.height / 30) * view.zoom
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, focus.x, focus.z, view.angle, view.zoom])
  return null
}

function GardenLayer({ entry, config, time, label, visit, detailed }) {
  const plan = useMemo(() => visit ?? planGardenVisit(entry.model, config), [visit, entry.model, config])
  return <><GardenSurfaces model={entry.model} year={entry.snapshot.year} water={waterHeight(config)} visit={plan} detailed={detailed} /><WallGarden visit={plan} year={time ?? entry.snapshot.year} label={label} /></>
}

// Submit one complete frame, then let the GPU drain its startup work before
// queuing animated frames or handing control to the visitor.
function NeighborhoodPresentation({ onReady }) {
  const pending = useRef(null)
  const ready = useRef(false)
  useEffect(() => () => {
    if (pending.current) {
      pending.current.context.deleteSync(pending.current.fence)
      pending.current = null
    }
    ready.current = false
    onReady(false)
  }, [onReady])
  useFrame(({ gl, scene, camera, controls }) => {
    if (!controls) return
    const context = gl.getContext()
    if (context.isContextLost()) return
    if (pending.current) {
      const { fence } = pending.current
      if (context.clientWaitSync(fence, 0, 0) === context.TIMEOUT_EXPIRED) return
      context.deleteSync(fence)
      pending.current = null
      ready.current = true
      onReady(true)
      return
    }
    gl.render(scene, camera)
    if (!ready.current) {
      const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (fence) {
        pending.current = { context, fence }
        context.flush()
      } else if (!context.isContextLost()) {
        ready.current = true
        onReady(true)
      }
    }
  }, 1)
  return null
}

export function AfterUsScene({ inputReady = true, onReady, tiles, config, overlay, focus, onFocus, cameraRevision, jump, dayClock, editor, comparisonView, siteMarker, deposits, onSeedDrop, dispersal, gardenTime, gardenVisit, parcelView = false, debug = DEBUG_DEFAULTS, children }) {
  const [dpr, setDpr] = useState(1)
  const lighting = useMemo(createLightingState, [])
  const followRef = useRef(null), observationRef = useRef(false)
  const cx = Math.round(focus.x / CHUNK_SIZE), cz = Math.round(focus.z / CHUNK_SIZE)
  const habitatTiles = useMemo(() => tiles.filter(({ model }) => (Math.abs((config.neighborhoodRemnants?nearestX(model.ox,cx*24)/24:model.cx)-cx)<=1) && Math.abs(model.cz - cz) <= 1), [tiles, cx, cz,config.neighborhoodRemnants])
  const walking=!!editor?.onPickParcel
  return <Canvas orthographic shadows={SHADOW_SETTINGS} dpr={dpr} camera={{ position: [75, 63, 84], zoom: 20, near: 0.1, far: 400 }} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}>
    <SceneResolution setDpr={setDpr} />
    {walking && onReady && <NeighborhoodPresentation onReady={onReady}/>}
    <WorldBreeze/>
    <color attach="background" args={[PALETTE.sky]} /><fog attach="fog" args={[PALETTE.sky, 140, 205]} />
    <Lighting tiles={tiles} walking={walking} config={config} dayClock={dayClock} lighting={lighting} />
    <DioramaSky lighting={lighting} />
    {tiles.map((entry) => {
      const offset=!walking && config.neighborhoodRemnants ? nearestX(entry.model.ox,focus.x)-entry.model.ox : 0
      const distance = Math.hypot(entry.model.ox+offset - focus.x, entry.model.oz - focus.z)
      const showStructure = debug.structure && distance < CHUNK_SIZE * 1.65
      const showFoliage = distance < CHUNK_SIZE * 1.65 || habitatTiles.includes(entry)
      return <group key={entry.model.key} position={[offset,0,0]}>
        {parcelView && <ParcelEdge model={entry.model} />}
        <District pickParcel={walking && editor.mode==='explore' ? editor.onPickParcel : undefined} entry={entry} detail={walking ? (entry.model.key==='0:0'?2:1) : distance < CHUNK_SIZE * 0.86 ? 2 : showFoliage ? 1 : 0} config={config} overlay={overlay} lighting={lighting} debugStructure={showStructure} />
        {config.wallGarden && entry.model.key === '0:0' && <GardenLayer detailed={!walking && distance < CHUNK_SIZE * .86} entry={entry} config={config} time={dispersal ? -1 : gardenTime} label={parcelView} visit={gardenVisit} />}
        {entry.model.authored && !(config.wallGarden && entry.model.key === '0:0') && <group position={[entry.model.ox,0,entry.model.oz]}><GardenSurfaces prepared={walking?entry.prepared:null} model={entry.model} year={entry.snapshot.year} water={waterHeight(config)} detailed={!walking && distance < CHUNK_SIZE * .86} /></group>}
        {showStructure && <StructureDebug model={entry.model} current={editor?.model?.key === entry.model.key} />}
      </group>
    })}
    {editor && <BirdLife onSeedDrop={onSeedDrop} parcelView={parcelView} historical={editor.historical} debugEnabled={parcelView ? editor.birdwatching : debug.agents} onCloseObserver={editor.onCloseObserver} tiles={habitatTiles} config={config} focus={focus} dayClock={dayClock} mode={editor.mode} onRemoveHabitat={editor.onRemoveHabitat} habitatEditingDisabled={editor.habitatEditingDisabled} followRef={followRef} observationRef={observationRef} onObserve={editor.onObserve} onUndo={editor.onUndo} canUndo={editor.canUndo} />}
    {deposits?.map(s=>{
      const entry=tiles.find(t=>t.model.key===s.parcel)
      if(!entry || entry.snapshot.year<s.year) return null
      const landing=!walking && config.neighborhoodRemnants?{...s.landing,x:nearestX(s.landing.x,focus.x)}:s.landing
      const age=entry.snapshot.year-s.year
      const grown=s.sprout!=null && age>=s.sprout
      return <group key={s.id}>
        {grown ? <BerryPlant site={landing} age={age-s.sprout}/> : <mesh position={[landing.x,landing.y+.05,landing.z]}><sphereGeometry args={[.075,8,6]}/><meshStandardMaterial color="#905a38"/></mesh>}
        {parcelView && s.tracked && <Html center position={[landing.x,landing.y+(grown?1.5:.6),landing.z]} style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className="parcel-seed-label" data-seed-id={s.id}>Back-wall berry · {grown?'age '+(age-s.sprout)+' yr':'seed'} · dropped Y{s.year}</span></Html>}
      </group>
    })}
    {dispersal && <WallGarden visit={dispersal} year={gardenTime} label />}
    {siteMarker && <mesh position={siteMarker} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.57, .72, 40]} /><meshBasicMaterial color="#f7cd67" side={DoubleSide} /></mesh>}
    {children}
    {editor && <BuilderInteraction model={editor.model} editor={editor} />}
    {!comparisonView && <OrbitControls makeDefault enabled={inputReady} enableDamping={!walking} dampingFactor={0.08} enablePan={!parcelView} screenSpacePanning={false} minZoom={10} maxZoom={70} minPolarAngle={0.55} maxPolarAngle={Math.PI / 2.3} mouseButtons={{ LEFT: parcelView && editor?.mode === 'explore' ? MOUSE.ROTATE : !editor || editor.mode === 'explore' ? MOUSE.PAN : -1, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }} touches={{ ONE: parcelView && editor?.mode === 'explore' ? TOUCH.ROTATE : !editor || editor.mode === 'explore' ? TOUCH.PAN : -1, TWO: TOUCH.DOLLY_ROTATE }} />}
    {parcelView ? <ParcelCamera landing={deposits?.find(s=>s.tracked && s.parcel===cx+':'+cz)?.landing} garden={config.wallGarden && cx === 0 && cz === 0} focus={focus} elevation={tiles[0]?.model.heights[312] ?? 0} /> : comparisonView ? <ComparisonCamera focus={focus} view={comparisonView} /> : <Navigation inputReady={inputReady} revision={cameraRevision} jump={jump} onFocus={onFocus} followRef={followRef} observationRef={observationRef} />}
  </Canvas>
}
