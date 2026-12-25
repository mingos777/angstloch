# Roadmap

What is wanted next, roughly in the user's order, and what was rejected. Finished features are documented in `docs/` (the README is for getting started), the rules of the code base and how we work in `CLAUDE.md`, and designs in progress in `designs/`, one file per feature.

## Next up

Nothing is picked yet: the next feature comes from the backlog.

## Backlog

Roughly in the order the user wants them. Each needs a design talk before it is built.

### Caves

- **Rooms and templates inside caves** are a composition now: `digCellularCave` or `digNoiseCave` in an area, a room placement step, then `digVeins` (which enters the rooms) or `digCorridors` (which joins the cave as a stand-in). A preset key for it on `generateCave` is not wanted yet.
- **Water and lava**: needs new `Tile` values and a rule that keeps lakes from cutting the map in two. Much later.

### Forests and roads

All of this is optional follow-up to the finished forest.

- **Glades and pools**, now that the streams exist (see Ponds, lakes and swamps; a pool in a clearing or at a stream tile was the design in mind, and found glades were to be dropped), depending on the clearing code: natural openings in the forest, such as a drained lake bed or a pond, made from the clearing shapes. Pools need a water tile (see Water and lava) and a rule that keeps them from cutting the map in two. A found-glade mode (detecting the openings that the noise already leaves) belongs here. Needs a design talk.
- **Forest connectivity and regions.** Left out on purpose until the user has seen what forests come out. If wanted, the cave's region and tunnel code would move into a shared directory, with `connect` defaulting to `'none'`, since forests are usually see-through.
- **To check: tributaries that overlap the main stream.** The user saw a tributary run over the main stream and make a loop, after the move to steps. It is thought to predate the pipeline (not checked), so it likely sits in how `buildStreams` places and grows tributaries (`src/streams/build-streams.ts`). Not wanted, though not a big issue; the user would rather tributaries never did that. Whether it can also happen between two tributaries is unchecked. Not for the session it was reported in; it needs a look and a design talk first.
- **Areas for the forest steps** (`layStreams`, `layRoads`, `placeClearings`, `placeTemplates`), as `plantTrees` and the underground feature steps have. Clearings as plots would come with it: they are ragged, and a plot is a rectangle.
- **Rivers in other generators.**
- **Roads with a wide `streamMargin` on small maps.** A riparian forest wants roads to keep `reach.max` tiles (10 by default) off a stream, but the crossing planner was tuned at a margin of 1. Over 200 seeds of `npm run check:forest` (80 by 50) with no tributaries, margins up to 4 are as clean as 1, but 6 turns a road sharply on 12 seeds and 10 on 33; with 2 tributaries, a margin of 8 gives 25 sharp turns, 21 roads along water and 10 with tiles given back to water (crossings squeezed into the forks where tributaries join, road ends sliding far along the border, a road hugging the inside of a bend after its crossing). On 80 by 25 a margin of 8 or more can leave `planCrossings` no crossing at all, and the road is left as grown, down the floodplain; that is why the riparian example in the forest docs narrows the reach to 6. Its constants (`SLIDE`, `WINDOWS`, `LONGEST`, the bank check) would need a look. Needs a design talk.
- **Roads and streams that route round rock** (see Hills in `docs/steps/lay-ridges.md`): `layRidges` keeps off roads and streams laid before it, but a road or stream laid after it stamps a pass or a gorge through the rock. Routing round the ridges instead would allow layouts that are not possible otherwise, such as a track forced along a valley. It is the same mechanism as the shore's roads that end at the sand. Needs a design talk.
- **Templates and roads**: a "road connection" cell that joins a road to a template; routing roads and streams round a template (today a template is placed after them, on a spot clear of roads and water).
- **Templates in other places**: in other generators' clearings, and in caves.
- **Roads in other generators**: the `src/roads/` module (`buildRoads`) is meant to be reused by the village and the town. `RoadNetwork` is currently internal; export it when a generator needs it.

### Village, town and castle

`generateTown` and its steps are done and documented in `docs/generators/town.md`. Follow-ups, each needs a design talk:

- **Village preset**: `generateVillage`, a handful of buildings round a green or along a road, no walls. Today a village is a composition: `plantTrees`, `layRoads` and `placeBuildings` with `joined: 0` (see the Villages section of the town page).
- **Gate positions**: `layTownWall` takes a count of gates per side; exact positions as an option were in the design and are not there yet.
- **A square that lines up with the gates**: `placeSquares` could prefer a spot whose sides span the gates of a town wall, so that fewer gate streets need a bend on their way to the square.
- **Main streets that bend along a straight run**: they bend only where they meet the spine or the square now.
- **Not yet**: towers on the wall, a moat, suburbs outside the wall, buildings other than rectangles, road tiles other than `Road` for `placeBuildings`.
- **Castle or fortress**: probably a variant of the town machinery (concentric walls, towers, gatehouse, keep, courtyards).

### Graveyards, follow-ups

