# `plantTrees`

`plantTrees(options?)` is a step that plants ground cover. Noise decides how thick it is, and every tile that still holds the base tile gets the planted tile with that chance. Planted tiles are marked prunable, so a later step can clear a verge round what it lays. It adds no extras. For woods, run it first: it plants only on untouched base tiles, so a step that runs before it gets no verge. With an `area` it plants part of the map, or the [plots](../composing.md#plots) that earlier steps marked, and may come last (see [Part of the map](#part-of-the-map)). Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

It is general ground cover and not only trees: `tile` takes any `Tile` value or [one of your own](../concepts.md#tiles-of-your-own), on any base. Rocks on dirt for a steppe are `emptyMap({ ..., tile: Tile.Floor })` with `plantTrees({ tile: Tile.Wall, density: { min: 0, max: 0.05 } })`. What a tile value looks like is up to your game, which maps the values to whatever it draws.

```ts
const { grid } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [plantTrees({ scaleX: 40, density: { min: 0, max: 0.25 } })],
  { random: mulberry32(42) },
);
```

| Option             | Default                 | Meaning                                                                                                                                                                                                                                                             |
| ------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scaleX`, `scaleY` | 40                      | Size in tiles of a feature of the density noise along each axis, before rotation. Larger values make broader woods and glades.                                                                                                                                      |
| `rotation`         | 0                       | Clockwise rotation of the noise in degrees, which makes stretched woods run diagonally.                                                                                                                                                                             |
| `octaves`          | 1                       | Layers of the built-in noise, each finer than the one before. With 1, `persistence` and `lacunarity` have no effect.                                                                                                                                                |
| `persistence`      | 0.2                     | How much each layer counts against the one before it, from 0 to 1.                                                                                                                                                                                                  |
| `lacunarity`       | 1                       | How much finer each layer is than the one before it. 1 puts every layer at the same zoom.                                                                                                                                                                           |
| `noise`            | built-in simplex        | Your own [`NoiseFunction`](../noise.md) instead. The scales and the rotation apply to it, but the octave options do not, so wrap it in `createFractalNoise` for layers.                                                                                             |
| `density`          | `{ min: 0, max: 0.25 }` | The chance of planting a tile, as fractions from 0 to 1 (unlike other ranges, which are whole numbers): `min` where the noise is lowest, rising to `max` where it is highest. The default leaves the lowest parts bare and makes the thickest woods a quarter full. |
| `tile`             | `Tile.Tree`             | The tile to plant, a `Tile` value or one of your own.                                                                                                                                                                                                               |
| `area`             | the whole map           | The part of the map to plant (see [areas](../composing.md#areas)). A smaller area goes on a random spot that may cover anything, since only untouched ground is planted.                                                                                            |
| `count`            | `{ min: 1, max: 1 }`    | How many areas to plant, a `Range` of whole numbers, 0 or more. With `area.plots`, every open plot by default.                                                                                                                                                      |

The step draws one random number for every base tile it may plant, and the built-in noise is seeded from the same `random`. It leaves [reserved](../composing.md#mapstate) tiles as they are, and plants nothing in an opening of the `hedges` of [`layHedges`](lay-hedges.md), nor on a tile straight in front of one, of a door, of an opening onto a floor or of a gate.

## Part of the map

```ts
// trees on the lots that placeBuildings left empty, and in the hedged gardens without a house
plantTrees({
  area: { plots: ['lot', 'garden'] },
  density: { min: 0.15, max: 0.35 },
});
```

- **One noise.** All the areas share the noise, sampled where they are on the map. A lot is small against the default scale of 40, so its trees are about as thick all over, and with a `density.min` of 0 some lots stay almost bare. Raise the `min`, as above, for trees on every lot.
- **Claims.** A plot it plants is claimed, bare or not, so no later step that asks for plots takes it. The trees are ground cover all the same, and a later step that does not ask for plots builds over them.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: plant-trees -->

```ts
import { emptyMap, pipeline, Tile, plantTrees } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees()],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""""T"""""T"T""""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""""""T"""""""""""""""T"""T""""T"""""T""""""T"""""""""T"""T"T""""""T""
T""""""""""""""""""""""""""""""""""""""""""""T""T"""""""""""""T""""""T""""""""T"
"""""""""""""""T""""T""""""""""T""""T""""T""""""""T"T""""""""""T"""T""""""""TTT"
"""""""""""""""""""""""T""""""""""""""""""""T"T""""T"""""""""""""""""""T"""T""T"
"""""""""""""T"""""""""""""T"""""""""""""""""T""TT"""T"TT""""""""""""""""T""""""
"""""""""""""""""""""""""""T""""""""""""""""""""""""""T""""""""""""T""""T""T"T"T
""""""""""""""""""""""""""""""""T""""""""T""""""""""""T"""""""""""""""""""""""T"
""""""T""""""""T"T""""""""T""""T""""T"T"T"""T""""""""""""""""""T"""""""""T"""T""
"""""""""T"""""""T""""""""""""""""T""""""""""TT""""""""T"T""""""""""""""T""""T"T
"""""""""""TT"""""""""""""""""""""T"""""""""""TT"""""""""""""""""""""""T"TT"""""
""""""T""""""""""""""T"""""""""""""""""""""""T""T""T"""""""""""""""""""T"""""T"T
""TT""""""""""""""""T""""""""""T"""""""T"""""""""TT"""""""T"""""""""""""""T"""T"
"T""""""""""""""""""""""""""""""""T"""""""""""""""""T"""""""""""""""""""""""T"""
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""TT""""""""""""""""""""""""""""T"T""
""""""""T"""""""""""""""""""""""""""""""TT"""TT""T"""""T"T"""""""""""T""""""T"""
""""T"TT""""T"""""""""""""""""""""""T""""T"T"""""""T""T"""""""""""""""T"""""""""
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"TT""""T""T"""T"""""""""""T"""""""""""
""""T"""T"T"""""T"""""T""""""""""""""""T"T""T"""T""""""""""T""""""""""T"""""T"T"
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""T"""T"""""T"""""""""""""""T""""""
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""""""T"T""""""""""""""""""""""""""
T"""""""""""""TT"""""""""""T"""""""""""T"""""T""""T"TT"""""""""""""""""""""T""""
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T""""T"""T"""""""""""""""""""""""
"""""""""""""""""T""T""""""""""T""""""""T"""T""""T""""""""""""""""""""""""""T"T"
""""T"""""""T""TT""""T""""""""""""""""""""T""""""T""""""""""""""""""""""""""""""
```

<!-- /map -->

And a town with trees on its empty lots and in its parks (`+` is a door, and `?` a hedge, a tile of the game's own):

<!-- map: plant-trees-lots -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layHedges,
  placeBuildings,
  plantTrees,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    layHedges({ tile: 130 }),
    placeBuildings({ fill: 0.6, hedged: 0.5 }),
    plantTrees({
      area: { plots: ['lot', 'garden'] },
      density: { min: 0.15, max: 0.35 },
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""TTT"T""""""""""""=""""""""""""?"""""""===?"""""""""""""T?=""""""""""""T"TTT""
"""""T""""""""""""""="""TT""TT""T?TT"""T"===?""""""""""""""?=""""""""""""""""TT"
""""""""""""""""""""="T"T""TT""T"""""""""===?"""""""""T""TT?=#####""""""""""""""
"TT"""""""""""""""""="""TTT""""T"""""""TT===?"""""""""T"""T?=#...#"""""""T"T""""
"T"T""T"""""""""""""=""""""T"TT""?"T"""""===?""""""""""T"""?=#...#"""""""""TTT""
"""""""""########"""=""T""""""""T?"T"""TT==="#######""T"""T?=+...#""""""""T"TT""
"""""T"""#...+..#"""="""T""""""""?"""""""==="+..#..#""""T""?=#####"######"""""""
""T""T"""#...#..#"""=""T"T"######?"######===?#..#..#""TTT""?=""""""#....#"""""""
""T"T"T""###+#+##"""=""""""#....#?"#....+===?#.....#"""""""?=###+#"#....#"""""""
"""""""""#...#..#"""="T"T""#....#?"#....#===?#..#..+""T""T"?=#...#"#....#"TT""""
"""""""""#...#..#"""=T"T"""#....#?"#....#===?#######""TTT""?=#...#"#....#TT"""""
"""""""""######+#"""="T""""###+##?"######===?????????????""?=###+#"##+###"T"""""
================================================================================
================================================================================
================================================================================
?"?""??????????=?????????????????????===#####+##""T""######==?????"???????"?????
T"T""?""""""T"?=?""""T""?"T"TTT"""""?===#..#...#""T""#....#==?T""""T""T"T"""""""
"""""?"T"TT""T?=?"T"""""?"""""""""T"?===#..#...#"T"""#....#==?T"""""""""""""""""
T""T"?"""""T""?=?"T""""T?"""T"T"""""?===#......#T""""####+#==?""""""T""T""""""T"
TT""T?T""T""""?=?""""""""""""""TT"""?===#..#...#""T""#....+==?T""""""""""""T""T"
TT"""?"""T""""?=?T""""""?""T""""""T""===######+#"""""#....#==?"""T""""""""""""""
T""""?"T"T"TTT?=?TTT"T""?""""T""T"""?==="""""""""""T"#....#==?"T"""""""T"TT"""""
TTT""?T"T"""""?=?TT"T"""?""""""""TT""==="""""""""""""######==?T"T"""""""TT""""T"
T""T""""""""""?=?T""""""?""""""""""""==="""""""""""""""""""==?"""T"T"T""""""""""
"""""?T"""""""?=?TT"""""?"""""""T"""?==="""""""""""""""""""==?"""""""""""TT"""""
```

<!-- /map -->
