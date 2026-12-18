import { useRef } from 'react'
import { EXPERIMENTS, experimentHref } from './experiments.js'
import { ExperimentArtwork } from './ExperimentArtwork.jsx'
import { KitIcon } from './features/after-us/KitIcon.jsx'
import { WorldPreview } from './WorldPreview.jsx'

function ExperimentCard({ experiment }) {
  return (
    <a className={`experiment-card experiment-card-${experiment.slug}`} href={experimentHref(experiment.slug)}>
      <div className="study-plate">
        <ExperimentArtwork slug={experiment.slug} />
        <span className="study-type">{experiment.type}</span>
      </div>
      <div className="study-caption">
        <strong>{experiment.title}</strong>
        <span className="experiment-card-description">{experiment.description}</span>
        <span className="experiment-card-footer">
          <span className="experiment-tags">{experiment.tags.join(' · ')}</span>
          <span className="experiment-card-arrow" aria-hidden="true">↗</span>
        </span>
      </div>
    </a>
  )
}

export function Overview() {
  const yearLabel = useRef(null)
  return (
    <main className="portfolio-page overview-page">
      <section className="overview-hero">
        <div className="overview-copy">
          <p className="eyebrow">Procedural world builder</p>
          <h1>After Us</h1>
          <p className="overview-subtitle">Who inherits the places we build?</p>
          <p className="overview-lead">This miniature follows an abandoned city. Follow one berry at the old garden wall, then build a habitat in your own neighborhood.</p>
          <div className="overview-actions">
            <a className="primary-link" href="#field-study">Follow a seed <span aria-hidden="true">↗</span></a>
            <div className="overview-secondary-links">
              <a className="text-link" href="#parcel">Build a parcel <span aria-hidden="true">↗</span></a>
              <a className="text-link" href="#experiments">Explore the experiments <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </div>
        <div className="overview-visual">
          <WorldPreview yearLabel={yearLabel} />
          <span className="preview-gesture">City study · Year <b ref={yearLabel}>…</b> / 80 · Drag to orbit</span>
        </div>
      </section>
      <section className="kit-guide" aria-label="Your starting kit">
        {[
          ['room', 'Room', 'Draw the footprint and choose a roof.'],
          ['fern', 'Woodland fern', 'Plant on damp ground beside a wall.'],
          ['ivy', 'Climbing ivy', 'Give it a wall to climb.'],
        ].map(([id, name, hint]) => <div key={id}><KitIcon kind={id} /><div><h2>{name}</h2><p>{hint}</p></div></div>)}
      </section>
    </main>
  )
}

export function ExperimentIndex() {
  return (
    <main className="portfolio-page experiment-index">
      <header className="index-header">
        <p className="eyebrow">After Us / Field studies</p>
        <h1>Experiments</h1>
        <p>Explore the rules behind the landscape, from the shape of the ground to the way a branch divides.</p>
      </header>
      <div className="experiment-grid">
        {EXPERIMENTS.map((experiment) => <ExperimentCard key={experiment.number} experiment={experiment} />)}
      </div>
      <div className="index-footnote"><span>{EXPERIMENTS.length} interactive studies</span><a href="#world">Explore the world ↗</a></div>
    </main>
  )
}
