# `layRoads`

`layRoads(options?)` is a step that lays roads: a main road from one border to the opposite one, with the crossings and branches that [`RoadOptions`](../generators/forest.md#roads) ask for, or the exact `specs`. It paints road tiles over whatever is there and then clears the trees of its verge. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
const { grid, roads, bridges } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [
    plantTrees(),
    layStreams({ width: { min: 2, max: 3 }, tributaries: { min: 1, max: 1 } }),
    layRoads({
      width: { min: 3, max: 3 },
      crossings: { min: 1, max: 1 },
      clearance: 1,
      falloff: 2,
    }),
  ],
  { random: mulberry32(42) },
);
```

- **Options.** All the fields of the roads described under [Roads](../generators/forest.md#roads) (`angle`, `width`, `windiness`, `crossings`, `crossingAngle`, `branches`, `branchWidth`, `branchAngle`, `branchLength` and `specs`), with the same defaults, plus `roadTile` (default `Tile.Road`), `bridgeTile` (default `Tile.Bridge`), `bridgeAngle` (a `Range` of whole degrees from 1 to 179, default `{ min: 75, max: 90 }`, see below), `streamMargin` (a whole number of at least 0, default 1, see below) and the verge, `clearance`, `falloff` and `distance` ([see above](../composing.md#verges-and-pruneverge)), which default to 0, 0 and `'chebyshev'`. The verge replaces `clearance`, `falloff` and `distance` of the forest.
- **Adds** `roads` (`{ kind, width, points }` for every road, crossing and branch, in the order they were laid), `junctions` (the tiles where roads meet), `exits` (the tiles where roads reach the border) and `bridges` (one point per group of bridge tiles).
- **Streams.** When the state has `streams` (an `layStreams` step ran before), a generated road is planned across them: it is bent to cross at `bridgeAngle`, straight and square to the stream for the length of the bridge, and a road tile over water becomes `bridgeTile` along that straight run. A road tile over water that is no part of a crossing gives way to the water: a road that clips a bank, or runs along a stream, does not make a bridge. The roads of `specs` are not bent. They are bridged where they span the water. Without `streams` the step works on dry land, and `bridgeAngle` and `streamMargin` have no effect.
- **Stream margin.** `streamMargin` is the least number of tiles between the edge of a generated road and the water of a stream, away from its crossings: one margin for every road the step lays, the main road, its crossings and its branches. A road that would come nearer is planned round the water, and where it crosses a stream it runs straight across the margin onto the bridge. At the default of 1 a road keeps one tile of land between it and the water. Beside a riparian forest ([`floodBanks`](flood-banks.md)), set it to at least the `reach.max` of the floodplain, so that a road crosses the floodplain instead of running down it with mud on both sides; nothing fills it from `floodBanks`. A wide margin leaves the roads less land, so on a small map with several streams expect more detours and sharper turns: on 80 by 50 with one stream, margins up to 4 lay roads as cleanly as 1, while a margin of 10 turns a road sharply on about one map in six.
- **Order.** `layStreams` must come before it. Put `plantTrees` first, so that the verge has trees to clear.
- **Diagnostics.** Through the `trace` option of [`pipeline`](../composing.md#pipeline) the step reports `trace('layRoads', { grown, plans })`: `grown`, the centerline of every generated road as it was grown, before the streams bent it, and `plans`, a `CrossingPlan` for every road that comes near a stream (its `start`, `end`, and for each crossing the `approach`, `entry`, `exit` and `departure` tiles, which are where the road turns onto and off the straight run, and where it reaches and leaves the water). Nothing is traced unless `trace` is given.

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-roads -->

```ts
import { emptyMap, pipeline, Tile, plantTrees, layRoads } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees(), layRoads()],
  { random: mulberry32(1) },
);
```

```text
""T"""""""""""""=======T"""""T"T""""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""""""T"======="""""""T"""T""""T"""""T""""""T"""""""""T"""T"T""""""T""
T""""""""""""""""""======="""""""""""""""""""T""T"""""""""""""T""""""T""""""""T"
"""""""""""""""T""""========"""T""""T""""T""""""""T"T""""""""""T"""T""""""""TTT"
""""""""""""""""""""""========""""""""""""""T"T""""T"""""""""""""""""""T"""T""T"
"""""""""""""T"""""""""============""""""""""T""TT"""T"TT""""""""""""""""T""""""
"""""""""""""""""""""""""=================="""""""""""T""""""""""""T""""T""T"T"T
"""""""""""""""""""""""""""=================="""""""""T"""""""""""""""""""""""T"
""""""T""""""""T"T""""""""T""""T===============""""""""""""""""T"""""""""T"""T""
"""""""""T"""""""T""""""""""""""""T"""""========"""""""T"T""""""""""""""T""""T"T
"""""""""""TT"""""""""""""""""""""T"""""""=======""""""""""""""""""""""T"TT"""""
""""""T""""""""""""""T""""""""""""""""""""""=======T"""""""""""""""""""T"""""T"T
""TT""""""""""""""""T""""""""""T"""""""T"""""=======""""""T"""""""""""""""T"""T"
"T""""""""""""""""""""""""""""""""T"""""""""""==================="""""""""""T"""
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""TT"===================""""""""T"T""
""""""""T"""""""""""""""""""""""""""""""TT"""TT""====================T""""""T"""
""""T"TT""""T"""""""""""""""""""""""T""""T"T"""""""T""T"""""""======="T"""""""""
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"TT""""T""T"""T"""""""======""""""""""
""""T"""T"T"""""T"""""T""""""""""""""""T"T""T"""T""""""""""T""""""====="""""T"T"
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""T"""T"""""T""""""""=====""T""""""
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""""""T"T"""""""""""""======"""""""
T"""""""""""""TT"""""""""""T"""""""""""T"""""T""""T"TT""""""""""""""======"T""""
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T""""T"""T"""""""""""======""""""
"""""""""""""""""T""T""""""""""T""""""""T"""T""""T""""""""""""""""""""======="T"
""""T"""""""T""TT""""T""""""""""""""""""""T""""""T"""""""""""""""""""""========"
```

<!-- /map -->
