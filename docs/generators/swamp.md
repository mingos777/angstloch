# Swamps

```ts
import { generateSwamp, Tile, TemplateCell } from 'angstloch';

const { Floor: F, Wall: W } = TemplateCell;

const { grid, templates } = generateSwamp({
  width: 80,
  height: 50,
  swamp: { waterLevel: -0.1, standingTrees: 0.7 },
  templates: {
    templates: [
      {
        name: 'hut',
        cells: [
          [W, W, W, W],
          [W, F, F, W],
          [W, F, W, W],
        ],
        buildOn: [Tile.Mud, Tile.ShallowWater, Tile.Reeds],
      },
    ],
  },
});
console.log(grid.toString());
```

A swamp is wooded ground broken by pools: deep water in the wettest hollows, shallow water round it with reeds on its fringe, mud round the water and in patches on the dry ground, and trees, some of them standing in the shallows, alive or dead. Tiles are `Tile.Grass` for dry ground, `Tile.Tree` and `Tile.DeadTree` for the trees, `Tile.Mud`, `Tile.ShallowWater`, `Tile.Reeds` and `Tile.DeepWater`, and whatever the templates stamp. Only deep water needs a swimmer: the shallows, the reeds and the mud can be walked through, at a cost your game decides.

`generateSwamp` is a preset: a ready-made composition of [steps](../composing.md) on a map of `Tile.Grass`, with one key of its options per step, each holding the options of that step. A swamp is made in this order:

