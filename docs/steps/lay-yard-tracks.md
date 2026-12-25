# `layYardTracks`

`layYardTracks(options?)` is a step that lays a track from a yard to the edge of the map: from every square of [`placeSquares`](place-squares.md), such as a farmyard, out through a gap between the buildings round it, and on in a winding line like a road of [`layRoads`](lay-roads.md). Run it last, after the buildings and the crops. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import {
  emptyMap,
  layYardTracks,
  pipeline,
  placeBuildings,
  placeSquares,
  plantVineyard,
  Tile,
} from 'angstloch';

const { grid, roads } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    placeSquares({ width: { min: 8, max: 10 }, height: { min: 6, max: 7 } }),
    placeBuildings(),
    plantVineyard(),
    layYardTracks({ clearance: 1 }),
  ],
  { random: mulberry32(42) },
);
```

| Option                             | Default                 | Meaning                                                                                                                                                                                  |
| ---------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `width`                            | `{ min: 1, max: 1 }`    | The width of a track in whole tiles, 1 or more, drawn for each. The gaps between buildings are often a tile wide, so a wider track needs more room.                                      |
| `windiness`                        | `0.5`                   | How much a track winds, from 0 (straight) to 1.                                                                                                                                          |
| `angle`                            | `'random'`              | The direction to leave the yard in, in degrees, clockwise from east. The track keeps as near to it as the buildings let it. `'random'` takes any.                                        |
| `roadTile`                         | `Tile.Road`             | The tile of a track: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own).                                                                                           |
| `clearance`, `falloff`, `distance` | `0`, `0`, `'chebyshev'` | The [verge](../composing.md#verges-and-pruneverge), which is cleared of ground cover, the crops of [`plantOrchard`](plant-orchard.md) and [`plantVineyard`](plant-vineyard.md) included. |

- **Needs** `rooms`, so it must come after `placeSquares`. It lays one track for each square, and nothing when there is none.
- **What it crosses.** A track breaks through hedges and crosses lanes and other roads on its way to the edge. Of several lines it takes the one that does so least, so it runs along neither where it can help it. A tile that is `Tile.Road` already, of a lane or of the yard, stays as it is, whatever the `roadTile`.
- **What it keeps off:** everything [reserved](../composing.md#mapstate), such as buildings, templates, other squares and town walls, and walls, floors, doors, water, rock and graves. It lays no bridges.
- **No way out.** When nothing leads from a square to the edge, the step throws an ordinary `Error`, and [`pipeline`](../composing.md#pipeline) builds the map again. With buildings of the default sizes round a yard of 8 to 10 by 6 to 7 tiles, a track 1 tile wide got out on each of 200 seeds, and one 2 tiles wide failed on 18 of them after 3 attempts.
- **Adds** `roads`, `junctions` and `exits` again: the same lists with the tracks added. A track is a road of `kind: 'branch'` after the roads that were there, in the order of the squares. The lanes of `layStreets` are no roads, so crossing one makes no junction.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), a farmstead in a vineyard:

<!-- map: lay-yard-tracks -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  placeSquares,
  placeBuildings,
  plantVineyard,
  layYardTracks,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    placeSquares({ width: { min: 8, max: 10 }, height: { min: 5, max: 6 } }),
    placeBuildings(),
    plantVineyard(),
    layYardTracks({ clearance: 1 }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""==""""""""""""""""""""""""""""""""""""""""""""""""
"""V""VV""VVV""VV"""VV"""VV"""=""""""VVV""""VV""""VV"""VVV"""V"""VVV""VV""VV""""
"""VV""VV"""VV""VV"""VV"""V""=="V"V""""VV""""V"V"""VVV"""VV""""V"""VV""VV""VV"""
"V""VV""VV"""VV""VV"""VVV"""==""""VV""""VVV""""VV""""VV"""VV"""VV"""VV""VV"""V""
"VV""VV""VV"""VV""VVV"""V"""="""""""""""""VV""""VVV"""VV"""V""""VV""""V""VV""VV"
""VV""VV""VVV""VV"""VV""""===""#+######"""""VV"""""V"""VVV""""V""VVV""VV""VV""""
""""V""VV"""VV""VV"""VV"""=#####...#..#""""""VVV"""VVV"""V""""VV"""VV""VV""VV"""
"V""V""""V"""VV""VV"""VVV"=#...#...#..#"VVV""""VV""""VV""""V"""VV"""VV""VV""VV""
"VV""VV""V""""VV""""V"""V"=#...#...+..#"""VVV"""VVV"""VV"""VVV""VV"""VV""VV""VV"
""VV""VV""VVV""V""""""""""=##+##+######"""""VV""""VV"""V"V"""VV""VVV""VV""VV""""
"""VV""VV"""VV""VV"""#####==========="""V""""VVV"""VVV"""VV"""VV""""V""VV""VV"""
"V""VV""VV"""VV""V"""#...#"=========="""VVV""""VV""""V""""VV"""VV"""VV""VV""VV""
"VV""VV""VV"""VV""VV"#...#"=========="""""VVV""""VV""""V"""VVV""VV"""VV""VV""VV"
""VV""VV""VV"""VV""""##.##"=========="VV""""VV""""VV"""VVV""""V""VVV""VV""VV""""
""""V""VV"""VV""V""""#...#"==========""VV""""VVV"""V"V"""VV"""VV""""V""VV""VV"""
""""VV""VV"""VV""VV""#...+"==========""""VV""""VV""""VV"""V""""VV"""VV""VV""VV""
"VV""VV""VV"""VV""VV"#...#"##+####+#####""VVV""""V""""VV"""VVV""VV"""VV""VV""VV"
""V"""V"""VVV""VV""""#####"#..+..#..+..#""""VV"""""""""VVV"""VV""VVV""VV""VV""""
"""VV""VV"""VV""VV"""""""""#..#..#..#..#""""""VV"""VVV"""VV"""VV"""VV""VV""VV"""
"V""VV""VV"""VV""VV"""VVV""#.#####.#####"VV""""V"""""VV"""VV"""VV"""VV""VV""V"""
""V""VV""VV"""VV""V"V"""VV"#.....#..#..#""VVV""""VV"""VV"""VVV""VV"""VV""VV""VV"
"""V""VV"""VV"""V"""VV"""V"#..#..#..+..#"""""V""""VV"""VVV"""VV""VVV""VV""VV""""
"""VV""VV""""V""V""""VV""""##+##########"""""V"V"""VVV"""VV"""VV"""VV""VV""V""""
"V""VV""VV"""VV"""V"""V"V""""""""""""""""VV""""VV""""VV"""VV"""VV"""VV""VV""V"""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

and a farmyard among hedged fields:

<!-- map: lay-yard-tracks-fields -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layHedges,
  placeSquares,
  placeBuildings,
  plantOrchard,
  layYardTracks,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets({
      openSides: ['top', 'bottom'],
      blockDepth: { min: 14, max: 28 },
      blockLength: 40,
    }),
    layHedges({ around: 1, split: 0 }),
    placeSquares({
      width: { min: 8, max: 10 },
      height: { min: 5, max: 6 },
      area: { plots: ['garden'] },
      count: { min: 1, max: 1 },
    }),
    placeBuildings({ hedged: 0 }),
    plantOrchard({ area: { plots: ['garden'] } }),
    layYardTracks({ angle: 180, clearance: 1 }),
  ],
  { random: mulberry32(1) },
);
```

