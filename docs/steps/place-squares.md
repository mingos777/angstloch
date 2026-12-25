# `placeSquares`

`placeSquares(options?)` is a step that places the market square of a town: a rectangle of `Road` near the middle of its area. It comes before [`layStreets`](lay-streets.md), which then leads its main streets to the square, and [`placeBuildings`](place-buildings.md) builds round it as it builds along any road. It takes `area` and `count`, and checks every option when it is made.

```ts
import {
  emptyMap,
  layStreets,
  pipeline,
  placeBuildings,
  placeSquares,
  Tile,
} from 'angstloch';

const { grid, rooms } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [placeSquares(), layStreets(), placeBuildings()],
  { random: mulberry32(42) },
);
const square = rooms.find(({ kind }) => kind === 'square');
```

| Option   | Default                | Meaning                                                                                                                                         |
| -------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `width`  | `{ min: 10, max: 14 }` | The width of a square in whole tiles, 1 or more, drawn for each and cut down to the width of its area.                                          |
| `height` | `{ min: 6, max: 9 }`   | The height of a square in whole tiles, 1 or more, drawn for each and cut down to the height of its area.                                        |
| `area`   | the whole map          | The part of the map each square goes in (see [areas](../composing.md#areas)). A smaller area goes on a random free spot.                        |
| `count`  | `{ min: 1, max: 1 }`   | How many squares to place, each in an area of its own, a `Range` of whole numbers, 0 or more. More than one needs an area smaller than the map. |

- **Where.** A square goes near the middle of its area: in the middle, moved at random by up to a quarter of the room round it, across and down.
- **Paved and reserved.** It paints `Road` over every tile of the square that is not [reserved](../composing.md#mapstate), whatever the tile, and reserves those tiles `Solid`, so no later step builds on the square or lays a street through it.
- **Main streets.** `layStreets` leads its main streets to the first square that lies wholly in its area (see [With a square](lay-streets.md#with-a-square)). Give each square of a town with several its own `layStreets` area, or it is just road that the streets of that area stop at.
- **In a hedged field** (`area: { plots: ['garden'] }`) it makes a yard, which `placeBuildings` builds round (see [Hedged gardens](place-buildings.md#hedged-gardens)), and [`layYardTracks`](lay-yard-tracks.md) lays a track from it to the edge of the map.
- **Adds** `rooms` and `roomShapes`, appended to those of the steps before it with ids that follow on. A square is a room of kind `'square'`, a [feature](../rooms.md#ways-into-halls-and-caverns), like a hall or a cavern: joined anywhere on its boundary, never dropped, and with a shape, its floor, that blocks nothing. It belongs to no group.

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), a square with the streets that `layStreets` leads to it:

<!-- map: place-squares -->

```ts
import { emptyMap, pipeline, Tile, placeSquares, layStreets } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [placeSquares(), layStreets()],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""""""""=""""""""""""======================================================
"""""""""""""=""""""""""""======================================================
"""""""""""""=""""""""""""======================================================
"""""""""""""=""""""""""""=============="""""""""""""""""""=""""""""""""""""""""
"""""""""""""=""""""""""""=============="""""""""""""""""""=""""""""""""""""""""
"""""""""""""=""""""""""""=============="""""""""""""""""""=""""""""""""""""""""
========================================"""""""""""""""""""=""""""""""""""""""""
========================================"""""""""""""""""""=""""""""""""""""""""
========================================"""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
```

<!-- /map -->
