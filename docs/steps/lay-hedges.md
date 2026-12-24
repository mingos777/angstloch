# `layHedges`

`layHedges(options?)` is a step that lays hedges in the blocks of [`layStreets`](lay-streets.md): round a block, with openings onto the streets, which makes it a garden, a park or a section of a graveyard, and across a block, which cuts it into two sections. It needs the `blocks` extra, so it comes after `layStreets`. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import {
  emptyMap,
  layHedges,
  layStreets,
  layTownWall,
  pipeline,
  Tile,
} from 'angstloch';

const { grid, hedges } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layTownWall(),
    layStreets(),
    // most blocks hedged in, none cut in two
    layHedges({ around: 0.8, split: 0 }),
  ],
  { random: mulberry32(42) },
);
```

| Option         | Default              | Meaning                                                                                                                                                                  |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `around`       | `0.5`                | The chance, from 0 to 1, that a block gets a hedge round it.                                                                                                             |
| `openings`     | `{ min: 1, max: 2 }` | How many openings a hedge round a block has, each onto a street, a `Range` of whole numbers, 1 or more, drawn for each block.                                            |
| `openingWidth` | `{ min: 1, max: 2 }` | How wide an opening is, in whole tiles, 1 or more, drawn for each, and narrower, down to `min`, where there is no room.                                                  |
| `split`        | `0.25`               | The chance, from 0 to 1, that a hedge runs across a block, with an opening in it, whether or not there is one round it.                                                  |
| `avenues`      | `'behind'`           | Where the hedge goes on a side of a block with trees of an avenue on the verge: `'behind'` them, or on their line with `'join'` (see [Beside avenues](#beside-avenues)). |
| `tile`         | `Tile.Tree`          | The tile of the hedges: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own), such as a hedge or a railing.                                          |

- **Round a block.** The hedge stands on the block's outermost tiles, or further in beside an avenue (see [Beside avenues](#beside-avenues)). A side that lies wholly against a wall, something [reserved](../composing.md#mapstate) that is no road, or the edge of the map is closed already and gets none. Where two hedged blocks touch, with no street between them, one hedge serves both. A block needs 4 tiles or more on its shorter side.
- **Openings** lie on a street or a square, never at a corner nor right beside each other. Those that find no room are left out, and a block with no room for any gets no hedge round it, so none is ever shut.
- **Across a block.** The hedge runs across the longer side, near the middle, and leaves at least 3 tiles of ground on each side of it. Its opening is as wide as `openingWidth` says. A block with no room for that is left whole.
- **What is there already.** Hedges take free ground only, the base tile or ground cover, so they stop at whatever stands in their way, such as the trees of an avenue, and none stands right in front of a door or a gate.
- **Buildings.** The hedge is not reserved, but it is no free ground either, so nothing is built over it. [`placeBuildings`](place-buildings.md#hedged-gardens), run after it, puts no rows of houses in a block with a hedge round it, but may set a house behind each opening; its `hedged` says how many of these blocks are left as parks.
- **Adds** `hedges`, a list of `Hedge`, and `plots`, both appended to those of the steps before it. The ground inside a hedge round a block is a [plot](../composing.md#plots) of kind `'garden'`, or two when a hedge cuts it, for a later step to fill. A block with a hedge only across it has none.

A hedge along a single road is [`layAvenues`](lay-avenues.md) with a `spacing` of 0, and one round a whole map is [`layTownWall`](lay-town-wall.md#hedges-and-fences) with a `tile`.

## Beside avenues

Run [`layAvenues`](lay-avenues.md) before `layHedges`, and the hedges take its trees on the verge into account, side by side: on a side of a block where such trees stand, `avenues` says where the hedge goes, whatever the `setback` of the trees.

```ts
[
  layStreets(),
  layAvenues({ roads: 'main', setback: 1 }),
  // a hedge behind the trees, or one that takes them in
  layHedges({ avenues: 'behind' }),
];
```

- **`'behind'`**, the default: a tile behind the trees, which stand free between the hedge and the street.
- **`'join'`**: on the line of the trees, which become part of the hedge.

The other sides keep their hedge on the block's outermost tiles. An opening is never behind a tree: nothing but free ground lies between it and the street. The room the trees take counts, so a shallow block with trees on both sides may have none left for a hedge. A hedge across a block starts from the same lines, whether or not there is one round it. Trees on the road itself (`on: 'road'`) change nothing.

An avenue laid after the hedges keeps out of their openings, and from in front of them, but with a `setback` its trees may end up inside the hedges.

## Result

A `Hedge` is what one block got:

| Field          | Meaning                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `block`        | The block, one of `blocks`.                                                                                                                                               |
| `around`       | Whether a hedge runs round it. If not, one only runs across it.                                                                                                           |
| `tiles`        | The tiles of the hedges, and of whatever stood in their line already, such as the trees of an avenue they join. A hedge that two blocks share is listed with one of them. |
| `sections`     | The ground inside the hedges, as rectangles: one, or two when a hedge runs across the block.                                                                              |
| `openings`     | The openings onto the streets, each the rectangle of tiles left out of the hedge. Empty without a hedge round the block.                                                  |
| `splitOpening` | The opening in the hedge across the block, if there is one.                                                                                                               |

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-hedges -->

```ts
import { emptyMap, pipeline, Tile, layStreets, layHedges } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), layHedges()],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""""""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""==="""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""==="""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===T""""""""""""""T="""""""""""""""""""
""""""""""""""""""""=""""""""""""T"""""""===TTTTTTTTTTTTT""T="""""""""""""""""""
================================================================================
================================================================================
================================================================================
T"T""TTTTTTTTTT=TTTTTTTTTTTTTTTTTTTTT==="""""""""""""""""""==TTTTT"TTTTTTT"TTTTT
"""""T""""""""T=T"""""""T"""""""""""T==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T"""""""""""T==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T"""""""""""T==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""""""""""""""T==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T""""""""""""==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T"""""""""""T==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T""""""""""""==="""""""""""""""""""==T""""""""""""""""""
""""""""""""""T=T"""""""T""""""""""""==="""""""""""""""""""==T""""""""""""""""""
"""""T""""""""T=T"""""""T"""""""""""T==="""""""""""""""""""==T""""""""""""""""""
```

<!-- /map -->

With houses in some of the gardens, the others parks (`hedged: 0.7`):

<!-- map: lay-hedges-houses -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layHedges,
  placeBuildings,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    layHedges({ around: 0.6, split: 0, tile: 130 }),
    placeBuildings({ hedged: 0.7 }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""""""""?=""""""""""""""""""""===?""""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?=####""""""""""""""""===?""""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?=+..#""""""""""""""""===?"""""""""""""""=?""""""""""""""""""
