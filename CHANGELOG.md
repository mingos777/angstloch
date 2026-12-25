# Changelog

All notable changes to Angstloch are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the version numbers follow [Semantic Versioning](https://semver.org/).

## Unreleased

### Added

- `generateTown` preset: walled towns, with avenues and hedges on request.
- `generateGraveyard` preset: walled graveyards.
- `generateFarmland` preset: hedged fields between lanes, with orchards, vineyards and a farmyard.
- `generateSwamp` preset: swamps, with streams.
- `floodSwamp` step: swamps of water, reeds and mud, with standing and dead trees.
- `floodBanks` step: riparian forests, mud on the banks of streams, with optional pools.
- `layRoads` option `streamMargin`: the least gap between a road and a stream.
- `generateForest` key `banks`: riparian forests.
- `Tile.Mud`, `Tile.Reeds`, `Tile.DeadTree`, `Tile.Stone` and `Tile.Grave`.
- `RoomTemplate` field `buildOn`: tiles a template may stand on in `placeTemplates`.
- `layStreets` step: the streets and blocks of a town.
- `placeSquares` step: market squares, the `'square'` room kind.
- `layTownWall` step: town walls, hedges or fences with gates; `openExits` opens them with `at: 'gates'`.
- `placeBuildings` step: buildings along roads, and special buildings from templates; `'buildingRoom'` room kind and `'building'` group.
- `RoomTemplate` fields `placement` and `setback`, for towns and graveyards.
- Tile options take tiles of the game's own, 128 to 255; `TileValue` type.
- `layRidges` step: broken ridges of rock, for hills, that never cut the ground apart.
- `layAvenues` step: rows of trees along streets and roads.
- `layHedges` step: hedges round and across the blocks of `layStreets`.
- `placeTombs` step: tombs along the paths, with graves inside; `'tomb'` room kind.
- `placeGraves` step: graves in a straight grid in each block, or in rows along the roads, with trees among them and templates along the paths.
- `plantOrchard` step: trees in a straight grid, with passages between the rows.
- `plantVineyard` step: solid rows of vines at any angle, straight or curved, with paths between and across them.
- `layYardTracks` step: a winding track from each square to the edge of the map.
- `layShore` step: the sea along one side of the map, with a beach; `shore` extra, `Shore` type.
- `generateForest` key `shore`: a forest by the sea, with streams that run into it and roads that end at the beach.
- `layStreams` option `estuary`: the stream widens towards the sea; `Road` field `widths`, `EstuaryOptions` type.
- `layStreams` option `delta`: the stream splits into branches at the sea; `DeltaOptions` type.
- `RoomTemplate` fields `terrain` and `affinity`: templates drawn to the grassland, the beach, the clearings or the roads; `TemplateTerrain` type.
- `Tile.Sand` and `Tile.Vine`.
- `area.plots`: steps build in ground that earlier steps marked; `plots` extra, `Plot` type, from the blocks of `layStreets`, the empty lots of `placeBuildings` and the gardens of `layHedges`.
- `area.chance`: the chance that a step uses each open plot of `area.plots`.
- `plantTrees` options `area` and `count`: trees in part of the map, or on plots.
- `placeBuildings` builds all round a square inside a hedge, a yard.
- `placeBuildings` option `along`: buildings along every road, or round the squares only.
- `placeBuildings` option `fill`: the chance a plot gets a building, leaving empty plots.
- `placeBuildings` option `hedged`: the chance a hedged block takes houses.
- `placeBuildings` option `margin`: the tiles kept between buildings and the map edge; no door opens onto the edge.

### Changed

- `layRoads` and `digVeins` are faster, with the same maps.
- `plantTrees` leaves reserved tiles alone, and keeps clear of doors, gates and hedge openings.

### Fixed

- `layFootbridges` no longer ends a footbridge on deep water that no stream laid.
- Lattice steps no longer fail in an `area` as long as an even side of the map.
- `digVeins`, `digCorridors` and the cave presets no longer overflow the stack on very large caverns.
- `digCorridors` prefers opening a room straight onto a corridor beside it, as intended.

## 1.0.0 - 2026-11-11

### Added

Initial release; see the [documentation](docs/README.md).

- Generators: mazes, room-first and grown dungeons, cellular and noise caves, mines (fishbone, veins, pillar halls, rings) and forests.
- Composable steps (`pipeline`), including prison cell blocks, sewers and catacombs.
- Room templates, exits, symmetry and areas.
- Walking distances.
- Seedable: an injected `Random` gives the same map for the same seed.
- No runtime dependencies, ESM only.
