# `layShore`

`layShore(options?)` is a step that lays the sea along one side of the map: deep water, a band of shallow water along a winding waterline, and a beach of sand on the land. It paints over whatever is there, and clears the trees behind the sand when it is given a verge. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
const { grid, shore } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [plantTrees(), layShore({ angle: 90, falloff: 3 })],
  { random: mulberry32(42) },
);
```

- **The coast.** A noise along the coast pushes the waterline to and fro, which makes bays and headlands. The widths of the bands are measured from the waterline, so they follow it round every bay, and they drift between the ends of their ranges along the coast.
- **One sea, one land.** The sea is always one piece, joined along edges, and so is the land: a scrap of either that the bends cut off at the edge of the map becomes part of the other. Both are always there, unless the map is less than two tiles across.
- **Adds `shore`**: `{ angle, coast, sand }` (`Shore`). `angle` is the side of the sea in degrees, picked or given. `coast` is the waterline, the tiles of the sea that touch the land, corners included, from border to border, each next to the one before it, edge to edge. It runs with the sea on the left hand: down the map when the sea is on the right. A tile in a narrow inlet may be listed twice. `sand` lists the tiles of the beach as it was laid, row by row; a stream laid later covers some of them.
- **Order.** Run it after `plantTrees`, so that the sand clears the trees, and before the steps that lay streams and roads. With `streams` or `roads` already in the state it throws a `TypeError` at once, without retrying, since no other map would help. So does a second `layShore`: a map has one shore.
- **Streams** run into the sea and end at the waterline, their mouth cutting across the sand: see [`layStreams`](lay-streams.md#the-sea).
- **Roads** end where the sand starts: see [`layRoads`](lay-roads.md#the-sea). So do the paths of [`layClearingPaths`](lay-clearing-paths.md).
- **Footbridges** only cross streams, never the sea, and join the land on both sides of a stream that runs into it: see [`layFootbridges`](lay-footbridges.md).
- **Clearings** change nothing on the beach or in the sea, and may lie there: where they go is up to you.
- **Other steps.** Steps that build only on free ground, such as `placeTemplates`, keep off the water and the sand.

| Option                             | Default                               | Meaning                                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `angle`                            | `'random'`                            | The side of the sea in degrees, clockwise from east: 0 is the right, 90 the bottom, 180 the left and 270 the top. The angles in between make a diagonal coast, with the sea in a corner.                 |
| `reach`                            | `{ min: 0.25, max: 0.4 }`             | How far the sea reaches into the map from its side, as a `Range` of fractions of the way across, above 0 and below 1. The bays and headlands stray from there to both sides.                             |
| `windiness`                        | 0.5                                   | How much the waterline winds, from 0 (straight) to 1 (it may stray up to 12 tiles, less when the sea or the land is narrower than that).                                                                 |
| `shoreWidth`                       | `{ min: 2, max: 4 }`                  | Width of the shallow water, a `Range` of whole numbers of at least 0.                                                                                                                                    |
| `sandWidth`                        | `{ min: 1, max: 4 }`                  | Width of the sand, a `Range` of whole numbers of at least 0. A `min` of 0 lets the land meet the water here and there, and a `max` of 0 leaves the sand out.                                             |
| `shallowTile`, `deepTile`          | `Tile.ShallowWater`, `Tile.DeepWater` | The tiles of the water, `Tile` values or [your own](../concepts.md#tiles-of-your-own). Give `layStreams` the same `deepTile`, so that a stream's [deep water](lay-streams.md#the-sea) reaches the sea's. |
| `sandTile`                         | `Tile.Sand`                           | The tile of the sand.                                                                                                                                                                                    |
| `clearance`, `falloff`, `distance` | 0, 0, `'chebyshev'`                   | The [verge](../composing.md#verges-and-pruneverge) kept clear of trees behind the sand (or the water, where there is no sand).                                                                           |

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-shore -->

```ts
import { emptyMap, pipeline, Tile, plantTrees, layShore } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees(), layShore({ angle: 0 })],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""""T"""""T"T""""""""""""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""T"""""""""""""""T"""T""""T""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T""""""""""""""""""""""""""""""""""""""""""""T::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""T""""T""""""""""T""""T""""T""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""T""""""""""""""""""""T::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""T"""""""""""""T"""""""""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""""""T"""""""""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""""""""""""""""""T""""""""T"""":::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""T"T""""""""T""""T""""T"T"T"""T":::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""T"""""""T""""""""""""""""T""""""""""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""TT"""""""""""""""""""""T""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""""""""T"""""""""""""""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""TT""""""""""""""""T""""""""""T"""""""T"""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"T""""""""""""""""""""""""""""""""T""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T"""""""""""""""""""""""""""""""TT"""T:::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"TT""""T"""""""""""""""""""""""T""""T"T"":::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"TT""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""T"T"""""T"""""T""""""""""""""""T"T""T""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""TT"""""""""""T"""""""""""T"""""T"":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T:~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""T""T""""""""""T""""""""T"""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""""T""TT""""T""""""""""""""""""""T"""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
```

<!-- /map -->

The sea in a corner, with a coast that winds more, a wider beach, and trees that thin out towards it:

<!-- map: lay-shore-corner -->

```ts
import { emptyMap, pipeline, Tile, plantTrees, layShore } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layShore({
      angle: 45,
      windiness: 1,
      sandWidth: { min: 0, max: 6 },
      falloff: 4,
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""""T"""""T"T""""""""""""""""""""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""T"""""""""""""""T"""T""""T"""""T""""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T""""""""""""""""""""""""""""""""""""""""""""T""T"""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""T""""T""""""""""T""""T""""T""""""""T"T:::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""T""""""""""""""""""""""T"""""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""T"""""""""""""T""""""""""""""""""""""""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""""""T""""""""""""""""""""""""::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""""""""""""""""""T""""""""T""""""""::::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""T"T""""""""T""""T""""T"T"T"""""""::::::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""T"""""""T""""""""""""""""T""""""""""""::::::::::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""TT"""""""""""""""""""""T"""""""""""":::::::::~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""""""""T"""""""""""""""""""""""T:::::::::~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""TT""""""""""""""""T""""""""""T"""""""T"""""::::::::~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"T""""""""""""""""""""""""""""""""T""""""""":::::::~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""T"T"""""TTT""T"T"""""""""""""""""""""""":::::::~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T"""""""""""""""""""""""""""""""TT:::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"TT""""T"""""""""""""""""""""""T"""":::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""T"T""""""T"T""""T"""""""T"T""""::::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""T"T"""""T"""""T"""""""""""""""""":::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""T""TTT"""T"""""""""T"""T""""""""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""TT"T"T"""""TT""""""T""""""""T""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""TT"""""""""""T"""""""""""":::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T""""T""""""""TT"T"T""""""""T"""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""T""T""""""""""T"""""""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""""T""TT""""T"""""""""""""""":~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
```

<!-- /map -->
