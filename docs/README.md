# Angstloch documentation

For installing Angstloch and a first map, see the [README](../README.md).

- [Concepts](concepts.md): the grid and its tiles, options, randomness and seeds, ranges, attempts and failures.
- [Composing maps](composing.md): `pipeline`, `step`, `emptyMap`, `MapState`, the steps at a glance, verges and areas.
- [Rooms](rooms.md): `Room`, `RoomGroup`, `Exit` and `createRoomMap`, what the room and feature steps report.
- [Room templates](room-templates.md): rooms of your own design, placed as they are.
- [Noise](noise.md): simplex and fractal noise, for terrain-like maps.
- [Walking distances](distances.md): `measureDistances` and `measureRoomDistances`, the walk between places of a finished map.
- [Playground](playground.md): try the generators and steps on screen and copy the code.
- [Development](development.md): working on Angstloch itself.

## Generators

Each generator is a ready-made composition of steps.

- [Mazes](generators/maze.md): `generateMaze`, perfect and braid mazes, with rooms and templates.
- [Caves](generators/cave.md): `generateCave`, from a cellular automaton, and `generateNoiseCave`, from noise.
- [Forests](generators/forest.md): `generateForest`, trees, clearings, roads, streams and rivers, riparian forests.
- [Mines](generators/mine.md): `generateMine`, in four layouts, with caverns and rooms.
- [Dungeons](generators/dungeon.md): `generateRoomDungeon`, room-first, and `generateDigDungeon`, grown out of a first room.
- [Swamps](generators/swamp.md): `generateSwamp`, trees, pools of deep and shallow water, reeds and mud.
- [Towns](generators/town.md): `generateTown`, a walled town with gates, a market square, streets and houses.
- [Farmland](generators/farmland.md): `generateFarmland`, hedged fields between lanes, with orchards, vineyards and a farmyard with its buildings.
- [Graveyards](generators/graveyard.md): `generateGraveyard`, a walled graveyard with paths, avenues, hedges, tombs and rows of graves.

## Steps

The steps that make the maps, grouped by the map they were made for, though any of them may go in any [pipeline](composing.md#pipeline).

Forests:

- [`plantTrees`](steps/plant-trees.md): plants trees by noise on the base tile.
- [`layShore`](steps/lay-shore.md): lays the sea along one side of the map, with a beach.
- [`layStreams`](steps/lay-streams.md): lays streams and rivers, with banks and tributaries.
- [`layRoads`](steps/lay-roads.md): lays roads, with crossings, branches and bridges over streams.
- [`placeClearings`](steps/place-clearings.md): clears ragged glades.
- [`placeTemplates`](steps/place-templates.md): stamps templates in clearings or on free spots.
- [`layClearingPaths`](steps/lay-clearing-paths.md): lays paths from the roads to the clearings that ask for one.
- [`layFootbridges`](steps/lay-footbridges.md): joins the land that streams cut apart.

Swamps:

- [`floodSwamp`](steps/flood-swamp.md): floods the ground by noise into deep and shallow water, reeds and mud, with trees left standing in the water.
- [`floodBanks`](steps/flood-banks.md): lays mud on the banks of the streams, a riparian forest, with a ragged edge and the trees left standing.

Hills:

- [`layRidges`](steps/lay-ridges.md): lays broken ridges of rock by noise on free ground, keeping off roads, water and templates.
- [Hills](steps/lay-ridges.md#hills): a pipeline of scrub, a few trees, a stream, a track, ridges and a stone circle.

Mines:

- [`digFishbone`](steps/dig-fishbone.md): a main shaft with adits off it.
- [`digVeins`](steps/dig-veins.md): veins that join every piece of floor, and a web of their own.
- [`digPillarHalls`](steps/dig-pillar-halls.md): halls with pillars.
- [`digRings`](steps/dig-rings.md): rings joined by spokes.
- [`placeMineRooms`](steps/place-mine-rooms.md): rooms in the rock, each joined to the nearest floor by a tunnel.

Caves:

- [`digCellularCave`](steps/dig-cellular-cave.md): a cave from a cellular automaton.
- [`digNoiseCave`](steps/dig-noise-cave.md): a cave from thresholded noise.

Mazes:

- [`placeMazeRooms`](steps/place-maze-rooms.md): rooms on the maze lattice, not opened yet.
- [`digMaze`](steps/dig-maze.md): a maze by the recursive backtracker, round whatever is there.
- [`openMazeRooms`](steps/open-maze-rooms.md): opens the maze rooms into the maze.

Dungeons:

- [`placeScatteredRooms`](steps/place-scattered-rooms.md): dungeon rooms at random spots.
- [`placePartitionedRooms`](steps/place-partitioned-rooms.md): one dungeon room per area of a binary space partition.
- [`placeClusteredRooms`](steps/place-clustered-rooms.md): dungeon rooms grown off each other, clustered.
- [`placeCellBlocks`](steps/place-cell-blocks.md): cell blocks of a prison, entered at one end.
- [`digSewers`](steps/dig-sewers.md): a sewer: a trunk canal and branches, with walkways, bridges and cisterns.
- [`digCatacombs`](steps/dig-catacombs.md): a catacomb: a lattice of galleries lined with niches and burial chambers, with crypts.
- [`digCorridors`](steps/dig-corridors.md): joins the rooms, and every other piece of floor, by corridors.

Towns:

- [`layTownWall`](steps/lay-town-wall.md): a town wall along chosen sides, with gates.
- [`placeSquares`](steps/place-squares.md): the market square of a town, which the main streets lead to.
- [`layStreets`](steps/lay-streets.md): the streets of a town, main streets and lanes, and the blocks between them.
- [`placeBuildings`](steps/place-buildings.md): buildings along the roads, in rows or free-standing, for a town or a village.
- [`layAvenues`](steps/lay-avenues.md): rows of trees along the streets and roads, on the verge or on the road itself.
- [`layHedges`](steps/lay-hedges.md): hedges round and across the blocks between the streets, with openings.

Graveyards:

- [`placeTombs`](steps/place-tombs.md): tombs along the paths, small buildings with a door and graves inside.
- [`placeGraves`](steps/place-graves.md): graves in a straight grid in each block, or in rows along the roads.

Orchards and vineyards:

- [`plantOrchard`](steps/plant-orchard.md): fruit trees in a straight grid, on the whole map, in an area or on plots.
- [`plantVineyard`](steps/plant-vineyard.md): solid rows of vines at any angle, straight or curved, with paths between and across them.

Farms:

- [`layYardTracks`](steps/lay-yard-tracks.md): a winding track from a farmyard, or any square, to the edge of the map.

Any map:

- [`openExits`](steps/open-exits.md): carves exits into the border, or opens the outfalls of sewers or the gates of a town wall.
