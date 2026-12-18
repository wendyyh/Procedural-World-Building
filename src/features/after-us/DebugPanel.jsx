import { useEffect, useMemo, useState } from 'react'
import { HABITAT_FIELDS, STRUCTURE_STAGES, habitatFieldSummary } from './debugModel.js'
import './debug.css'
import { DisclosureChevron } from './DisclosureChevron.jsx'

export function DebugPanel({ debug, setDebug, field, setField, entry, config, pending, onCompare, onBuildings, selectedResidential }) {
  const [expanded, setExpanded] = useState(false)
  useEffect(() => { if (debug.agents) setExpanded(true) }, [debug.agents])
  const summary = useMemo(() => habitatFieldSummary(entry, config, field), [entry, config, field])
  const active = Object.values(debug).filter(Boolean).length
  const toggle = (key, label, description) => <label className="debug-switch"><span><strong>{label}</strong><small>{description}</small></span><input role="switch" type="checkbox" aria-label={label} checked={debug[key]} onChange={event => setDebug(current => ({ ...current, [key]: event.target.checked }))} /></label>
  return <details className={`world-debug ${debug.agents ? 'with-agents' : ''}`} open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary className="world-disclosure"><span>Debug</span><small className="debug-status">{active ? `${active} active` : 'View systems'}</small><DisclosureChevron /></summary>
    <div className="debug-content">
      <div className="debug-switches">
        {toggle('habitat', 'Habitat fields', 'Light, moisture and soil')}
        {toggle('structure', 'Generated structure', 'Parcels and building components')}
        {toggle('agents', 'Agent decisions', 'Bird states, goals and reasons')}
      </div>
      <div className="debug-insights">
      {!active && <p className="debug-intro">Reveal how the world works. These switches change the view, not the simulation.</p>}
      <section>
        {debug.habitat && <div className="debug-detail">
          <label>Habitat field<select value={field} onChange={event => setField(event.target.value)}>{Object.entries(HABITAT_FIELDS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
          <div className="debug-gradient" style={{ background: `linear-gradient(to right, ${HABITAT_FIELDS[field].low}, ${HABITAT_FIELDS[field].high})` }} /><div className="debug-scale"><span>0 · Low</span><span>1 · High</span></div>
          <p>{field === 'light' ? 'Model light includes building and railway shade. Moving daylight changes the visible shadows.' : 'Ground colors show the sampled habitat field.'}</p>
          <p>{pending ? 'Updating parcel…' : summary ? `Parcel ${entry.model.key}: min ${summary.min}% · mean ${summary.mean}% · max ${summary.max}%` : 'Preparing the parcel…'}</p>
          <button type="button" disabled={pending || !entry} onClick={onCompare}>Compare environments ↗</button>
        </div>}
      </section>
      <section>
        {debug.structure && <div className="debug-detail">
          <ul className="debug-structure-key">{STRUCTURE_STAGES.map(stage => <li key={stage.label}><i style={{ background: stage.color }} />{stage.label}</li>)}</ul>
          <p>Parcel edges and building footprints are outlined. Colors identify the actual generated parts.</p>
          <p>{entry ? `Current parcel ${entry.model.key} · ${entry.model.buildings.length} buildings` : 'Preparing the parcel…'}</p>
          <button type="button" onClick={onBuildings}>{selectedResidential ? 'Inspect selected building ↗' : 'Building viewer ↗'}</button>
        </div>}
      </section>
      <section>
        {debug.agents && <div className="debug-detail"><p>Choose a bird card to follow it. The amber line is its remaining route; the ring marks its target. Turn this off to close the observer and resume paused birds.</p></div>}
      </section>
      </div>
    </div>
  </details>
}