"""""""""""""""""""?=#..#""""""""""""""""===?""""""""""""""?=?""""""""""""""""""
""""""""""########"?=#..#""""""""##+#####===?"""""""""""""""=?""""""""""""""""""
""""""""""#..#...#"?=####""""""""#..#...#===?"""""""""""""""=?""""""""""""""""""
""""""""""#..#...#"?="""""""######..#...#===?""""""""""""""?=?""""""""""""""""""
""""""""""#..#...#"?=##+#####....##.#.###===?""""""""""""""?=?""""""""""""""""""
""""""""""#......#"?=#...#..#....#..#...#===?""""""""""""""?=?""""""""""""""""""
""""""""""######+#""=#...+..#....#..+...#===?""""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?=###+####....##+#####===?""""""""""""""?=?""""""""""""""""""
????????????????""??="""""""###+##"""""""===????????????????=????????????"??????
================================================================================
================================================================================
================================================================================
"""""""""""""""=???????????????""????===???????????????????==?????"???????"?????
"###+##+####"""=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
"#...#..#..#"""=?"""""""""""""""""""?===?"""""""""""######?==?""""""""""""""""""
"#...#..#..#"""=?"""""""""""""""""""?===?"""""""""""+....#?==?""""""""""""""""""
"#...#..#..#"""=?"""""""""""""""""""?===?"""""""""""#....#?==?""""""""""""""""""
"#+###..+..#"""=?"""""""""""""""""""?===?"""""""""""#....+"==?""""""""""""""""""
"""""#######"""=?"""""""""""""""""""?===?"""""""""""#....#?==?""""""""""""""""""
"""""""""""""""=?"""""""""""""""""""?===?"""""""""""#....#?==?""""""""""""""""""
"""""""""""""""=?"""""""""""""""""""?===?"""""""""""######?==?""""""""""""""""""
"""""""""""""""=?"""""""""""""""""""?===?"""""""""""""""""?==?""""""""""""""""""
```

<!-- /map -->

Behind the trees of an avenue along the main streets (the `?` tiles are the hedge, a tile Angstloch does not know):

<!-- map: lay-hedges-avenues -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layAvenues,
  layHedges,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    layAvenues({ roads: 'main' }),
    layHedges({ around: 1, tile: 130 }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""""""""""?"""""""?=?"""""""""""""""""?"==="?"""""""""""""?=?""""""""""""""""""
"""""""""""?"""""""?=?"""""""""""""""""?T===T?"""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?=?"""""""""""""""""?"==="?"""""""""""""?=?""""""""""""""""""
"""""""""""""""""""?=""""""""""""""""""?"==="?"""""""""""""?=?""""""""""""""""""
"""""""""""?"""""""?=""""""""""""""""""?T===T?"""""""""""""?=?""""""""""""""""""
"""""""""""?"""""""?=?"""""""""""""""""?"==="""""""""""""""?="""""""""""""""""""
"""""""""""?"""""""?=?"""""""""""""""""?"==="?"""""""""""""?="""""""""""""""""""
"""""""""""?"""""""?=?"""""""""""""""""?T===T?"""""""""""""?=?""""""""""""""""""
"""""""""""?"""""""?=?"""""""""""""""""?"==="?"""""""""""""?="""""""""""""""""""
"""""""""""?""""""""=?"""""""""""""""""?"==="?"""""""""""""?="""""""""""""""""""
?"??????????????????=??????????????"????"==="???????????????=???????????????????
T""T""T""T""T""T""T"=T""T""T""T""T""T""T"==="T""T""T""T""T""=""T""T""T""T""T""T"
================================================================================
================================================================================
================================================================================
T""T""T""T""T""=""T""T""T""T""T""T""T===T"T""T""T""T""T""T"==""T""T""T""T""T""T"
???????????????=???"????????????????"==="????????""????????==??????"????????????
""""""""""""""?=?""""""""""""""""""?"==="?""""""?"""""""""?==?""""""""""""""""""
""""""""""""""?=?""""""""""""""""""?T===T?""""""""""""""""?=="""""""""""""""""""
""""""""""""""?=?""""""""""""""""""?"==="?""""""?"""""""""?=="""""""""""""""""""
"""""""""""""""=?""""""""""""""""""?"==="?""""""?"""""""""?==?""""""""""""""""""
"""""""""""""""=?""""""""""""""""""?T===T?""""""?"""""""""?==?""""""""""""""""""
""""""""""""""?=?""""""""""""""""""?"==="?""""""?"""""""""?==?""""""""""""""""""
""""""""""""""?=?""""""""""""""""""?"==="?""""""?""""""""""==?""""""""""""""""""
""""""""""""""?=?""""""""""""""""""?T===T?""""""?"""""""""?==?""""""""""""""""""
```

