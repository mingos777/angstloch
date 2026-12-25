# `placeTemplates`

`placeTemplates({ templates, distance? })` is a step that places [templates](../generators/forest.md#templates-in-forests): ruins, camps, boss arenas. `templates` is a list of the same `RoomTemplate` objects as the dungeons take, with no exits, `positions` or `areas`. A template with `clearing: true` is centered on a free clearing from the `clearings` of the state, or gets a clearing of its own at a random spot, and any other template goes to a random spot and leaves the trees round it. `Floor` and `Wall` cells are stamped as `Tile.Floor` and `Tile.Wall` (so they are not prunable), and `Unused` cells leave the map as it is. Run it after `plantTrees` and after the steps that lay roads, water and clearings. Every template is checked when the step is made, and a bad one throws a `RangeError` at once; a template bigger than the map throws a `TemplatePlacementError` from `pipeline` before the first attempt, with no retry.

```ts
const { grid, templates } = pipeline(
  emptyMap({ width: 120, height: 80, tile: Tile.Grass }),
  [
    plantTrees(),
    layRoads(),
    placeClearings({ clearings: [{ radiusX: { min: 8, max: 8 } }] }),
    placeTemplates({ templates: [ruin] }),
  ],
  { random: mulberry32(42) },
);
```

- **Free ground.** A cell of a template, other than an `Unused` one, goes only on a free tile (see [`MapState`](../composing.md#mapstate)): one that holds the base tile or is prunable (untouched ground or ground cover) and is not reserved. A road, a path, water, a bridge or another template is never covered (but for the roads by a template whose `terrain` is `'road'`), and neither is a tile that any step of your own has stamped. A `clearing` template on a clearing that a road runs through finds no room there, and so makes a clearing of its own.
- **Other ground.** A template's `buildOn` lists the tiles it may stand on besides free ground, unless a step reserved them: `[Tile.Mud]` puts a hut in the mud of a [swamp](flood-swamp.md), and `[Tile.Mud, Tile.ShallowWater, Tile.Reeds]` lets it stand on stilts in the shallows. The template's cells are stamped over those tiles as over any other. Each template has its own list, and one without `buildOn` keeps to free ground. A `buildOn` that holds something other than a [tile](../concepts.md#tiles-of-your-own) throws a `RangeError`.
- **Terrain.** A template's `terrain` draws it to a kind of ground, as strongly as its `affinity` says: see [Terrains](#terrains).
- **Own clearing.** The box of the template is free of trees, and the trees thicken over its `margin` beyond the box, with the ramp of a [verge](../composing.md#verges-and-pruneverge) that has a falloff of `margin` and no clearance. `distance` (default `'chebyshev'`) says how that is measured. The template's `clearing`, `chance`, `margin`, `count`, `rotate` and `mirror` fields work as described under [Templates in forests](../generators/forest.md#templates-in-forests).
- **Reads** `clearings`, optionally: a clearing holds one template with `clearing: true` at most, and the clearing is never grown. For the [terrains](#terrains) it also reads `shore`, `streams` and `roads`, each if it is there.
- **Adds** `templates`: for each template that was placed, in the order of the list and of its copies, `template` (the index in `templates`), the box it fills (`x`, `y`, `width`, `height`), `rotation`, `mirrored`, `clearing` (the index in the `clearings` extra, left out for a template placed anywhere or on a clearing of its own; a template drawn to the `'clearing'` terrain has the one it stands on, if any) and `ownClearing`.
- **Retries.** A copy that finds no spot throws a `TemplatePlacementError`, and `pipeline` builds the map again, up to `attempts` times, before it throws the last error. A template bigger than the map is `permanent` and is thrown at once.

## Terrains

A template goes to a random spot by default. With a `terrain` it is drawn to one kind of ground, and may stand on it as well as on free ground:

| `terrain`     | The ground                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `'grassland'` | Free ground outside the clearings, bare or with trees.                                                                                         |
| `'beach'`     | The sand of [`layShore`](lay-shore.md).                                                                                                        |
| `'clearing'`  | The bare ground of the clearings of [`placeClearings`](place-clearings.md), inside the oval of each: the bulges of a ragged edge do not count. |
| `'road'`      | The roads of [`layRoads`](lay-roads.md), not their bridges. The template is stamped over the road, so one with walls blocks it.                |

`affinity`, from 0 to 1 (default 1), says how strongly:

- **1** puts every cell on the terrain, or as many as can be: a template wider than the road or the beach lies on it as far as it fits.
- **In between** the chance of a spot falls with its distance to the terrain, that of the template's cells on average, and faster the higher the affinity. At 0.5 most templates lie on the terrain at least in part, at 0.25 a quarter or so stand wholly beside it, and at 0.1 most do, some of them far off.
- **0** places the template at random, as without a `terrain`.

- **A map without the terrain**, a beach where there is no sea, say, places the template at random: the preference is best effort. Only a template that fits nowhere fails.
- **With `clearing: true`** the template makes a clearing of its own at the spot it is drawn to, and is not centered on one of the `clearings`.
- **On a clearing** several templates may share one, and none need be in the middle. A path to that clearing ends at the first of them it meets.
- **Errors.** An unknown `terrain`, an `affinity` outside 0 to 1, or one without a `terrain` throws a `RangeError`.

Huts drawn to the beach, with seed 1:

<!-- map: place-templates-beach -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  plantTrees,
  layShore,
  placeTemplates,
} from 'angstloch';

const { Floor: F, Wall: W } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layShore({ angle: 0 }),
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
          terrain: 'beach',
          affinity: 0.5,
        },
      ],
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""""T"""""T"T""""""""""""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""T"""""""""""""""T"""T""""T""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T""""""""""""""""""""""""""""""""""""""""""""T::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""T""""T""""""""""T""""T""""T##.##:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""T""""""""""""""""""#...#::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""T"""""""""""""T""""""""""""""#...#::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""""""T""""""""""""""#####::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""""""""""""""""""T""""""""T"""":::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""T"T""""""""T""""T""""T"T"T"""T":::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""T"""""""T""""""""""""""""T""""""""""####~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""TT"""""""""""""""""""""T""""""""""#..#~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""""""""T"""""""""""""""""""""""#...~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""TT""""""""""""""""T""""""""""T"""""""T"""""#..#~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"T""""""""""""""""""""""""""""""""T""""""""""####~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T"""""""""""""""""""""""""""""""TT""#####~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"TT""""T"""""""""""""""""""""""T""""T"T#...#~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"T#...#~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""T"T"""""T"""""T""""""""""""""""T"T""##.##~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""TT"""""""""""T"""""""""""T"""""T"":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T:~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""T""T""""""""""T""""""""T"""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""""T""TT""""T""""""""""""""""""""T"""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
```

<!-- /map -->

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: place-templates -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  plantTrees,
  placeTemplates,
} from 'angstloch';

const { Unused: _, Floor: F, Wall: W } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    placeTemplates({
      templates: [
        {
          name: 'ruin',
          cells: [
            [_, _, W, W, W, _, _],
            [_, W, F, F, F, W, _],
            [W, F, F, F, F, F, W],
            [W, F, F, F, F, F, W],
            [W, F, F, F, F, F, W],
            [_, W, W, F, W, W, _],
            [_, _, _, _, _, _, _],
          ],
          rotate: [0, 90, 180, 270],
          mirror: true,
        },
      ],
    }),
  ],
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
""""""""""""""""""""""""""""""""T""""""""T""""""""""""T"""""""""""###"""""""""T"
""""""T""""""""T"T""""""""T""""T""""T"T"T"""T""""""""""""""""""T"#...#"""T"""T""
"""""""""T"""""""T""""""""""""""""T""""""""""TT""""""""T"T""""""#.....#"T""""T"T
"""""""""""TT"""""""""""""""""""""T"""""""""""TT""""""""""""""""#.....#T"TT"""""
""""""T""""""""""""""T"""""""""""""""""""""""T""T""T""""""""""""#.....#T"""""T"T
""TT""""""""""""""""T""""""""""T"""""""T"""""""""TT"""""""T""""""##.##""""T"""T"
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
