# Procedural World Building — After Us

**Who inherits the places we build?** In After Us, a room casts shade on a planted fern, a roof gives a bird somewhere to rest, and an old wall can change where a berry lands. Build and plant a parcel, then return after five years to inspect the consequences.

## Final submission

[Open the interactive After Us world](https://after-us-sigma.vercel.app/) or [try the garden wall comparison](https://after-us-sigma.vercel.app/#field-study).

The film runs **3:30** at 1920 × 1080 and is silent for live narration.

- [Download the final film (MP4, 40 MB)](https://github.com/wendyyh/Procedural-World-Building/raw/refs/heads/main/After-Us-Final-Review.mp4)
- [Read the timed narration (3:30)](docs/After-Us-Presentation-Script.txt) for continuous playback, or use the [extended live script (about 5:40)](docs/After-Us-Presentation-Script-Extended.txt) for a presentation with four pauses.
- [Film chapters, reproducible comparisons, research and credits](docs/after-us-final-review.md)
- [Run the interactive project locally](#run-locally)

The **garden wall field study** opens from the overview or directly at `#field-study`. Follow a berry from its shrub to its landing, or select **See both outcomes** to jump to year 5. Switch wall access to compare the two flights. The study includes examples where the wall helps a seed arrive, prevents it from reaching soil, or has no effect. The final review notes document the design references, ecological research and repeatable comparisons.

After Us explores generative world design through seeded randomness, coherent noise, spatial constraints, shape grammars, local growth rules, and real-time rendering. These systems work together to create an explorable, evolving environment. Nine standalone experiments examine individual techniques and related systems.

![After Us overview: a miniature neighborhood with varied building heights, reclaimed vegetation, an elevated railway, a canal, and exposed soil layers](docs/assets/screenshots/after-us-overview.jpg)

### What the years mean

The overview presents an authored 80-year city study. **Follow a seed** holds the garden and its shrubs fixed while you compare two perch permissions. **Build a parcel** opens your personal parcel editor. From **World**, choose **Watch five years at the old wall** to replay the local trip on the garden parcel without advancing your saved year.

Plantings and bird deliveries retain their locations and dates. Planted growth is recalculated from age, current conditions and available support. In the environment comparison, the ring marks the same fern root in both views, or the parcel centre when there is no measurable fern. Surface wetness and fern growth can change under different humidity settings while **planted ground cover**, a separate estimate of meadow and fern coverage on eligible dry cells, stays the same. Model light measures site exposure. The day clock animates the shadows and influences bird activity.

## Contents

| Where to go | What it covers |
| --- | --- |
| [Final submission](#final-submission) | The interactive project, film and two narration scripts. |
| [Learning journey](docs/learning-journey.md) | What each of the nine experiments taught, from Noise Lab through Worldlines, and how the hillside placement problem and garden wall comparison shaped After Us. |
| [Design iterations](docs/design-iterations.md) | What changed between prototypes, how to see the effect, and the coastal atlas explored on a separate branch. |
| [Run locally](#run-locally) · [Application routes](#explore-the-application) | Start a local copy or go directly to a study. |
| [After Us world](#after-us-world) | Building, planting and inspecting habitat fields, generated structures and bird decisions. |
| [Overview cutout](#overview-cutout) · [Procedural systems](#procedural-systems) | How the landing scene grows and which rules connect the simulation. |
| [Experiments](#experiments) · [Project notebook](docs/README.md) | Nine interactive studies, with screenshots and implementation notes. |
| [Final review evidence](docs/after-us-final-review.md) | Fixed-seed comparisons, key parameters, research, AI assistance and asset credits. |
| [Architecture](#architecture-and-performance) · [Verification](#verification) | Worker-based generation, rendering and deterministic checks. |
| [Cloud saves](#optional-cloud-saves) · [Current scope](#current-scope) | Which studies can save state and where the simulation has limits. |

## Run locally

Use **Node.js 22.12 or newer**, npm, and a browser with WebGL support. The application uses React 19, Three.js, React Three Fiber, Drei, and Vite 8. Firebase is optional.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To use the development address used in the project previews:

```bash
npm run dev -- --host 127.0.0.1 --port 5178 --strictPort
```

Then open `http://127.0.0.1:5178/#overview`.

For a production build and local production preview:

```bash
npm run build
npm run preview
```

The build output is written to `dist/`.

## Explore the application

Routes are URL fragments appended to the running application's address.

| Area | Route | Experience |
| --- | --- | --- |
| Overview | `#overview` | An automatically evolving miniature neighborhood and entry points to the world and experiments |
| World | `#world` | Player building, seed placement, local saves, growth, and connected parcel exploration |
| Garden wall field study | `#field-study` | Compare wall access, follow the flight, inspect delivery and germination at year 5 |
| Experiments | `#experiments` | Nine independent studies with their own controls and visualizations |

## After Us world

**Follow a seed** opens the paired garden wall study. **Build a parcel** opens the parcel editor. To choose a different parcel, open **World** in the navigation. From the neighborhood, select **Watch virtual player build** to open a temporary world paused at its first survey. Under **Trace decision**, switch **House site priority** between **Preserve daylight** and **Near parcel centre** to compare the selected sites. Choose **Next action** to build at the selected site or **Run player** to continue automatically.

- **Parcel placement** checks the whole footprint against protected land, streets, canals, railway corridors, buildings and planted roots. Sow on dry open ground or anchor ivy to a standing wall.
- **Neighborhood free placement** allows overlapping buildings and planting on existing surfaces. Building footprints still keep protected hills and shorelines open. Ivy can trail on the ground or attach to a standing wall.
- **Select:** click a structure to add or remove storeys (living rooms support one to four), choose its roof and material, move it, or remove it. The procedural grammar supplies windows, supports, roof shapes, and details around these choices.
- **Plant:** choose meadow, fern, ivy, or birch. Click open ground for ground plants, or click a building to attach ivy. Small root markers let you select and remove a planting. Player-grown vegetation comes from these seeds. The old garden wall also has established berry shrubs and bird-delivered seeds.
- **Let it grow:** advance five years or play growth. Each seed grows from its planting date; each structure weathers from its placement date. Ferns respond to moisture and shade. Ivy follows the host structure and moves with it.
- **Watch birds:** mature meadows attract garden birds when nearby trees or supported roofs provide resting spots. The current parcel and its eight neighbors share one habitat. During daylight, birds with at least 60% energy can cross to a neighboring meadow or perch after feeding or resting. At night they seek a nearby roost. Moving or removing a destination changes their plans. Click a bird in Explore/Select or enable **Debug → Agent decisions** to inspect its behavior. Up to twelve birds animate near the current view; their positions restart on reload while your saved habitat remains.
- **Explore:** drag to pan across neighboring parcels, or use the direction buttons. Right-drag orbits; scrolling zooms. Every parcel has a stable coordinate-derived seed, with continuous terrain and infrastructure.
- **Undo/redo:** use the toolbar or Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z. Removing a structure removes its attached ivy as one reversible action. Undo history lasts for the current session.
- **Save:** the world, placements, seeds, and elapsed time save automatically in this browser on this device. Returning to a parcel or reloading restores the garden. A storage failure is shown in the save indicator. Cloud saves are not implemented for this study.

The **Time & evolution** disclosure contains the independent day/night controls. Growth and aging are simplified visual rules, not validated ecological forecasts.

Open **Debug** at the right of the world to reveal three independent views. All start off and can be combined; they do not change saved world settings or geometry.

- **Habitat fields:** select light, moisture or soil to map the actual `habitat()` values over the ground, with a 0–1 legend and the current parcel’s minimum, mean and maximum. The planted foliage layer is hidden and the ground uses unlit color so day/night shadows do not distort the field. Buildings and garden remnants remain visible. This shows the ecological model’s light field, not rendered light intensity.
- **Generated structure:** nearby parcel boundaries and building footprints appear; generated components are colored by foundation, floors/frame, facade and roof. The current parcel has a solid gold boundary. The building viewer exposes the residential grammar’s stages and variations.
- **Agent decisions:** opens bird cards and the decision inspector. Debug moves to the left so its switches remain accessible. Closing the observer, pressing Escape, or switching this off clears the route and camera follow, resumes paused birds and restores world controls; the birds themselves continue to exist.

Choose **Debug → Habitat fields → Compare environments** to capture the current parcel for a controlled, side-by-side experiment. A keeps the current environment; change one input in B (humidity, sunlight, soil health, or water level). Both views share the seed, buildings and their condition, plantings, year, lighting time, and camera. Read the local field and, where present, the marked fern’s growth in both views. Parcel summaries also show planted ground cover, the eligible cell count, facade growth when there are buildings, and estimated bird habitat capacity. Choose **Match A** to reproduce the baseline. Shared camera and habitat overlay controls help inspect differences. Some metrics do not respond to every parameter. Comparison changes are temporary; **Back to world** restores your editing view. Reopen the comparison to capture later edits or another year.

Choose **Debug → Generated structure → Building viewer** or open `#architecture` to compare six residential buildings at a common camera angle and scale. Parameter presets share one seed and vary footprint width, storey count, roof form, or material. Select a card to edit its width, depth, floors, roof and material, and see four cumulative stages together: **footprint → floors → facade bays → roof**. The highlighted additions are parts from the actual world generator; the final stage reconstructs the whole isolated building. Floor spacing is 1.95 units; front window bays repeat according to width and side bays repeat three times per floor. These are window panels on solid wall meshes. Flat roofs use the top structural slab plus parapets and roof furniture; pitched and sawtooth roofs add their own profiles.

In **Seed comparison**, all six results share geometry parameters, and edits apply to all six. Seeds affect finish colors and window boarding, not the chosen dimensions or roof form. **Generate six** applies the base seed and resets the presets. Select a residential building in the world first to use **Inspect selected building** with its footprint and parameters, normalized to flat ground without aging. When the viewer opens from a selected residence, Apply writes the selected shape and material back to that building. Standalone comparisons are temporary.

For an agent decision demo, **Debug → Agent decisions** opens a card list without automatically selecting a bird. Each bird keeps its number during the visit; its portrait color matches its body. Cards show activity, destination type, and energy. Select a card (or click a bird in Explore/Select) to smoothly bring that exact bird into view and follow it. Building controls tuck away, and the camera keeps the bird clear of the observation sidebar. Drag the canvas, press an arrow key, or choose **Stop following** to take over; **Follow this bird** resumes tracking. The habitat window stays fixed while the panel is open, so camera movement does not change the birds' choices.

The inspector shows the departure and destination parcels for each crossing and explains why the bird chose its target. On exploratory trips it favors a neighbor other than the parcel it just left. The nearest free suitable spot breaks ties, followed by spot ID. The last four decisions appear below. The amber dot identifies the bird and a ring marks its target. Dashed lines show the actual remaining route: open-air arcs use deterministic individual bends, while routes blocked by buildings rise to the clearance needed along that corridor before a curved crossing and landing. Unrelated tall buildings do not raise every flight. **Pause birds to inspect** holds the simulation while you read or choose another card. At the current editable year, **Remove target planting/building** removes that source from the saved world and resumes the birds; building removal also removes attached ivy. Watch the same bird reselect or depart, then use **Undo last edit** to restore the source before leaving or reloading. Closing the panel restores the world tools and resumes paused birds.

This first study uses small building assemblies with editable storeys and roofs. Individual wall construction, a resource economy, progression unlocks, and sharing remain future work. The overview remains a curated example of the same visual system; the playable world starts empty. See [the builder implementation notes](docs/planning/user-build-approach.md).

## Overview cutout

The landing page presents a draggable, rotatable diorama using the same architecture and botanical generators as the main world, with its own showcase configuration.

- **Interactive viewing:** drag with a mouse or one finger to rotate; use arrow keys when the canvas is focused. Double-click or press Home to restore the opening view. The growth loop continues while rotating.
- **Six varied buildings:** a broader five-storey block, three-storey residence, two-storey arcade, low cottage, workshop, and domed conservatory. Staggered footprints leave alleys and open space around the railway and canal.
- **An excavated land section:** a curved outline, deep layered soil, embedded stones and brick fragments, exposed roots, and a softly fading underside. A transparent canvas blends the model into the page background.
- **A 68-second succession loop** follows the district from intact roofs to fallen masonry across 80 simulated years. Saplings establish at different times and grow slowly enough to keep the changing rooflines in view. The mature landscape holds for eight seconds before fading into the next cycle.
- **Reduced activity when appropriate:** rendering pauses offscreen and in hidden tabs. Reduced-motion preferences display a still Year 60 scene.

The [visual system and streaming notes](docs/planning/after-us-visual-system.md) document the shared terrain, architecture, vegetation, palette, and lighting direction.

## Procedural systems

| Concept | Application in After Us |
| --- | --- |
| Seeded randomness | Reproducible district layouts, building details, plant candidates, and weathering variation |
| Coherent spatial fields | Continuous terrain and habitat patches that organize vegetation by local conditions |
| Constraint-based placement | Building clearance around infrastructure and neighboring footprints; plant spacing and rooting restrictions |
| Shape grammars | Building footprints expand into floors, facade bays, roof structures, and architectural details |
| Local neighborhood rules | Player plantings use seeded candidate scatter, age and radial spread. The non-player simulation also updates a four-neighbor cover field |
| Coupled systems | Building shade affects plants; weathering creates openings; exposed surfaces and structural support affect growth |
| Instancing and levels of detail | Shared plant and architectural geometry render many repeated elements with less work |

The experiments below investigate these ideas individually and explore additional techniques such as voxel modeling and branching histories.

## Experiments

| Study | What it demonstrates | Notes |
| --- | --- | --- |
| Noise Lab · `#experiments/noise` | Seeded signal sources, shaping, a 2D grayscale map, and a linked 3D grid | [Noise Lab study](docs/studies/noise-lab.md) |
| Terrain Field · `#experiments/terrain` | Seeded height fields, thermal erosion, a 2D survey, analytical surface views, and tiled exploration | [Terrain Field study](docs/studies/terrain-field.md) |
| Scattering Studio · `#experiments/scatter` | Terrain-aware asset populations with independent layers and seeded clusters | [Scattering Studio study](docs/studies/scattering-studio.md) |
| Pathways · `#experiments/paths` | Editable splines projected onto terrain as roads or rivers | [Pathways study](docs/studies/pathways.md) |
| Flow Field · `#experiments/flow` | Particle trails and vector arrows for river currents or atmospheric motion | [Flow Field study](docs/studies/flow-field.md) |
| Voxel World · `#experiments/voxel` | Three-dimensional density fields, ordered shape operations, a live cross-section, and four meshed chunks | [Voxel World study](docs/studies/voxel-world.md) |
| Shader Lab · `#experiments/shaders` | Six terrain treatments and a separate vertex-ripple view, including camera-responsive color and shoreline contact | [Shader Lab study](docs/studies/shader-lab.md) |
| Branching Forms · `#experiments/branching` | Seeded tree and ivy grammars with an inspectable skeleton and distance-based detail | [Branching Forms study](docs/studies/branching-forms.md) |
| Worldlines · `#experiments/worldlines` | A rule-driven branching history with 32 reproducible possible end states | [Worldlines study](docs/studies/worldlines.md) |

## Architecture and performance

React manages navigation and controls; React Three Fiber and Three.js render the scenes. Procedural generation and simulation are separated from rendering so deterministic rules can be verified directly in Node.js.

- A **module worker** prepares the active district first, then nearby districts within a two-district radius. New requests supersede obsolete queued work.
- **Bounded caches** retain generated district models and selected-year snapshots. Nearby districts use detailed architecture and foliage; distant districts use simpler geometry.
- **Shared meshes and instancing** reuse botanical forms and repeated structural parts. Visible foliage instances are packed into reusable buffers.
- The **overview** prepares the terrain and five ecological snapshots once. A worker prepares the next two-year stage of building decay while the current one is on screen. Foliage and ground cover interpolate at up to 30 frames per second.
- The **world renderer** uses multisample antialiasing for silhouettes and filtered shadows for rails, walls and plants. A seeded texture supplies soil grain and grit. Its mipmaps average details smaller than a pixel as the camera pulls back. The renderer adjusts pixel density to canvas size and measured frame time.

| Source | Responsibility |
| --- | --- |
| [src/App.jsx](src/App.jsx), [src/PortfolioPages.jsx](src/PortfolioPages.jsx) | Navigation, overview, and experiment entry points |
| [src/features/after-us/](src/features/after-us/) | District generation, ecology, architecture, decay, lighting, streaming, and world controls |
| [previewModel.js](src/features/after-us/previewModel.js), [WorldCutout.jsx](src/features/after-us/WorldCutout.jsx), [cutoutGeology.js](src/features/after-us/cutoutGeology.js) | Landing-page neighborhood composition, growth loop, rendering, and exposed soil section |
| [src/features/](src/features/) | Individual experiment implementations and optional preset library |
| [scripts/](scripts/) | Deterministic verification scripts |
| [docs/](docs/) | Study notes, tutorials, design decisions, and screenshots |

## Verification

Run `npm run build` to check the production bundle. The available deterministic checks are:

```bash
npm run verify:noise
npm run verify:environment
npm run verify:terrain
npm run verify:voxel
npm run verify:presets
npm run verify:branching
npm run verify:after-us
npm run verify:builder
npm run verify:birds
npm run verify:comparison
npm run verify:building-viewer
npm run verify:debug
```

The After Us check covers district continuity, ecological responses, building placement and aging, structural support, botanical geometry, the continuous day/night cycle, streaming/cache behavior, and the overview's neighborhood proportions and growth loop. Visual review in the browser complements these checks for composition, animation, lighting, and responsive layout.

## Optional cloud saves

Terrain Field and Voxel World include a Firebase-ready personal save/load library. They store compact generator configurations and view settings; loading regenerates geometry from those inputs.

The application works without Firebase. To enable cloud saves, copy `.env.example` to `.env.local`, supply the Firebase Web app configuration, enable Google Authentication and Firestore, and deploy the repository's rules and indexes. See the [configuration guide and verification status](docs/planning/firebase-save-load.md) for the complete workflow.

## Current scope

- After Us is a deterministic visual simulation prototype. Ecological succession and structural damage use simplified rules; debris motion is a visual approximation.
- Growth is computed on each district's local grid. Terrain and infrastructure connect across districts; ecology does not run as one global population simulation.
- Player-built worlds save locally in the browser. After Us cloud persistence and sharing are future work.
- The overview uses a curated showcase configuration. The nine experiments remain standalone studies; Branching Forms and Worldlines are also session-only.

## Project notebook

Start at the [documentation index](docs/README.md) for study notes, implementation decisions, screenshots, and verification references. The [tutorial path](docs/tutorial/README.md) explains the web, React, Three.js, procedural-generation, UI, and persistence concepts. For the current world's visual direction and behavior, see the [After Us design notes](docs/planning/after-us-visual-system.md).
