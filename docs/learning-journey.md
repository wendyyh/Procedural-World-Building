# How After Us took shape

After Us began with an orbitable scene and ended with a question a visitor can test: can a wall change where a bird drops a seed, and whether that seed grows? The nine studies below explain the techniques. For the changes between versions, follow the [design iteration record](design-iterations.md), from the first terrain mesh to the playable parcel, bird inspector and garden wall comparison.

## Nine experiments behind After Us

The first prototype was a scene with sample geometry and an orbit camera. The nine studies below are in the order visitors see them in the portfolio. Each isolates a question that is harder to answer once terrain, buildings, plants and birds all share the screen. [First scene](https://github.com/wendyyh/Procedural-World-Building/commit/29df91f) · [Interactive experiment index](https://after-us-sigma.vercel.app/#experiments)

### Finding a landscape and deciding what belongs on it

**01 · Noise Lab.** What makes a patch of numbers read as a ridge? Switch from white noise to simplex at the same seed and watch the grayscale map alongside the displaced grid. Neighboring simplex samples form continuous shapes. Because both views use the same samples, a bright band on the map can be traced to a particular ridge. That habit of showing the underlying field alongside the landscape returns in the habitat debug view. [Try Noise Lab](https://after-us-sigma.vercel.app/#experiments/noise) · [Study notes and screenshot](studies/noise-lab.md)

**02 · Terrain Field.** Keep the island seed fixed and toggle thermal erosion. Material moves off steep slopes, and the survey reports how much moved. Changing the seed at the same time would make it hard to tell what erosion did. The fixed-seed comparison became a way to explain a design change, from reshaping this island to comparing two perch conditions in the final world. [Try Terrain Field](https://after-us-sigma.vercel.app/#experiments/terrain) · [Study notes and screenshot](studies/terrain-field.md)

![Terrain Field showing the island and the survey used to inspect its heights.](assets/screenshots/terrain-field.jpg)

**03 · Scattering Studio.** A target tree count says little about where those trees belong. Tighten the slope limit or raise the required clearance above water and fewer candidate sites qualify. Switching on a clustering mask then changes the pattern across eligible ground. After Us asks a related question at a smaller scale: once the player plants a fern, what conditions does that particular root experience? [Try Scattering Studio](https://after-us-sigma.vercel.app/#experiments/scatter) · [Study notes and screenshot](studies/scattering-studio.md)

### Shaping a route, following it and looking below the surface

**04 · Pathways.** Drag one control point on the plan and follow its bend in the 3D view. Road mode levels a corridor around the spline. River mode cuts a channel whose width and depth can be adjusted separately. A route occupies a strip of land, which also explains why the parcel builder checks an entire house footprint against streets and waterways. [Try Pathways](https://after-us-sigma.vercel.app/#experiments/paths) · [Study notes and screenshot](studies/pathways.md)

**05 · Flow Field.** Open river mode after editing a bend in Pathways. The particles follow the current spline. Arrows expose the direction at each point, while longer trails show where those local directions take a particle over time. The final bird inspector answers a similar visual question for a different model: its route shows where the bird is going, and its decision history explains why it chose that destination. [Try Flow Field](https://after-us-sigma.vercel.app/#experiments/flow) · [Study notes and screenshot](studies/flow-field.md)

**06 · Voxel World.** A height map can give a hilltop one elevation, but it cannot also describe a tunnel directly below it. This study assigns density throughout a volume. Change the order of an overlapping solid and a tunnel cut, then move the cross-section through them to see which material survives. Voxel sculpting remains a standalone exploration. The neighborhood uses a height field for the ground and separate geometry for its buildings. [Try Voxel World](https://after-us-sigma.vercel.app/#experiments/voxel) · [Study notes and screenshot](studies/voxel-world.md)

### Making a rule visible

**07 · Shader Lab.** The same hillside tells two different stories when colored by elevation or by slope. A high plateau stands out in the elevation ramp, while its steep edge stands out in slope analysis. Switching the material leaves the terrain samples in place. After Us uses this same inspection technique for light, moisture and soil: select a field and read it on the parcel where a plant grows. [Try Shader Lab](https://after-us-sigma.vercel.app/#experiments/shaders) · [Study notes and screenshots](studies/shader-lab.md)

**08 · Branching Forms.** Hide the foliage and increase the grammar by one iteration. The skeleton reveals which segments split and how branch angle and length decay shape the canopy. Switching viewing distance shows how many branches and leaves can be omitted while the silhouette remains legible. The tree and wall-ivy grammars are standalone studies. In the final parcel, ivy instead follows the wall the player gives it, so moving its host moves the planting too. [Try Branching Forms](https://after-us-sigma.vercel.app/#experiments/branching) · [Study notes and screenshot](studies/branching-forms.md)

**09 · Worldlines.** Five decisions, each with two choices, produce 32 possible endings. Reuse a seed and path code to reproduce an ending, then change the last choice to see how the same starting history can diverge. The garden wall experiment narrows that question to one decision a visitor can inspect on screen: with the same shrub and ground, what changes when the bird loses access to the wall perch? [Try Worldlines](https://after-us-sigma.vercel.app/#experiments/worldlines) · [Study notes and screenshot](studies/worldlines.md)

## From a generated neighborhood to a player's decision

The neighborhood preview could show a ruin becoming overgrown, but a visitor watching it could do little to explain which choice caused a particular change. The builder introduced player-drawn rooms and individually planted roots. On a 3.5 × 3 m footprint, changing the target floor area from 36 to 24 m² reduces the building from four floors to three. Pinning a nearby fern at year five lets a visitor test whether that edit changed the light at its root. A fern outside the changed shadow can give the same reading twice. [Builder milestone](https://github.com/wendyyh/Procedural-World-Building/commit/265cc49) · [Recorded comparisons](after-us-final-review.md#two-comparisons-captured-in-the-running-game)

One placement problem was a foundation on a hillside. Checking the whole footprint against the terrain designation now keeps new houses off protected hills and shorelines. The habitat debug overlay answers a different question: where does the simulation assign light, moisture and soil quality? The overlay makes these values visible even when the rendered shadows look convincing. [Placement rules](../src/features/after-us/builderModel.js) · [Debug views](../README.md#after-us-world)

## A seed can arrive and still fail to grow

The garden wall study separates an animal's delivery of a seed from its establishment. That distinction came from Karen Holl's perch study, where more seed arrivals under branch perches did not produce a corresponding increase in seedlings. In After Us the scoring rules and growth thresholds are authored assumptions. [Research and design rationale](after-us-final-review.md#precedents-evidence-and-the-change-to-the-design)

```mermaid
flowchart LR
  A[Same shrub and terrain] --> B[Wall perch available]
  A --> C[Wall perch excluded]
  B --> D[Seed lands on masonry]
  C --> E[Seed lands by fence post]
  D --> F[No germination]
  E --> G[First leaves in year 3]
```

This diagram follows one seed, `courtyard-8`. The wall stays standing in both runs. On `wetland-9`, the bird chooses the post under either condition. Keeping that second example shows visitors when the design choice makes no difference. The final review also exposed a timing problem: the virtual builder could choose its first site before anyone could compare the two priorities. The survey now opens paused, with the candidate grid and scores visible. Visitors can change the priority and then advance one action. [Paired screenshots and reproduction steps](after-us-final-review.md#reproducing-the-wall-study) · [Final demo revision](https://github.com/wendyyh/Procedural-World-Building/commit/4795d55)

## Contributions and assets

Weicong Hong directed the project and chose the design question, interaction priorities and presentation. Codex assisted with implementation, simulation coefficients, interface text, tests, video production and documentation, including this retrospective reconstructed from repository evidence. The miniature buildings, terrain, plants and birds are generated in code. Kalam Light is bundled, and the stylesheets request Manrope and DM Mono from Google Fonts. The reference games and ecological research informed the design. [Software, fonts, references and credits](after-us-final-review.md#authorship-references-and-external-material)