1. **The trees**: [`plantTrees`](../steps/plant-trees.md), with its options under `trees`.
2. **The streams**, when `streams` is given: [`layStreams`](../steps/lay-streams.md), with its options under `streams`, before the flood (see [Streams](#streams)).
3. **The flood**: [`floodSwamp`](../steps/flood-swamp.md), with its options under `swamp`. It floods over the trees, drowning some and leaving others standing in the water.
4. **The templates**, when `templates` is given: [`placeTemplates`](../steps/place-templates.md), with its options under `templates`. A template keeps to the dry ground unless its `buildOn` lists the mud or the water (see [Huts in the swamp](../steps/flood-swamp.md#huts-in-the-swamp)).
5. **The footbridges**, when there are streams, unless `footbridges` is `false`: [`layFootbridges`](../steps/lay-footbridges.md), with its options under `footbridges`.

Each step takes only its own options, with the defaults of that step; nothing passes from one key to another. When a step throws, the map is built again, up to 3 times in all, before the error is thrown; `attempts` and `failures` in the result say how it went, and a template that finds no spot is the usual cause. Every option is checked before the first map is built, and a bad one throws a `RangeError` named after the option of its step. Roads and clearings in a swamp, or a swamp in part of a forest, are compositions of your own: run the steps with [`pipeline`](../composing.md#pipeline).

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: generate-swamp -->

```ts
import { generateSwamp } from 'angstloch';

const result = generateSwamp({ width: 80, height: 25, random: mulberry32(1) });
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

## Streams

A stream is laid before the flood, so that the flood finds it there: the stream's water is not free ground, so the flood leaves it as it is, and lays no mud and no reeds on it. Only where a bank of shallow water runs through the deep band does the flood deepen it, so that a deep pool swallows the stream rather than showing a ribbon of shallow water across it. Elsewhere the stream runs on through the shallows and the mud, and the pools spread round it.

The footbridges come last. A footbridge may end in the swamp's shallows, which can be waded, but never in a deep pool: where the stream runs beside one, the footbridge goes elsewhere.

<!-- map: generate-swamp-stream -->

```ts
import { generateSwamp } from 'angstloch';

const result = generateSwamp({
  width: 80,
  height: 25,
  streams: {},
  random: mulberry32(1),
});
```

```text
,~|~~~≈≈≈≈≈~~≈≈≈≈~~~~~~~~~~~~~~~~~~~~~||~~~~|~~~~|,,,,,,,,,,T",,,,T,T,,,,,T""""T
,,,~~~~~~~~~~≈≈≈≈~~|~~~~~~~~~~~~t~~~t|~~|~~,,,~T~~~,,,T,,,,,,,,"T,,,T,T,,,,""T,,
T,,,~|~~~~~~~~≈≈≈~~~~|~~~~~~~≈≈≈≈~~~~~~,,,,,,T,|~~~,,,,,,,,,,,T,,,,,,T,,,"""""T,
,,,,,~~~~~|~~~≈≈≈~~~t~|~~~~~≈≈≈≈≈≈~~~|,,,T,,,,,,~|T,T,,,"",,,,,T,,,T,,,,""""TTT,
,,,,,,~~~~~|~~≈≈≈~~|~~~|~~~~≈≈≈≈≈≈~~~~,,,,,"T,T,,,,T,,,,",,,,,,,,,,,,,,T"""T""T"
,,,,,,,~|~~~~T~≈~~~~,,,~~~~≈≈≈≈≈≈~~~~,,,,""""T,,TT,,,T,TT,,,,,,,,,,,,,,,"T""""""
,,,,,,,,|~|~~~~~~~~,,,,,,~~≈≈≈≈≈≈~~~~~~~,,,""""",,,,,,T,,,,,~~~,,,,T,,,,T""T"T"T
,,,,,,,,,|~~~~~~~~|,,,,,,|~≈≈≈≈≈≈~~|,,,~~~,""""""",,,,T,||~~~~~|,,,,~|~,,,""""T"
,,,,,,T,,~~~~~~~~~~~,,,,,|~≈≈≈≈≈≈~~~T,T,T~~~T"""""",,,,~~~~~|~~T,,,~~||,,T"""T""
",,,,,,,,T~~~|~~~T~|,,,,~|~~≈≈≈≈≈~~~,,,,,,,~"TT""""",,,~~~~~~~~~~,,,,,,,T,"""T"T
"",,,,,,,,,TT||~~~~~~~|~~~~≈≈≈≈≈~~~|,,,,,,,~~"TT""""",,|~~~~~~~~~~,,,,,T,TT"""""
"""",,T,,,,,,,|~~~~~~t~~~~~≈≈≈≈~~~~~,,,,,,,,~T""T""T",,~~~~~~~~~~~,,,,,T"""""T"T
""TT"""",,,,,,,~|~~~t~~~~~≈≈≈≈~~~~~~,,,T,,,,~""""TT"",,~~~≈≈≈≈~~~|,,,,""""T"""T,
,T"""""",,,,,,,,|~~~~~~~~≈≈≈≈≈~~~~T~,,,,,,,"~~""""""T",~~≈≈≈≈≈≈~~~,,,"""""""T,,,
,,,T,T"",,,TTT,,T|~~~~~~~~≈≈≈≈≈≈≈~~~,,,,TT"""~T""""""",~~≈≈≈≈≈≈≈~~~,,,"""""T"T,,
,,,,,,""T,,,,"",,~~~~~~~~~~~≈≈≈≈≈≈~~~,,,TT"""~T""T"""",T~~≈≈≈≈≈≈~~|,,T""""""T",,
,~,,T,TT,,,,T"",,~~~~~~~~~~~~~≈≈≈≈~~T,,,"T"T"~~""""T""T,~~≈≈≈≈≈~~~~,,,T""""""",,
~~~,T"",,,T,T""",~~T~~~~~~T~~~≈≈≈≈~~~,,""T"TT"~~"T""T",,T~≈≈≈~~~~~~~T,,""""""",,
~~~,T,,,T,T,""""T,~~~~t~~~~~~~~≈≈≈≈~~~,T"T""T""~~~~""",,~~~T~~|~~|~~,,T,""""T"T,
|~|~,,,T,,TTT"""T,~~~~~~~~t~~~t≈≈≈≈≈~|,,"T""T""T""~~~~~~~t~~~~~~~~~~~,,,"T""""",
~~~,,,,TT,T"T""",,tt|~~~~~T~~~~≈≈≈≈≈~~~,,"""T""""""T"T,~~~~~~~,,~~||~,,,",,,,"",
T~,,,,",,,""""TT,,,|~~|~|~~T~|~~≈≈≈≈≈~~~,,",,T""""T,TT,,~|~~~,,,,~~~~,,,,,,T,,,,
,,,,,,""T""""T"",,,,,,TT,T,T,~~~≈≈≈≈≈~t~,,,,,,,T",,,T,,,T~~~~~,,,,,~~,,,,,,,,,,"
,,,,,""""""""""",T,,T,,,,,,,,,~~~≈≈≈~~~~~,,,T,,,,T,,,,,,,,,,,~,,,,,,~~,,,,,,T,T"
,,,,T"""""""T""TT,,""T,,,,,,,,|~~~~~~~~|~~T,,,,,,T,,,,,,,,,,,~~,,,,~~~~,,,,,,"",
```

<!-- /map -->

## `SwampOptions`

| Option        | Default         | Meaning                                                                                                                                                                                                                         |
| ------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `width`       | required        | The width of the map in tiles, a positive whole number.                                                                                                                                                                         |
| `height`      | required        | The height of the map in tiles, a positive whole number.                                                                                                                                                                        |
| `random`      | `Math.random`   | The source of randomness, a function that returns a number from 0 to 1, as `Math.random` does. Pass a seeded one for the same swamp every time.                                                                                 |
| `trees`       | the defaults    | The options of [`plantTrees`](../steps/plant-trees.md): the noise and the density of the woods, and the tile to plant.                                                                                                          |
| `swamp`       | the defaults    | The options of [`floodSwamp`](../steps/flood-swamp.md): the wetness noise, the levels of the deep water, the reeds, the waterline and the mud, the mud patches, the reeds' density, the standing and dead trees, and the tiles. |
| `streams`     | no streams      | The options of [`layStreams`](../steps/lay-streams.md): a stream or river through the swamp, with tributaries, laid before the flood.                                                                                           |
| `footbridges` | on with streams | The options of [`layFootbridges`](../steps/lay-footbridges.md): `{ minimum, bridgeTile }`. Used only when there are `streams`, and then on by default; `false` leaves the footbridges out.                                      |
| `templates`   | no templates    | The options of [`placeTemplates`](../steps/place-templates.md): `{ templates, distance }`, where `templates` is the list of [`RoomTemplate`](../room-templates.md)s.                                                            |

A width or height that is not a positive whole number throws a `RangeError`.

## `SwampResult`

- `grid`: the map.
- `streams`: the streams that were laid, as `Road`s: `width` in tiles and `points`, the tiles of the centerline from upstream to the mouth, as in a [forest](forest.md#forestresult). Empty without the `streams` option.
- `bridges`: one point per footbridge, at the tile nearest to its middle. Empty without streams.
- `templates`: the templates that were placed, each with its `template` index, its box (`x`, `y`, `width`, `height`), `rotation`, `mirrored` and `ownClearing`, as in a [forest](forest.md#forestresult). Empty without the `templates` option.
- `attempts` and `failures`: how many times the swamp was built (1 to 3) and one `{ attempt, step, error }` for each attempt that failed, also when a later one worked. See [`pipeline`](../composing.md#pipeline).
