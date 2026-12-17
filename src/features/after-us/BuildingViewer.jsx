import { useLayoutEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { BoxInstances, TubeInstances } from './AfterUsScene.jsx'
import { ArchitectureSurfaces } from './ArchitectureSurfaces.jsx'
import { BUILD_STAGES, ROOF_LABELS, VIEWER_DEFAULTS, buildViewerSample, createBuildingVariants, describeVariant, partsThroughStage } from './buildingViewerModel.js'
import { MAX_ROOM_FLOORS, housingDesigns } from './housingDesigns.js'
import './building-viewer.css'

const RENDER_CONFIG = { sunlight: .7, season: 'summer' }
const STAGE_COLORS = ['#b69a72', '#8b9c7e', '#bd9377', '#6f9591']

function SharedView({ view }) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    camera.position.set(Math.sin(view.angle) * 28, 21, Math.cos(view.angle) * 28)
    camera.lookAt(0, 4.5, 0)
    camera.zoom = Math.min(size.width / 14, size.height / 14) * view.zoom
    camera.updateProjectionMatrix(); invalidate()
  }, [camera, size.width, size.height, view.angle, view.zoom, invalidate])
  return null
}

function BuildingPreview({ sample, stage = 4, view, highlight = false }) {
  const parts = useMemo(() => {
    const staged = partsThroughStage(sample, stage)
    if (!highlight) return staged
    return Object.fromEntries(Object.entries(staged).map(([key, values]) => [key, values.map(part => ({ ...part, color: part.stage === stage ? part.kind === 'window' ? '#597d78' : STAGE_COLORS[stage - 1] : '#d2d3c7' }))]))
  }, [sample, stage, highlight])
  return <Canvas orthographic frameloop="demand" dpr={[1, 1.3]} camera={{ position: [20, 21, 20], zoom: 18, near: .1, far: 150 }} gl={{ antialias: true }}>
    <color attach="background" args={['#efeee5']} />
    <ambientLight intensity={1.3} /><directionalLight position={[6, 15, 10]} intensity={2.2} />
    <mesh position={[0, .04, 0]}><boxGeometry args={[10, .08, 9]} /><meshStandardMaterial color="#e0dfd2" roughness={1} /></mesh>
    {parts.boxes.length > 0 && <BoxInstances parts={parts.boxes} overlay="natural" config={RENDER_CONFIG} shadows={false} />}
    {parts.tubes.length > 0 && <TubeInstances parts={parts.tubes} overlay="natural" config={RENDER_CONFIG} shadows={false} />}
    {parts.surfaces.length > 0 && <ArchitectureSurfaces parts={parts.surfaces} overlay="natural" config={RENDER_CONFIG} shadows={false} />}
    <SharedView view={view} />
  </Canvas>
}

