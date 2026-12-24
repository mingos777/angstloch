# Graveyards

```ts
import { generateGraveyard } from 'angstloch';

const { grid, rooms, graves, exits } = generateGraveyard({
  width: 80,
  height: 40,
  hedges: false,
  graves: { double: 0.3 },
});
const tombs = rooms.filter(({ kind }) => kind === 'tomb');
console.log(grid.toString());
```

A graveyard is a walled cemetery, by default: a wall with one or two gates, main paths from the gates with trees along them, narrow paths that cut the ground between into blocks, hedges round some of the blocks, a few tombs that face the paths, and a straight grid of graves in every block, some with an end left empty for new ones. Tiles are `Tile.Grass` for the ground, `Tile.Road` for the paths and the opened gates, `Tile.Wall` for the wall and the walls of the tombs, `Tile.Floor` and `Tile.Door` for the inside and the doors of the tombs, `Tile.Grave` for the graves, inside the tombs too, and `Tile.Tree` for the trees and the hedges. Whether a grave can be walked over is up to the game.

`generateGraveyard` is a preset: a ready-made composition of [steps](../composing.md) on a map of `Tile.Grass`, with one key of its options per step, each holding the options of that step. A graveyard is made in this order:

1. **The wall** unless `wall` is `false`: [`layTownWall`](../steps/lay-town-wall.md), with its options under `wall`, at the edge of the map.
2. **The paths**: [`layStreets`](../steps/lay-streets.md), with its options under `paths`, inside the wall, from the gates.
3. **The avenues** unless `avenues` is `false`: [`layAvenues`](../steps/lay-avenues.md), with its options under `avenues`, beside the main paths.
4. **The hedges** unless `hedges` is `false`: [`layHedges`](../steps/lay-hedges.md), with its options under `hedges`, round some of the blocks and across a few.
5. **The tombs** unless `tombs` is `false`: [`placeTombs`](../steps/place-tombs.md), with its options under `tombs`, along the paths, its templates first.
6. **The graves**: [`placeGraves`](../steps/place-graves.md), with its options under `graves`, in the blocks, with a few trees among them.
7. **The gates**, when there is a wall, unless `gates` is `false`: [`openExits`](../steps/open-exits.md) with `at: 'gates'`, with its `count` and `tile` under `gates`. It opens every gate as `Road`.

