# How the design changed

In the first scene, clicking a mesh made it lift and rotate. In the final scene, drawing a room can change the light at a fern's root or give a bird somewhere to rest. The revisions below follow what the visitor could do and what the simulation could explain.

## From objects to ground

**Give the geometry a shared source.** The scene study put four meshes under the same camera so a visitor could compare materials, lighting and wireframes. In the terrain lab, a seed and shaping controls produced one array of heights. Both the map and the mesh read that array. A ridge seen from above could now be located in the landscape and reproduced from its settings. [Original scene](https://github.com/wendyyh/Procedural-World-Building/commit/29df91f) · [Terrain revision](https://github.com/wendyyh/Procedural-World-Building/commit/1001d91) · [Generation diagram](planning/procedural-terrain-milestone-1.md#data-flow)

**Change the field and measure the effect.** Thermal erosion moved material from steep cells toward lower neighbors. Padding the simulation before cropping each tile kept adjacent edges aligned. Other studies isolated placement, motion and representation: Pathways deformed a channel that Flow Field could follow, while Voxel World used a cross-section to reveal tunnels a height map could never show. The nine studies each have a working example, controls to change and a visual result to inspect. [Erosion and streaming](planning/procedural-terrain-milestone-2.md) · [All nine experiment records](learning-journey.md#nine-experiments-behind-after-us) · [Study implementation](https://github.com/wendyyh/Procedural-World-Building/commit/b2c58b5)

## From a landscape to a place the player could change

**Give neighboring parcels a shared world.** Roads, railway and water continued across district boundaries. Buildings supplied shade and climbing surfaces, and habitat conditions affected which plants could establish. The visitor's first role was a caretaker: change humidity or sunlight, advance the year, and inspect the same place again. The landing page presented a cutaway of that world. Adding drag and keyboard rotation made the back of a building and the exposed soil visible from the opening screen. [Caretaker world](https://github.com/wendyyh/Procedural-World-Building/commit/bd232f6) · [Diorama controls](https://github.com/wendyyh/Procedural-World-Building/commit/67cb645)

**Put the first room and seed in the player's hands.** The first builder opened on an empty parcel with a kit of rooms, workshops, glasshouses and ruins. A planting acquired an identity and planting year. Ivy attached to its host, and undoing the host's removal restored both together. Local saves let a player leave and return to the same garden. [Builder revision](https://github.com/wendyyh/Procedural-World-Building/commit/265cc49) · [Placement and save design](planning/user-build-approach.md)

**Let the footprint explain the roofline.** The parcel studio added a two-corner drawing tool and a target floor area. On the same 3.5 × 3 m footprint, lowering the target from 36 to 24 m² removes one storey. A foundation on a hillside exposed a different problem. A house now needs a full footprint clear of protected hills and shorelines, including the ground beneath its corners. A pinned fern then lets the visitor compare one root at the same age before and after a house edit. [Playable demo revision](https://github.com/wendyyh/Procedural-World-Building/commit/cbf9bbd) · [Measured floor-area comparison](after-us-final-review.md#two-comparisons-captured-in-the-running-game)

## From seeing an outcome to explaining it

**Expose what each system used to make a decision.** Three debug layers answered different questions. Habitat colors show the model's light, moisture or soil values. The structure viewer shows how a footprint acquires floors, facade bays and a roof. The bird inspector identifies the chosen food or resting site and draws the remaining flight path. A side-by-side environment comparison holds buildings, plants, camera and year fixed while one climate input changes. [Debug controls](../README.md#after-us-world) · [Comparison checks](../scripts/verify-comparison.mjs) · [Building-stage checks](../scripts/verify-building-viewer.mjs)

**Give the bird flight a control case.** The old garden wall became a paired experiment. Excluding its top from the perch candidates leaves the masonry and shrubs in place. On `courtyard-8`, fruit from the same shrub lands on masonry in one run and beside a fence post in the other. On `wetland-9`, changing the permission leaves the landing unchanged. The landing ring and year-five readout let a visitor distinguish a delivered seed from one that germinated. [Field-study revision](https://github.com/wendyyh/Procedural-World-Building/commit/ebf04f5) · [Paired screenshots](after-us-final-review.md#reproducing-the-wall-study)

**Let the visitor compare sites before the house goes up.** The virtual player became accessible from the neighborhood in a temporary world. Its survey panel gained the chosen coordinates and score, meadow light, birch moisture and the next growth interval. Automatic playback could advance past the first decision while the visitor was reading. The survey now opens paused. On the default seed, switching from daylight to proximity moves the selected site from (2, 0) to (0, 0) among the same 14 eligible sites. The final editing pass also enforced the four-storey limit in the neighborhood editor while preserving older saves. [Neighborhood entry](https://github.com/wendyyh/Procedural-World-Building/commit/160a39a) · [Live readings](https://github.com/wendyyh/Procedural-World-Building/commit/8a5b512) · [Playback and storey fixes](https://github.com/wendyyh/Procedural-World-Building/commit/4795d55)

**Start with a seed and keep both outcomes in view.** The overview now leads with **Follow a seed**. **Build a parcel** opens the editor directly. Previously the first flight disappeared when a visitor switched wall access. At year five, the selected flight now has a rust line and a round landing ring. The preceding flight has a dashed blue line and a diamond. Switch wall access on `courtyard-8` to compare the wall and fence post, then try `wetland-9` to see the two conditions share a single trace. [Garden wall study](https://after-us-sigma.vercel.app/#field-study)

**Explain the house site in the player’s own survey.** A visitor used to have to interpret negative ranking scores to tell why the player picked one site. The player now says how many sites fit and whether the choice preserves daylight or shortens the distance to the parcel centre. The chosen and next-best sites show added shade or metres for the active priority. [Virtual player](https://after-us-sigma.vercel.app/#virtual-player)

## Making succession readable in the overview

The earlier loop grew vegetation around buildings held at a single weathering age. The revised loop runs for 68 seconds across 80 simulated years: trees establish at different times, and the architecture advances through two-year decay stages. A later rendering pass moved preparation of the next decay stage into a worker. Filtered shadows, antialiasing and distance-filtered soil grain help rails and roof edges stay readable as the camera pulls back. [Succession change](https://github.com/wendyyh/Procedural-World-Building/commit/160a39a) · [Rendering change](https://github.com/wendyyh/Procedural-World-Building/commit/72e8f5f)

## An alternative explored on the archipelago branch

The coastal prototype tried the building rules on three islands. Boat sheds needed a sheltered landing, signal houses needed high ground, and changing the tide could submerge a seed's landing site. The next revision put shared ecosystem controls beside the atlas and mapped light, moisture and soil onto exposed ground. An opacity slider let the shoreline remain visible through the survey colors. The slider's drag behavior was refined and a duplicate legend was removed. The submitted website follows the urban neighborhood and garden wall. This screenshot preserves the coastal prototype's final atlas view.

![Prototype atlas with three labeled islands, a moisture overlay at 54 percent opacity and the shared environmental controls.](assets/screenshots/archipelago-moisture.jpg)

## Reading the ground where the berry lands

The first comparison traced two flights. The revised view frames the landing area more closely and records the surface beside each selected perch. On `courtyard-8`, the wall catches one berry on its coping while a second lands in soil and puts out leaves in year 3. On `wetland-9`, the two paths still coincide. The neighborhood now offers a five-year replay at its own old wall.

An A/B humidity check revealed that the parcel-wide coverage reading stayed fixed while individual ferns changed. Both views now mark one root and show its modeled growth beside the local field reading. Empty ground uses the same centre sample in both runs. Empty structure populations have no condition percentage, and the starter-layout action applies only to parcels with editable starter structures.

## From watching one berry to building habitat

The city miniature now shows the year from its own 80-year succession clock. Reviewing the intermediate years revealed black silhouettes where roof plants had just emerged. Initializing their instance colors before the first draw restores the sage and grass tones already assigned to those species.

The garden study starts with the bird at the shrub. Its label follows the flight, then gives way to the perch and the landing. Visitors can jump to the paired results, and reduced-motion visitors arrive at the results directly. The wetland garden still sends both berries to the same spot.

![Courtyard garden with the current flight to soil, the previous flight to the wall coping, and the two modeled seed outcomes.](assets/screenshots/garden-paired-outcomes.jpg)

The first room introduces the roof as a perch. The first meadow introduces food. Room settings sit behind a disclosure, fern samples show relative vigor, and unavailable sites give their placement reason. Birdwatching separates additions from existing habitat. Advancing the parcel changes its saved year. Replaying the garden visit opens a temporary observation.

In the neighborhood, the map identifies the viewed parcel and year, remembers the landmark destination and offers a return to the edited parcel. The temporary player's current action and its outcome appear together. Its candidate map, scores and site priority remain available in **Trace decision**.

The neighborhood opens with the map in view. Opening **Ecosystem** now reveals the environment, season, building decay, vegetation growth and world generation controls together, with time and lighting first. Visitors can collapse each group independently while comparing settings.

## What a reviewer can replay

The final film pairs each demonstration with a chapter and timed narration. A public web build opens the same interactive studies, so a reviewer can repeat the comparisons in the film. The repository guide adds the learning journey and links all nine studies to their controls, screenshots and notes. [Film and narration](../README.md#final-submission) · [Public submission links](https://github.com/wendyyh/Procedural-World-Building/commit/e7056bf) · [Nine-study retrospective](https://github.com/wendyyh/Procedural-World-Building/commit/d9df48b)
