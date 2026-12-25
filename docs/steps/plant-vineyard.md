# `plantVineyard`

`plantVineyard(options?)` is a step that plants a vineyard: solid rows of vines at any angle, straight or gently curved, with paths between them. It fills the whole map, an `area` of it, or the [plots](../composing.md#plots) that earlier steps marked, such as the blocks of [`layStreets`](lay-streets.md). Run it after the steps that lay roads, hedges and buildings. For spaced trees in a straight grid see [`plantOrchard`](plant-orchard.md). Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import { emptyMap, layStreets, pipeline, plantVineyard, Tile } from 'angstloch';

const { grid } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layStreets(),
    // a vineyard in every block, each with rows at an angle of its own
    plantVineyard({ area: { plots: ['block'] } }),
  ],
  { random: mulberry32(42) },
);
```

| Option          | Default              | Meaning                                                                                                                                                                                                   |
| --------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `angle`         | `'random'`           | The direction of the rows in degrees, clockwise from east: 0 runs them across the map, 90 down it. Any number goes, and 180 is the same as 0. `'random'` draws one for each field.                        |
| `bend`          | `{ min: 0, max: 8 }` | How far the rows may turn away from the `angle`, in degrees either way: a `Range` of numbers from 0 to 30, drawn for each field (see below). 0 keeps them straight.                                       |
| `passage`       | `1`                  | The width of the path between two rows, in tiles, 1 or more.                                                                                                                                              |
| `movement`      | `'chebyshev'`        | How the creatures of your game move: `'chebyshev'` in 8 directions, `'manhattan'` in 4. It decides whether the corners of slanted rows are closed (see below).                                            |
| `crossPaths`    | `{}`                 | The breaks through all the rows that make straight paths across them (see below), as `{ spacing, width }`. `false` makes none.                                                                            |
| `headland`      | `1`                  | How many tiles are kept clear of vines round the edge of a field, 1 or more.                                                                                                                              |
| `clearance`     | `1`                  | How many tiles are kept clear of vines round buildings, walls and squares, corners included, 0 or more (see below).                                                                                       |
| `fill`          | `0.95`               | The chance, from 0 to 1, that a tile of a row holds a vine. A missing one is a gap to slip through.                                                                                                       |
| `tile`          | `Tile.Vine`          | The tile to plant: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own).                                                                                                              |
| `area`, `count` | the whole map, once  | The size of the field, and how many fields, as described in [Areas](../composing.md#areas). An area may cover anything, since only free ground is planted. With `area.plots`, every open plot by default. |

The `crossPaths` object, each value a `Range` of whole numbers of at least 1, drawn for each field:

| Field     | Default                | Meaning                                                |
| --------- | ---------------------- | ------------------------------------------------------ |
| `spacing` | `{ min: 12, max: 18 }` | The most tiles of a row that stand between two breaks. |
| `width`   | `{ min: 1, max: 1 }`   | How many tiles wide a break is.                        |

- **The rows** of a field are copies of one line, so they never meet. A row at a slant steps sideways, and there it would touch itself only at a corner. With a `movement` of `'chebyshev'` it gets one more vine at each step, so that a creature that moves diagonally cannot slip through. With `'manhattan'` the corner stops everyone already, and the rows stay one tile thick. Rows straight along the grid are the same with both.
- **The bend** is one slow wave over the field, shared by all of its rows and starting at a random point, so rows curve side by side. It is held within 45 degrees of the axis the rows run along, across the map or down it, so a field at close to 45 degrees curves mostly one way. In a small field a small bend moves the rows by a tile at most, or not at all.
- **The paths** can be walked without a diagonal step, whatever the angle. For that, slanted rows stand further apart than those straight along the grid: `passage` + 2 tiles from one to the next instead of `passage` + 1, and `passage` + 3 for closed rows steeper than about 26 degrees off the grid, so a path is wider than its `passage` in places. In a bent field the steepest stretch decides, for all of it.
- **Cross paths** go straight across the `angle` of the rows, whatever it is, so that nobody has to walk a whole row to change paths. A field gets as few as its `spacing` allows, evenly placed, and none when it is no longer than that. Bent rows are broken at the same places as straight ones, so a cross path meets them at a right angle only on average. Both values count tiles along the grid, across the map or down it for rows steeper than 45 degrees, so at a slant the breaks are up to 1.4 times as far apart as they say.
- **The headland** joins the paths at both ends, so that solid rows never cut the field into sealed strips. It is measured inside a wall round the map, since lines along the sides of a field with no tile to plant do not count as ground. A field that is all headland gets no vines.
- **What is in the way.** Vines go on free ground only, the base tile or ground cover. A road or a building leaves a hole in the rows and shifts nothing. No vine stands in an opening of a hedge, nor within 2 tiles straight in front of one, of a door, of an opening onto a floor or of a gate.
- **The clearance** keeps the vines off everything built: buildings, templates, walls, gates and the squares of [`placeSquares`](place-squares.md), such as a farmyard. It is measured apart from the `headland`: beside a wall round the field the wider of the two holds. Without it a row that ends at a building would shut the paths on both sides of it. Roads, hedges and water do not count; to clear the vines beside a road, give the road a [verge](../composing.md#verges-and-pruneverge). A `clearance` of 0 plants right up to the walls.
- **Ground cover** that stands in a path or on the headland, such as the trees of an earlier [`plantTrees`](plant-trees.md), is left there, and may block it.
- **Adds** nothing. The vines are ground cover, like the trees of `plantTrees`: a later [`layRoads`](lay-roads.md) clears them from its [verge](../composing.md#verges-and-pruneverge), and a later step may build over them, or plant another crop among them.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), `V` for a vine:

<!-- map: plant-vineyard -->

```ts
import { emptyMap, pipeline, Tile, plantVineyard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantVineyard({ angle: 20 })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VV"""""VV""""VVV"""VVV"""V"V"""VVV"""VVVV""""VVVVV""""""""VVVVV"""""""VV""V""""
""VVVV"""""VV"""VVV"""VVV"""VVV"""VVV""""VV"""""""VVVVV""""""""VVVVV"""""""VVVV"
"""""VVVV"""VVV"""VVV"""VV""""VVV"""VVV"""""VVV"""""""VVV""""""""""VVVVV""""""""
"V""""""V"V"""VVV"""VVV""""VV"""VVV"""VVVV""""VVVVV"""""""VVVV"V"""""""V"VVV""""
""VVVV""""VVV"""V"V"""VVV"""VVV"""VVV""""V"V""""""VVVVV""""""""VVVVV"""""""V"VV"
"""""VVV""""VV""""VVV"""V"V"""VVV"""VVV""""VVVV"""""""VVV"V""""""""VVVV"""""""""
"VV""""""VV"""VVV"""VVV"""VVV"""V"V"""VV"""""""VVVV"""""""VVVVVV""""""""VVVV""""
""VVVV""""VVV"""VVV"""VV""""VVV"""VVV""""""V""""""VVVVV""""""""VVV"""""""""VVV""
"""""VV"V"""VVV"""VVV""""VV"""VV""""VVV""""VVVV"""""""VV"VV""""""""VVVV"""""""""
"VV"""""VVV"""VVV"""VVV"""VVV"""VVV"""VV"V""""VVVVV"""""""VVVVVV"""""""""VVV""""
""VVVV""""VVV"""VV""""V"V"""VVV"""VVV""""VVV"""""""VVVV""""""""VVVVV"""""""VVVV"
"""""V"V""""VVV""""VV""""VV"""VVV"""VVV""""VVV""""""""V"VVV""""""""VVV"V""""""""
"VV"""""VV""""V"V"""VV""""VVV"""VVV"""V"VV""""VVVV""""""""VVVVVV"""""""VVVVV""""
""VV""""""VVV"""V"V""""VV"""VVV"""VVV""""VVV""""""VVVV"""""""""VVVV""""""""VVVV"
""""""VVV"""VVV"""VVV"""VVV"""VVV"""VV"""""VVVV""""""""VV"V""""""""VV"VV""""""""
"VV"""""VVV"""VVV"""V"V"""VVV"""VVV""""VVV""""VVVV""""""""VVVVVV"""""""VVVVV""""
""V""V""""VVV"""VVV"""VVV"""VVV"""VVV""""VVV""""""VVV"V""""""""VVVVV"""""""VVVV"
"""""VVVV"""VVV""""V""""VVV"""VVV"""V"V""""VVVV"""""""VVVVV""""""""V"VVV""""""""
"VV"""""VVV"""VVV""""VV""""VV"""VVV"""VVVV""""VVVVV"""""""VVVVVV"""""""V"VVV""""
""V""V"""""VV"""VVV"""VVV"""VVV"""VV"""""VVV""""""VV"VV""""""""VVVV""""""""VVVV"
"""""V"VV"""VVV"""V"V"""VVV"""VVV""""VV""""VVVV"""""""VVVV""""""""""VVVV""""""""
"V""""""V"V"""V"V"""VVV"""VVV"""VVV"""VV"V""""VVVVV"""""""V"VVVV"""""""VVVVV""""
"""VVV""""VV""""VV""""VVV"""VVV"""V"V""""VV"""""""V"VVV""""""""VVV"V"""""""V"VV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

Straight along the grid, where the cross paths are easiest to see:

<!-- map: plant-vineyard-cross-paths -->

```ts
import { emptyMap, pipeline, Tile, plantVineyard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 11, tile: Tile.Grass }),
  [plantVineyard({ angle: 0, bend: { min: 0, max: 0 } })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VV"VVVVVVV"VVVVVVVVVVVVV"VVVVV"VVVVVVV"VVVVVVVV"VVVV""VVVVVVVVVVVV"VVVVV"VVVVV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VVVVVVVVVV"VVVVVVVVVVVVV"VVVV""VVVV"VV"VVVVVVVVVVVVV"VVVVVVVVVVV"V"VVVVVVVVVVV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VVVVVVVVVV"VVVVVVVVVVVVV"VVVVVVVVVVVVV"VVVVVVVV""VVV"VVVVVVV"VVVVV"VVVVVVVVVVV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VV"VVVVVVV"VVVVVVVVVVVVV"VVVVVVVVVV"VV"VVVVVVVVVVVVV"V"VVVV"VVVVVV""VVVVVVVVVV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"VVVVVVV"VV"VVVVVVVVVVVVV"VVVVVVVVVVVVV"VVVV"VVVVVVVV"VVVVVVVVVVVVV"VV"VVVVVVVV"
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

Rows that bend by 15 degrees:

<!-- map: plant-vineyard-bend -->

```ts
import { emptyMap, pipeline, Tile, plantVineyard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 20, tile: Tile.Grass }),
  [plantVineyard({ angle: 0, bend: { min: 15, max: 15 } })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""VVV"""""""""""""VV"VV"""""""VV"VVV""""""""""""""VVV"VV"""""""VVVV"""""""""""""
"VV"VVVVVVV"VV""""""""VVV"V""""""""VVVV"VVVVVVVVVVV""""""""VVVVV"""""""VVVVVVVV"
"""""""""""""VVVVVV"""""""VVVVV""""""""""""""""""""""""V"VVV""""""""VVVV""""""""
""VVV"""""""""""""""VVV"""""""VVVV"V""""""""""""""VVV"VV"""""""VVVV"""""""""""""
"VV"VVVVVVV"VV""""""""V"V"V""""""""VVV""VVVVVVVVVVV""""""""VVVVV"""""""VVVVVVVV"
"""""""""""""VVVVVV"""""""VVVVV""""""""""""""""""""""""VVVVV""""""""VVVV""""""""
""VVV"""""""""""""VVVV""""""""VVVVVV""""""""""""""VVV"VV"""""""VVVV"""""""""""""
""V"VVVVVVV"VV"""""""""VV"V""""""""VVVV"VVVVVVVVV"V""""""""VVVVV"""""""VV"VVVVV"
"""""""""""""VVV"VV"""""""VVVVV""""""""""""""""""""""""VVVVV""""""""VVVV""""""""
""VVV"""""""""""""VV"VV"""""""VV"VVV"""""""""""""""VV"VV"""""""VVVV"""""""""""""
"VV"VVVVVVV"VV""""""""VVV"V""""""""VVVV"VVVVVVVVVVV""""""""VVVVV"""""""VVVVVVVV"
"""""""""""""VVVV"V""""""""VVVV""""""""""""""""""""""""VVVVV""""""""VVVV""""""""
""VVV"""""""""""""VVVVV"""""""VVVVVV""""""""""""""VVV"VV"""""""VVVV"""""""""""""
"VV"VVVVVVV"VV""""""""VVV"V""""""""VVVV"VVV"VVVVVVV""""""""VVVVV"""""""VVVV"VVV"
"""""""""""""VVVVVV"""""""VVVVV""""""""""""""""""""""""VV"VV""""""""VVVV""""""""
""VVV"""""""""""""VVVVV"""""""VVVVVV""""""""""""""VVV"VV"""""""VVVV"""""""""""""
"VV"VVVVVV""VV""""""""VVV""""""""""VVVV"VVVV"VVVVVV""""""""VVVVV"""""""VVVVVVVV"
"""""""""""""VVVVVV"""""""V"VVV""""""""""""""""""""""""VVVVV""""""""VVVV""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

Rows for creatures that move in 4 directions, one tile thick:

<!-- map: plant-vineyard-manhattan -->

```ts
import { emptyMap, pipeline, Tile, plantVineyard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 15, tile: Tile.Grass }),
  [plantVineyard({ angle: 40, movement: 'manhattan' })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""V""V"""V""V"""""V""V""V""V""V""V"""""V""""""V"""VV"""V""""V""""V"""V"""V"""V"
""""V""VV""V""V""V""V""V""V""V""V""V""V""V"""V""VV"""V"""VV"""V""""V"""VV"""V"""
"VV""""""V""V"""""V""V""V""V""V""V""V""V""""""V"""V"""V""""V""""V"""VV"""V"""V""
"""V""V"""V"""""V""V""V""V""V""V""V""V"""""VV""V"""VV"""V""""V"""VV"""V"""V"""V"
""""V""VV""V""V""V""V""V""""""""V""V""V""V"""V""V""""V"""VV""""""""V"""VV""VV"""
"VV""V"""V"""""V""V""V""V""V"""""V""V"""""V"""V"""V"""VV"""V"""VV"""VV"""V"""V""
""""""V""""""V"""""V""V""V""V""V""V""V""V""VV""V"""VV"""V""""V"""VV"""V"""V"""V"
""""V""VV""V""V""V""V""V""V""V""V""V"""""V"""V""VV"""V"""VV"""V""""V"""VV""VV"""
"VV""V""""""V""V""V""V""V""V""V""V"""""V""V"""V"""V"""VV"""""""VV"""VV"""V"""V""
"""V""V"""V"""""V""V""V""V""V""V""V""V""V""VV""V"""VV"""V"""VV"""VV"""V"""V"""V"
""""V"""V""V""V"""""V""V""V""V""V"""""V""V"""V""VV"""V""""V"""V""""V"""VV""VV"""
"VV""V"""V""V""V""V""V""V""V""""""""V""V""V"""V"""V"""VV"""V"""VV"""VV"""V""""""
"""V""""""V""V""V""V""V""V""V""V""V""V""V""VV""V"""VV"""""""VV"""V""""V"""V"""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

A road laid after the vines, with a `clearance` of 1:

<!-- map: plant-vineyard-road -->

```ts
import { emptyMap, pipeline, Tile, plantVineyard, layRoads } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 20, tile: Tile.Grass }),
  [
    plantVineyard({ angle: 20 }),
    layRoads({ angle: 60, width: { min: 2, max: 2 }, clearance: 1 }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""""""""""===="""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""VVVV"""VVV"""VV""====""""V"V"""VVV""""VVVV"""""""VVV"V""""""""VV"VV""""""""
"VV"""""V"V"""VVV"""V""===""V"""VVV"""VVV""""""VVVV"""""""VVVVVV"""""""V"VVV""""
""VVVV""""VVV"""VVV"""""==="VVV"""VVV"""""VV"""""""VVVV""""""""VVVVV"""""""VVVV"
"""""VVV""""V"V"""VV""""==="""VVV"""VVV""""VVVV"""""""VV"VV"""""""""VVV"""""""""
"VV""""""VV"""VVV"""VVV""==""""""VV"""VV"V""""VVVVV"""""""VVVVVV""""""""VVVV""""
""VV"V""""VVV"""VVV"""VV"==="V""""VVV""""VVV""""""V""VV""""""""VVV"V"""""""VVVV"
"""""VV"V"""VVV"""VVV""""===""VVV"""VVV""""VVVV"""""""V"V"V""""""""VVV"V""""""""
"VV"""""VVV"""VVV"""VVV"""==""""VVV"""V"VV""""VVVVV"""""""VVVVVV"""""""VVVVV""""
""VVVV""""VVV"""VVV"""""V"==""V""""VV""""VVV""""""VVVV"""""""""VVVVV"""""""VVVV"
"""""V"VV"""VVV""""V""""V"==="VVV"""VVV""""VVVV""""""""VVVV""""""""VV"VV""""""""
"VV"""""VVV"""V"V"""VV""""==="""VVV"""V"VV"""""VVVV"""""""VVVVVV"""""""VVVVV""""
""VVV"""""VVV"""VVV""""VV""=="""""VVV""""VVV""""""VVV"V""""""""VVVVV"""""""VVVV"
""""""VVV"""VVV"""VVV"""VV"==="VV"""V""""""VVVV"""""""VVVVV""""""""V"VVV""""""""
"VV"""""V"""""V"V"""V"V""""===""VVV""""VVV""""VV"VV"""""""VVVVVV"""""""VVVVV""""
""VV"V""""VVV"""VVV"""VVV"""==""""VVV""""VVV""""""VVV"V""""""""VVVV""""""""VVV""
"""""VVVV"""VVV"""VV""""VVV"=="VV"""V"V""""VVVV"""""""VVVVV"""""""""VVVV""""""""
""V"""""VVV"""VVV""""VV"""V"==""VVV"""VVVV""""VVVVV"""""""VVVVVV"""""""VVV"V""""
""V"V"""""VVV"""VVV"""VVV"""==""""VV"""""VVV""""""VV"VV""""""""VVVV""""""""VVVV"
""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

A vineyard in every block between streets:

<!-- map: plant-vineyard-fields -->

```ts
import { emptyMap, pipeline, Tile, layStreets, plantVineyard } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), plantVineyard({ area: { plots: ['block'] } })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
"""VV""VV""VV""VV"""="""V""V""V""V""V""V"===""VV"""VV""VV"""=""""""VVVV"""""""""
"""V"""V"""V"""V""""="""V""V""V""V""V""V"==="VV"""VV""VV""""="V"""""""""VV"VV"""
""VV""VV""VV""VV""V"="""V""V""V""V""V""V"==="""""VV""VV"""""="VVVVVV""""""""VVV"
""V"""V"""V"""V"""V"=""VV"VV"VV"VV"VV"VV"==="""VVV""VV""VVV"=""""""VVV"V""""""""
"VV""VV""VV""VV""VV"=""V""V""V""V""V""V""===""VV"""VV""VV"""="V"""""""""VVVV""""
"V""VV""VV""VV""VV""=""V""V""V""V""V""V""==="VV"""VV""VV""""="VV"VVV""""""""VVV"
"""VV""VV""VV""VV"""="V""VV"VV"VV"VV"VV""==="""""VV""VV"""""=""""""VVV"V""""""""
""VV"""V""VV""VV""V"="V"""""V""V""V""V"""==="""VVV"""V""VVV"="V""""""""VVVVVV"""
""V""VV""VV""VV""VV"="V""V""V""V""V""V"""===""VV"""VV""VV"""=""VVVVV""""""""VVV"
"V"""V"""V"""V"""V""="V""V""V""V""V""V"""==="V""""VV""VV""""=""""""VV"VV""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
================================================================================
================================================================================
================================================================================
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"V"""VV""VV""V"="""V""V""V""V""V""V""==="""""VVV"VVVV""""""=="""""""VVV"""""""""
""VV""VV""VV"""="""V""V""V""V""V""V""==="VVVVV"""""""""""""=="VV""""""""VVVVV"""
"""VV""V"""VV""="V"V""VV"VV"VV"VV"VV"===""""""""""""VVVVVV"=="""VVVVV"""""""VVV"
"V""VV""VV""VV"="V""V""V""V""V""V""V"==="""""VVVV"VVV""""""=="""""""VV"V""""""""
"VV""VV""VV""V"="V""V""V""V""V""V""V"==="VVVVV"""""""""""""=="VV"""""""VVVVVV"""
""VV""VV""VV"""="V""V""V""V""V""V""V"===""""""""""""VVVVVV"==""V"VVVV"""""""V"V"
"""VV""VV""VV""="VV"VV"VV"VV"VV"VV"V"==="""""V"VV"VVV""""""=="""""""V"VV""""""""
""""V"""V"""V""=""V""V""V""V""V""V"""==="""VVV"""""""""""""=="VV"""""""VVVVVV"""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->
