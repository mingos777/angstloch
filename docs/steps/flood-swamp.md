# `floodSwamp`

`floodSwamp(options?)` is a step that floods the map into a swamp. Noise decides how wet each tile is, the lower the wetter, and four levels cut it into bands:

```
wet ──────────────────────────────────────────────────────────────── dry
 deep water │ shallow water │ reeds fringe │ mud │ ground (left alone)
        deepLevel       reedLevel      waterLevel  mudLevel
```

- **Deep water**, below `deepLevel`: every tree in it drowns.
- **Shallow water**, from `deepLevel` up to the waterline, `waterLevel`. Its fringe, from `reedLevel` up, grows reeds with the chance `reedDensity`. A tree on shallow water stays standing with the chance `standingTrees` and drowns otherwise, and `deadTrees` of the standing ones are dead.
- **Mud**, from the waterline up to `mudLevel`: it covers only the base tile, so the trees on it stay.
- **Dry ground**, from `mudLevel` up, is left as it is, but for patches of mud from a second noise, `mudPatches`, which keep the dry ground from looking the same everywhere. Like the mud band, they cover only the base tile.

The water floods every free tile: the base tile and ground cover, such as the trees of [`plantTrees`](plant-trees.md), but no tile that a step [reserved](../composing.md#mapstate) and no tile that another step laid, such as a road. Nothing the step lays is prunable, the trees standing in the water included, so no later [verge](../composing.md#verges-and-pruneverge) clears them and no template stands on them. Shallow water that is there already, such as the bank of a stream laid before, deepens in the deep band, so that a pool swallows the stream; any other water is left as it is. It adds no extras. Run it after `plantTrees`, whose trees it floods, and after [`layStreams`](lay-streams.md), whose water it leaves (see [Streams](../generators/swamp.md#streams)). Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
const { grid } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [plantTrees(), floodSwamp({ waterLevel: 0, mudLevel: 0.1 })],
  { random: mulberry32(42) },
);
```

| Option             | Default                                    | Meaning                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scaleX`, `scaleY` | 40                                         | Size in tiles of a feature of the wetness noise along each axis, before rotation. Larger values make broader pools and stretches of dry ground.                                                                                                                                                                                                                                          |
| `rotation`         | 0                                          | Clockwise rotation of the noise in degrees.                                                                                                                                                                                                                                                                                                                                              |
| `octaves`          | 3                                          | Layers of the built-in noise, each finer than the one before. More layers break the water into more hummocks and pools, and narrow the spread of the noise toward 0, so that the same levels flood less.                                                                                                                                                                                 |
| `persistence`      | 0.5                                        | How much each layer counts against the one before it, from 0 to 1.                                                                                                                                                                                                                                                                                                                       |
| `lacunarity`       | 2                                          | How much finer each layer is than the one before it.                                                                                                                                                                                                                                                                                                                                     |
| `noise`            | built-in simplex                           | Your own [`NoiseFunction`](../noise.md) instead, the lower the wetter. The scales and the rotation apply to it, but the octave options do not. The same function given to `plantTrees` puts the thickest woods on the dry ground.                                                                                                                                                        |
| `deepLevel`        | -0.55                                      | The noise level, from -1 to 1, below which the water is deep.                                                                                                                                                                                                                                                                                                                            |
| `reedLevel`        | -0.35                                      | The noise level from which the shallow water is the fringe of the reeds, from `deepLevel` to `waterLevel`.                                                                                                                                                                                                                                                                               |
| `waterLevel`       | -0.15                                      | The waterline: the noise level below which the ground is under water.                                                                                                                                                                                                                                                                                                                    |
| `mudLevel`         | 0.15                                       | The noise level below which the ground above the waterline is mud. Equal to `waterLevel` for no mud.                                                                                                                                                                                                                                                                                     |
| `mudPatches`       | `{ level: -0.35, scaleX: 25, scaleY: 25 }` | Patches of mud on the dry ground, from a second noise with the octaves, persistence, lacunarity and rotation of the first: `level`, from -1 to 1, below which the patch noise lays mud (-1 for no patches), and `scaleX` and `scaleY`, the size in tiles of a feature of the patch noise. A field left out keeps its default. With the defaults, about a fifth of the dry ground is mud. |
| `reedDensity`      | 0.2                                        | The chance of a reed on a tile of the fringe, from 0 to 1.                                                                                                                                                                                                                                                                                                                               |
| `standingTrees`    | 0.5                                        | The chance that a tree on shallow water stays standing, from 0 to 1.                                                                                                                                                                                                                                                                                                                     |
| `deadTrees`        | 0.3                                        | The share of the standing trees that are dead, from 0 to 1.                                                                                                                                                                                                                                                                                                                              |
| `treeTile`         | `Tile.Tree`                                | The tile of the trees: a tile that holds it is a tree that may stay standing.                                                                                                                                                                                                                                                                                                            |
| `deepTile`         | `Tile.DeepWater`                           | The tile of deep water.                                                                                                                                                                                                                                                                                                                                                                  |
| `shallowTile`      | `Tile.ShallowWater`                        | The tile of shallow water.                                                                                                                                                                                                                                                                                                                                                               |
| `reedTile`         | `Tile.Reeds`                               | The tile of reeds.                                                                                                                                                                                                                                                                                                                                                                       |
| `mudTile`          | `Tile.Mud`                                 | The tile of mud.                                                                                                                                                                                                                                                                                                                                                                         |
| `deadTreeTile`     | `Tile.DeadTree`                            | The tile of a dead tree.                                                                                                                                                                                                                                                                                                                                                                 |

