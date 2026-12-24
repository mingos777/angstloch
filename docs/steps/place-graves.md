# `placeGraves`

`placeGraves(options?)` is a step that places graves: single tiles in a straight grid in each block of [`layStreets`](lay-streets.md), with a few trees among them. On a map without blocks, the rows follow the roads instead. It comes after the steps that lay the paths, the avenues, the hedges and the buildings. The preset [`generateGraveyard`](../generators/graveyard.md) puts it together with the rest of a graveyard. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import {
  emptyMap,
  layStreets,
  layTownWall,
  openExits,
  pipeline,
  placeGraves,
  Tile,
} from 'angstloch';

const { grid, graves } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layTownWall(),
    // the paths stop at the gates, so no graves lie outside the wall
    layStreets({ throughGates: false }),
    // some rows in pairs, and a family plot here and there
    placeGraves({ double: 0.3, family: 0.05 }),
    openExits({ at: 'gates', count: { min: 4, max: 4 } }),
  ],
  { random: mulberry32(42) },
);
```

| Option          | Default              | Meaning                                                                                                                                                                                   |
| --------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gap`           | `1`                  | How many tiles lie between two graves of a row, 1 or more.                                                                                                                                |
| `passage`       | `1`                  | The width of the passage between two rows, in tiles, 1 or more.                                                                                                                           |
| `double`        | `0`                  | The chance, from 0 to 1, that the rows of a block stand in pairs, back to back, with a passage between the pairs. Never in threes.                                                        |
| `family`        | `0`                  | The chance, from 0 to 1, that a grave starts a family plot: a run of 2 or 3 that touch, along the row. The graves after it are back in line.                                              |
| `irregularity`  | `0`                  | The chance, from 0 to 1, that a grave stands a tile off its place, along its row, so that the passages stay clear. 0 is a fully regular grid.                                             |
| `fill`          | `0.9`                | The chance, from 0 to 1, that a place in a row holds a grave. Lower values make an old, gappy churchyard.                                                                                 |
| `unfinished`    | `0.3`                | The chance, from 0 to 1, that a block has an empty end, a quarter to a half of its length, with room for new graves.                                                                      |
| `rows`          | `{ min: 2, max: 4 }` | How many rows lie along each side of a road on a map without blocks, a `Range` of whole numbers, 0 or more, drawn for each side (see [Along roads](#along-roads)).                        |
| `clearance`     | `1`                  | How many tiles are kept clear next to walls, buildings, gates, hedges and the edge of the map, corners included, a whole number, 0 or more.                                               |
| `trees`         | `0.1`                | The chance, from 0 to 1, that a place that holds no grave holds a tree. 0 plants none.                                                                                                    |
| `treeTile`      | `Tile.Tree`          | The tile of those trees: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own).                                                                                        |
| `tile`          | `Tile.Grave`         | The tile of a grave: any `Tile` value, or one of your own.                                                                                                                                |
| `templates`     | none                 | Room templates, such as a chapel, placed along the paths before the graves (see [Templates](#templates)).                                                                                 |
| `doorChance`    | `0.5`                | The chance, from 0 to 1, that an `Exit` cell of a template is a `Door` rather than a plain gap of `Floor`.                                                                                |
| `area`, `count` | the whole map, once  | The part of the map that takes graves, and how many such parts, as described in [Areas](../composing.md#areas). An area may cover anything. It cuts the rows off and does not shift them. |

- **The grid.** The rows of a block run along its longer side, and the graves of one stand straight behind those of the next. The grid fills the block. A block with hedges of [`layHedges`](lay-hedges.md) has one in each section inside them, and beside an avenue of [`layAvenues`](lay-avenues.md) on the verge the grid starts behind the trees. `double` and `unfinished` are drawn for each grid.
- **What is in the way.** Graves go on free ground only, the base tile or ground cover. A tree or a building leaves a hole in the rows and shifts nothing. No grave stands in an opening of a hedge, nor within 2 tiles straight in front of one, of a door or of a gate, whatever the `clearance`. The edge of the step's `area` is not kept clear.
- **Trees** stand on places without a grave only: those `fill` left empty, and those of an empty end. Passages and gaps get none, so no tree blocks the way to a grave. Changing `trees` moves no grave.
- **Reaching the graves.** Every place in a row has a path or a passage beside it. Whether a grave can be walked over is up to the game, and where it cannot, nothing promises that every tile can be reached.
- **Adds** `graves`, a list of the position of every grave, and the [templates](#templates) to `rooms`, `roomShapes` and `roomExits`, all appended to those of the steps before it. The graves are not reserved, but they are no free ground either, so nothing is built over them. [`placeTombs`](place-tombs.md), run before this step, builds small tombs with graves inside, which it leaves room for. The same goes for the trees, which are in the grid only.

## Templates

`templates` are the buildings of a graveyard, such as a chapel, made from [room templates](../room-templates.md). They are placed before the graves, which leave room round them.

```ts
import type { RoomTemplate } from 'angstloch';
import { placeGraves, TemplateCell } from 'angstloch';

const { Floor: F, Wall: W, Door: D } = TemplateCell;

const chapel: RoomTemplate = {
  name: 'chapel',
  rotate: [0, 90, 180, 270],
  // behind the trees of an avenue
  setback: { min: 1, max: 1 },
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

placeGraves({ templates: [chapel] });
```

- **Where.** Each copy stands along a path, with an entrance (an `Exit` or `Door` cell that leads outside) facing it, `setback` tiles of open ground away, 0 by default. Those tiles stay clear of graves and trees. A copy covers free ground only, so beside an avenue on the verge it needs a `setback` larger than that of the trees, and a hedge between it and the path rules a spot out.
- **What is kept clear.** A copy keeps a tile off walls, other buildings, hedges and the edge of the map, and out of the way of doors, gates and openings, whatever the `clearance`.
- **How many.** The `count` of a template, 1 by default. With an `area`, each of the parts gets its own copies, inside it.
- **No spot.** A copy that finds none throws a `TemplatePlacementError`, which [`pipeline`](../composing.md#pipeline) answers with a new map. One that is bigger than the map is thrown at once.
- **Fields.** `rotate`, `mirror`, `count` and `setback` work as in a town. `placement` can only be `'street'`, the default, and the fields of the dungeons and the forest are rejected with a `RangeError`. An `Exit` cell becomes a `Door` by the chance `doorChance`, and an `OptionalExit` stays a wall.
- **Result.** Each copy is a [`Room`](../rooms.md#room) of kind `'room'`, with its `template` and `templateName`, its shape in `roomShapes` and its entrances in `roomExits`, and is reserved.

## Along roads

On a map without `blocks`, the graves lie along the roads: all the `Road` tiles of the map, such as those of [`layRoads`](lay-roads.md) or of a step of your own. The tiles at one distance from a road make a row, so the rows run alongside it and bend where it bends, and round walls and buildings. Each side of each road, as the `roads` and `streets` extras tell them, draws its own number of `rows`, and whether they stand in pairs. The graves stand behind each other as far as the bends allow, and the land behind the last row is left as it is, without trees.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)). A walled graveyard, `†` for a grave:

<!-- map: place-graves -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  placeGraves,
  openExits,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall({ inset: 0 }),
    layStreets({ throughGates: false }),
    placeGraves(),
    openExits({ at: 'gates', count: { min: 4, max: 4 } }),
  ],
  { random: mulberry32(1) },
);
```

```text
##############################===###############################################
#"""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""#
#"†"†"†"†"†"†"""""""""""†"""T"===†"†"†"""†"†"†"†"†"†""†"†"†"†"†"""†"†"†"""†"†""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"†"†"""†"†"==""""""""†"†"†"===†"†"†"†"†"†"†"""†"†"=†"†"†"†"†"†"†"†"†"†"†"†""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"†"†"†"†"†"==T"""T"""†"†"†"===†"†"""†"†"""†"†"†"†"=†"†"†"†"†"†"†"†"†"†"†"†""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"""†"†"†"†"==""""""""""†"†"===†"†"†"†"†"†"†"†"†"†"=†"†"†"†"†"†"""""†"†"†"†""#
=========================================================="""""""""""""""""""""#
================================================================================
================================================================================
#"†"T"†"†"†"†"†"†"†"=†"†"†"†"†""""""""===†"†"""""†"†"†"†"=======================
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=""†"†"†"†"†"†"†"†"†""#
#"†"†"†"†"†"†"†"†"†"=†"†"†"†"""""T""""===†"†"†"†"†"""†"†"="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=†"†"""†"†"†"†"†"†"†""#
#"†"†"†"†"†"†"†"†"†"=†"†"†"†""""""""""===†"†"""†"†"†"""†"="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=†"†"†"†"†"†"†"†"†"†""#
#"†"†"""†"†"†"†"†"†"=†"""†"†"†""""""""===†"†"†"†"""†"†"†"="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=†"†"†"†"†"†"†"†"""†""#
#"T"†"†"†"†"†"†"†"†""†"†"†"†"†""""""""===†"†"†"†"†"†"""""="""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""=†"†"""†"†"†"†"†"†"†""#
#"†"†"""†"†"†"†"†"†""†"†"†"†"†""""""""===†"""†"†"†"""†"""""""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""#
######################################===#######################################
```

<!-- /map -->

With avenues and hedges (`?`, a tile of the game's own), and the rows of half the blocks in pairs:

<!-- map: place-graves-hedges -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layAvenues,
  layHedges,
  placeGraves,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    layAvenues({ roads: 'main' }),
    layHedges({ around: 0.6, tile: 130 }),
    placeGraves({ double: 0.5 }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""==="?"""""""""""""?=?""""""""""""""""""
"†"†"†"†"†"†"†""""""=†"†"†"†"†"""†"†"†"†T===T?"†"†"†"†"†"†"?=?"†"""""†"""†"†"†""
"†"†"†"†"†"†"†""""""=""""""""""""""""""""==="?"†"†"†"†"†"""?=?""""""""""""""""""
""""""""""""""""""""=†"†"""†"†"†"†"†"†"†"==="?"""""""""""""?=?"T"†"""†"†"†"†"†""
"†"†"†"†"†"†"†""""""="""""""""""""""""""T===T?"†"†"†"†"†"†"?=?""""""""""""""""""
"†"""""†"†"†"†"""""T=†"†"†"T"†"†"†"†"†"†"==="?"†"†"†"†"†"†"?=?"†"†"†"†"""†"†"†""
""""""""""""""""""""=""""""""""""""""""""==="?"""""""""""""?=?""""""""""""""""""
"†"†"†"""†"†"†""""""=†"†"†"†"†"""†"†"†""T===T?"†"†"†"†"†"†"?=""""†"""†"""†"†"†""
"†"†"†"†"†"†"†""""""=""""""""""""""""""""==="""""†"†"†"†""""="""""""""""""""""""
""""""""""""""""""""=†"†"†"†"†"†"†"†"†"†"==="""""""""""""""?=?""""""""""""""""""
"†"†"†"T"†"†"†"""T""=""""""""""""""""""""==="???????????????=???????????????????
T""T""T""T""T""T""T"=T""T""T""T""T""T""T"==="T""T""T""T""T""=""T""T""T""T""T""T"
================================================================================
================================================================================
================================================================================
T""T""T""T""T""=""T""T""T""T""T""T""T===T"T""T""T""T""T""T"==""T""T""T""T""T""T"
"†"†"†"†"""†"†"=??????"?????????????"==="†"†"†"?"""""""†"†"==??????"????????????
"""""""""""""""=?""""""""""""""""""?"==="""""""?"""""""""""==?""""""""""""""""""
"†"†"""†"†"†"""=?"""""""†"†"†"""†""?T===T†"†"†"?"""""""†"†"==""""†"""†""""""""""
"""""""""""""""=?"""""""†"†"†"†"†""?"==="""""""?"""""""""""=="""""""""""""""""""
"†"†"†"†"†"""†"=?""""""""""""""""""?"==="†"†"†"?"""""""†"†"==?"""†"†"†""""""""""
"""""""""""""""=?"""""T"†"†"†""""""?T===T""""""?"""""""""""==?""""""""""""""""""
"†"†"†"†"†"†"†"=?"""""""†"†"†"†"†""?"==="†"†"""""""""""†"T"==?"†"†"†"†""""""""""
"""""""""""""""=?""""""""""""""""""?"==="""""""?"""""""""""==?""""""""""""""""""
"""""""""""""""=?""""""""""""""""""?T===T""""""?"""""""""""==?""""""""""""""""""
```

<!-- /map -->

An old churchyard, with family plots, graves out of line and many places empty:

<!-- map: place-graves-old -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  placeGraves,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall({ inset: 0 }),
    layStreets({ throughGates: false }),
    placeGraves({ family: 0.2, irregularity: 0.3, fill: 0.7 }),
  ],
  { random: mulberry32(1) },
);
```

```text
################################################################################
#"""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""#
#"††""""†"†††""""""""""†""††""===""""†"†"†††"†""""""†""†††"†""†"""†††"†"†""""""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"""†"††""†"†"==""""""""""†"†"==="†††""†"†""""†"††"†"=†"†""""††""""†"""""††"††"#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"""†"""""†"==T"""""""†"††""===†""†""†"†"†"†"†"""""=†"††""†"""†"†"††""††"""†"#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"""""†"†"†"=="""""""""""†""===†"†"†""""†"†††""†""†=††""†""†""†"†"""T""†T""""#
#========================================================="""""""""""""""""""""#
#==============================================================================#
#==============================================================================#
#"†""††"†"""††""†"""=†"††""†"††"""""""==="""""†""†"††""††======================#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""="†""††""†""""""††"†""#
#"†"†††""††"""†""†""=†††"††""†""""""""==="""†""†"†"""""†"="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=††T""†""""""†"††""†""#
#"""""†"†"†""††"""††="††"†"""†""""""""==="""†"†""†"""†"""="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=††""""††""†"†T†"†""""#
#"†T""†††"††"""""††"=†"†"††""†""""""""==="††"†"†"†"†"†"†"="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=††""†"†"†"""†††"†"††"#
#"††""†††"†"""†"†"†T"†"†"""T†""""T""""===""""""T"††""†"""="""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""=""""†††""""†"†"""†††"#
#"†"†"""††""†"T"†††""†"†"†"†"†""""""""===†"†"†"††""††""†"""""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""#
################################################################################
```

<!-- /map -->

With avenues along the main paths, and a chapel that faces a side path (see [Templates](#templates)):

<!-- map: place-graves-chapel -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  layTownWall,
  layStreets,
  layAvenues,
  placeGraves,
} from 'angstloch';

const { Unused: _, Floor: F, Wall: W, Door: D } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall({ inset: 0 }),
    layStreets({ throughGates: false }),
    layAvenues({ roads: 'main' }),
    placeGraves({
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
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
################################################################################
#""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""""""""""""""""#
#"†"†"†"†"†"†"""†"†"†"†"†"†"†"==="†"†"†"†"†"†"†"†"†"†"""†"†"†"""†"†"""†"""""T""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"†"†"†"†"†"==†"†"†"†"†"†""T===T†"†"†"†"†"†"†"†"†"†=†"†"†"†"†"""†"†"†"T""""""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"†"†"†"†"†"==†"†"†"†"†"†"†"==="†"""†"†"†"†"†"†"†"†=†"†"""†"†"†"†"†"†""""""""#
#"""""""""""""==""""""""""""""===T"""""""""""""""""""="""""""""""""""""""""""""#
#"T""T""T""T""=="T""T""T""T""T===""T""T""T""T""T""T""=""T""""""""""""""""""""""#
#========================================================="T""T""T""T""T""T""T"#
#==============================================================================#
#==============================================================================#
#"T""T""T""T""T""T""=""T""T""T""T""T""===T""T""T""T""T""T======================#
#"†"†"†"†"†"†"†"†"†"=†"†"""†"†"†"†"""T==="†"†"†"†"†"†"†"†="T""T""T""T""T""T""T"#
#"""""""""""""""""""="""""""""""""""""===""""""""""""""""=""""""""†"†"†"†"†"†""#
#"†"†"†"†"†"†""####"=†"†"†"†"†"†"†"†""==="†"†"†"†"†"†"†"†="""""""""""""""""""""#
#"""""""""""""##..#"=""""""""""""""""T===T"""""""""""""""=""""""""†"†"†"†"†"†""#
#"†"†"†"""""†"#...+"=†"""†"†"†"†"†"†""==="†"†"†"†"†"†"†"†="""""""""""""""""""""#
#"""""""""""""##..#"="""""""""""""""""===""""""""""""""""=""""""""†"†"†"†"†"†""#
#"†"†"†"†"†"†""####"=†"""†"†"""†"†"†"T===T†"†"†"†"†"†"†"†="""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""=""""T"""""†"†"†"†"†""#
#"†"†"†"""†"†"†"†"†""†"†"†"†"†"†"""†""==="†"†"†"†"†"†"†"†="""""""""""""""""""""#
#""""""""""""""""""""""""""""""""""""T===T""""""""""""""""""""""""†"†"†"†"†"†""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""#
################################################################################
```

<!-- /map -->

Graves along a winding road:

<!-- map: place-graves-road -->

```ts
import { emptyMap, pipeline, Tile, layRoads, placeGraves } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layRoads(), placeGraves()],
  { random: mulberry32(1) },
);
```

```text
==""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
===="†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
====="†"""†"†"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
======""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"======"†"†"""†"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"†======"""""""†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""†=====†"""†"""†"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""†=====†"""†"""†"†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""†===="""""†"""""†"†"†"""""""""""""""""""""""""""""""""""""""""""""""""""""""
"†"""====="†"""†"†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""†"====="†"""""†"†"""""†"†"""""""""""""""""""""""""""""""""""""""""""""""""""
""†""†======"†"†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""†""†========"†"""†"""†"T"T"""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""†============"†""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""†=============†"†"†"""†"""""""""""""""""""""""""""""""""""""""""""""""""
""""†""""†"†============""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""†"†"†=======†"""†"""""""""""""""""""""""""""""""""""""""""""""""""""
""""""†""†"""""""†"======†"""""†""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""†"†"""†""===="†"†"""†"""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""=====""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""†"†"†"====†"""†"†"""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""†===="†""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""†"""†===="""""†"""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""=====""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""=====""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->
