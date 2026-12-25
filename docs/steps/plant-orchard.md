# `plantOrchard`

`plantOrchard(options?)` is a step that plants an orchard: single trees in a straight grid, with passages between the rows. It fills the whole map, an `area` of it, or the [plots](../composing.md#plots) that earlier steps marked, such as the ground inside the hedges of [`layHedges`](lay-hedges.md). Run it after the steps that lay roads, hedges and buildings. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import {
  emptyMap,
  layHedges,
  layStreets,
  pipeline,
  plantOrchard,
  Tile,
} from 'angstloch';

const { grid } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layStreets(),
    layHedges({ around: 1 }),
    // an orchard inside every hedge
    plantOrchard({ area: { plots: ['garden'] } }),
  ],
  { random: mulberry32(42) },
);
```

| Option          | Default             | Meaning                                                                                                                                                                                                   |
| --------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gap`           | `1`                 | How many tiles lie between two trees of a row, 1 or more.                                                                                                                                                 |
| `passage`       | `2`                 | The width of the passage between two rows, in tiles, 1 or more. With the same value as `gap`, the grid is square and the rows cannot be told from the gaps.                                               |
| `clearance`     | `1`                 | How many tiles are kept clear of trees round buildings, walls and squares, corners included, 0 or more (see below).                                                                                       |
| `fill`          | `0.9`               | The chance, from 0 to 1, that a place in a row holds a tree. Lower values make an old, gappy orchard.                                                                                                     |
| `irregularity`  | `0`                 | The chance, from 0 to 1, that a tree stands a tile off its place, along its row. 0 is a fully regular grid.                                                                                               |
| `tile`          | `Tile.Tree`         | The tile to plant: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own).                                                                                                              |
| `area`, `count` | the whole map, once | The size of the field, and how many fields, as described in [Areas](../composing.md#areas). An area may cover anything, since only free ground is planted. With `area.plots`, every open plot by default. |

- **The grid.** The rows run along the longer side of the field, and the trees of one stand straight behind those of the next. Each field has a grid of its own, in the middle of its ground. Lines along its sides with no tile to plant, such as a wall round the map, do not count as ground.
- **Passages** never hold a tree of the orchard, since an irregular tree moves along its row only. With a `gap` of 1, two irregular trees may touch.
- **What is in the way.** Trees go on free ground only, the base tile or ground cover. A road or a building leaves a hole in the rows and shifts nothing. No tree stands in an opening of a hedge, nor within 2 tiles straight in front of one, of a door, of an opening onto a floor or of a gate.
- **The clearance** keeps the trees off everything built: buildings, templates, walls, gates and the squares of [`placeSquares`](place-squares.md), such as a farmyard. The grid lies in the middle of the ground that is left inside a wall. Roads, hedges and water do not count; to clear the trees beside a road, give the road a [verge](../composing.md#verges-and-pruneverge). A `clearance` of 0 plants right up to the walls.
- **Ground cover** that stands in a passage or a gap, such as the trees of an earlier [`plantTrees`](plant-trees.md), is left there, so an orchard planted in a wood has wild trees between its rows.
- **Adds** nothing. The trees are ground cover, like those of `plantTrees`: a later [`layRoads`](lay-roads.md) clears them from its [verge](../composing.md#verges-and-pruneverge), and a later step may build over them, or plant another crop among them.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: plant-orchard -->

```ts
import { emptyMap, pipeline, Tile, plantOrchard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantOrchard()],
  { random: mulberry32(1) },
);
```

```text
""T"T"T"T"T"T"T"T"T"T"T"T"T"""T"""T"T"T"T"""T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"""T"T"T"""T"T"T"T"T"T"T"T"T"""""T"T"T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"""T"T"T"T"""T"T"T"""T"T"T"T"T"""T"T"T"T"T"T"T"T"T"""""T"""T"T"T"""T"""T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"T"T"T"""T"T"T"T"""T"""T"T"T"T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"""T"T"T"T"T"T"T"T"T"T"""T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"T"T"T"""T"T"T"""T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"""""T"T"T"T"T"T"T"""T"T"T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"""T"T"""T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"T"T"T"T"T"T"T"T"T"T"""""T"T"T"T"T"T"""T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T"""T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"T"T"""T"T"T"T"T"T"T"T"""T"""T"T"""T"""T"
```

<!-- /map -->

An old orchard, with wider gaps, trees out of line and many places empty:

<!-- map: plant-orchard-old -->

```ts
import { emptyMap, pipeline, Tile, plantOrchard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantOrchard({ gap: 2, fill: 0.7, irregularity: 0.4 })],
  { random: mulberry32(1) },
);
```

```text
"""T"T""""TT""T"""T""""""T"T""T"T""""""""""""T""T""""""""T"T"""T"""""""""TT"""T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T""T"""""""""""""T"""T"""""T"T"""T""""""""T""T""""T""T"""T""T""T"""""T""""T"""T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""T"T""T""T"T""""TT""""""""""""T"T""T""""""T""T""T""T""T""T""T"""T"T"""T"T""T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T""T""T""T"""""""""T"T"""T""""""T""T""""""T""T""T""T""T"T"""T""""""T"T""T"""T""T
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T""T"""T"T"""""T"T"""T""""""""""""""""T"""T""""""T"T"""T""TT""""T"T"""T""T"""T""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T"T""T""""""T"""T""""""""""T""T""T"""T""""T"""T"T""T"""T"T"""""T"T"""T""T""T""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"T"T""""T"""T"""""T"""""""""T""TT""""T""""""""T"T"T"""""""""T""T""""""TT"""""""T
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""T"T""T"T""T""T"""""""T"T"T""T""""T"T""T"""T"T"T""""T""""""""T""T"T"""""T"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T""T"""""""""T""T"T"T"""T""T""""""T""TT"""T""T"""T"""T"""T""T"""""T"""""T""""""T
```

<!-- /map -->

Orchards in the hedged blocks between streets (`?` is a hedge, a tile of the game's own):

<!-- map: plant-orchard-gardens -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layHedges,
  plantOrchard,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    layHedges({ around: 1, tile: 130 }),
    plantOrchard({ area: { plots: ['garden'] } }),
  ],
  { random: mulberry32(1) },
);
```

```text
T"T"T"T"""T"T"T"""T?=?T"""T"T"T"T"T"T"T"?===?"T""T"?T"""""T?=?T"T"T"T"T"T"T"T"T"
"""""""""""""""""""?=?""""""""""""""""""?===?""""""?"""""""?=?""""""""""""""""""
"""""""""""""""""""?="""""""""""""""""""?===?"T""T"?T""T""T?=?""""""""""""""""""
T"""T"T"T"T"T"T"""T?="""T"T"T"T"T"T"T"T"?===?""""""?"""""""?="""T"T"T"T"T"T"T"T"
"""""""""""""""""""?=?""""""""""""""""""?===?"T""""?T""T""T?=?""""""""""""""""""
"""""""""""""""""""?=?""""""""""""""""""?===?""""""?"""""""?=?""""""""""""""""""
T"T"T"T"""T"T"T"T"T?=?T"T"T"T"""""T"T"T"?===?"T"""""""""""T?=?T"T"T"T"T"T"T"T"T"
"""""""""""""""""""?="""""""""""""""""""?===?""""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?="""""""""""""""""""?===?"T""T"?T""T""T?=?""""""""""""""""""
T"T"T"T"T"T"T"T"T"T?=?T"T"T"T"T"T"T"""T"?===?""""""?"""""""?=?T"T"""T"T"T"T"""T"
"""""""""""""""""""?=?""""""""""""""""""?===?"T""T"?T""T""T?=?""""""""""""""""""
???????????????"????=????????????????????===????????????"???=???????????????????
================================================================================
================================================================================
================================================================================
???""??????????=???????????????""????===???????????????????==?????"???????"?????
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
T"T"""T"T"T"T"?=?T"""T"T"T"T"T"""T"T?===?T"T"T"T"T"T"T"T"T?==?T"T"""T"T"T"""T"T"
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
T"T"T"T"T"T"T"?=?T"T"T"T"T"T"T"T"T"T?===?T"T"T"T"T"T"T"T"""==?T"T"""T"T"""T"T"T"
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
T"T"T"T"T"T"T"?=?T"T"T"T"""T"T"T"T"T?===?T"T"T"T"T"T"T"T"T?==?T"T"T"T"T"T"T"T"T"
""""""""""""""?=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
```

<!-- /map -->
