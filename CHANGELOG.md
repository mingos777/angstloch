# Changelog

All notable changes to Angstloch are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the version numbers follow [Semantic Versioning](https://semver.org/).

## Unreleased

### Added

- `generateTown` preset: walled towns.
- `generateSwamp` preset: swamps, with streams.
- `floodSwamp` step: swamps of water, reeds and mud, with standing and dead trees.
- `floodBanks` step: riparian forests, mud on the banks of streams, with optional pools.
- `layRoads` option `streamMargin`: the least gap between a road and a stream.
- `generateForest` key `banks`: riparian forests.
- `Tile.Mud`, `Tile.Reeds`, `Tile.DeadTree` and `Tile.Stone`.
- `RoomTemplate` field `buildOn`: tiles a template may stand on in `placeTemplates`.
- `layStreets` step: the streets and blocks of a town.
- `placeSquares` step: market squares, the `'square'` room kind.
- `layTownWall` step: town walls with gates; `openExits` opens them with `at: 'gates'`.
- `placeBuildings` step: buildings along roads, and special buildings from templates; `'buildingRoom'` room kind and `'building'` group.
- `RoomTemplate` fields `placement` and `setback`, for towns.
- Tile options take tiles of the game's own, 128 to 255; `TileValue` type.
- `layRidges` step: broken ridges of rock, for hills, that never cut the ground apart.
- `placeBuildings` option `fill`: the chance a plot gets a building, leaving empty plots.
- `placeBuildings` option `margin`: the tiles kept between buildings and the map edge; no door opens onto the edge.

### Changed

- `layRoads` and `digVeins` are faster, with the same maps.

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