export function BuildingViewer({ initial, onApply, onClose = () => { window.location.hash = 'world' } }) {
  const [base] = useState(() => ({ ...VIEWER_DEFAULTS, ...initial?.parameters }))
  const [seed, setSeed] = useState(initial?.seed ?? 'architecture-01')
  const [appliedSeed, setAppliedSeed] = useState(initial?.seed ?? 'architecture-01')
  const [mode, setMode] = useState('parameters'), [selected, setSelected] = useState(0)
  const [variants, setVariants] = useState(() => createBuildingVariants(initial?.seed ?? 'architecture-01', mode, base))
  const [view, setView] = useState({ angle: Math.PI / 4, zoom: 1 })
  const [applyIssue, setApplyIssue] = useState(null)
  const [highlight, setHighlight] = useState(true)
  const samples = useMemo(() => variants.map(buildViewerSample), [variants])
  const sample = samples[selected], p = variants[selected]
  const regenerate = (nextMode = mode) => { setMode(nextMode); setAppliedSeed(seed); setVariants(createBuildingVariants(seed, nextMode, base)); setSelected(0) }
  const update = (key, value) => setVariants(items => items.map((item, i) => mode === 'seeds' || i === selected ? { ...item, [key]: value } : item))
  const descriptions = [
    `${p.width} × ${p.depth} units. Foundation follows this footprint, with a 0.35-unit margin in each dimension.`,
    `${p.floors} storeys × 1.95 units = ${sample.building.height.toFixed(2)} units. Repeat slabs and connect corner columns.`,
    `Front: max(2, round(width / 1.8)) = ${sample.frontBays} bays per floor. Side: 3. ${sample.facadeWindows} repeated facade windows.`,
    p.roofForm === 'shed' ? 'One plane rises across the footprint. Its high edge is closed by a side wall.' : p.roofForm === 'butterfly' ? 'Both outer edges rise above a central valley that runs the depth of the building.' : p.roofForm === 'sawtooth' ? `${Math.max(2, Math.round(p.width / 2))} sawtooth bays. Width controls the roof profile; seed controls finish details.` : p.roofForm === 'gable' ? `A pitched profile spans the width; rise = min(width × 0.25, 1.45) = ${sample.building.roofRise.toFixed(2)}.` : 'The top slab was added with the floors. Add parapets and the rooftop assembly to finish the flat terrace.',
  ]
  return <main className="building-viewer">
    <header className="bv-heading"><div><p className="bv-eyebrow">AFTER US / BUILDING GRAMMAR</p><h1>Residential design studies</h1><p>Compare the range, then inspect how one result is assembled.</p></div><button type="button" onClick={onClose}>Back to world</button></header>
    <div className="bv-toolbar">
      <label>Experiment<select value={mode} onChange={e => regenerate(e.target.value)}><option value="designs">Authored housing presets</option><option value="parameters">Parameter comparison</option><option value="seeds">Seed comparison</option></select></label>
      <form onSubmit={e => { e.preventDefault(); regenerate() }}><label>Base seed<input value={seed} maxLength={80} onChange={e => setSeed(e.target.value)} /></label><button type="submit">Generate six</button></form>
      <div className="bv-camera" role="group" aria-label="Shared building camera"><button type="button" aria-label="Rotate all buildings left" onClick={() => setView(v => ({ ...v, angle: v.angle - Math.PI / 6 }))}>↶</button><button type="button" aria-label="Rotate all buildings right" onClick={() => setView(v => ({ ...v, angle: v.angle + Math.PI / 6 }))}>↷</button><button type="button" aria-label="Zoom all buildings out" disabled={view.zoom <= .75} onClick={() => setView(v => ({ ...v, zoom: Math.max(.75, v.zoom - .15) }))}>−</button><button type="button" aria-label="Zoom all buildings in" disabled={view.zoom >= 1.5} onClick={() => setView(v => ({ ...v, zoom: Math.min(1.5, v.zoom + .15) }))}>+</button><button type="button" onClick={() => setView({ angle: Math.PI / 4, zoom: 1 })}>Reset view</button></div>
    </div>
    <p className="bv-context">{mode === 'designs' ? 'The tour uses six fixed parameter sets. Each card runs the residential grammar with that footprint, floor count and roof.' : mode === 'parameters' ? 'One seed, one input changed per card. Widen the footprint and count the repeated window bays.' : 'Same dimensions, floors, roof and material. Six seeds vary wall color, window boarding and roof finish. Shape is parameter-driven.'} Shared camera, scale and lighting · intact structures on flat ground.</p>
    <section className="bv-gallery" aria-label="Six building variants">{samples.map((item, i) => <article key={i} className={`bv-card ${selected === i ? 'is-selected' : ''}`}>
      <button className="bv-select" type="button" aria-label={`Select building variant ${i + 1}`} aria-pressed={selected === i} onClick={() => setSelected(i)}><span>VARIANT {String(i + 1).padStart(2, '0')}</span><strong>{mode === 'designs' ? housingDesigns[i].name : ROOF_LABELS[item.parameters.roofForm]}</strong></button>
      <div className="bv-preview"><BuildingPreview sample={item} view={view} /></div>
      <div className="bv-card-caption"><strong>{item.parameters.width} × {item.parameters.depth} · {item.parameters.floors} floors · {item.parameters.material}</strong><span>{mode === 'designs' ? ROOF_LABELS[item.parameters.roofForm] : describeVariant(item.parameters, variants[0])}</span><small>Seed: {item.parameters.seed}</small></div>
    </article>)}</section>
    <section className="bv-breakdown" aria-label="Building generation steps">
      <div className="bv-section-heading"><div><p className="bv-eyebrow">SELECTED / VARIANT {String(selected + 1).padStart(2, '0')}</p><h2>Footprint → floors → facade bays → roof</h2></div><label className="bv-highlight"><input type="checkbox" checked={highlight} onChange={e => setHighlight(e.target.checked)} /> Highlight added parts</label></div>
      <div className="bv-editor" aria-label="Building parameters">
        {[['width', 'Width', 3, 8, .5], ['depth', 'Depth', 3, 7, .5], ['floors', 'Floors', 1, MAX_ROOM_FLOORS, 1]].map(([key, label, min, max, step]) => <label key={key}>{label} <strong>{p[key]}</strong><input aria-label={`Building ${label.toLowerCase()}`} type="range" min={min} max={max} step={step} value={p[key]} onChange={e => update(key, Number(e.target.value))} /></label>)}
        <label>Roof<select value={p.roofForm} onChange={e => update('roofForm', e.target.value)}>{Object.entries(ROOF_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Material<select value={p.material} onChange={e => update('material', e.target.value)}><option value="brick">Brick & plaster</option><option value="concrete">Concrete</option></select></label>
        <button type="button" onClick={() => setVariants(items => { const defaults = createBuildingVariants(appliedSeed, mode, base); return mode === 'seeds' ? defaults : items.map((item, i) => i === selected ? defaults[i] : item) })}>{mode === 'seeds' ? 'Reset shared parameters' : 'Reset selected'}</button>
      </div>
      {onApply && <div className="bv-editor"><button type="button" onClick={() => setApplyIssue(onApply(p))}>Apply dimensions, roof &amp; material to my building</button>
        {applyIssue && <span role="alert">{applyIssue}</span>}</div>}
      {mode === 'seeds' && <p className="bv-context">Parameter edits apply to all six results here, keeping seed as the only difference.</p>}
      <div className="bv-steps">{BUILD_STAGES.map((label, i) => <article key={label}><h3><span>{i + 1}</span>{label}</h3><div className="bv-step-preview"><BuildingPreview sample={sample} stage={i + 1} view={view} highlight={highlight} /></div><p>{descriptions[i]}</p></article>)}</div>
    </section>
    <p className="bv-footnote">These are cumulative stages of the actual After Us residential generator, not separate mockups. Earlier parts turn pale when highlighting is enabled. Wall surfaces, repeated window details and tiled roof profiles reuse the world’s geometry functions. {initial ? 'The selected world building is normalized to flat ground and shown without aging. ' : ''}{onApply ? 'Apply the selected parameters to update your building in the neighborhood.' : 'Changes are shown in this viewer.'}</p>
  </main>
}
