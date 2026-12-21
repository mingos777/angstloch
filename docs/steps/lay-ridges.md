# `layRidges`

`layRidges(options?)` is a step that lays ridges of rock: winding crests that block the way and the view, broken into pieces, as on the crests of hills. A noise draws the crests where it crosses 0, and a second, finer noise breaks gaps into them. It adds no extras: the rock is in the grid, as `Tile.Stone` by default, which a game can tell apart from the walls of a building. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
const { grid } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [
    plantTrees({ density: { min: 0, max: 0.02 } }),
    layStreams(),
    layRoads(),
    layRidges({ thickness: 0.15, gaps: 0.3 }),
  ],
  { random: mulberry32(42) },
);
```

- **Where rock goes.** Only on free ground, the base tile or ground cover that nothing reserved, and at least `clearance` tiles (counted in 8 directions) from any tile that is not free: a road, water, a bridge, a template, another step's rock, a reserved tile. So the step may run after roads, streams and templates and keeps off them, which leaves a gap where a road or a stream crosses a ridge. Rock laid over ground cover replaces it, and is not prunable itself.
- **Gaps.** `gaps` is the share of the ridges that is broken away, exactly: of all the tiles the crests would cover, that share goes where the gap noise is lowest, so the gaps come in stretches, longer with a larger `gapScale`. Then every piece of rock smaller than `minLength` tiles is dropped, tiles that touch diagonally counting as one piece.
- **Connectivity.** The rock never cuts the ground apart. Ground is every tile but walls, stone, the rock tile and deep water (so shallow water, bridges, trees and tiles of your own are ground), joined along edges, never at a corner alone. Any piece of ground that was one piece before the step stays one piece: a hole the rock closes in that is smaller than `minLength` tiles, and could hold rock throughout, is filled with rock, and any other pocket is joined to open ground outside it by clearing the fewest rock tiles in its way, which leaves a cut one tile wide through the ridge, until every piece is whole again. Ground that was apart before the step, such as the banks of a deep stream, stays apart: joining it is the job of [`layFootbridges`](lay-footbridges.md). The pieces of rock smaller than `minLength` that the cuts leave are dropped.
- **Diagonals.** Rock never touches rock, nor a wall or stone that was there, at a corner alone, so no walker slips between two rock tiles with a diagonal step. Where a crest runs diagonally, one of the two open tiles beside each such corner becomes rock, the one nearer the middle of the crest, which turns the diagonal into a staircase; where neither may hold rock (it is too near a road, say), one of the two rock tiles is cleared instead. A cut that joins the ground is left open, its corners cleared rather than filled.
- **Order.** Run it after the steps it should keep off. A road or a stream laid after it is laid over the rock, cutting a pass or a gorge through it. Templates placed after it keep off the rock, since it is not free ground, and so does the water of `floodSwamp`. Put `plantTrees` first, as always, so that the rock is laid over the trees and not the other way round.

| Option                                 | Default      | Meaning                                                                                                                                                                               |
| -------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scaleX`, `scaleY`                     | 30           | Size in tiles of a feature of the ridge noise along each axis, before rotation. Larger values make longer, straighter ridges further apart.                                           |
| `rotation`                             | 0            | Clockwise rotation of the ridge noise in degrees, which makes stretched ridges run diagonally.                                                                                        |
| `octaves`, `persistence`, `lacunarity` | 1, 0.5, 2    | The layers of the built-in ridge noise, as for [`plantTrees`](plant-trees.md). More octaves make more crooked ridges. With 1, the other two have no effect.                           |
| `noise`                                | simplex      | Your own [`NoiseFunction`](../noise.md) for the ridges instead; they run where it crosses 0. The scales and the rotation apply to it, but the octave options do not.                  |
| `thickness`                            | 0.12         | How thick the ridges are: a tile is rock where the ridge noise is within this distance of 0, from 0 to 1. 0 lays no rock.                                                             |
| `gaps`                                 | 0.4          | The share of the ridges broken away into gaps, from 0 to 1.                                                                                                                           |
| `gapScale`                             | 10           | Size in tiles of a feature of the gap noise. Smaller values make shorter pieces and more, shorter gaps.                                                                               |
| `minLength`                            | 4            | Pieces of rock of fewer tiles are dropped, and holes of ground of fewer tiles that the rock closes in are filled, a whole number of at least 1.                                       |
| `clearance`                            | 1            | Tiles kept between the rock and anything that is not free ground, a whole number of at least 0.                                                                                       |
| `tile`                                 | `Tile.Stone` | The tile of the rock, a `Tile` value or [one of your own](../concepts.md#tiles-of-your-own). A tile equal to the base tile of the map throws a `RangeError` before the first attempt. |

The step seeds both noises from `random` and draws nothing else.

## Hills

There is no hills preset: hills are a pipeline of steps that exist. The game may treat hills as flat ground, so the map shows them by what grows on them and what sticks out of them: broken crests of rock, scrub where the woods would be, a few lone trees, a stream in a fold and a track winding through the gaps.

- **Scrub** such as heather, gorse or bracken is a [`plantTrees`](plant-trees.md) with a [tile of your own](../concepts.md#tiles-of-your-own), here 130, and a smaller scale for patches. A second `plantTrees` adds a few trees; it plants only on bare ground, so it never replaces the scrub.
- **A stream and a track**, from [`layStreams`](lay-streams.md) and a [`layRoads`](lay-roads.md) one tile wide. They come before the ridges, which keep off them, so the track runs through the gaps.
- **The ridges**, from `layRidges` at its defaults.
- **Landmarks**, from [`placeTemplates`](place-templates.md), here a stone circle on any free spot. A cairn, a shepherd's hut and its fold, a ruined tower, a barrow or a cave mouth leading down to the next level would fit as well. Templates keep off the rock.
- **Footbridges**, from [`layFootbridges`](lay-footbridges.md), join the land that the stream cuts in two.

The map this code makes with seed 1 (the `?` tiles are the heather, a tile Angstloch does not know):

<!-- map: hills -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  plantTrees,
  layStreams,
  layRoads,
  layRidges,
  placeTemplates,
  layFootbridges,
} from 'angstloch';

const { Unused: _, Floor: F, Wall: W } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees({
      tile: 130,
      scaleX: 15,
      scaleY: 15,
      density: { min: 0, max: 0.3 },
    }),
    plantTrees({ density: { min: 0, max: 0.02 } }),
    layStreams(),
    layRoads({ width: { min: 1, max: 1 } }),
    layRidges(),
    placeTemplates({
      templates: [
        {
          name: 'stones',
          cells: [
            [_, _, W, F, W, _, _],
            [_, F, F, F, F, F, _],
            [W, F, F, F, F, F, W],
            [F, F, F, W, F, F, F],
            [W, F, F, F, F, F, W],
            [_, F, F, F, F, F, _],
            [_, _, W, F, W, _, _],
          ],
        },
      ],
    }),
    layFootbridges(),
  ],
  { random: mulberry32(1) },
);
```

```text
""?""""""""^^"""?""?"""^^""""?"?""""""~~~~~~"""""""""""?"""??""?""?"==""""?"""""
"""""""""""^^?""?""""""^^"""""""?"""""""~~~~~~"?""""?"??""""""""?"==="?""T"""?""
"""""""""?"^^""T"""?"""^^^""""?"""""""""""~~~~~"?""""""""?""?"??===""?""""""""""
"""^^"""""^^"""??"""?"""^^^?"?"?"T"""""""?"?~~~~""?"?""???""?"===""?""""""""?"""
"""^^^^"^^^?"""""?"""""?"^^^^^^"""^"""""""""?~~~~""?"""""""""==""""""""?""""""""
""?"^^^^^^"""?"""""?""""""^^^^^?""^^^""""""""?~~~??""?"??""===""^""""""""?"""""T
""""?""""""""?"""?"""""""""?""""""""^^"""""""""~~"""""?"""=="""^^"""""""?"""""""
"""""?"""""""""""""""""""""""?""?""""^"?"?""?""~~"""""?""==""^^^""""""""""""""?"
""""""?"?""""""?"??"""""""?""""?"""""^^^?"""?""~~""""""""="""^"?""""""""""""""""
""""?""""?"""""""?""""""""""""""""?""""^^""""??~~""""""===""""""""""""""?""""?"?
"""""""""""?"""""""""""""""""""""T?"""""^^"""??~~"""""=="""""""""""""""?""?"""""
""""""?""""""""""""""""""""""""""""""""""^^""?"~~""?===""""""""""""""""""""""?"?
^^^??"?"""""""""""""?"""""""""???""""""?""^^"""~~??==T""?"?""?""""""""""""?T""?"
"^^^"?"?""""""""""""""""""""""""""?""""""""^^""~~"=="""""""""""""""""""""""??"""
"""^^?"""""??"""?"""""""""""""""""""""""?"""^??~%=="""""""""?""""""""""""""?"?"?
"""?^^"??"""""""""""""""""""""""""""""""??""""?%%~"""""?T?""?""""""""""""""#.#""
""""?^^^""""?"""""""""""""""""""?""??""""?"""==%~~"?""?""???""""""""""?"""....."
""""?""^""?"?^^^^^"?""^^^^??""""""?"?""""?""==""~~~~?"?"?"""""?"""""?""""#.....#
""""?""??"?"""""?"""""?""""^""""""""??"?"?"=="""~~~~~"""""??""""""^^""?""...#...
"T"""""?""???"""?"""""""""?^^??""T?""?"""===?"""""~~~~~~"?"""""""""^^""""#.....#
"""""""????"?"""""??""?""??"^^^""?"??""==="""""""""~~~~~~~~"""""?"""^^""""....."
?"""""""""""""??""""""??"""?"^^"?"""""==?"""""""""?"??~~~~~~~~~""""""^"""""#.#""
""""""""?""""?""""""""??"?"?""?"""""?=="""T"""""""""?"""?~~~~~~~"""""^""""""""""
^^^^^"""""""""""""""???""?"""""?""""==""?"""?""""""""""?""""?~~~~""""""""""??"""
^^^^^^"""""""""""""""?"T""""""""""?=="""""?""""""""""""""""""?~~~~?"""""""""""""
```

<!-- /map -->

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-ridges -->

```ts
import { emptyMap, pipeline, Tile, layRidges } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layRidges()],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""^"""""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""""""""^^"""""""""""^"""""""""""""""
""""""""""""^^^"""""""""""""""""""""""""""""""""""""""""""""""""^""""""""""""^""
"""""""""""^^^^^^""""""""""^""""""""""""""""""""""""""""""""""""^""""""""""""^""
"""""""""""""""""""""""""""^""""""""""""""""""""""""""""""""""""^""""""""""""^""
"""""""""""""""""""""""""""^"""""""""""""^""""""""""""""""""""""^""""""""""""^""
""""""^^"""""""""""""""""""^^""""""""""""^"""""""""""^^"""""""""^""""""""""""^""
"""""^^"""""""""""""""""""""^"""""""""""^^""""""""""""^"""""""""^^""""""""""^^""
"""""^""""""""""""""""""""""^"""""""""""^^""""""""""""^^"""""""^^^""""""""""^^""
""""^^""""""""""""""""""""""^^""""""""""^^"""""""""""""^^"""""^^^^""""""""""""""
"""""""""""""""""""""""""""""^""""""""""^^""""""""""""""^^^^""^^^^""""""""""""""
"""""""""""""""""""""""""""""^""""""""""^^""""""""""""""""^^^^^^^""""""""""""^""
"""""""""""""""""""""""""""""^^"""""""""^^""""""""""""""""""""^^^"""""""""""^^""
"""""""""""""""""^""""""""""""^"""""""""^^""""""""""""""""""""""""""""""""""^^^"
"""""""""""""""""^""""""""""""^^"""""""^^^"""""""""""""""""""""""""""""""""""^^"
"""""""""""""""""^"""""""""""""^""""""""^""""""""""""""""""""""""^""""""""""""""
"""""""""""""""""^"""""""""""""^""""""""""""""""""""""""""""""""^^^"""""""""""""
"""""""""""""""""^""""""""""""""""""""""""""""""""""""""""""""""^^^^""""""""""""
"""""""""""""""""^"""""""""""""""""""""""""""""""""""""""""""""^^^^^^"""""""""""
"""""""""""""""""^""""""""""""""""""""""""""""""""""""""""""""^^^^^^""""""""""""
"""""""""""""""""^"""""""""""""""""""""""""""""""""""""""""""^^"""""""""""""""""
```

<!-- /map -->

After streams and roads, the rock keeps off them:

<!-- map: lay-ridges-roads -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreams,
  layRoads,
  layRidges,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreams(), layRoads(), layRidges()],
  { random: mulberry32(1) },
);
```

```text
"""""""^^^^^"~~""""""""""""""""""""""""""""""""""""""""""""""""""""""""""^^^""""
"""""""""""""~~"""""""""""""""""""""""""""""""""==========""""""""""""""""^^""""
""""""""""""~~~""""""""========""""""""""""""""============""""""""""""""""^^"""
============%%%====================""""""""""================"""""""""""""""^"""
============%%========================"""""========""""=======""""""""""""""""""
============%%============""======================""""""========""""============
""""""""""""~~""""""""""""""""""================""""""""""======================
""""""""""""~~"""""""""""""""""""""==========="""""""""""""=====================
""""""""""""~~~"""""""""""""""""""""""======"""""""""""""""""=========="""""""""
""""""""""""~~~"""""""""""""""""""""""""""""""""""""""^^^^^^""""""""""""""""""""
"""""""""""""~~~""""""""""""""""""""""""""""""""""""""^^^^^"""""""""""""""""""""
"""""""^^^^^"~~~~~"""""""""""""""""""""""""""""""""""""^^^^"""""""""""""""""""""
"""""^^^^^^"""~~~~~"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
^^^^^^""""""""""~~~~~"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""^""~~~~~""""""""""""""""""""""^^""""""""""""""""""""""""""""""""""
""""""""""""""^^"""~~~"""""""""""""""""""""""^^"""""""""""""""""""""""""""""""""
"""""""""""""""^^^""~~~"""""""""""""""""""""""^^""""""""""""""""""""""""""""""""
"""""""""""""""""^""~~~""""""""""""""""""""""""^^^""""""""""""""""""""""""""""""
"""""""""""""""""""""~~"""""""""""""""""""""""""^^^"""""""""""""""""""""""""""""
"""""""""""""""""""""~~"""""""""""""""""""""""""^^^"""""""""""""""""""""""""""""
""""""""""""""""""""~~~"""""""""""""""""""""""""^^^^""""""""""""""""""""""""""""
""""""""""""""""""""~~~""""""""""""""""""""""""""^^^""""""""""""""""""""""""""""
"""""""""""""""""""~~~"""""""""""""""""""""""""""""^^"""""""""""""""""""""""""""
"""""""""""""""""""~~~""""""""""""""""""""""""""""""^^""""""""""""""""""""""""""
""""""""""""""""""~~~""""""""""""""""""""""""""""""""^^"""""""""""""""""""""""""
```

<!-- /map -->