`generateGraveyard` and its steps are done and documented in `docs/generators/graveyard.md`. All optional:

- **Winding paths** for a garden cemetery: `placeGraves` lays rows along any road today, but only on a map without blocks.
- **A monument at a crossing**, where the main paths meet, and other small things, such as benches and lamps. A game places them itself for now.
- **A crypt that leads down** to a catacomb level: multi-level maps are left to the game, which has the tombs as rooms to put its stairs in.
- **Decay**: a ruined graveyard, with the question of ruins as a whole.
- **Trees round a square** in towns: `layAvenues` goes along streets only, not along the edges of a market square.

### Farmland, follow-ups

`generateFarmland` and its steps are done and documented in `docs/generators/farmland.md`. All optional:

- **The yard in the largest field**: it goes in a field picked at random, and large farm buildings from templates may find no room in a small one (a barn of 9 by 6, a sty and a house failed on 22 of 200 maps of 80 by 40). It needs an option of `AreaSpec` that picks plots by size.
- **Fields split by a hedge but with none round them** (`split` without `around`): `layHedges` marks no garden there, so no crop is planted.
- **Farmland round a village**, once there is a village preset.

### Mines, follow-ups

All optional:

- **Symmetry** for mines was deferred; it would fit the cave's layout symmetry.
- **Cave-ins**: parts of a mine cut off by a collapse, which the always-connected rule rules out now.
- **Mixed layouts**, for example pillar halls joined by a fishbone: two layout steps, each in an area of its own, then `digVeins`, in a pipeline of your own. The preset takes one layout only, and no array of layouts is planned.

### More generators

Wanted, not designed yet. Each needs a design talk. Prison and sewers, needed by the user's own game, came first and are done.

- **Prison**: became the `placeCellBlocks` step, see Cell blocks, follow-ups.
- **Sewers**: became the `digSewers` step, see Sewers, follow-ups.
- **Graveyard**: became the `generateGraveyard` preset, see Graveyards, follow-ups.
- **Ruins**: a decayed dungeon, town or building. Whether it is a generator of its own or an option on the existing ones is open (see the open questions below).
- **Farmland, orchard and vineyard**: became the `generateFarmland` preset and its steps, see Farmland, follow-ups.
- **Mountains, ravines and canyons**: noise ridges and cliffs with passes and trails. `layRidges` (rock as `Tile.Stone`, never cutting the ground apart) may be most of it, with denser, thicker ridges; a cliff tile is decided if it needs one.
- **More of the shore** (see `docs/steps/lay-shore.md`): piers and ports, islands and sandbars, rocks in the sea, cliffs, and the shore in other presets than the forest.
- **Large building**: one building that fills most of its area, with halls, corridors, wings and inner courtyards, and rooms that share thin walls, which neither `placeBuildings` (small houses) nor the dungeons (rock between the rooms) make. For a manor, an inn, a monastery, barracks or a tower, and the keep of the castle (see Village, town and castle).
- **Chasm**: a cave or dungeon split by a drop, crossed by a few narrow bridges: seen and shot across, but not walked. Needs a tile of its own; with tile options it may also make rivers of lava and underground rivers (see Water and lava).
- **Camp**: tents round a fire in a clearing, inside a palisade, for bandits, an army or goblins. The palisade is `layTownWall` with a `tile`, and the tents are small templates; what is new is placing things in a ring round a center, which would also make stone circles and round village greens.
- **Temple**: a symmetrical, monumental plan, with a nave, colonnades, side chapels and a sanctuary at the end. Perhaps a variant of the large building.
- **Hedge maze or formal garden**: `digMaze` cut into hedges instead of rock, to go with a manor or a castle. Mostly a matter of tile options.

Decisions:

