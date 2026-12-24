# Towns

```ts
import { generateTown } from 'angstloch';

const { grid, wall, rooms, roomGroups, exits } = generateTown({
  width: 80,
  height: 40,
  wall: { gates: { min: 1, max: 2 } },
  buildings: { joined: 0.9 },
});
const houses = roomGroups.filter(({ kind }) => kind === 'building');
console.log(grid.toString());
```

A town is a walled town of the 15th century, by default: a wall with a gate on each side, a market square near the middle, main streets from the gates to the square, lanes that cut the ground between into blocks, and houses along every street, in rows or free-standing, split into rooms, with yards behind them. Tiles are `Tile.Grass` for open ground and yards, `Tile.Road` for the streets, the square and the opened gates, `Tile.Wall` for the town wall and the walls of the buildings, `Tile.Floor` inside the buildings and `Tile.Door` for their doors. Every building, and every piece of ground beside one, is reached from the streets.

`generateTown` is a preset: a ready-made composition of [steps](../composing.md) on a map of `Tile.Grass`, with one key of its options per step, each holding the options of that step. A town is made in this order:

1. **The wall** unless `wall` is `false`: [`layTownWall`](../steps/lay-town-wall.md), with its options under `wall`, round the whole map. Its gates stay wall until the last step.
2. **The market square** unless `market` is `false`: [`placeSquares`](../steps/place-squares.md), with its options under `market`, near the middle of the map.
3. **The streets**: [`layStreets`](../steps/lay-streets.md), with its options under `streets`, planned inside the wall, with main streets from the gates to the square and on through the gates to the edge of the map (see [Inside a town wall](../steps/lay-streets.md#inside-a-town-wall)).
4. **The hedges** when `hedges` is given: [`layHedges`](../steps/lay-hedges.md), with its options under `hedges`, round and across the blocks.
5. **The buildings**: [`placeBuildings`](../steps/place-buildings.md), with its options under `buildings`, along the streets and round the square. Those on a hedged block stand in gardens behind the openings of its hedge (see [Trees and hedges](#trees-and-hedges)).
6. **The avenues** when `avenues` is given: [`layAvenues`](../steps/lay-avenues.md), with its options under `avenues`, on the main streets, the preset's own default. With `on: 'verge'` they come before the hedges instead.
7. **The gates**, when there is a wall, unless `gates` is `false`: [`openExits`](../steps/open-exits.md) with `at: 'gates'`, with its `count` and `tile` under `gates`. It opens every gate as `Road`, the preset's own default; the step itself opens none unless told.

Each step takes only its own options, with the defaults of that step; nothing passes from one key to another. The sides the streets run off are `streets.openSides`, and a walled side is never open, so a town with `wall: { sides: ['left', 'top'] }` has its streets run off the right and the bottom, the quarter of a town by its wall, unless `streets.openSides` says otherwise.

When a step throws, the map is built again, up to 3 times in all, before the error is thrown; `attempts` and `failures` in the result say how it went. A town in part of a map, several districts, or a village are compositions of your own: run the steps with [`pipeline`](../composing.md#pipeline) (see [Villages](#villages)). Every option is checked before the first map is built, and a bad one throws a `RangeError` named after the option of its step.

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: generate-town -->

```ts
import { generateTown } from 'angstloch';

const result = generateTown({ width: 80, height: 25, random: mulberry32(1) });
```

```text
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""############################===###########################################"""
"""#"""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""#"""
"""#"#######"######"#####""===========#+####+########"""###########"#######"#"""
"""#"#..#..#"#....#"#...#""===========#...#...#..#..#""=#....#....#"#..+..#"#"""
"""#"#.....#"#....#"#...#""===========#...#...#..+..#""=#....#....#"#..#..#"#"""
"""#"#+#####"##+###"##+##""===========#...###+#..#..#""=####+#....#"#..#..#"#"""
======================================##+##"""#####+#""="""""#+####"#+#####"#"""
================================================================================
================================================================================
"""#"####+#####+##"""####+#=====================================================
"""#"#....#...#..##+##....#==========="""##+####"""""""=###+#"#+####"###+#""#"""
"""#"#....#...#..#...#....#""""""""==="""#..+..#"###+##=#...#"#....#"#...#""#"""
"""#"#....##.###+#...#.####"#+####"==="""#..#..#"#....#=#...#"#....#"#...#""#"""
"""#"#....#...+..#...#....#"#....#"======#..#..#"#....#"#...#"######"#####""#"""
"""#"######...#..#####....#"#....#"======#..#..#"#....#"#####"""""""""""""""#"""
"""#""""""########"""######"#....#"======##+####"#....#"""""""""""""""""""""#"""
"""#""""""""""""""""""""""""####+#""""===""""""""######"""""""""""""""""""""#"""
"""#""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""#"""
"""###################################===####################################"""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

An open town, without a wall, its streets off every side of the map:

<!-- map: generate-town-open -->

```ts
import { generateTown } from 'angstloch';

const result = generateTown({
  width: 80,
  height: 25,
  wall: false,
  random: mulberry32(1),
});
```

```text
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
""""""######"=######"#####===""""""""""""""""""""""=="""""""""""="""""""""""""""
""""""#....+"=+....#"#...#==="""""""########"""""""=="""""""""""=""""##########"
""""""#....#"=#....#"#...#===########...#..#"""""""=="""""""""""=#####....#...#"
""""""#....#"=#....#"###.#===#...#..#...#..#"""""""=="""""""""""=#...#....#...#"
""""""#######=######"#...+===#...#..#+###+##"######==###########=#...####+#+###"
"""""""""#..+=+....#"#...#===#...+..#...#..#"#....#==#....#....#=#...#....#...#"
"""""""""#..#=#....#"#####===#...#..#...+..#"#....#==#....#....#=#...#....#...#"
"""""""""##+#=###+##"#...+===###+########+##"#+####==###+#####+#=##+##+######+#"
"""""""""#..#=#....#"#...#======================================================
"#####"""#..#=#....#"##.##======================================================
"#...#"""####=######"#...#======================================================
"#...#"""""""="""""""+...#==============##+##"""##+#####+#"=######+#"#+#####""""
"#...#"""""""="""""""#####==============#...#+###...#....#"=#...#..#"#.....#""""
"#+###"""""""=""""""""""""==============#...#...#...#....#"=#...+..#"#..#..#""""
========================================#...#...#...#+####"=#...#..#"##.####""""
========================================#...#####...#....#"=#...#..#"#..#..#""""
========================================#####"""#####....#"=########"#.....#""""
"##+#####"#+######=####+#+###+######"===""""""""""""#+####"="""""""""####+##""""
"#......#"#...#..#=#....#...#..#...#"===#####""""""""""""""=######""""""""""""""
"#..#...#"#...+..#=#....#...#..#...#"===#...#""""""""""""""=#....#""""""""""""""
"####+###"###+####=#....#...#..+...#"===+...#""""""""""""""=+....#""""""""""""""
""""""""""""""""""=#....#+###..#...#"===#...#""""""""""""""=#....#""""""""""""""
""""""""""""""""""=######"""########"===#####""""""""""""""=######""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
```

<!-- /map -->

A town with trees: boulevards, hedged gardens and parks (see [Trees and hedges](#trees-and-hedges)):

<!-- map: generate-town-trees -->

```ts
import { generateTown } from 'angstloch';

const result = generateTown({
  width: 80,
  height: 25,
  avenues: {},
  hedges: {},
  buildings: { hedged: 0.7 },
  random: mulberry32(1),
});
```

```text
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""############################===###########################################"""
"""#"""""""""""""""""""""""""""===""""T"""""""""T"""""T"T"""""""""""""""""""#"""
"""#"######+#####"#+#####""===========T"""""""""T"""""T"T"""""##+####"""""""#"""
"""#"#...#...+..#"#..+..#""===========""""""""""T"""""T=T"""""#.....#"""""""#"""
"""#"#...#...#..#"#..#..#""===========T"""""""""""""""T=T"""""#..#..#"""""""#"""
"""#"##+#######+#"##+####""===========T"""""""""T"""""T=T"""""#+#####"""""""#"""
==========T==T==T==T==T==T============TTTTTTTTTTTTT""TT=TTTTTTT"TTTTTTTTTTTT#"""
======================================T==T==T==T==T==T==T==T==T==T==T==T========
=======T==T=====T==T==T=========================================================
"""#"###+#"""""###+######+#===========T==T==T==T==T==T==T==T==T==T==T==T========
"""#"#...#"##+##....#.....#==========="""#+#####"##+##"="""""""####+#"""""""#"""
"""#"#...#"#...#....#..#..#TT""T"TTT=T"""#..#..#"#...#"=#####+##....#+###"""#"""
"""#"#...#"#...###.########T""""""T==="""#..+..#"#...#"=#...#..#....#...#"""#"""
"""#"#...#"#...#....#""""""T#+###"T====T=####.##"##+##""#...+..#....#...#"""#"""
"""#"#####"#...#....#""""""T#...#"T======#.....#"#...#""########....#...#"""#"""
"""#"""""""##+###+###""""""T#...#"T=T====#..#..#"#...#"""""""""######...#"""#"""
"""#"""""""""""""""""""""""T#####"T"""===#######"#####""""""""""""""#####"""#"""
"""#"""""""""""""""""""""""T""""""T"""==="""""""""""""""""""""""""""""""""""#"""
"""###################################===####################################"""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

## Trees and hedges

`avenues` and `hedges` are off by default, and a town without them has no trees. Pass `{}` for either to plant it with its defaults:

- **`avenues`** lays boulevards: `on` defaults to `'road'` and `roads` to `'main'`, the preset's own defaults, so the trees stand on the outer tiles of the main streets, where a street is wide enough to keep a way past them. They are planted after the buildings and change none of them. With `on: 'verge'` the trees stand beside the streets, and are planted before the hedges and the buildings, which keep off them, so the town has fewer houses; `roads: 'all'` adds the lanes.
- **`hedges`** lays hedges round some of the blocks and across some, half and a quarter of them by default. A hedged block takes at most one house for each opening, so the town has fewer houses. `buildings.hedged`, the chance that a hedged block takes houses at all, leaves the rest as parks (see [Hedged gardens](../steps/place-buildings.md#hedged-gardens)).

Both plant `Tile.Tree` unless their `tile` says otherwise; a game that draws hedges apart from trees gives `hedges` a [tile of its own](../concepts.md#tiles-of-your-own).

## `TownOptions`

| Option            | Default       | Description                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `width`, `height` | required      | Map size in tiles.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `random`          | `Math.random` | Source of randomness.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `wall`            | `{}`          | The options of [`layTownWall`](../steps/lay-town-wall.md) but its `area` and `count`: `sides`, `inset`, `thickness`, `gates` (per side), `totalGates` (for the whole wall), `gateWidth` and `tile`. `false` leaves the wall out.                                                                                                                                                                                                              |
| `market`          | `{}`          | The options of [`placeSquares`](../steps/place-squares.md) but its `area` and `count`: `width` and `height`. `false` leaves the square out, and the main streets meet a spine instead.                                                                                                                                                                                                                                                        |
| `streets`         | `{}`          | The options of [`layStreets`](../steps/lay-streets.md) but its `area` and `count`: `openSides`, the widths, the block sizes, `irregularity`, `throughGates` and `wallStreet`.                                                                                                                                                                                                                                                                 |
| `avenues`         | `false`       | The options of [`layAvenues`](../steps/lay-avenues.md): `spacing`, `sides`, `roads`, `chance`, `on`, `setback` and `tile`. `on` defaults to `'road'` and `roads` to `'main'`, the preset's own defaults. `false` plants none (see [Trees and hedges](#trees-and-hedges)).                                                                                                                                                                     |
| `hedges`          | `false`       | The options of [`layHedges`](../steps/lay-hedges.md): `around`, `openings`, `openingWidth`, `split`, `avenues` and `tile`. `false` lays none.                                                                                                                                                                                                                                                                                                 |
| `buildings`       | `{}`          | The options of [`placeBuildings`](../steps/place-buildings.md) but its `area` and `count`: `frontage`, `depth`, `fill` (the chance a plot is built on), `margin` (the tiles kept clear of the edge of the map), `joined`, `setbackChance`, `backDoors`, `hedged`, `walls` (`'gap'` or `'merge'`, by the town wall), `roomSize`, `doorChance` and `templates`, the special buildings (see [Templates](../steps/place-buildings.md#templates)). |
| `gates`           | every gate    | The `count` and `tile` of [`openExits`](../steps/open-exits.md) at the gates: how many gates to open, and as what. Defaults to all of them, as `Road`. Only used with a wall. `false` opens none.                                                                                                                                                                                                                                             |

## `TownResult`

| Field        | Description                                                                                                                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `grid`       | The town.                                                                                                                                                                                                                                                    |
| `wall`       | The [`TownWall`](../steps/lay-town-wall.md#result), with its gates. Absent with `wall: false`.                                                                                                                                                               |
| `streets`    | Every street: the main streets and the lanes, and the streets out through the gates (see [`Street`](../steps/lay-streets.md#result)).                                                                                                                        |
| `blocks`     | The blocks between the streets, as rectangles.                                                                                                                                                                                                               |
| `streetEnds` | Where the streets leave the map: through the gates, and off the open sides.                                                                                                                                                                                  |
| `plots`      | The ground the steps marked, each a [`Plot`](../composing.md#plots): every block (`'block'`), the ground inside the hedges (`'garden'`), and the lots that `buildings.fill` below 1 leaves empty (`'lot'`). They are listed whatever was laid on them later. |
| `avenues`    | One [`Avenue`](../steps/lay-avenues.md) for each street that got trees, with where they stand. Empty without `avenues`.                                                                                                                                      |
| `hedges`     | One [`Hedge`](../steps/lay-hedges.md#result) for each block that got hedges, with its sections and openings. Empty without `hedges`.                                                                                                                         |
| `exits`      | The middle tile of the outer face of every opened gate. Empty without a wall, or with `gates: false`.                                                                                                                                                        |
| `rooms`      | The square first, of kind `'square'`, then the rooms of the buildings, of kind `'buildingRoom'`. Each is a [`Room`](../rooms.md#room) whose `exits` index into `roomExits`.                                                                                  |
| `roomShapes` | The shapes of the rooms, in the same order.                                                                                                                                                                                                                  |
| `roomExits`  | The doors of the buildings and the openings of their inner walls, each an [`Exit`](../rooms.md#exit); an opening between two rooms lists both.                                                                                                               |
| `roomGroups` | One [`'building'` group](../rooms.md#roomgroup) for each building: its footprint, its rooms, its outer doors and the side its front faces.                                                                                                                   |
| `attempts`   | How many times the town was built, 1 or more: a map is built again when a step throws, up to 3 in all.                                                                                                                                                       |
| `failures`   | One entry per failed attempt, with the step that threw and what it threw, also when a later attempt succeeded.                                                                                                                                               |

## Villages

A village is a composition rather than a preset: free-standing houses along a road through the woods, from [`plantTrees`](../steps/plant-trees.md), [`layRoads`](../steps/lay-roads.md) and [`placeBuildings`](../steps/place-buildings.md), which builds along any road:

```ts
import {
  emptyMap,
  layRoads,
  pipeline,
  placeBuildings,
  plantTrees,
  Tile,
} from 'angstloch';

const village = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    plantTrees(),
    layRoads({ branches: { min: 2, max: 2 } }),
    placeBuildings({ joined: 0 }),
  ],
  { random: mulberry32(42) },
);
```

Its map is on the page of [`placeBuildings`](../steps/place-buildings.md#example-maps).
