# `layStreets`

`layStreets(options?)` is a step that lays the streets of a town as `Road` and cuts the ground between them into blocks: main streets run in from the open sides of its area, and lanes cut what they leave into blocks small enough to be lined with houses. It comes after the town wall of [`layTownWall`](lay-town-wall.md) and the market square of [`placeSquares`](place-squares.md), if there are any, and before [`placeBuildings`](place-buildings.md), which puts houses along its streets. It takes `area` and `count`, and checks every option when it is made.

```ts
import { emptyMap, layStreets, pipeline, Tile } from 'angstloch';

const { grid, streets, blocks, streetEnds } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    // a quarter whose streets run off the left and the top of the map
    layStreets({ openSides: ['left', 'top'], irregularity: 0.5 }),
  ],
  { random: mulberry32(42) },
);
```

| Option         | Default                              | Meaning                                                                                                                                                                                                                                                                |
| -------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openSides`    | `['top', 'right', 'bottom', 'left']` | The sides of the area the streets run off, towards whatever lies beyond. The main streets start there, and lanes may reach them too. A street never reaches any other side, and a side with a town wall is never open (see [Inside a town wall](#inside-a-town-wall)). |
| `mainWidth`    | `{ min: 3, max: 3 }`                 | The width of a main street in whole tiles, 1 or more, drawn for each and cut down to what the area has room for.                                                                                                                                                       |
| `laneWidth`    | `{ min: 1, max: 2 }`                 | The width of a lane in whole tiles, 1 or more, drawn for each and cut down to what the block has room for.                                                                                                                                                             |
| `blockDepth`   | `{ min: 6, max: 14 }`                | The depth of a block, its shorter side, in whole tiles: a block is cut while both its sides are longer than `max`, and no street leaves a block with a side shorter than `min`.                                                                                        |
| `blockLength`  | `24`                                 | The length of a block, its longer side, in whole tiles: a block is cut across while it is longer.                                                                                                                                                                      |
| `irregularity` | `0.3`                                | How far the town is from a planned grid, from 0 to 1 (see [Irregularity](#irregularity)).                                                                                                                                                                              |
| `throughGates` | `true`                               | Whether the main street of each gate of a town wall goes on through it, out to the edge of the area (see [Inside a town wall](#inside-a-town-wall)). Without a wall it has no effect.                                                                                  |
| `wallStreet`   | `false`                              | Whether a lane runs along the inside of every side of a town wall. Without a wall it has no effect.                                                                                                                                                                    |
| `area`         | the whole map                        | The size of the part of the map to lay the streets in, and where it goes (see [areas](../composing.md#areas)). Its open sides are its own.                                                                                                                             |
| `count`        | `{ min: 1, max: 1 }`                 | How many towns to lay, each in an area of its own, a `Range` of whole numbers, 0 or more.                                                                                                                                                                              |

- **Main streets.** Without a square (see [With a square](#with-a-square)), the first main street, the spine, runs across the whole area between a pair of opposite sides: the pair that are both open, or else the way of the longer side (the top and the bottom count as a pair, and so do the left and the right). A main street of the other way then runs from each open side of that way to the spine, one in each half. So with all four sides open there are three: a spine, and two streets that meet it at T-junctions from either side, in line at `irregularity` 0, where they make a crossing. With only one way open there is the spine alone. With no open side at all, the spine is laid all the same, across the longer side and stopping short of both ends, so the lanes have a street to start from.
- **Lanes.** Each piece the main streets leave is cut by a lane across its longer side, and so are the pieces, until a block is no deeper than `blockDepth.max` and no longer than `blockLength`, or has no room for a lane that leaves both parts `blockDepth.min` deep. A lane goes near the middle of the side it cuts (see [Irregularity](#irregularity)); where it would meet no street there, as beside a square that covers part of the block's edge, the other places along the side are tried, nearest first. When the longer side has no room, a lane across the shorter one is tried. A block that is still too big stays as it is.
- **Joined.** Every lane meets a street at one end at least, and the main streets meet the spine, so every street tile reaches every other along the streets. A lane runs on to whatever is at its other end: a street, an open side, which it runs off, or the ground of a gap.
- **Closed sides.** A street that heads for a side that is not open stops short of it, by 2 tiles up to a third of its length, picked at random. The ground it leaves between the two blocks it splits, the gap, is in no block.
- **Reserved tiles** are left as they are: the step paints `Road` over every tile of a street that is not [reserved](../composing.md#mapstate), whatever the tile, and reserves nothing itself. A reserved tile in a street's way breaks the street there.
- **Adds** `streets`, `blocks`, `streetEnds` and `plots`, in the coordinates of the map. When the state has them already, from an earlier step, its own are appended.

## Irregularity

At 0 every street cuts what it cuts in half, so a town on a map of even proportions comes out as a planned grid, and the main streets cross straight. Above 0, a street moves off the middle by up to `irregularity` of the room it has there (between its middle and the spot where a part would be `blockDepth.min` deep), so the blocks differ in size, streets that would have crossed meet at two T-junctions instead, and the main streets bend where they meet the spine. A lane that heads for a street at both ends also gets the chance `irregularity / 4` to stop short of one of them, picked at random, as a dead end, by as much as it would stop short of a closed side.

## With a square

When a square of [`placeSquares`](place-squares.md) lies wholly in the area (the first such room of kind `'square'` in `rooms`), the main streets lead to it instead, and there is no spine. A main street runs from each open side straight to the square, flush with one of its corners, in a pinwheel: the street from the top runs along the line of the square's left side, the one from the right along its top, the one from the bottom along its right side and the one from the left along its bottom, or all of them the other way round, picked at random. Each is drawn from `mainWidth` and cut down to the side of the square it meets. A side that is not open gets its main street all the same, but it stops short of the edge, as any street does that heads for a closed side, leaving a gap; a side the square touches gets none.

The pinwheel leaves four rectangles round the square, each bounded by main streets and the square (and a strip beside a street that comes from a gate rather than a corner, see below), and the lanes cut those as they cut any block. A lane may end on the square as it ends on a street, and the square joins the streets: every street tile reaches every other through it. The square itself is left as it is, since it is reserved.

## Inside a town wall

When a town wall of [`layTownWall`](lay-town-wall.md) lies wholly in the area (the first in `townWalls`), the streets are planned on the ground inside it, and a square must lie inside the wall to lead the main streets. A walled side is never open, whatever `openSides` says; a side of the wall's area without a wall is open when `openSides` names it.

- **Gates take the place of open sides.** A walled side with a gate counts as an entry for the main streets: the spine and the other main streets start at its first gate, as wide as the gate. Round a square, a gate that lies along the side of the square leads its pinwheel street straight to the square, which leaves a strip of ground between the street and the square's corner, a block of its own. A gate off to one side of the square's side gets a bend instead: its street runs straight in from the gate, as wide as the gate, to a turning line half way between the wall and the square, a cross street drawn from `mainWidth` runs along that line, and the pinwheel street goes on from it to the square, along the square's side as near the gate as it can. So every gate opens straight onto its street, and every first gate's street leads to the square. Where the ground between the wall and the square is too shallow for a bend, that side's street stops short of the wall, as before a closed side, and the gate joins the streets as the other gates do (below). With `wallStreet` there is no bend: the gate opens onto the lane along the wall, and the pinwheel street runs out to the lane.
- **Every gate is reached.** Every other gate gets a main street of its own width straight in, to whatever street it meets; where it would meet none, a main street is cut across its way first, which it then meets; where neither fits, once the lanes are cut, it runs straight in to the first street on its way, through the blocks, which are cut down round it; and where there is no street straight in either, as for a gate by a corner whose way in meets only a gap, it runs straight in and then sideways, as wide as the gate, to the nearest street, the shortest such way. A gate that opens onto a street already gets none.
- **On through the gates.** With `throughGates`, the main street of each gate goes on outside the wall, from the gate to the edge of the area, and its end there is a street end. The gate itself stays wall until [`openExits`](open-exits.md) with `at: 'gates'` opens it, as `Road`, which joins the streets inside and outside. Without it, nothing is laid outside the wall.
- **A lane along the wall.** With `wallStreet`, a lane runs along the inside of every walled side first, drawn from `laneWidth`; the gates open onto it, the main streets run out to it, and the blocks meet it on that side, so the houses there face the wall. Without it, the blocks reach the wall, and the ground at their backs stays open, as the strip inside the wall of a town of the time was kept free of houses.
- **A sealed town.** A wall all round with no gates leaves no way out; the streets inside are laid as if no side were open.

## Result

`streets` is a list of `Street`, the main streets first, then the lanes in the order they were cut:

| Field         | Meaning                                                                          |
| ------------- | -------------------------------------------------------------------------------- |
| `rank`        | `'main'` for a main street, `'lane'` for a lane.                                 |
| `orientation` | `'horizontal'` or `'vertical'`, the way it runs.                                 |
| `width`       | Its width in tiles, across the way it runs.                                      |
| `area`        | The rectangle of tiles it covers. Streets never overlap; they meet edge to edge. |

`blocks` is a list of `Area`, the rectangles of ground between the streets, each bounded by streets, the edges of the area and gaps. A block may have a dead-end lane, or a gap, beside it, but never holds a street tile.

`plots` holds each block again, as a [plot](../composing.md#plots) of kind `'block'`, for a later step to build in: `placeGraves({ area: { plots: ['block'] }, count: { min: 1, max: 1 } })` makes a graveyard of one block of a town. `layStreets` with `area: { plots: ['block'] }` cuts the blocks of an earlier `layStreets` into smaller ones.

`streetEnds` is a list of `StreetEnd`, one for every street that runs off an open side, or out through a gate to the edge of the area (or, for a gate on that edge, at the gate itself): `side`, the side it runs off; `x` and `y`, its first tile on the edge, the leftmost or the topmost; and `width`, the tiles it covers along the edge from there. On an area as big as the map these are the tiles where the streets leave the map, for the game to join the next district; on a smaller area they are where the streets reach its edge, for a road of your own to meet.

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-streets -->

```ts
import { emptyMap, pipeline, Tile, layStreets } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets()],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
================================================================================
================================================================================
================================================================================
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->