```text
T"T"T"==="""T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T===T"""""""""""""""""""""""""""""""
""""""""==""""""""""""""""""""""""""""""""""T===T""""""""""""#######""""""""""""
"""""""""==""""""""""""""""====""""""""""""""===T""""""""""""#..#..#""""""""""""
T"T"""T"""==""T"T"T"T"T""===""==="""T"T"T"T"T===T""""""#######..#..#""""""""""""
"""""""""""=="""""""""""==""""""==""""""""""T==="""""""#..#..#+##.##""""""""""""
""""""""""""=="""""""""==""""""""=="""""""""T===T""""""#.....#.....#""""""""""""
T"T"T"T"T""""=="""T"""==""T"""T"""==""T"""T"T===T""""""#..#..#..#..#""""""""""""
""""""""""""""=="""""==""""""""""""=="""""""T===T======#..#..#+#####""""""""""""
"""""""""""""""=======""""""""""""""==="""""T=====####=#+#####""""""""""""""""""
T"T"T"T"T"T"T"""""""""""T"T"T"""T"""""===""=====T"#..+========="""""""""""""""""
""""""""""""""""""""""""""""""""""""""""====T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#.##"========"""""""""""""""""
T"T"T"T"T"""T"T"T"T"""T"""T"T"T"T"T"T"T"T"T"T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"####"####+#+###"""""""""""""""
T"T"T"T"T"""T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T===T""""""#....#...#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....#...#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""####+#...#"""""""""""""""
T"T"T"T"T"T"T"T"T"T"T"""T"T"T"T"T"T"""T"T"T"T===T""""""#....###+#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....#"""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""######"""""""""""""""""""
T"T"T"T"T"T"T"""T"T"T"T"T"T"T"T"T"T"T"""T"T"T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
T"""T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T"T===T"""""""""""""""""""""""""""""""
```

<!-- /map -->
