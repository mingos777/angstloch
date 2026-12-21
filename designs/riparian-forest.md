# Riparian forest

Design in progress, not started. Delete this file once the feature is done and documented in `docs/`.

## Scope

- **A step, `floodBanks`**: a swamp round the streams. The wetness of a tile is noise plus a slope that is wettest at the stream's water and dry beyond a `reach`, and the swamp's bands cut it into deep water, shallows with reeds, and mud, with trees left standing in the water, alive or dead.
- **`generateForest` gets a `banks` key** for it, off by default.
- **Roads cross the floodplain dry**, as raised roads over the mud and the pools, with a bridge over the stream, and keep their distance from a stream where they run beside it (see Roads).
- **A move of files**: `floodSwamp`, `floodBanks` and the band code they share go to a new `src/wetlands/`, below `forest/`, so that the forest can use them; `swamp/` keeps only `generateSwamp`. The public API does not change.
- **Out of scope**: lusher growth by the water, oxbow lakes and side channels, gravel and sand bars, a seasonal water level. None is wanted for now.

## The wetness

- **The slope**: -1 at the stream's water, rising to 1 at `reach` tiles from it, and 1 beyond. Distances are measured from the water of every stream, tributaries included, with `roadDistance` (as the verges are).
- **The noise**: the swamp's layered noise, with its own options.
- **Mixed by `roughness`**, from 0 to 1 (default 0.5): `(1 - roughness) * slope + roughness * noise`. At 0 the bands follow the stream cleanly; higher values make ragged edges and pools of every size.
- **`reach` is a `Range` of tiles**, varying between its two ends over the map with a slow noise of its own, so that the floodplain is not as wide everywhere. Tributaries take the same range.
- **The levels** are those of `floodSwamp` (`deepLevel`, `reedLevel`, `waterLevel`, `mudLevel`), with `reedDensity`, `standingTrees`, `deadTrees` and the tile options, and defaults of their own leaning toward mud with few pools, to tune on the playground.
- **No mud patches**: the dry ground beyond the reach is the forest's.

## The stream's water

What `layStreams` laid stays as it is: `floodBanks` floods only free tiles (the base tile and ground cover), and unlike `floodSwamp` it never deepens water already there, which would widen the stream since the slope is wettest at its bank.

## Hidden state

`floodBanks` needs `streams` and rebuilds their water from the extra (`rebuildStreamMap`), never from the grid. It adds no extras.

## Order in a forest

`plantTrees`, `layStreams`, `floodBanks`, `layRoads`, then the rest as now. `layFootbridges` already keeps its ends off deep pools.

## Roads

Decided after a first plan to route roads round the floodplain, which was dropped: a road through a real riparian forest is raised and dry all the way through, with a bridge over the stream.

- **A road crosses the floodplain dry.** `layRoads` knows only the water of the streams, so a road laid after `floodBanks` stamps its tiles over the mud, the reeds and the pools, and bridges the stream where it crosses it, as now. Nothing in `layRoads` reads the wet ground, and no option lists wet tiles.
- **Paths to clearings** (`layClearingPaths`) do the same, unchanged.
- **The caveat: a road beside a stream keeps its distance from it**, so that it does not run down the floodplain with mud on both sides. Today a road keeps one tile between its edge and a stream's water, but where it crosses (its verge is the water grown by half the road's width and a tile). That tile becomes an option of `layRoads`, `streamMargin`, the least number of tiles between a road's edge and a stream's water away from its crossings, defaulting to 1, so that the maps of 1.0.0 come out as before. A riparian forest sets it to at least the floodplain's `reach.max`; the preset does not fill it from `banks` (no config inheritance), so the docs say so. Crossings run straight across the margin, as across the verge now.
- **Considered and not taken**: reading the wet ground from the grid and keeping roads off it. It follows the floodplain exactly, but also sends roads round every ragged pool at the edge of the floodplain, and needs a list of wet tiles.

## Open questions

None before task 1.

Settled: `roughness` (default 0.5) and `reach` (`{ min: 4, max: 10 }` to start) as proposed; `streamMargin` is the name, one option for every road the step lays (the main road, its crossings and its branches); the paths to clearings take no margin for now.

## Tasks

1. Move `floodSwamp` to `src/wetlands/` and pull its bands out into shared code (`floodBands` or similar), with no change of behavior: the maps of the docs stay as they are. `CLAUDE.md` layout updated.
2. The `floodBanks` step (slope, roughness, varying reach, bands, no deepening), on the steps page of the playground with a **Riparian forest** button; `docs/steps/flood-banks.md`, Steps at a glance, the table of contents, the example map and CHANGELOG.
3. `streamMargin` in `layRoads`: the margin in the steering and the crossing plans, `npm run check:forest` with a wider margin next to its checks, the playground and the docs of `layRoads`. With the default of 1, every map must come out as before (the docs' maps, and the checker over 200 seeds).
4. The `banks` key of `generateForest`, between `layStreams` and `layRoads`; the forest docs and an example map.