<!-- /map -->

Inside a wall, with every block hedged in:

<!-- map: lay-hedges-gardens -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  layHedges,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layTownWall({ inset: 0 }), layStreets(), layHedges({ around: 1 })],
  { random: mulberry32(1) },
);
```

```text
################################################################################
#""""T"""""""T""T""""""""""""T===T"""""""""T""""""""T"T""""""""""""""""""""""""#
#""""T"""""""T""T""""""""""""T===T"""""""""T""""""""T"T""""""""""""""""""""""""#
#""""T"""""""T==T""""""""""""T===T""""""""""""""""""T=T""""""""""""""""""""""""#
#""""""""""""T==T""""""""""""T===T""""""""""""""""""T=T""""""""""""""""""""""""#
#""""T"""""""T==T"""""""""""""===T"""""""""T""""""""T=T""""""""""""""""""""""""#
#""""T"""""""T==T""""""""""""T===T"""""""""T""""""""T=T""""""""""""""""""""""""#
#""""T""""""""==T""""""""""""T===T"""""""""T""""""""T=T""""""""""""""""""""""""#
#TTTTTTTTTTTTT==TTTTTTTT""TTTT===TTTTTTTTTTTTTTT"TTTT=T""TTTTTTTTTTTTTTTTTTTTTT#
#========================================================="""""""""""""""""""""#
#==============================================================================#
#==============================================================================#
#TTT""TTTTTTTTTTTTTT=TT"TTTTTTTTTTTTTT===TTTTTTTTTT"TTTTT======================#
#""""""""""""""""""T=T"""""""""""""""T===T""""""""""""""T=TTTTTT"TT"TTTTTTTTTTT#
#""""""""""""""""""T=T"""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#""""""""""""""""""T=T"""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#""""""""""""""""""T=T"""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#"""""""""""""""""""=""""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#"""""""""""""""""""=""""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#""""""""""""""""""T=T"""""""""""""""T===T""""""""""""""T=T""""""""""""T"""""""#
#""""""""""""""""""T"T"""""""""""""""T==="""""""""""""""T=T""""""""""""T"""""""#
#""""""""""""""""""T"T"""""""""""""""T==="""""""""""""""T=T""""""""""""""""""""#
#""""""""""""""""""T"T"""""""""""""""T===T""""""""""""""T"T""""""""""""""""""""#
#""""""""""""""""""T"T"""""""""""""""T===T""""""""""""""T"T""""""""""""T"""""""#
################################################################################
```

<!-- /map -->
