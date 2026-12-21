# `floodBanks`

`floodBanks(options?)` is a step that lays mud on the banks of the streams, a riparian forest: a floodplain of mud along the water that [`layStreams`](lay-streams.md) laid, wide in some places and narrow in others, with a ragged edge and the trees still standing on it. The stream itself stays exactly as it was laid, so it looks no wider: by default the step lays no water. Pools of standing water in the mud, apart from the stream, are an option (see [Pools](#pools)).

## The wetness

The wetness of a tile mixes a slope and a noise, the lower the wetter:

- **The slope** is -1 at the water of the streams, tributaries included, and rises in a straight line to 1 at the reach, `reach` tiles away. It is measured with `distance` from the water of the streams as `layStreams` reports them in the `streams` extra, never from the water on the grid, so that other water does not grow a floodplain.
- **The reach drifts** between the two ends of `reach` over the map, with a slow noise of its own, the size of whose features is `reachScale`, so that the floodplain is wider in some places than in others. Tributaries take the same range.
- **The noise** is a layered simplex noise with options of its own, as in [`floodSwamp`](flood-swamp.md).
- **`roughness`** mixes the two: the wetness is `(1 - roughness) * slope + roughness * noise`. At 0 the mud runs along the streams as a clean strip; higher values make its edge ragged, with tongues of mud and islands of dry ground, and at 1 the mud is noise cut off at the reach.

## The mud

A tile within the reach whose wetness is below `mudLevel` is mud. At a `roughness` of 0 the mud ends where the slope reaches `mudLevel`: at about two thirds of the reach with the default of 0.35, so that the noise can move its edge both in and out. Nothing beyond the reach changes: the dry ground there is the forest's, and unlike `floodSwamp` the step lays no patches of mud on it.

Mud covers only the base tile, and no tile that a step [reserved](../composing.md#mapstate), so the trees of [`plantTrees`](plant-trees.md) stay standing on it, and a road or anything else laid before is left alone. The water of the streams stays as `layStreams` laid it. The step adds no extras.

It needs `streams`, so it must come after `layStreams`, and after `plantTrees`. Run the steps that lay roads after it: [`layRoads`](lay-roads.md) and [`layClearingPaths`](lay-clearing-paths.md) stamp their tiles over the mud, so that a road crosses the floodplain dry, and bridge the stream as they always do. Give `layRoads` a `streamMargin` of at least `reach.max` for roads that keep off the mud where they run beside a stream (see [Stream margin](lay-roads.md)). Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
const { grid } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [
    plantTrees(),
    layStreams({ tributaries: 2 }),
    floodBanks({ reach: { min: 6, max: 12 }, roughness: 0.6 }),
    layRoads({ streamMargin: 12 }),
    layFootbridges(),
  ],
  { random: mulberry32(42) },
);
```

## Options

| Option             | Default               | Meaning                                                                                                                                                                               |
| ------------------ | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reach`            | `{ min: 4, max: 10 }` | How many tiles from the water of the streams the floodplain reaches, a [range](../concepts.md#ranges) of whole numbers of at least 1. The reach drifts between its ends over the map. |
| `reachScale`       | 50                    | Size in tiles of a feature of the noise that drifts the reach, along both axes. Larger values make the width of the mud change more slowly along a stream.                            |
| `distance`         | `'euclidean'`         | How the distance from the water is measured: `'chebyshev'`, `'manhattan'` or `'euclidean'` (see [Distances](../distances.md)).                                                        |
| `roughness`        | 0.5                   | How much the wetness follows the noise rather than the distance from the water, from 0 to 1.                                                                                          |
| `scaleX`, `scaleY` | 12                    | Size in tiles of a feature of the wetness noise along each axis, before rotation. Larger values make broader tongues of mud and islands of dry ground.                                |
| `rotation`         | 0                     | Clockwise rotation of the wetness noise in degrees.                                                                                                                                   |
| `octaves`          | 3                     | Layers of the built-in noise, each finer than the one before.                                                                                                                         |
| `persistence`      | 0.5                   | How much each layer counts against the one before it, from 0 to 1.                                                                                                                    |
| `lacunarity`       | 2                     | How much finer each layer is than the one before it.                                                                                                                                  |
| `noise`            | built-in simplex      | Your own [`NoiseFunction`](../noise.md) instead, the lower the wetter. The scales and the rotation apply to it, but the octave options do not. It does not drift the reach.           |
| `mudLevel`         | 0.35                  | The wetness, from -1 to 1, below which a tile within the reach is mud.                                                                                                                |
| `pools`            | no pools              | Pools of standing water in the mud: see [Pools](#pools).                                                                                                                              |
| `mudTile`          | `Tile.Mud`            | The tile of mud.                                                                                                                                                                      |

The built-in noise is seeded from `random`, and the reach noise after it. Without pools the step draws no other random numbers; the pools draw theirs after these seeds, so the pool options never change the mud.

## Pools

`pools` lays pools of standing water in the mud, `count` of them, none by default. A pool is a ragged disc whose radius is picked from `size`, with a deep core, shallow water round it with reeds on its fringe, and trees left standing in the water, alive or dead, as in [`floodSwamp`](flood-swamp.md). Its wetness is -1 in its middle and rises to 0 at its rim, mixed with the noise of the step by `roughness`, so that at a `roughness` of 0 every pool is a clean disc, and higher values make its edge ragged and its core lopsided. The water floods the free tiles of the disc (the base tile and ground cover) and nothing it lays is prunable.

A pool never makes the stream look wider: every tile of its disc lies in the mud, with mud on all eight sides, so that a rim of mud runs round it, and no tile of it is beside the water of a stream. Two pools keep a tile of mud between them. Pools are placed one at a time, each on a random spot where it fits; one that finds no room is left out without an error, so a narrow floodplain may get fewer pools than `count` asks for.

| Field           | Default              | Meaning                                                                                                                          |
| --------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `count`         | `{ min: 0, max: 0 }` | How many pools to lay on the map, a [range](../concepts.md#ranges) of whole numbers of at least 0.                               |
| `size`          | `{ min: 2, max: 4 }` | The radius of a pool in tiles, a range of whole numbers of at least 1, picked for each pool. A pool of radius 2 is 3 by 3 tiles. |
| `deepLevel`     | -0.5                 | The wetness, from -1 to 0, below which the water of a pool is deep: the inner half of the radius at a `roughness` of 0.          |
| `reedLevel`     | -0.2                 | The wetness from which reeds may grow, from `deepLevel` to 0: the shallow water from here to the rim is the fringe of the reeds. |
| `reedDensity`   | 0.2                  | The chance of a reed on a tile of the fringe, from 0 to 1.                                                                       |
| `standingTrees` | 0.5                  | The chance that a tree on shallow water stays standing, from 0 to 1. The rest drown, and so do all the trees in deep water.      |
| `deadTrees`     | 0.3                  | The share of the standing trees that are dead, from 0 to 1.                                                                      |
| `treeTile`      | `Tile.Tree`          | The tile of the trees: a tile that holds it is a tree that may stay standing.                                                    |
| `deepTile`      | `Tile.DeepWater`     | The tile of deep water.                                                                                                          |
| `shallowTile`   | `Tile.ShallowWater`  | The tile of shallow water.                                                                                                       |
| `reedTile`      | `Tile.Reeds`         | The tile of reeds.                                                                                                               |
| `deadTreeTile`  | `Tile.DeadTree`      | The tile of a dead tree.                                                                                                         |

A field left out keeps its default. The pools draw the count, then the radius and the spot of each pool in turn, then a random number for every tree on their shallow water, a second one for every tree that stays standing, and one for every other tile of their reeds' fringe. A road laid after the step crosses a pool dry, as it crosses the mud, and [`layFootbridges`](lay-footbridges.md) keeps its ends off the deep water.

With seed 1:

<!-- map: flood-banks-pools -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  plantTrees,
  layStreams,
  floodBanks,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layStreams(),
    floodBanks({ pools: { count: { min: 3, max: 3 } } }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""",T,,~~~T,T,,""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""""""T"""""",,,,,~,,,T,,"T""""T"""""T""""""T"""""""""T"""T"T""""""T""
T"""""""""""""""""""""",,,,,~~~,,,,,,,"",,,,,T""T"""""""""""""T""""""T""""""""T"
"""""""""""""""T""""T""",,,,,,~~~,,,T,,,,T,,,,,,,"T"T""""""""""T"""T""""""""TTT"
"""""""""""""""""""""""T",,,,,,,~~~,,,,,,,,,T,T,,,"T"""""""""""""""""""T"""T""T"
"""""""""""""T""""""""""",,T,,,,,,~~~,,,,,,,,T,,TT"""T"TT""""""""""""""""T""""""
"""""""""""""""""""""""""",T",,,,,,,~~~~,,,,,,,,,,,"""T""""""""""""T""""T""T"T"T
""""""""""""""""""""""""""""""",T,,,,,,~~~,,,,,,,,,"""T"""""""""""""""""""""""T"
""""""T""""""""T"T""""""""T""""T,,,,T,T,T~~~T,,,,,,,"""""""""""T"""""""""T"""T""
"""""""""T"""""""T"""""""""""""",,T,,,,,,,,~,TT,,,,,,""T"T""""""""""""""T""""T"T
"""""""""""TT"""""""""""""""""""",T,,,,,,,,~~,TT,,,,,""""""""""""""""""T"TT"""""
""""""T""""""""""""""T""""""""""",,,,,,,,,,,~T,,T,,T,,""""",,,"""""""""T"""""T"T
""TT""""""""""""""""T""""""""""T"",,"""T,,,,~,,,,TT,,,""",T,,,,"""""""""""T"""T"
"T""""""""""""""""""""""""""""""""T""""",,,,~~,,,,,,T,,""",,,,,,,"""""""""""T"""
"""T"T"""""TTT""T"T"""""""""""""""""""""TT,,,~T,,,,,,,,,,,,,,,,,,,"""""""""T"T""
""""""""T"""""""""""""""""""""""""""""",TT,,,~T,,T,,,,,T,T,,,,,,,""""T""""""T"""
""""T"TT""""T"""""""""""""""""""""""T"",,T,T,~~,,,,T,,T,,,,,,,,,,"""""T"""""""""
""""T"""""T"T""""""T"T""""T"""""""T"T",,~≈≈TT,~~,T,,T,,,T,,,,,,,,,""T"""""""""""
""""T"""T"T"""""T"""""T""""""""""""""",T≈≈≈,T,,~~~~,,,,,,,,T,,,,,,,"""T"""""T"T"
"""""""T""TTT"""T"""""""""T"""T""""""",,~≈~,T,,T,,~~~~~~,T,,,,,,,,"""""""T""""""
"""""""TT"T"T"""""TT""""""T""""""""T"",,,,,,T,,,,,,T,T,~~~~,,,,,,,""""""""""""""
T"""""""""""""TT"""""""""""T"""""""""""T,,,,,T,,,,T,TT,,,,~~~,,,,,,""""""""T""""
""""""""T""""T""""""""TT"T"T""""""""T"T,,,,,,,,T,,,,T,,,T,,,~~,,,,,"""""""""""""
"""""""""""""""""T""T""""""""""T""""""",T,,,T,,,,T,,,,,,,,,,,~,,,,,"""""""""T"T"
""""T"""""""T""TT""""T"""""""""""""""""",,T,,,,,,T,,,,,,,,,,,~~,,,,,""""""""""""
```

<!-- /map -->

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: flood-banks -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  plantTrees,
  layStreams,
  floodBanks,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees(), layStreams(), floodBanks()],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""",T,,~~~T,T,,""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""""""T"""""",,,,,~,,,T,,"T""""T"""""T""""""T"""""""""T"""T"T""""""T""
T"""""""""""""""""""""",,,,,~~~,,,,,,,"",,,,,T""T"""""""""""""T""""""T""""""""T"
"""""""""""""""T""""T""",,,,,,~~~,,,T,,,,T,,,,,,,"T"T""""""""""T"""T""""""""TTT"
"""""""""""""""""""""""T",,,,,,,~~~,,,,,,,,,T,T,,,"T"""""""""""""""""""T"""T""T"
"""""""""""""T""""""""""",,T,,,,,,~~~,,,,,,,,T,,TT"""T"TT""""""""""""""""T""""""
"""""""""""""""""""""""""",T",,,,,,,~~~~,,,,,,,,,,,"""T""""""""""""T""""T""T"T"T
""""""""""""""""""""""""""""""",T,,,,,,~~~,,,,,,,,,"""T"""""""""""""""""""""""T"
""""""T""""""""T"T""""""""T""""T,,,,T,T,T~~~T,,,,,,,"""""""""""T"""""""""T"""T""
"""""""""T"""""""T"""""""""""""",,T,,,,,,,,~,TT,,,,,,""T"T""""""""""""""T""""T"T
"""""""""""TT"""""""""""""""""""",T,,,,,,,,~~,TT,,,,,""""""""""""""""""T"TT"""""
""""""T""""""""""""""T""""""""""",,,,,,,,,,,~T,,T,,T,,""""",,,"""""""""T"""""T"T
""TT""""""""""""""""T""""""""""T"",,"""T,,,,~,,,,TT,,,""",T,,,,"""""""""""T"""T"
"T""""""""""""""""""""""""""""""""T""""",,,,~~,,,,,,T,,""",,,,,,,"""""""""""T"""
"""T"T"""""TTT""T"T"""""""""""""""""""""TT,,,~T,,,,,,,,,,,,,,,,,,,"""""""""T"T""
""""""""T"""""""""""""""""""""""""""""",TT,,,~T,,T,,,,,T,T,,,,,,,""""T""""""T"""
""""T"TT""""T"""""""""""""""""""""""T"",,T,T,~~,,,,T,,T,,,,,,,,,,"""""T"""""""""
""""T"""""T"T""""""T"T""""T"""""""T"T",,,T,TT,~~,T,,T,,,T,,,,,,,,,""T"""""""""""
""""T"""T"T"""""T"""""T""""""""""""""",T,T,,T,,~~~~,,,,,,,,T,,,,,,,"""T"""""T"T"
"""""""T""TTT"""T"""""""""T"""T""""""",,,T,,T,,T,,~~~~~~,T,,,,,,,,"""""""T""""""
"""""""TT"T"T"""""TT""""""T""""""""T"",,,,,,T,,,,,,T,T,~~~~,,,,,,,""""""""""""""
T"""""""""""""TT"""""""""""T"""""""""""T,,,,,T,,,,T,TT,,,,~~~,,,,,,""""""""T""""
""""""""T""""T""""""""TT"T"T""""""""T"T,,,,,,,,T,,,,T,,,T,,,~~,,,,,"""""""""""""
"""""""""""""""""T""T""""""""""T""""""",T,,,T,,,,T,,,,,,,,,,,~,,,,,"""""""""T"T"
""""T"""""""T""TT""""T"""""""""""""""""",,T,,,,,,T,,,,,,,,,,,~~,,,,,""""""""""""
```

<!-- /map -->
