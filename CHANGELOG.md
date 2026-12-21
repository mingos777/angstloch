# Changelog

All notable changes to Angstloch are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the version numbers follow [Semantic Versioning](https://semver.org/).

## Unreleased

### Added

- `generateTown` preset: walled towns.
- `layStreets` step: the streets and blocks of a town.
- `placeSquares` step: market squares, the `'square'` room kind.
- `layTownWall` step: town walls with gates; `openExits` opens them with `at: 'gates'`.
- `placeBuildings` step: buildings along roads, and special buildings from templates; `'buildingRoom'` room kind and `'building'` group.
- `RoomTemplate` fields `placement` and `setback`, for towns.

## 1.0.0 - 2026-11-11

### Added

Initial release; see the [documentation](docs/README.md).

- Generators: mazes, room-first and grown dungeons, cellular and noise caves, mines (fishbone, veins, pillar halls, rings) and forests.
- Composable steps (`pipeline`), including prison cell blocks, sewers and catacombs.
- Room templates, exits, symmetry and areas.
- Walking distances.
- Seedable: an injected `Random` gives the same map for the same seed.
- No runtime dependencies, ESM only.