Each step takes only its own options; nothing passes from one key to another. So a tile of your own for the graves goes under both `tombs.tile` and `graves.tile`. What an option you leave out defaults to is told [below](#graveyardoptions): the default of its step, or one of the preset's own.

When a step throws, the map is built again, up to 3 times in all, before the error is thrown; `attempts` and `failures` in the result say how it went. A churchyard in part of a map is a composition of your own: run the steps with [`pipeline`](../composing.md#pipeline). Every option is checked before the first map is built, and a bad one throws a `RangeError` named after the option of its step.

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), `†` for a grave:

<!-- map: generate-graveyard -->

```ts
import { generateGraveyard } from 'angstloch';

const result = generateGraveyard({
  width: 80,
  height: 25,
  random: mulberry32(1),
});
```

```text
################################################################################
#""""""""""""""""""T""""""""""""""""T""""""""""""""""""""""T"""""""""""""""""""#
#"†"†"†"""†"†""""""T"†"†"†"†"†"†"†""T"†"†"†"†"†"†"†"†"†"†""T"†"†"†"†"†"""†"†"†"#
#""""""""""""""""""T""""""""""""""""T="""""""""""""""""""""T"""""""""""""""""""#
#"†"†"†"†"†"†"""""=T"†"""""†"†"†"†""T=†"†"†"†"†"†"†"†"†"†""T"†"†"†"†"†"†"†"""†"#
#"""""""""""""""""=T""""""""""""""""T=""""""""""""""""""""=T"""""""""""""""""""#
#"†"†"""†"†"†"""""=T"†"†"""†"†"†"†""T=""""†"†"†"†"†"†"†"""=T"†"†"†"†"†"†"†"†"†"#
#"""""""""""""""""=T""""""""""""""""T=""""""""""""""""""""=T"""""""""""""""""""#
#"†"†"†"†"†"""""""=T"†"†"†"†"†"†"†""T=†"†"†"†"†"†"†"†"†"†"=T"†"""†"†"†"""†"†"†"#
#"""""""""""""""""=T""""""""""""""""T=""""""""""""""""""""=T"""""""""""""""""""#
#"†"†"†"†"†"†"""""=T"""†"†"†"†"†"†""T=†"†"†"""†"†"†"†"""†"=T"†"†"†"†"†"†"†"†"†"#
#"""""""""""""""""="""""""""""""""""T=""""""""""""""""""""=T"""""""""""""""""""#
#"†"†"""†"""†"""""=""""""""""""""""""=""†"""†"†"†"†"†"†"†"=T"""""""""""""""""""#
#"""""""""""""""""=TTTTTTTTTTTTTTTTTT=""""""""""""""""""""=T"TT""TTTTTTTTTTTTTT#
#T"""T"""T"""T"""T=""T"""T"""T"""T"""="""T"""T"""T"""T"""T=""T"""T"""""""""""""#
===================================================================""""""""""""#
===================================================================""""""""""""#
#T"""T"""T"""T"""T=""T"""T#+#T"""T""=="""T"""T"""T"""T"""="""T"""T"""""""""""""#
#"†"†"†"†"†"†"†"†"=†"†"†""#.#""""""T==T†"†"†"†"†"†"†"†"""=†"†"†"""†"†"†"†"†""""#
#"""""""""""""""""="""""""#.#"""""""=="""""""""""""""""""="""""""""""""""""""""#
#"†"†"†"†"†"†"†"†"=""†"†""#†#"""""""=="†"†"†"†"""†"""†"†"=†"†"†"†"†"†"†"†"†""""#
#"""""""""""""""""="""""""###"""""""=="""""""""""""""""""="""""""""""""""""""""#
#"†"†"†"†"†"†"T"†""†"†"†"""""""""""T==T†"†"†"†"†"†"†"†"†""""†"""†"†"†"""†"""†""#
#"""""""""""""""""""""""""""""""""""=="""""""""""""""""""""""""""""""""""""""""#
####################################==##########################################
```

<!-- /map -->

An old, open graveyard, without a wall, avenues or hedges, its graves out of line, with a chapel:

<!-- map: generate-graveyard-open -->

```ts
import { generateGraveyard } from 'angstloch';

const result = generateGraveyard({
  width: 80,
  height: 25,
  wall: false,
  avenues: false,
  hedges: false,
  tombs: {
    count: { min: 1, max: 1 },
    templates: [
      {
        name: 'chapel',
        rotate: [0, 90, 180, 270],
        setback: { min: 1, max: 1 },
        cells: [
          [_, W, W, W, _],
          [W, W, F, W, W],
          [W, F, F, F, W],
          [W, F, F, F, W],
          [W, W, D, W, W],
        ],
      },
    ],
  },
  graves: { family: 0.1, irregularity: 0.3, fill: 0.7 },
  random: mulberry32(1),
});
```

```text
"""""""""""""""""""=""""""""""""""""""""==""""""""""""""""""="""""""""""""""""""
"""†"†"†""""""†""†"=###"††"""††""""†"†""==†"†"†"†"†"""""T†""=†"†"""""††""†"†"†""
"""""""""""""""""""=#†#"""""""""""""""""==""""""""""""""""""="""""""""""""""""""
"†""††"†"""††""""T"=+.#"""†"†"††""†"""†"=="""""††"†"""†"""T"=""†"""T"†"†"†"†"†""
"""""""""""""""""""=#.#"""""""""""""""""==""""""""""""""""""="""""""""""""""""""
""†"†""""""†""†"""†=#†#""†"""††"""††""†"==†""†"†††""†"""†"""=†"T""†††""††""†""""
"""""""""""""""""""=###"""""""""""""""""==""""""""""""""""""="""""""""""""""""""
"††""††""†"""†""††"=""""††""†""††""†††""=="""††"†"††""†"†"†"=†"†"†"†""""††""†"""
"""""""""""""""""""=""""""""""""""""""""==""""""""""""""""""="""""""""""""""""""
"""†"""""†"""""†"""=†††"†"†"†"†"††""T"†"==††"""†"††"""""†"†"=""""†"†"†"†""†††"""
"""""""""""""""""""=""""""""""""""""""""==""""""""""""""""""="""""""""""""""""""
"††††"""††""††"†"†"=T"†"†"††""†""†"†""†"=="""†""""†"††"""""†=""""""†††"†"††"""†"
================================================================================
================================================================================
""""""†""†"†"†"†"T=""††""†""††"†"""†"†"=="†"†††""†"†""""†"††="††"††"†"""""""""""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""="""""""""""##+##"""
"T""†"††"††""†"†""="††"††"†""†"""†"T"†"==†"†""†""†"†"†"†"†""=†"""†"†"†""#...#"""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""="""""""""""#...#"""
"†"††""†"†"""†"†"†="††"""T""†""†"†"""""==""†"†"†"T""†"†††""†=†""†††"""†"##.##"""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""=""""""""""""###""""
"""†"†"†††"""†"†""=††""""†"""""†"†""†""=="†††""†"""†"†"†"††"="††"†"""†"""""""†""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""="""""""""""""""""""
"†"†"†""†††"""""""=†""†""†"†"""†"""†"†"=="""†""""†††"""†"†††=†"†""""††"†"†""""""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""="""""""""""""""""""
""""""""""""""""""=""""""""""""""""""""=="""""""""""""""""""="""""""""""""""""""
```

<!-- /map -->

## `GraveyardOptions`

| Option            | Default       | Description                                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `width`, `height` | required      | Map size in tiles.                                                                                                                                                                                                                                                                                                                            |
| `random`          | `Math.random` | Source of randomness.                                                                                                                                                                                                                                                                                                                         |
| `wall`            | `{}`          | The options of [`layTownWall`](../steps/lay-town-wall.md) but its `area` and `count`. The preset's own defaults are an `inset` of 0, a `gateWidth` of 2, and a `totalGates` of 1 to 2, which is left out when you give `gates`, the number for each side. `false` leaves the wall out, and the paths run off every side of `paths.openSides`. |
| `paths`           | `{}`          | The options of [`layStreets`](../steps/lay-streets.md) but its `area` and `count`. The preset's own defaults are a `mainWidth` of 2, a `laneWidth` of 1, an `irregularity` of 0.1, and `throughGates: false`. A main path that leads to a gate is as wide as the gate.                                                                        |
| `avenues`         | `{}`          | The options of [`layAvenues`](../steps/lay-avenues.md). `roads` defaults to `'main'`, the preset's own default. `false` plants none.                                                                                                                                                                                                          |
| `hedges`          | `{}`          | The options of [`layHedges`](../steps/lay-hedges.md). The preset's own defaults are `around: 0.25` and `split: 0.1`. `false` lays none.                                                                                                                                                                                                       |
| `tombs`           | `{}`          | The options of [`placeTombs`](../steps/place-tombs.md) but its `area`. Its `templates` are the place for a chapel. `false` builds none.                                                                                                                                                                                                       |
| `graves`          | `{}`          | The options of [`placeGraves`](../steps/place-graves.md) but its `area` and `count`.                                                                                                                                                                                                                                                          |
| `gates`           | every gate    | The `count` and `tile` of [`openExits`](../steps/open-exits.md) at the gates: how many gates to open, and as what. Defaults to all of them, as `Road`. Only used with a wall. `false` opens none.                                                                                                                                             |

## `GraveyardResult`

| Field        | Description                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grid`       | The graveyard.                                                                                                                                                                            |
| `wall`       | The [`TownWall`](../steps/lay-town-wall.md#result), with its gates. Absent with `wall: false`.                                                                                            |
| `streets`    | Every path, the main paths and the lanes, under the name the steps give them (see [`Street`](../steps/lay-streets.md#result)).                                                            |
| `blocks`     | The blocks between the paths, as rectangles.                                                                                                                                              |
| `streetEnds` | Where the paths leave the map: off the open sides, and through the gates with `paths.throughGates`.                                                                                       |
| `plots`      | The ground the steps marked, each a [`Plot`](../composing.md#plots): every block (`'block'`), the ground inside the hedges (`'garden'`). They are listed whatever was laid on them later. |
| `avenues`    | One `Avenue` for each path that got trees (see [`layAvenues`](../steps/lay-avenues.md)).                                                                                                  |
| `hedges`     | One [`Hedge`](../steps/lay-hedges.md#result) for each block that got hedges, with its sections and openings.                                                                              |
| `exits`      | The middle tile of the outer face of every opened gate. Empty without a wall, or with `gates: false`.                                                                                     |
| `rooms`      | The tombs, of kind `'tomb'`, and the templates, of kind `'room'`. Each is a [`Room`](../rooms.md#room) whose `exits` index into `roomExits`.                                              |
| `roomShapes` | The shapes of the rooms, in the same order.                                                                                                                                               |
| `roomExits`  | The doors of the tombs and the templates, each an [`Exit`](../rooms.md#exit).                                                                                                             |
| `graves`     | The position of every grave, those inside the tombs first.                                                                                                                                |
| `attempts`   | How many times the graveyard was built, 1 or more: a map is built again when a step throws, up to 3 in all.                                                                               |
| `failures`   | One entry per failed attempt, with the step that threw and what it threw, also when a later attempt succeeded.                                                                            |
