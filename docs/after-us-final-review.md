# After Us · Final review

**Review question** · When people leave, how does the architecture they leave behind change where the next plant can grow?

## Film and narration

The silent film has eight chapters. The timed script follows continuous playback. The extended script uses the same film with four pauses for discussion.

[Final film (MP4)](../After-Us-Final-Review.mp4) · [Timed narration (3:30)](After-Us-Presentation-Script.txt) · [Extended presentation (about 5:40)](After-Us-Presentation-Script-Extended.txt)

| Film time | Chapter |
| --- | --- |
| 0:00–0:30 | Who inherits the places we build? |
| 0:30–1:00 | A room from two corners |
| 1:00–1:26 | Growth at one root |
| 1:26–2:02 | Watch the virtual player build |
| 2:02–2:30 | The garden wall experiment |
| 2:30–2:56 | Live parcel birdwatching |
| 2:56–3:18 | Replay the berry flight |
| 3:18–3:30 | Credits |

## Precedents, evidence and the change to the design

**A visual precedent.** Noio's *Cloud Gardens* invites the player to place seeds and discarded objects in miniature urban scenes. Its campaign uses foliage coverage as a condition for progression. After Us borrows the intimate viewing distance and the legibility of a single object. Here the wall also enters a bird's choice of perch. Holding the composition still while a berry lands in two different places makes that change of purpose visible. [Developer's description of Cloud Gardens](https://store.steampowered.com/app/1372320/Cloud_Gardens/)

**An urban point of comparison.** At Berlin's Natur Park Südgelände, dry grassland, tall herbs and woodland developed among the remains of a railway yard. This real landscape offers a way to read the game's tracks, meadow openings and shaded edges as different habitats. The comparison was added during final review. The fictional parcel and its species coefficients were designed separately. [Grün Berlin on the habitats at Südgelände](https://www.natur-park-suedgelaende.de/en/environment-urban-nature/protected-areas-for-flora-fauna/)

**An ecological study.** Karen Holl compared branch perches, crossbar perches and open pasture in Costa Rica. More animal-dispersed seeds arrived beneath branch perches. Seedling counts were similar across treatments. This finding informed the redesign of the final field study: record delivery and germination separately, and let a guest run both conditions. The paper concerns pasture restoration. Our fictional wall tests a design question about urban remnants. Its scores, thresholds and years to first leaves are authored assumptions. [Holl, Restoration Ecology, 1998](https://doi.org/10.1046/j.1526-100X.1998.00638.x)

## Reproducing the wall study

Open `#field-study`. A seed fixes the ground, water, wall, fence-post candidate, shrubs and random sequence. Both conditions evaluate the same parcel. **Wall excluded** removes the two wall-top candidates from the bird's choices and leaves the physical wall in place. Fruit value and travel distance rank pairs of shrubs and perches. A trip delivers one seed, then the landing surface and habitat determine germination. The seed menu contains deliberately selected examples, not a statistical sample. A custom seed can be loaded with `?seed=my-parcel#field-study`. The study uses its own empty parcel and writes no player saves. [Visit and landing rules](../src/features/after-us/wallGardenModel.js) · [Repeatability checks](../scripts/verify-birds.mjs)

| Seed | Wall available | Wall excluded | What to point out |
| --- | --- | --- | --- |
| `courtyard-8` | Shrub 2 → old wall. The berry lands on the wall coping. | Shrub 2 → fence post. First leaves in year 3. | Same fruit source, different landing surface. |
| `after-us-city` | Old wall. First leaves in year 3. | No available perch, so no seed is delivered. | The wall enables this trip. |
| `wetland-9` | Fence post. First leaves in year 3. | Same post, landing and year. | Wall access has no effect on this trip. |
| `river-walk` | The seed lands on masonry. | The seed lands underwater. | Delivery succeeds twice and neither seed germinates. |

In the live study, switch wall access to keep the previous flight in view as a dashed blue line with a diamond at its landing. A shared flight has a single trace. Both captures below show `courtyard-8` at year 5 with the same camera. Follow the rust-colored line from the labeled berry shrub to each landing ring.

| Wall available | Wall excluded |
| --- | --- |
| ![Flight from the berry shrub to the old brick wall; the landing ring rests on the wall top.](assets/screenshots/perch-study-wall-available.jpg) | ![Flight from the same berry shrub to the fence post; a seedling grows inside the landing ring beside the post.](assets/screenshots/perch-study-wall-excluded.jpg) |

## Two comparisons captured in the running game

- **Change only the floor-area target.** On a 3.5 × 3 m footprint, 36 m² produced four floors and a height of 7.80 m. Reducing the target to 24 m² produced three floors and a height of 5.85 m. The building keeps whole floors, so the resulting total area can exceed the target.
- **Change only the automatic player's priority.** From the neighborhood, select **Watch virtual player build**. The first survey opens paused. Open **Trace decision** to inspect the candidate sites. Change **House site priority** to compare the two locations, then choose **Next action** for one step or **Run player** for the rest of the tour. On the first stop of seed `after-us-city`, 14 of 81 sampled sites could fit the house. Preserve daylight selected (2, 0). Near parcel centre selected (0, 0). Both choices used the same eligible sites. The scores use different units, so compare the selected locations and shadows.

## What the runtime computes

The virtual player's **Environment parameters** panel opens with the survey. It shows the chosen site and its score, then the planting site's light or moisture and the next five-year interval. The climate settings stay visible below these readings.

| System | Inputs and algorithm | Evidence and limits |
| --- | --- | --- |
| Terrain | A seeded three-octave simplex field, three thermal erosion iterations, and shaped river, ridge and reserve masks produce the height grid. Saved footprints level the ground under existing houses. | Switch landform at a fixed seed. The land-use mask constrains where a new footprint can go. The earlier hillside foundation is a documented reason for that constraint. [Terrain implementation](../src/features/after-us/neighborhoodTerrain.js) |
| Buildings | Player footprint and target area determine floors. A floor adds 1.95 m. Residential frontage normally gets max(2, round(width / 1.8)) bays per floor. Roof profile is an explicit choice. | The six named designs are preset parameter sets. Parameter comparison holds seed fixed. Seed comparison holds the shape fixed and varies finish details. Saved placement IDs also seed detail, so replay an identical save for an exact comparison. [Footprint rule](../src/features/after-us/parcelTools.js) · [Housing rules and presets](../src/features/after-us/housingDesigns.js) · [Geometry](../src/features/after-us/districtGeometry.js) |
| Weathering | Age and exposure enter an exponential curve scaled by material resistance. Damage advances a seeded fracture profile. Roof tiles depend on structural support. | The Parcel inspector computes a same-year alternative by changing material only. These rates and resistance values are design choices in a stylized simulation. [Damage and support](../src/features/after-us/buildingModel.js) |
| Plant growth | Each planted source has its own repeatable random stream. Ground candidates spread around that source. Age, reach, species vigor, density, soil and community scale growth. Attached ivy follows the supporting wall. | An empty player parcel needs a planting. A planted birch has one tree candidate. The nearest retained sample drives the growth readout; several samples can contribute to a meadow. [Seed scatter and maturity](../src/features/after-us/plantedEcology.js) · [Growth calculation](../src/features/after-us/worldModel.js) |
| Habitat and birds | Meadow samples reach feeding eligibility at growth 0.25. Tree perches require growth 0.30. Roof perches require surviving support. Population capacity is the minimum of food sites, perches and 12. | Capacity indicates potential population. The observer shows actual arrivals, target changes and remaining paths. [Habitat and agent state](../src/features/after-us/birdModel.js) · [Flight paths](../src/features/after-us/birdFlight.js) |
| Virtual player | The six-stop brief is fixed. At each placement the player scans a 9 × 9 grid, filters invalid positions and takes the highest scoring eligible site. Equal scores keep the earliest site in scan order. Subsequent planting, waiting and departure depend on current habitat. | The search overlay draws the same cells used by the decision. The default house score minimizes summed light loss over dry sampled cells with at least 0.05 change. The alternative minimizes distance to the parcel centre. Switching priority pauses the player so the two choices can be compared before building. Meadow scores favor light. Birch scores favor moisture and a preferred meadow spacing. Habitat counts are local; birds can travel farther. [Decision policy](../src/features/after-us/virtualPlayer.js) |

## Authorship, references and external material

- **Design direction documented in the project conversation** · Empty parcels, player-drawn footprints, six-house coverage, level building land, irregular water reserves, birdwatching and readable reasons for decisions.
- **AI assistance** · Codex contributed implementation code, numerical heuristics, interface copy, tests and the review notes. The 36 m² default, four-floor cap, species thresholds, candidate scores and other coefficients are explicit design assumptions. The running game evaluates JavaScript rules. Palette, camera composition, the six briefs and the tour order are authored inputs.
- **Visual reference** · *Cloud Gardens* informed the diorama and interaction direction. The reviewed After Us scene constructs its buildings, foliage, birds, terrain and water in code. The project file inventory contains the bundled font and documentation screenshots. [Cloud Gardens](https://store.steampowered.com/app/1372320/Cloud_Gardens/)
- **Runtime dependencies** · Three.js (MIT) renders the meshes. React (MIT), React Three Fiber and Drei (MIT) handle UI, scene composition and controls. Jonas Wagner’s simplex-noise (MIT) provides the noise primitive. Vite (MIT) builds the application. The wider project includes the Firebase JS SDK (Apache-2.0) for optional preset services. [Three.js](https://github.com/mrdoob/three.js) · [React](https://github.com/facebook/react) · [Fiber](https://github.com/pmndrs/react-three-fiber) · [Drei](https://github.com/pmndrs/drei) · [simplex-noise](https://github.com/jwagner/simplex-noise.js) · [Installed dependency record](../package-lock.json)
- **Type** · Kalam Light, Indian Type Foundry, is bundled under SIL OFL 1.1. The UI stylesheet requests Manrope and DM Mono from Google Fonts, both SIL OFL 1.1. [Bundled Kalam license](../public/fonts/kalam/OFL.txt) · [Manrope license](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt) · [DM Mono license](https://github.com/google/fonts/blob/main/ofl/dmmono/OFL.txt)
- **Film** · Weicong Hong directed *After Us*. Codex assisted with implementation and video production. The film is silent and both scripts are written for live narration.
