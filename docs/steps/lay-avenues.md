# `layAvenues`

`layAvenues(options?)` is a step that lays avenues: rows of trees along the roads, evenly spaced and in pairs across the road, on the verge beside it or on the outer tiles of the road itself. It goes along the streets of [`layStreets`](lay-streets.md), the roads of [`layRoads`](lay-roads.md) and the paths of [`layClearingPaths`](lay-clearing-paths.md), so it comes after them. It adds `avenues`, which tells its trees from any others. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
// an avenue of trees down each main street, on the grass beside it
layAvenues({ roads: 'main' });
// a boulevard, with trees on the street itself, after the houses
layAvenues({ on: 'road', roads: 'main' });
// a hedge along one side of every road
layAvenues({ spacing: { min: 0, max: 0 }, sides: 'one', tile: 130 });
```

| Option    | Default              | Meaning                                                                                                                                                                                   |
| --------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spacing` | `{ min: 2, max: 3 }` | How many tiles lie between two trees of a row, a `Range` of whole numbers, 0 or more, drawn once for each road, so that its trees stand evenly. 0 gives an unbroken row, such as a hedge. |
| `sides`   | `'both'`             | `'both'` for trees along both sides of a road, `'one'` for a single side, picked at random for each road.                                                                                 |
| `roads`   | `'all'`              | `'main'` for the main streets of `layStreets` only, `'all'` for its lanes too, and for the roads and paths of the other steps, which count as lanes.                                      |
| `chance`  | `1`                  | The chance, from 0 to 1, that a road gets trees at all.                                                                                                                                   |
| `on`      | `'verge'`            | Where the trees stand: `'verge'`, on the free ground beside the road, or `'road'`, on the outer tiles of the road (see [On the road](#on-the-road)).                                      |
| `setback` | `0`                  | With `on: 'verge'`, how many tiles of ground lie between the road and the trees, a whole number from 0 to 250.                                                                            |
| `tile`    | `Tile.Tree`          | The tile to plant: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own), such as a hedge or a lamp post.                                                              |

- **Which roads.** The step reads the `streets` and `roads` extras, so it does nothing on a map with neither, and it plants nothing round the square of [`placeSquares`](place-squares.md), which is no street. Each entry of the two lists is a road of its own, with a `chance`, a `spacing` and, with `sides: 'one'`, a side of its own.
- **Outside a town wall.** The streets that [`layStreets`](lay-streets.md#inside-a-town-wall) lays on through the gates of a wall get no trees: an avenue ends at the gate.
- **Where trees go.** On the verge, only on free ground, the base tile or ground cover that nothing [reserved](../composing.md#mapstate), and never nearer to any road than `setback` allows, so a row stops at a side street and goes on beyond it in step. On a bend a tree may stand a tile out of step.
- **Doors and gates.** No tree stands within 2 tiles straight in front of a door, an opening onto a floor, or a gate, so even an unbroken row leaves a gap there, as long as the door or gate is there before the step runs. The openings of [`layHedges`](lay-hedges.md) are kept clear the same way, whichever of the two steps comes first.
- **Crowding.** Where two avenues meet, no tree stands right beside one of the other, diagonals included, unless its own row is unbroken.
- **Unbroken rows** on the verge may shut the ground behind them off from the road, if trees block the way in your game.
- **Later steps.** The trees are not ground cover, so no later step clears them for its verge, and steps that build on free ground go round them.
- **Hedges.** Run it before [`layHedges`](lay-hedges.md#beside-avenues), which then sets its hedges behind the trees, or on their line.
- **Adds** `avenues`, a list of `Avenue`, one for each road that got a tree, appended to those of the steps before it: the `road` (one of `streets` or `roads`), `on` and `setback` as they were given (0 for the road itself), and `trees`, the tile of each tree.

## On the road

With `on: 'road'` the trees stand on the road's own outer tiles, as on a boulevard. The road must be wide enough at a tree to leave a way past it: 3 tiles for `sides: 'both'`, 2 for `'one'`; narrower roads get none. Trees never cut a road in two, and none stands in the mouth of a side street.

**Run it after [`placeBuildings`](place-buildings.md).** That step builds only beside `Road` tiles, so trees that already stand on the road break up its frontage, and the houses turn away from the street. After it, the avenue finds the doors and keeps clear of them.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)). Trees beside the main streets of a town plan:

<!-- map: lay-avenues -->

```ts
import { emptyMap, pipeline, Tile, layStreets, layAvenues } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), layAvenues({ roads: 'main' })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""""""T===T"""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""""""T===T"""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""""""T===T"""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
T""T""T""T""T""T""T"=T""T""T""T""T""T""T"==="T""T""T""T""T""=""T""T""T""T""T""T"
================================================================================
================================================================================
================================================================================
T""T""T""T""T""=""T""T""T""T""T""T""T===T"T""T""T""T""T""T"==""T""T""T""T""T""T"
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""=""""""""""""""""""""T===T""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""=""""""""""""""""""""T===T""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""=""""""""""""""""""""T===T""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->

A boulevard, with trees on the main streets, laid after the houses:

<!-- map: lay-avenues-boulevard -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  placeBuildings,
  layAvenues,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), placeBuildings(), layAvenues({ on: 'road', roads: 'main' })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""####"T=T""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..+"===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..#"===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..#"===""""""""######""="""""""""""""""""""
""""""""#####"""""""=""""""""######"####"T=T""""""""#....#""=########"""######""
"########...######""=""""#####....#""""""===#######"#....#""=#...#..#+###....#""
"#..#...#...#....#""=#####...#....#"#####===#..#..#"####+#""=#...#..#...#....#""
"#..#...#+###....#""=#...#...##.###"#...#===#..#..#"#....#""=###+##.#...###.##""
"#..#...#...#....#""=#...#...#....#"#...#T=T#.....#"#....#""=#...#..#...#....#""
"#......#...###+##""=#+###...#....#"###+#===#..#..#"###+##""=#...+..##+##....#""
"#+######+###"""""""=""""##+#####+#""""""===##+####"""""""""=#####+##"""####+#""
T==T==T=====T=====T==T==T=====T=====T========T==T==T==T==T=====T=====T==T==T==T=
================================================================================
T==T========T=====T==T=====T=====T==T=====T==T=====T=====T=====T==T==T=====T==T=
"#####+##+####"=#+####"#+#####+####+#==T###+####+#####+##""==#+#####+###+#####""
"#...+..#....#"=#....#"#...#...#....#===#...#..#..#..#..#""==#..#..#...#..#..#""
"#...#..#....#"=#....#"#...#...#....#===#...#..#..#.....#""==#..#..#...#..#..#""
"###+#########"=######"#...#.####.###===#####..+..#.##.##""==#..+..#...#+###+#""
"""""""""""""""="""""""#####...#....#T=T""""#######..#..#""==#..#..#...#..#..#""
"""""""""""""""="""""""""""#...#....#===""""""""""#..#..#""==###########.....#""
"""""""""""""""="""""""""""##########===""""""""""#######""==""""""""""#######""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""T=T"""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->

A country road:

<!-- map: lay-avenues-road -->

```ts
import { emptyMap, pipeline, Tile, layRoads, layAvenues } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layRoads(), layAvenues()],
  { random: mulberry32(1) },
);
```

```text
==""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
====""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
=====T""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
======""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
T======T""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""======""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""=====""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""T====="""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""===="""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""=====T"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""T====="""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""======T"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""========T""T"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""============""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""T=============T"""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""T============""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""T"=======""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""T"======T""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""T"===="""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""=====""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""====""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""====T"""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""T===="""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""=====T"""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""=====""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->
