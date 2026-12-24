# `layTownWall`

`layTownWall(options?)` is a step that lays a town wall along the chosen sides of its area, with gates: of `Wall`, or of another `tile`, for a hedge or a fence. It comes first in a walled town: [`layStreets`](lay-streets.md) then plans its streets inside the wall and leads them to the gates, and [`openExits`](open-exits.md) with `at: 'gates'` opens the gates as `Road`. It takes `area` and `count`, and checks every option when it is made.

```ts
import {
  emptyMap,
  layStreets,
  layTownWall,
  openExits,
  pipeline,
  placeBuildings,
  placeSquares,
  Tile,
} from 'angstloch';

const { grid, townWalls, exits } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layTownWall({ gates: { min: 1, max: 2 } }),
    placeSquares(),
    layStreets(),
    placeBuildings(),
    // every gate becomes a way in
    openExits({ at: 'gates', count: { min: 8, max: 8 } }),
  ],
  { random: mulberry32(42) },
);
```

| Option       | Default                              | Meaning                                                                                                                                                                                                                                       |
| ------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sides`      | `['top', 'right', 'bottom', 'left']` | The sides of the area that get a wall. A side without one leaves the town open there, to the edge of the area, so a map can be a quarter of a town by its wall.                                                                               |
| `inset`      | `3`                                  | How far the wall stands in from the edge of the area, in whole tiles, 0 or more, on every walled side: room outside for the roads that leave the gates.                                                                                       |
| `thickness`  | `1`                                  | How thick the wall is, 1 or 2 tiles.                                                                                                                                                                                                          |
| `gates`      | `{ min: 1, max: 1 }`                 | How many gates each walled side gets, a `Range` of whole numbers, 0 or more, drawn for each side. A gate that finds no room is left out. With `totalGates`, the least and the most a side may get instead, and no limit when it is not given. |
| `totalGates` | none                                 | How many gates the whole wall gets, a `Range` of whole numbers, 0 or more, shared out among the walled sides at random (see Gates below). Without it, `gates` is drawn for each side.                                                         |
| `gateWidth`  | `{ min: 3, max: 3 }`                 | The width of a gate along the wall in whole tiles, 1 or more, drawn for each gate. The main street that leads to a gate is as wide as the gate.                                                                                               |
| `tile`       | `Tile.Wall`                          | The tile the wall is made of, its gates included until they are opened: any `Tile` value, such as `Tile.Tree` for a hedge, or a tile of the game's own, such as a fence (see [Hedges and fences](#hedges-and-fences)).                        |
| `area`       | the whole map                        | The part of the map the wall runs round (see [areas](../composing.md#areas)). A smaller area goes on a random free spot.                                                                                                                      |
| `count`      | `{ min: 1, max: 1 }`                 | How many walls to lay, each round an area of its own, a `Range` of whole numbers, 0 or more.                                                                                                                                                  |

- **The wall** runs along each walled side, `inset` tiles in from the edge of the area and `thickness` tiles thick, and the walls of two sides meet at the corner they turn. On a side without a wall, the walls beside it run on to the edge of the area. The step paints `tile` over every tile of it that is not [reserved](../composing.md#mapstate), and reserves those tiles `Solid`.
- **Gates.** Each walled side draws its number of gates from `gates`. With `totalGates`, the number for the whole wall is drawn instead, from the part of `totalGates` that the sides can hold with `gates` each (a range that none can meet throws a `RangeError` when the step is made), and shared out at random: every side first gets its `gates.min`, then each other gate goes to a random side below `gates.max`, a longer side likelier in proportion to its length, so one side may get two while another gets none. With `totalGates`, a gate that finds no room on its side goes to another side with room, and is left out only when none has; without it, a gate with no room is left out. The gates of a side share it out evenly: each goes in the middle of its share, moved at random by up to a quarter of the room there, and keeps at least a tile clear of the wall's inner corners and of the next gate. A gate goes right through the wall, as deep as it is thick. It stays `tile`, reserved `Openable`, until `openExits` with `at: 'gates'` opens it; without that step, or with no gates on a side, the town is closed in on that side.
- **Houses by the wall.** [`placeBuildings`](place-buildings.md#by-a-town-wall) keeps a tile clear of the wall, or with `walls: 'merge'` builds houses into it, and keeps clear of the gates either way.
- **Sealed.** A wall on every side of the map, at the edge, with no gates, leaves no way out of the town. That is the caller's choice; no step throws for it.
- **No room.** A wall that leaves no ground inside it throws an ordinary `Error`, which [`pipeline`](../composing.md#pipeline) answers with a new map.
- **Adds** `townWalls`, a list of `TownWall`, appended to those of the steps before it.

## Hedges and fences

With `tile` the same step closes a map in with something other than masonry: a hedge, or a fence of the game's own.

```ts
// a hedge
layTownWall({ tile: Tile.Tree });
// a fence, a tile the game defines
layTownWall({ tile: 130 });
```

- **Streets, gates and buildings** treat the wall as they do one of `Wall`: `layStreets` plans inside it, `openExits` opens its gates, and no yard of `placeBuildings` counts as reached through it. It is reserved, so no later step prunes a hedge like the trees of [`plantTrees`](plant-trees.md).
- **Houses built into it.** With `walls: 'merge'`, the stretch of the wall that a house uses as its own becomes `Wall`.
- **Whether it blocks the way** is up to the game, as for any tile. Steps that join the walkable parts of a map, such as [`digCorridors`](dig-corridors.md) and [`digVeins`](dig-veins.md), go by the tiles, so they take a hedge for open ground.

A hedge with paths that stay inside it:

<!-- map: lay-town-wall-hedge -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  openExits,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall({ tile: Tile.Tree }),
    layStreets({ throughGates: false }),
    openExits({ at: 'gates', count: { min: 4, max: 4 } }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""TTTTTTTTTTTTTTTTTTTTTTTTTTTT===TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"""
"""T"""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""T"""
"""T"""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""T"""
"""T""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""T"""
"""T""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""T"""
"""T""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""T"""
"""======================================================"""""""""""""""""""T"""
"""=========================================================================="""
"""=========================================================================="""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""====================="""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T""""""""""""""""""""""""""""""""""==="""""""""""""""="""""""""""""""""""T"""
"""T""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""T"""
"""T""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""T"""
"""TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT===TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

## Result

A `TownWall`:

| Field       | Meaning                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `area`      | The rectangle the wall runs round: its outer edge on the walled sides, and the edge of the step's area on the others.           |
| `interior`  | The ground inside the wall: `area` without the wall. `layStreets` plans its streets here.                                       |
| `sides`     | The sides that have a wall (`TownSide`): `'top'`, `'right'`, `'bottom'` or `'left'`.                                            |
| `thickness` | How thick the wall is, in tiles.                                                                                                |
| `gates`     | Its gates, a list of `TownGate`, side by side in the order top, right, bottom, left: each its `side` and its `area`, its tiles. |

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), a wall with the streets that `layStreets` lays inside it and through its gates, and the gates opened:

<!-- map: lay-town-wall -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  openExits,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall(),
    layStreets(),
    openExits({ at: 'gates', count: { min: 4, max: 4 } }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""
"""############################===###########################################"""
"""#"""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""#"""
"""#"""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""#"""
"""#""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""#"""
"""#""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""#"""
"""#""""""""""""""=="""""""""""===""""""""""""""""""="""""""""""""""""""""""#"""
========================================================="""""""""""""""""""#"""
================================================================================
================================================================================
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""========================
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#"""""""""""""""""=""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#""""""""""""""""""""""""""""""""""==="""""""""""""""="""""""""""""""""""#"""
"""#""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""#"""
"""#""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""#"""
"""###################################===####################################"""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""==="""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->
