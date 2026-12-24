# `placeTombs`

`placeTombs(options?)` is a step that builds tombs along the paths: small buildings, such as a mausoleum or a family crypt, with a door that faces a path and graves inside. It differs from [`placeGraves`](place-graves.md) in what it makes: a grave there is a single tile on open ground, and a tomb is a building, with walls and a door, that may hold some. The paths are all the `Road` tiles of the map, such as those of [`layStreets`](lay-streets.md) or [`layRoads`](lay-roads.md), so it comes after them, after the avenues and the hedges, and before `placeGraves`, whose graves leave room for the tombs. Every option is checked when the step is made, and a bad one throws a `RangeError` at once.

```ts
import {
  emptyMap,
  layStreets,
  layTownWall,
  pipeline,
  placeGraves,
  placeTombs,
  Tile,
} from 'angstloch';

const { grid, rooms, graves } = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    layTownWall(),
    layStreets({ throughGates: false }),
    placeTombs({ count: { min: 3, max: 5 } }),
    placeGraves(),
  ],
  { random: mulberry32(42) },
);
// where a game may put the stairs to a crypt below
const tombs = rooms.filter(({ kind }) => kind === 'tomb');
```

| Option       | Default              | Meaning                                                                                                                                                                                   |
| ------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `count`      | `{ min: 1, max: 4 }` | How many tombs to build, a `Range` of whole numbers, 0 or more, not counting the `templates`.                                                                                             |
| `width`      | `{ min: 3, max: 6 }` | The width of a tomb along its path, walls included, a `Range` of whole numbers, 3 or more, drawn for each.                                                                                |
| `depth`      | `{ min: 3, max: 5 }` | The depth of a tomb away from its path, walls included, a `Range` of whole numbers, 3 or more, drawn for each.                                                                            |
| `setback`    | `{ min: 0, max: 2 }` | How many tiles of open ground lie between the door and the path, a `Range` of whole numbers, 0 or more, drawn for each.                                                                   |
| `burials`    | `0.7`                | The chance, from 0 to 1, that each spot for a grave inside holds one.                                                                                                                     |
| `tile`       | `Tile.Grave`         | The tile of those graves: any `Tile` value, or [one of your own](../concepts.md#tiles-of-your-own).                                                                                       |
| `templates`  | none                 | Room templates, such as a chapel or a family vault, placed along the paths before the tombs. They work as in [`placeGraves`](place-graves.md#templates), and get no graves inside.        |
| `doorChance` | `0.5`                | The chance, from 0 to 1, that an `Exit` cell of a template is a `Door` rather than a plain gap of `Floor`.                                                                                |
| `area`       | the whole map        | The part of the map to build in, as described in [Areas](../composing.md#areas), one only, since `count` is the number of tombs. It may cover anything, and the paths may lie outside it. |

- **A tomb** is a ring of `Wall` round a `Floor`, with a `Door` in the middle of the wall that faces the path.
- **Where.** A tomb covers free ground only, the base tile or ground cover, and keeps a tile clear of walls, buildings, hedges, other tombs and the edge of the map. It stays out of the way of doors, gates and openings of hedges. Beside an avenue on the verge it needs a `setback` larger than that of the trees.
- **No spot.** A tomb that finds none is tried once more, as small and as near to the path as the options allow, and then left out with those after it, so a crowded map gets fewer. A template that finds none throws a `TemplatePlacementError` instead, which [`pipeline`](../composing.md#pipeline) answers with a new map.
- **The graves inside** lie along the walls, from the back corners on, every other tile. None touches another along an edge, and each can be walked to from the door, also where graves block. The tile inside the door stays clear, unless it is the only one, in a tomb of 3 by 3.
- **Adds** each tomb as a [`Room`](../rooms.md#room) of kind `'tomb'` to `rooms`, the box of its floor, with its shape in `roomShapes` and its door in `roomExits`; each template as a room of kind `'room'`; and the position of every grave inside to `graves`. All are appended to those of the steps before it. The tombs are reserved.

## Example maps

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)), `†` for a grave:

<!-- map: place-tombs -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layTownWall,
  layStreets,
  placeTombs,
  placeGraves,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layTownWall({ inset: 0 }),
    layStreets({ throughGates: false }),
    placeTombs({ count: { min: 6, max: 6 } }),
    placeGraves(),
  ],
  { random: mulberry32(1) },
);
```

```text
################################################################################
#"""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""""""""""#
#"†"†"†"""""""""""""""†"†"†"†"===†"†"†"""†"†"†"†"†"†""†"†"†"†"""†"†"""†"†"†"†""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""="""""""""""""""""""""""""#
#"†"†"†"†"""""==""""T"†"†"†"†"===†"†"†"†"†"""†"†"†"†"=†"†"†"†"†"†"†"†"""""""†""#
#"""""""""""""==""""""""""""""===""""""""""""""""""""=""""""""""""""""####"""""#
#"†"†"†"†"""""==""""""†"†"†"""===""†"######""T"†"†"†"=†"†"†"†"†"†"†"†"#†.#""†""#
#"""""""""""""==""""""""""""""===""""#...†#""""""""""=""""""""""""""""#..#"""""#
#"†"†"†"†"""T"==""""""†"†"†"†"===†"†"###+##""†"†"†"T"=†"†"†"†"†"†"†"†"#..#""†""#
#=========================================================""""""""""""#+##"""""#
#==============================================================================#
#==============================================================================#
#"""""""†"†"†"†"†"†"=†"†"†"""†""""""""==="#+##"""†"†"†"†"======================#
#"""""""""""""""""""="""""""""""""""""==="#..#"""""""""""=†"""†"†"""""†"†"†"†""#
#"""""""†"†"†"†"†"†"=†"†"†"†"†"†"""T""==="#..#"†"†""###""="""""""""""""""""""""#
#"""""""""""""""""""="""""""""""""""""==="####""""""#.#""="#+#""†""#+##"†"†"†""#
#"""""""†"†"†"†"†"†"=†"†"†"†"†"†""""""===""""""†"†""#.#""="#.#"""""#.†#""""""""#
#"""""""""""""""""""="""""""""""""""""==="""""""""""#.+""="#.#""†""#..#"""†"†""#
#"""""""†"†"†"†"†"†"=†"†"†"†"†"†"T""""===†"†"†"†"†""#.#""="#†#"""""#†.#""""""""#
#"""""""""""""""""""="""""""""""""""""==="""""""""""###""="###""†""####"""†"†""#
#"""""""†"†"†"†"†"†""†"""†"""†"†""""""===†"†"†"†"""""""""="""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""=†"†"†"†"†"†"†"†"""†""#
#"""""T"†"†"†"†"†"†""†"†"†"†"†"†""""""===†"†"†"†"†"†"""†"""""""""""""""""""""""#
#"""""""""""""""""""""""""""""""""""""===""""""""""""""""""""""""""""""""""""""#
################################################################################
```

<!-- /map -->