- **Strict template fields in 2.0.0.** Every step that takes templates should reject the fields meant for other steps (the dungeons' `positions` and `areas`, the forest's `clearing`, `chance` and `margin`, the town's `placement` and `setback`). The dungeon steps ignore them today; making them throw breaks code written against 1.x, so it waits for the next major version. Until then the existing behavior stays.

- **Tiles reported as `Tile` until 2.0.0.** Tile options take tiles of the game's own (`TileValue`), but `Grid#get` and `MapState.base` still say `Tile`, though they may hold such a value. Widening them to `TileValue` breaks a game's exhaustive switches and lookups over `Tile`, so it waits for the next major version.

- **New terrain tiles are decided when a generator needs them**, not in one batch up front. Add new values, never renumber.
- **Analysis helpers** (distance maps, farthest tile, dead ends, connectivity checks), should they ever be written, stay private, inside `src/`, and are not exported from `src/index.ts`.

Open questions:

- **Ruins**: a "post-processor" would be a function or option that takes a finished map and changes it, such as breaking gaps in the walls with noise and scattering rubble or trees, instead of generating one from scratch. It would break the rule that results are composed by the caller, so the user is unsure about it. The alternative is a `ruined` option (with a decay amount) on the generators that make buildings.

### Sewers, follow-ups

All optional; each needs a design talk.

- **Round cisterns**, besides the rectangular ones.
- **A cistern step of its own**, for maps without a sewer, built on the same basin code (`layCistern`).
- **Sluice gates and the like**: separate steps, designed separately, not options of `digSewers`.

### Cell blocks, follow-ups

`placeCellBlocks` is done and documented in `docs/steps/place-cell-blocks.md`. Optional follow-ups:

- **A T-shaped block corridor**, with cells along three sides.
- **Extra entrances**: an option for more than one entrance per block (default 1).

### Dungeons, follow-ups

- **Empty parts as plots**: a chance for `placePartitionedRooms` to leave parts of its partition without a room, marked as plots for a later step (a cave, a maze). An `area` does most of it already: every one of 40 maps of 80 by 50 at the defaults had a free rectangle of at least 150 tiles. What plots add is an area sized to the gap. It waits until a dungeon needs it.
- **Known limits** worth fixing: rooms for a maze in a smaller area cannot be made to land in that maze's area (two steps pick their spots on their own); a room whose wall touches a feature directly cannot open straight into it, since a corridor needs a free tile between; a mine of rings fills the map, so `'beside'` caverns fail on most such maps unless `count.min` is 0.
- **Veins**: best of several routes per vein; halls only 4 tiles apart take one vein at a time through the gap, and wide veins (3) need the whole gap, so a crowded map gets fewer extras.
- **Corridor-first dungeon**: tunnels laid first (straight, lattice-friendly), rooms sprouted off them where they fit, with doors, and dead ends where none fit. It is kept only if it makes dungeons clearly distinct from `placeScatteredRooms`, `placePartitionedRooms` and `placeClusteredRooms` with `digCorridors`, and from a mine with rooms; otherwise it is dropped. Needs a design talk.

### Catacombs, follow-ups

`digCatacombs` is done and documented in `docs/steps/dig-catacombs.md`. Optional follow-ups, each needs a design talk:

- **Decay**: collapsed stretches of gallery and rubble, once the mine's cave-ins exist.
- **A standalone `digNiches`** for other maps, built on the niche code (`carveNiche`).
- **Entering cell blocks**: today a block inside a catacomb's area is sealed in by the reserved rock, and its docs say to keep blocks out. The galleries could enter a block as they enter the rooms placed before, through a passage from the tile in front of its entrance; where the opened entrance is recorded is open, since `roomExits` needs a room and the block corridor is none.

### Ponds, lakes and swamps

Streams and rivers are done. What is left is standing water, which the stream code now allows: a pond or lake centered on a stream tile (the design already has `at: 'stream'`), possibly with the stream flowing through it or ending in it, and swamps, which are done (`floodSwamp` and `generateSwamp`, in `docs/generators/swamp.md`); ponds and lakes, swampy or clear, with optional reeds, are meant to reuse the bands of `floodSwamp`. The earlier idea of pools in clearings (a smaller ragged oval clipped to keep a bank of ground) still fits. A pool must not cut the map in two, which `buildFootbridges` already guards for streams. Fords are open. Needs a design talk.

- **Fords in swamps**: not wanted for now. `npm run check:swamp` found the deep water of a swamp at its defaults (`deepLevel: -0.55`, 6% of the map deep) cutting the land on none of 200 seeds, with or without a stream; wetter swamps are cut more and more often: `deepLevel: -0.45` (12% deep) on 10 seeds with up to 4% of the land apart, `-0.35` (19% deep) on a quarter of the seeds with up to a fifth apart, and 1 octave (20% deep) on a sixth with up to nearly half apart. Fords would turn the narrowest deep crossings shallow until the land is one piece.

### Mazes and rooms

The first iteration of rooms inside mazes is done. Still open, from earlier sessions: mazes inside dungeon rooms, cellular automata inside rooms, and a shared "region" abstraction that several generators could use.

## Rejected

- **Multi-level dungeons.** The game generates the individual levels and joins them.
- **Wilderness or overworld.** Usually a single level, and games often make it by hand, so it is not worth a generator here.
- **A separate noise package.** The forest needs a default noise, and the code is small and isolated in `src/noise/`.
- **Sub-pipelines.** Running a pipeline on a smaller map and stamping it onto the parent. Steps in areas, joined by `digVeins` or `digCorridors`, already cover it, without translating every extra into the parent's coordinates.
- **Catacomb phases.** Blocks of their own spacing joined by irregular links: too much detail for a roguelike map. One `digCatacombs` per area, joined by `digVeins` or `digCorridors`, covers sections that differ.
- **Ploughed fields.** Too hard to show in a roguelike for what they give. A field that nothing takes is pasture, or rests.
- **Orchards at an angle.** Spaced trees on angled rows lose their direction, so `plantOrchard` keeps to a straight grid, and only the solid rows of `plantVineyard` turn.
- **Cellular automata for forests.** Noise gives broad woods and glades, and a cellular automaton cannot.
