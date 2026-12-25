# Farmland

```ts
import { generateFarmland } from 'angstloch';

const { grid, plots, rooms } = generateFarmland({
  width: 80,
  height: 40,
  track: {},
});
const yard = rooms.find(({ kind }) => kind === 'square');
const pasture = plots.filter(
  ({ kind, usedBy }) => kind === 'garden' && usedBy === undefined,
);
console.log(grid.toString());
```

Farmland is a patchwork of fields, by default: lanes that cut the map into fields, a hedge round each, a farmyard with its buildings in one of them, orchards in some and vineyards in others. A field that nothing takes stays grass: a pasture, one that rests for a season, or one already reaped. Tiles are `Tile.Grass` for the ground, `Tile.Road` for the lanes, the yard and the track, `Tile.Tree` for the hedges and the orchards, `Tile.Vine` for the vineyards, and `Tile.Wall`, `Tile.Floor` and `Tile.Door` for the buildings. Give `hedges.tile` or `orchards.tile` a [tile of your own](../concepts.md#tiles-of-your-own) to tell a hedge from a fruit tree.

`generateFarmland` is a preset: a ready-made composition of [steps](../composing.md) on a map of `Tile.Grass`, with one key of its options per step, each holding the options of that step. Farmland is made in this order:

1. **The lanes** unless `lanes` is `false`: [`layStreets`](../steps/lay-streets.md), with its options under `lanes`. Its blocks are the fields.
2. **The hedges**, when there are lanes, unless `hedges` is `false`: [`layHedges`](../steps/lay-hedges.md), with its options under `hedges`, round every field.
3. **The yard** unless `yard` is `false`: [`placeSquares`](../steps/place-squares.md), with its options under `yard`, in one field, picked at random, which is left to it whole.
4. **The buildings** unless `buildings` is `false`: [`placeBuildings`](../steps/place-buildings.md), with its options under `buildings`, round the yard only, its templates first.
5. **The orchards** unless `orchards` is `false`: [`plantOrchard`](../steps/plant-orchard.md), with its options under `orchards`, in each field by a chance of 0.3.
6. **The vineyards** unless `vineyards` is `false`: [`plantVineyard`](../steps/plant-vineyard.md), with its options under `vineyards`, in each field that is left by a chance of 0.6.
7. **The track** when `track` is given and there is a yard: [`layYardTracks`](../steps/lay-yard-tracks.md), with its options under `track`, from the yard to the edge of the map, through hedges and across lanes, clearing the crops beside it.

Each step takes only its own options; nothing passes from one key to another. What an option you leave out defaults to is told [below](#farmlandoptions): the default of its step, or one of the preset's own.

When a step throws, the map is built again, up to 3 times in all, before the error is thrown; `attempts` and `failures` in the result say how it went. Every option is checked before the first map is built, and a bad one throws a `RangeError` named after the option of its step.

- **Farm buildings.** `buildings.templates` is the place for a barn, a henhouse, a pigsty or a stable: [room templates](../room-templates.md) with `placement: 'square'`, which puts them on the yard. A copy that finds no room throws, and the shallower the field, the sooner that happens: with several large templates take a larger map and deeper fields, such as 120 by 80 with a `lanes.blockDepth` of 10 to 32.
- **Which fields.** A crop with a `count` of its own takes that many fields instead of a share of them, and one with an `area` of its own goes wherever that says. The fields still open are the plots without `usedBy`: the `'garden'` of a hedged field, whose `'block'` is listed too but has the hedge on it, and the `'block'` of a bare one.
- **Small maps.** A map with no room for lanes is a single field without a hedge, and the yard takes it. A smaller `lanes.blockDepth` cuts it up all the same.

## Without lanes

`lanes: false` is a farm with no grid and no hedges: a yard near the middle of the map with its buildings round it, such as the farmstead of a hermit who grows only what they eat. A crop then covers the whole map round the yard, unless its `area` gives it a size. Both crops would cover the same ground, so `orchards` and `vineyards` without an `area` each throw a `RangeError` there: give at least one an `area`, or set one to `false`.

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), `V` for a vine:

<!-- map: generate-farmland -->

```ts
import { generateFarmland } from 'angstloch';

const result = generateFarmland({
  width: 80,
  height: 25,
  random: mulberry32(1),
});
```

```text
"""""""""""""""""""T=T""""""""""""""""""T==TT"T"T"T"T"T"T"TT=T""""""""""""""""""
"VVV"""""""V"VVV"""T=T"VV"VV"V""VV"VV"V"T==T"""""""""""""""T=T""""""""""""""""""
"V""""VV"V"V"""""""T=T"V""V""V""V""V""V"T==T"""""""""""""""T=T""""""""""""""""""
"""VVVV""""""""VV"""=T"V""V""V""V"""""V"T==T""T"T"T"T"""T""T="""""""""""""""""""
"VVV"""""""VVVVV""""=T"V""V"""""V""V""V"T==T"""""""""""""""T=T""""""""""""""""""
"V""""V"V"VV"""""""T=T"V""V""V""V""V""V"T==T"""""""""""""""T=T""""""""""""""""""
"""VVVV""""""""VVV"T=T"V""V""V""V"""""V"T==TT"T"T"T"T"T"T"TT=T""""""""""""""""""
"VVV""""""""VVVV"""T=T"V""V""V""V""V""V"T==T"""""""""""""""T=T""""""""""""""""""
"V""""VVVV"V"""""""T=T"V"VV"VV"VV"VV""V"T==T"""""""""""""""T=T""""""""""""""""""
"""VVVV""""""""VVV"T=T"""V"""""V""V""V""T==TT"T"T"T"T"T"""TT=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"""""""""""""""T=T""""""""""""""""""
TTTTTTTTTTTTT""TTTTT=TTTTTT""TTTTTTTTTT"T==TTTTTTTTTTTT"TTTT=TTTTTTTTTTTTTTTTTTT
================================================================================
================================================================================
TTTT""TTTTTTTTTTT=TTTTTTTTTTTTTTT""TTT==TTTTTTTTTTTTTTTTTTT=TTTTTT"TTTTTTT"TTTTT
""""""""""""""""T=TT"T"T"T"""T"T"""T"T==T""""""""""""####"T=T"""""""""""""""""""
""V"""VV"""V""""T=T""""""""""""""""""T==T""==========#..#"T=T"""V"""V"""V"""V"""
""VV"""V"""VVV""T=T""""""""""""""""""T==T""==========+..#"T=T"""VV""VV"""V""VV""
"""VVV"""V"""VV"T=T""T"T"T"T"T"""T"T"T==T""==========#..#"T=T""""V"""V"""V"""V""
"V"""V"""VV"""""T=T""""""""""""""""""T==T""==========####"T=T"V""VV""VV""VV""VV"
"VV""""V""VV""""T=T""""""""""""""""""T==T""=========="""""T=T"VV""VV""VV""VV""V"
""VV"""VV""VVV""T=TT"T"T"T"T"T"T"""""T==T""==========""""""=T""V"""""""V"""V""""
"""V""""VV"""VV"T=T""""""""""""""""""T==T""=========="""""T=T""V"""V"""V"""V""""
"V""""V""VV"""""T=T""""""""""""""""""T==T"""""""""""""""""T=T""V"""V"""V"""V""""
""""""""""""""""T=TT"""T"T"T"""T"""T"T==T"""""""""""""""""T=T"""""""""""""""""""
```

<!-- /map -->

A farm with a barn and a henhouse from templates, and a track:

<!-- map: generate-farmland-templates -->

```ts
import { generateFarmland } from 'angstloch';

const result = generateFarmland({
  width: 80,
  height: 30,
  lanes: { blockDepth: { min: 14, max: 22 } },
  buildings: {
    templates: [
      {
        name: 'barn',
        placement: 'square',
        rotate: [0, 90, 180, 270],
        cells: [
          [W, W, W, W, W, W, W],
          [W, F, F, F, F, F, W],
          [W, F, F, F, F, F, W],
          [W, F, F, F, F, F, W],
          [W, W, W, D, W, W, W],
        ],
      },
      {
        name: 'henhouse',
        placement: 'square',
        rotate: [0, 90, 180, 270],
        cells: [
          [W, W, W, W],
          [W, F, F, W],
          [W, F, F, W],
          [W, D, W, W],
        ],
      },
    ],
  },
  track: {},
  random: mulberry32(1),
});
```

```text
"""""""""""""""""""T=T""""""""""""""""""T==T"""""""""""""""T=TT"T"T"T"T"T"""T"T"
"""""""""""""""""""T=T""""""""""""""""""T==T""VV"""VVV""VV"T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"V""""VV"""VV""T=T""""""""""""""""""
""""""""""""""""""""=T""""""""""""""""""T==T"V""VVV"""VV"""T=T""T"T"T"T"T"T"T"T"
""""""""""""""""""""=T""""""""""""""""""T==T"""VV""""VV""""T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T""VV"""VVV""VV"T="""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"VV"""VV"""VV""T=TT"T"T"T"T"T"T"T"T"
"""""""""""""""""""T=T""""""""""""""""""T==T"V""VVV"""VV"""T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"""VV""""V"""""T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T""VV"""VVV""VV"T=TT"T"""T"T"T"T"T"T"
"""""""""""""""""""T=T""""""""""""""""""T==T"V""""VV""""V""T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"V""VVV"""VV"""T=T""""""""""""""""""
"""""""""""""""""""T=T""""""""""""""""""T==T"""""""""""""""T=TT"T"T"T"T"T"T"T"T"
TTTTTTTTTTTTT""TTTTT=TTTTT""TTTTTTTTTTT"T==TTTTTTTTTTTTT"TTT=TTTTTTTTTTTTTTTTTTT
================================================================================
================================================================================
TTTT""TTTTTTTTTTTT=TTTTTTTTTTTTTTTTTTT==TTTTTTTTTTTTTTTTTTT=TTTTTT"TTTTTTTT"TTTT
"""""""""""""""""T=T"""""""""""""""""T==T"""""""####""""""T=T"""""""""""""""""""
""""""VV"""""VVV"T=T"V""VV""VV""""""""==T"""""""#..#"#####T=T"VVVV"VVV"VVVV"VV""
"VV""""VV""""""""T=T""""V"""V"""V"""""==T"""""""#..#"#...#T=T"""""""""""""""""""
""VV""""VVVV"""""T=T"""VV""VV""VV""V"T==T"""""""#+##"#...#T=T""""""""""""""""VV"
"""VVV"""""V"V"""T=T""VV""VV""VV""VV"T==T""==========+...#T=T"VVVVVVVV"VV"VVVV""
"""""VVV"""""V"V"T=T""V"""V"""V"""V""T==T""==========#...#T=T"""""""""""""""""""
"VV""""V"""""""""T=T""V""VV""VV""VV""T==T""==========#...#T=T""""""""""""""""VV"
""VV""""VVVV"""""T=T"V"""V"""V"""V"""T==T""==========#####T=T"VVVVVVVV""VVVVVV""
"""VVV"""""VVV"""T=T"V""VV""VV""VV"""T==T""=========="""""T=T"""""""""""""""""""
"""""VVV"""""VVV"T=T"""VV""VV""VV""V"T==T""==========""""""=T""""""""""""""""VV"
"VV""""V"""""""""T=T""VV""VV""V"""V""T==T""=========="""""T=T"VVVVVVVV"VVVVVVV""
""VV""""VV"V"""""T=T""V"""V"""V"""V""T==T"""="""""""""""""T=T"""""""""""""""""""
"""""""""""""""""T=T"""""""""""""""""T==T""=="""""""""""""T=T"""""""""""""""""""
```

<!-- /map -->

A hermit's farmstead, without lanes, with a small orchard and a small vineyard:

<!-- map: generate-farmland-hermit -->

```ts
import { generateFarmland } from 'angstloch';

const result = generateFarmland({
  width: 80,
  height: 25,
  lanes: false,
  orchards: {
    area: {
      width: { min: 11, max: 15 },
      height: { min: 10, max: 13 },
      gravity: { toward: 'left', strength: 0.8 },
    },
  },
  vineyards: {
    area: {
      width: { min: 14, max: 18 },
      height: { min: 10, max: 13 },
      gravity: { toward: 'right', strength: 0.8 },
    },
  },
  random: mulberry32(1),
});
```

```text
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""""""########"""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#####..#...#"""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#...#..#...#"""""""""""""""""VV"VV"V""VV"VV""""""""""
"""""""""""""""""""""""""""#...#..+...#"""""""""""""""""V""V""V""V""V"""""""""""
""""T"T"T"T"""T"""""######"##+##+######"""""""""""""""""V""V""V""V""V"""""""""""
""""""""""""""""""""#....+"==========""""""""""""""""""VV"VV"VV"VV"V""V"""""""""
""""""""""""""""""""#....#"==========#####"""""""""""""V""V""V""V""V""V"""""""""
""""T"T"T"T"T"T"""""#....#"==========+...#"""""""""""""V""V""V""V""V""V"""""""""
""""""""""""""""""""+....#"==========#...#"""""""""""""V"VV"VV"VV"VV"VV"""""""""
""""""""""""""""""""######"==========#...#"""""""""""""""V""V""V""V""V""""""""""
""""T"T"T"T"T"T""""""""""""==========#####"""""""""""""""V"""""V""V""V""""""""""
"""""""""""""""""""""""""""=========="""""""""""""""""""""""V""V""V""V""""""""""
"""""""""""""""""""""""""""##+####+#####""""""""""""""""""""""""""""""""""""""""
""""T"T"T"T"T"T""""""""""""#..#..#..#..#""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#.....#..#..#""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#####.#..+..#""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#..#..#..#..#""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#..+..#..#..#""""""""""""""""""""""""""""""""""""""""
"""""""""""""""""""""""""""#############""""""""""""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
```

<!-- /map -->

## `FarmlandOptions`

| Option            | Default       | Description                                                                                                                                                                                                                                                                                                                          |
| ----------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `width`, `height` | required      | Map size in tiles.                                                                                                                                                                                                                                                                                                                   |
| `random`          | `Math.random` | Source of randomness.                                                                                                                                                                                                                                                                                                                |
| `lanes`           | `{}`          | The options of [`layStreets`](../steps/lay-streets.md) but its `area` and `count`. The preset's own defaults are a `mainWidth` of 2, a `laneWidth` of 1, a `blockDepth` of 10 to 22 and a `blockLength` of 34. `false` lays none, and no hedges (see [Without lanes](#without-lanes)).                                               |
| `hedges`          | `{}`          | The options of [`layHedges`](../steps/lay-hedges.md). The preset's own defaults are `around: 1` and `split: 0`. Only used with lanes. `false` lays none, and the yard and the crops go in the bare fields.                                                                                                                           |
| `yard`            | `{}`          | The options of [`placeSquares`](../steps/place-squares.md). The preset's own defaults are a `width` of 8 to 10 and a `height` of 6 to 7, and, with lanes and without an `area` of yours, one field: `area: { plots: ['garden', 'block'] }`, which is a field with a hedge or without one, and a `count` of 1. `false` leaves it out. |
| `buildings`       | `{}`          | The options of [`placeBuildings`](../steps/place-buildings.md) but its `area` and `count`. `along` defaults to `'squares'`, the preset's own default, which keeps the buildings round the yard; `'roads'` builds along the lanes too, and behind the openings of the hedges. `false` builds none.                                    |
| `orchards`        | `{}`          | The options of [`plantOrchard`](../steps/plant-orchard.md). With lanes, `area` defaults to the fields, as that of `yard`, with a `chance` of 0.3, or without one when you give a `count`. `false` plants none.                                                                                                                       |
| `vineyards`       | `{}`          | The options of [`plantVineyard`](../steps/plant-vineyard.md). With lanes, `area` defaults to the fields, as that of `yard`, with a `chance` of 0.6, or without one when you give a `count`. `false` plants none.                                                                                                                     |
| `track`           | `false`       | The options of [`layYardTracks`](../steps/lay-yard-tracks.md). `{}` lays a track with the defaults of that step but a `clearance` of 1, the preset's own. Only used with a yard.                                                                                                                                                     |

## `FarmlandResult`

| Field        | Description                                                                                                                                                                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grid`       | The farmland.                                                                                                                                                                                                                                                                               |
| `streets`    | Every lane, main and side (see [`Street`](../steps/lay-streets.md#result)). Empty with `lanes: false`.                                                                                                                                                                                      |
| `blocks`     | The fields between the lanes, as rectangles, hedges included. Empty with `lanes: false`.                                                                                                                                                                                                    |
| `streetEnds` | Where the lanes leave the map. Empty with `lanes: false`.                                                                                                                                                                                                                                   |
| `hedges`     | One [`Hedge`](../steps/lay-hedges.md#result) for each field that got one, with its sections and openings.                                                                                                                                                                                   |
| `plots`      | The ground the steps marked, each a [`Plot`](../composing.md#plots): every field (`'block'`), the ground inside the hedges (`'garden'`), and the lots `buildings.fill` left empty (`'lot'`). `usedBy` names the step that took it: `'placeSquares'`, `'plantOrchard'` or `'plantVineyard'`. |
| `rooms`      | The yard, of kind `'square'`, and the rooms of the buildings, of kind `'buildingRoom'`. Each is a [`Room`](../rooms.md#room) whose `exits` index into `roomExits`.                                                                                                                          |
| `roomShapes` | The shapes of the rooms, in the same order.                                                                                                                                                                                                                                                 |
| `roomExits`  | The doors of the buildings and the openings between their rooms, each an [`Exit`](../rooms.md#exit).                                                                                                                                                                                        |
| `roomGroups` | The buildings, each a group of kind `'building'`.                                                                                                                                                                                                                                           |
| `roads`      | The track of the yard. Empty without a `track`.                                                                                                                                                                                                                                             |
| `exits`      | Where the track reaches the edge of the map. Empty without a `track`; the lanes end at `streetEnds`.                                                                                                                                                                                        |
| `attempts`   | How many times the farmland was built, 1 or more: a map is built again when a step throws, up to 3 in all.                                                                                                                                                                                  |
| `failures`   | One entry per failed attempt, with the step that threw and what it threw, also when a later attempt succeeded.                                                                                                                                                                              |