The levels must not go down from `deepLevel` to `mudLevel`. With the default noise, about a third of the map is under water and a sixteenth is deep, but how much floods varies from map to map: the levels cut the noise, not the map. Fewer octaves spread the noise wider and flood more; with 1 octave the default levels put about two fifths of the map under water and a fifth of it deep.

The built-in noise is seeded from `random`, and the patch noise after it, even with the patches off, so that the patch options never change the water, the reeds or the trees. The step then draws a random number for every tree on shallow water, a second one for every tree that stays standing, and one for every other tile of the reeds' fringe.

Dead trees on dry ground are a second `plantTrees` with `tile: Tile.DeadTree` at a low density.

## Huts in the swamp

The mud and the water are not free ground, so [`placeTemplates`](place-templates.md) keeps a template off them unless its `buildOn` lists them. A hut that may stand in the mud and on stilts in the shallows, with seed 1:

<!-- map: flood-swamp-huts -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  plantTrees,
  floodSwamp,
  placeTemplates,
} from 'angstloch';

const { Floor: F, Wall: W } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    floodSwamp(),
    placeTemplates({
      templates: [
        {
          name: 'hut',
          cells: [
            [W, W, W, W, W],
            [W, F, F, F, W],
            [W, F, F, F, W],
            [W, W, F, W, W],
          ],
          rotate: [0, 90, 180, 270],
          count: { min: 3, max: 3 },
          buildOn: [Tile.Mud, Tile.ShallowWater, Tile.Reeds],
        },
      ],
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
,"T""""""""","",,,,,,,,T,,,,,T,T,,,~~~~~≈≈≈≈≈≈≈~~~~≈≈≈~~|,,,T,,"""T,T,,,""T,,,|~
~,,"""""""""""""T,,,,,,,,,,,,,,,T,,|~~~~~≈≈≈≈≈~T~~~≈≈≈~~|~,,,,,,T,,,T,T,",,,,T~~
~,,,,"""""""""""",,,,,,,,,,,,,,,,,,~~|~~~~~~~t~~T~~≈≈≈~~~~,,,,T,,,,,,T,,,,,,,,~|
~~,,,,,,,,""",,T,,,,T,,,,,|~~,,T,,,~T~~|~t~~~~~~~~T~≈~~~~~~,,,,T,,,T,,,,,,,,TT~~
~~,,,,,,,,,,,,,,,,,,,,,T,|~~~~,,,,,~~|~~~,,~||T~~~~~~~~~~~~~,,,,,,,,,,,T,,,T,|~~
~~~,,,,,,,,,,T,,,,,,,,,,||~t~,,,,,~~~|~,,,,,,T~~|~~~~~~T~~~|~,,,,,,,,,,,,T,~~~,,
~~|,,,,,,,,,,,,,,,,,,,,||~~~,,,,,~~||~~,,,,,,,,~~~~~~~T~~~~~~,,,,,,T,,,,T,,~|T,T
~~~,,,,,,,,,,,,~|~,,,,,|~~~~,,,,~~~~~~,,,T,,,,,~~~~~~~~~~~~~~,,,,,,,",,,,,,,,,T,
~~|,,,T,,,,,,,~T~T~,,,,,~~t,,,,~~~~~T~T,T,,,T,~~~~~~~~~~~~~~~,,T,,,"",,,,T,,,T,"
~~~,,,,,,T,,,,~~~~~~,,,,~~|,,,,~~~~|~,,,,,,,,TT~~~~~~~~T~T~~~,,,,,""",,,T|,,,T"T
~~,,,,,,,,,TT,~~~~~~|,,,~~~,,~~~~~T~~,,,,,,,,,~~~~~~~~~~~~~####,,"""",,T~TT,,"""
~~,,,,T,,,,,,,|~~~~|~T||||~|~~~|~~~~|,,,,,,,,T|~T~≈T~~~|~,,#..#,"""",,,T~~,,,T"T
~|TT,,"",,,,,,~~|~~|T~|~~|~~~~~T~~~~,,,T,,,,,,,|~~t~~~~~,,T...#,,,,,,,,~|~~,,,T"
~~~,,,,"",,,,,,,|~~~~~,,~|~~~~~~~|t,,,,,,,,"",,~~~~~T~|,,,,#..#,,,,,,,,,~|~,T,""
~~~T,T,""""TTT,,T~~~|,,,,~~~~~~~~~~|~,,,TT"",TT,~~~~~|,,"""####,,,,,,,,,,,,T,T""
~~|~,,,"T"""",,,,,,~,,,,,~~~~~~~~~~~|~,,TT",,TT,,t||,,,T"T"",,,,,,,,,t~,,,,,T"""
~~~~T,TT""""T""",,,,,,,,,,|~~~~~~~~|~~~####T,,,,,~~T,,T""""",,,",,,,,~T,,,,"""""
|~~~T,""""T"T"""",,T,T,,,,|~~~≈≈≈≈~~T~~#..#TT,,,,T,,T"""T"",,,,"",,,T,,,,,""""""
||,,T"""T"T"""""T,,,,,T,,,~~~≈≈≈≈≈≈~~~|#...,T,,,T,,,"""""""T,,,,,,,,,,T,,"""T"T"
,,,,,""T""TTT"""T,,,,,,,,,T|~~≈≈≈≈≈~~~|#..#,T,,T,,,T"""##.##,,,,,,,,,,,,,T""""""
,,,,,""TT"T"T""",,TT,",,,~T~~~~≈≈≈≈~~~~####,T,,,,,,T"T"#...#,,,,,,,,,,,,,"""""""
T,,,,"""""""""TT""",,",,,~~t~~~~≈≈≈~~||T,,,,,T,,,,T"TT"#...#",,,,,,,,",,,""T""""
,,,,,"""T""",T,,""""""TT~~|T~||~~~~~~~~|,,,,"""T""""T""#####"",,,,,,,,,,,"""""""
,,,,"""","",,,,,"T""T",,~~||~~~~~~~~~~~,T,,"T""""T""""""""""""",,,,,,,,,,"""T"T"
,,,,T"",,,",T,,TT""""T,,~|~|~~~~~~~~~~~,,,T""""""T""""""""""""",,,,,,,""""""""""
```

<!-- /map -->

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: flood-swamp -->

```ts
import { emptyMap, pipeline, Tile, plantTrees, floodSwamp } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees(), floodSwamp()],
  { random: mulberry32(1) },
);
```

```text
,"T""""""""","",,,,,,,,T,,,,,T,T,,,~~~~~≈≈≈≈≈≈≈~~~~≈≈≈~~|,,,T,,"""T,T,,,""T,,,|~
~,,"""""""""""""T,,,,,,,,,,,,,,,T,,|~~~~~≈≈≈≈≈~T~~~≈≈≈~~|~,,,,,,T,,,T,T,",,,,T~~
~,,,,"""""""""""",,,,,,,,,,,,,,,,,,~~|~~~~~~~t~~T~~≈≈≈~~~~,,,,T,,,,,,T,,,,,,,,~|
~~,,,,,,,,""",,T,,,,T,,,,,|~~,,T,,,~T~~|~t~~~~~~~~T~≈~~~~~~,,,,T,,,T,,,,,,,,TT~~
~~,,,,,,,,,,,,,,,,,,,,,T,|~~~~,,,,,~~|~~~,,~||T~~~~~~~~~~~~~,,,,,,,,,,,T,,,T,|~~
~~~,,,,,,,,,,T,,,,,,,,,,||~t~,,,,,~~~|~,,,,,,T~~|~~~~~~T~~~|~,,,,,,,,,,,,T,~~~,,
~~|,,,,,,,,,,,,,,,,,,,,||~~~,,,,,~~||~~,,,,,,,,~~~~~~~T~~~~~~,,,,,,T,,,,T,,~|T,T
~~~,,,,,,,,,,,,~|~,,,,,|~~~~,,,,~~~~~~,,,T,,,,,~~~~~~~~~~~~~~,,,,,,,",,,,,,,,,T,
~~|,,,T,,,,,,,~T~T~,,,,,~~t,,,,~~~~~T~T,T,,,T,~~~~~~~~~~~~~~~,,T,,,"",,,,T,,,T,"
~~~,,,,,,T,,,,~~~~~~,,,,~~|,,,,~~~~|~,,,,,,,,TT~~~~~~~~T~T~~~,,,,,""",,,T|,,,T"T
~~,,,,,,,,,TT,~~~~~~|,,,~~~,,~~~~~T~~,,,,,,,,,~~~~~~~~~~~~~~,,,,,"""",,T~TT,,"""
~~,,,,T,,,,,,,|~~~~|~T||||~|~~~|~~~~|,,,,,,,,T|~T~≈T~~~|~,,,,,,,"""",,,T~~,,,T"T
~|TT,,"",,,,,,~~|~~|T~|~~|~~~~~T~~~~,,,T,,,,,,,|~~t~~~~~,,T,,,,,,,,,,,,~|~~,,,T"
~~~,,,,"",,,,,,,|~~~~~,,~|~~~~~~~|t,,,,,,,,"",,~~~~~T~|,,,,,,,,,,,,,,,,,~|~,T,""
~~~T,T,""""TTT,,T~~~|,,,,~~~~~~~~~~|~,,,TT"",TT,~~~~~|,,"""",,,,,,,,,,,,,,,T,T""
~~|~,,,"T"""",,,,,,~,,,,,~~~~~~~~~~~|~,,TT",,TT,,t||,,,T"T"",,,,,,,,,t~,,,,,T"""
~~~~T,TT""""T""",,,,,,,,,,|~~~~~~~~|~~~,,T,T,,,,,~~T,,T""""",,,",,,,,~T,,,,"""""
|~~~T,""""T"T"""",,T,T,,,,|~~~≈≈≈≈~~T~~,,T,TT,,,,T,,T"""T"",,,,"",,,T,,,,,""""""
||,,T"""T"T"""""T,,,,,T,,,~~~≈≈≈≈≈≈~~~|T,T,,T,,,T,,,"""""""T,,,,,,,,,,T,,"""T"T"
,,,,,""T""TTT"""T,,,,,,,,,T|~~≈≈≈≈≈~~~|,,T,,T,,T,,,T"""""T"",,,,,,,,,,,,,T""""""
,,,,,""TT"T"T""",,TT,",,,~T~~~~≈≈≈≈~~~~,,,,,T,,,,,,T"T"""""",,,,,,,,,,,,,"""""""
T,,,,"""""""""TT""",,",,,~~t~~~~≈≈≈~~||T,,,,,T,,,,T"TT""""""",,,,,,,,",,,""T""""
,,,,,"""T""",T,,""""""TT~~|T~||~~~~~~~~|,,,,"""T""""T"""T""""",,,,,,,,,,,"""""""
,,,,"""","",,,,,"T""T",,~~||~~~~~~~~~~~,T,,"T""""T""""""""""""",,,,,,,,,,"""T"T"
,,,,T"",,,",T,,TT""""T,,~|~|~~~~~~~~~~~,,,T""""""T""""""""""""",,,,,,,""""""""""
```

<!-- /map -->
