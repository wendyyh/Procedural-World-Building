# How After Us took shape

After Us began with an orbitable scene and ended with a question a visitor can test: can a wall change where a bird drops a seed, and whether that seed grows? The examples below trace the design decisions through the project history.

## From a mesh to a repeatable landscape

The first scene contained sample geometry. Terrain Field introduced a seed, noise frequency and multiple octaves to control the shape of an island. A 2D height map and a 3D mesh read the same field. Holding the seed fixed made it possible to see what an erosion pass did to a ridge. That same comparison method became central to the final project. [First scene](https://github.com/wendyyh/Procedural-World-Building/commit/29df91f) · [Terrain Field and its controls](studies/terrain-field.md)

![Terrain Field showing the island and the survey used to inspect its heights.](assets/screenshots/terrain-field.jpg)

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
