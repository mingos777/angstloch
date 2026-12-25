# `placeBuildings`

`placeBuildings(options?)` is a step that puts buildings along the roads: on the free ground right beside every `Road` tile, whatever laid it. It builds along the streets of [`layStreets`](lay-streets.md) and the roads of [`layRoads`](lay-roads.md) alike, so a town is `layStreets` then `placeBuildings`, and a village is `layRoads` then `placeBuildings` with `joined: 0`. Each building is a rectangle of `Wall` round `Floor`, split into rooms by inner walls when it is big enough, with a `Door` in the wall that faces the road. It reads nothing but the grid and the [reserved](../composing.md#mapstate) mask, takes `area` and `count`, and checks every option when it is made.

```ts
import {
  emptyMap,
  layRoads,
  layStreets,
  pipeline,
  placeBuildings,
  plantTrees,
  Tile,
} from 'angstloch';

// a town: rows of houses along the streets
const town = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [layStreets(), placeBuildings()],
  { random: mulberry32(42) },
);

// a village: free-standing houses along a road through the woods
const village = pipeline(
  emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
  [
    plantTrees(),
    layRoads({ branches: { min: 2, max: 2 } }),
    placeBuildings({ joined: 0 }),
  ],
  { random: mulberry32(42) },
);
const houses = village.roomGroups.filter(({ kind }) => kind === 'building');
```

| Option          | Default              | Meaning                                                                                                                                                                                                                                                                                                                    |
| --------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontage`      | `{ min: 5, max: 8 }` | The width of a building along the road, its walls included, in whole tiles, 3 or more. Drawn for each building and cut down to the room there is, never below `min`.                                                                                                                                                       |
| `depth`         | `{ min: 4, max: 7 }` | The depth of a building away from the road, its walls included, in whole tiles, 3 or more. Drawn for each building and cut down to the room there is, never below `min`.                                                                                                                                                   |
| `fill`          | `1`                  | The chance, from 0 to 1, that a lot gets a building. A building that fits is left out by the chance `1 - fill`, and its lot stays as it was (see [Empty lots](#empty-lots)). Templates are always placed.                                                                                                                  |
| `margin`        | `1`                  | The tiles of ground kept between the outer walls of a building, templates included, and the edge of the map, a whole number of at least 0. The edge of the `area` does not count (see [By the edge of the map](#by-the-edge-of-the-map)).                                                                                  |
| `joined`        | `0.7`                | The chance, from 0 to 1, that the next building along a road shares its side wall with the one before. 0 leaves every building free-standing, a tile apart; 1 makes unbroken rows where there is room.                                                                                                                     |
| `setbackChance` | `0.15`               | The chance, from 0 to 1, that a building stands a tile back from the road, with a tile of ground in front of its door.                                                                                                                                                                                                     |
| `backDoors`     | `0.25`               | The chance, from 0 to 1, that a building gets a back door, in the wall opposite its front, onto open ground. A building whose yard would be cut off gets a door into it whatever this says (see [Yards](#yards)).                                                                                                          |
| `hedged`        | `1`                  | The chance, from 0 to 1, that a block with a hedge round it takes buildings, drawn for each. 0 leaves every such block a park (see [Hedged gardens](#hedged-gardens)).                                                                                                                                                     |
| `walls`         | `'gap'`              | What a building does where it reaches a town wall of [`layTownWall`](lay-town-wall.md): `'gap'` keeps a tile clear of it, `'merge'` uses it as the building's own wall (see [By a town wall](#by-a-town-wall)).                                                                                                            |
| `along`         | `'roads'`            | What the buildings stand along: `'roads'` is every road, street and square, `'squares'` only the squares of [`placeSquares`](place-squares.md), whether or not they lie inside a hedge, so that no lane and no opening of a hedge gets a building. [Templates](#templates) go where their own `placement` says either way. |
| `roomSize`      | `{ min: 2, max: 4 }` | The size of a room, as the sides of its floor in whole tiles, 1 or more: a room is split by an inner wall while a side is longer than `max`, and no wall leaves a side shorter than `min` (see [Interiors](#interiors)).                                                                                                   |
| `doorChance`    | `0.5`                | The chance, from 0 to 1, that the opening in an inner wall, or an `Exit` cell of a template, is a `Door` rather than a plain gap of `Floor`. The doors in the outer walls of the other buildings are always doors.                                                                                                         |
| `templates`     | none                 | [Room templates](../room-templates.md) for special buildings, such as a town hall, a church or a guildhall, placed before every other building (see [Templates](#templates)).                                                                                                                                              |
| `area`          | the whole map        | The part of the map to build in (see [areas](../composing.md#areas)). A smaller area goes on a random spot that may cover anything, since it holds the roads it builds along. It cannot be `plots`, which hold no road.                                                                                                    |
| `count`         | `{ min: 1, max: 1 }` | How many areas to build in, a `Range` of whole numbers, 0 or more.                                                                                                                                                                                                                                                         |

- **Frontage.** The frontage is every free tile with a `Road` tile right beyond it, up, down, left or right, in straight runs: a row of tiles below a road, say. The runs are walked from their start, the longest first, and get buildings one after the other.
- **Rows.** A building starts where the last one ended: on its side wall, sharing it, by the chance `joined`, or a tile past it otherwise. Its width and depth are drawn on their own, and a building may stand a tile back, so a row of joined houses is not one long rectangle. A building that does not fit as wide as drawn is tried narrower, down to `frontage.min`; where none fits, the walk moves on a tile.
- **Empty lots.** By the chance `1 - fill`, a building that fits is left out. See [Empty lots](#empty-lots).
- **Along slanted roads.** Where no building fits at the start of the run, one is tried with its door right there, on the road or a tile back from it, and the rest of it wherever it fits. That is how buildings stand along a road that runs at a slant, as the roads of `layRoads` do: they are mostly set back, with a tile of ground between the door and the road.
- **Room.** A building covers free tiles only (untouched ground or ground cover, so it clears trees), and keeps a tile clear of every other building but the one it is joined to, so the player can walk round a free-standing building. When a road runs behind it as well, as in a block of a town, it reaches at most half way to that road, less a tile, so the buildings that face the other road have room too, with a tile of ground between the two. It keeps `margin` tiles clear of the edge of the map (see [By the edge of the map](#by-the-edge-of-the-map)).
- **Doors.** The front door is always a `Door`, in the front wall but never at its corners, with the road right beyond it, or a tile of ground and then the road.
- **Reserved.** Every tile of a building, walls, floors and doors, is reserved `Solid`, so no later step digs through it.
- **Adds** `rooms`, `roomShapes`, `roomExits`, `roomGroups` and `plots` (the [empty lots](#empty-lots)), appended to those of the steps before it, with ids that follow on. Every room of a building is a room of kind `'buildingRoom'`, its box its floor, its shape that floor in the ring of walls round it, outer and inner, with its doors and openings. An outer door is an exit of the room inside it; the opening of an inner wall is one exit of both rooms beside it, its `rooms` holding both ids, a door or not as it was drawn. Each building adds a [`'building'` group](../rooms.md#roomgroup), with its footprint, its rooms, its outer doors and the side its front is on.

## Empty lots

With `fill` below 1, the walk still finds each building as above, its width, depth and setback drawn, and then leaves it out by the chance `1 - fill`. Its ground is an empty lot: nothing is stamped or reserved there, and it stays as it was (grass, or the trees of a village). The next building stands a tile past where the building would have ended, free-standing, so an empty lot breaks a row of joined houses on both sides. `fill: 0.6` builds about 60% of the buildings that `fill: 1` would. At 1, the default, no chance is drawn, and every lot gets its building. Templates are placed before the walk and are never left out.

Every empty lot is a [plot](../composing.md#plots) of kind `'lot'`, for a later step to build in, such as a hedge round each with `layTownWall({ area: { plots: ['lot'] }, inset: 0, tile: Tile.Tree })` (see the last of the [example maps](#example-maps)). It is measured once every building stands:

- **Its front** is where the building left out would have had its own, as wide, less a wall it would have shared with its neighbor.
- **Its depth** is more than a building's: it grows back from the road over the free ground behind, a row at a time, while the whole row is free. Two lots back to back meet half way. In a town it ends at the houses or the street behind it, but along a road through open country it may reach the edge of the map.
- **Never a sliver.** Where a building on a crossing street took some of the ground, the lot ends short of it, and is not marked at all when fewer than `depth.min` rows are left (or as many as the building left out had, when that is less). Lots never overlap.
- **In a hedged garden** a lot stays inside the hedge, and clear of the other openings. It lies on a `'garden'` plot of [`layHedges`](lay-hedges.md), and a step that claims one closes the other.

## By the edge of the map

- **Margin.** No tile of a building, ordinary or from a template, lies within `margin` tiles of the edge of the map, on any side. Where the free ground behind a building ends at the margin, the building reaches right up to it: the margin is the gap, and no further tile is kept. So `margin: 1`, the default, leaves exactly one tile of ground between a building and the edge, and `margin: 0` lets its walls stand on the edge. The tiles of the margin stay as they were, and are not reserved.
- **Areas.** Only the edge of the map counts. A building in a smaller `area` may reach right up to the edge of the area, where that is not the edge of the map.
- **No door onto the edge.** The outermost row and column of the map are taken as ground the player does not walk on, but where they are `Road`. No back door, and no door of the yard rule, opens onto them (a door with two tiles of ground or more behind it, the last on the edge, is fine), and a piece of ground made of edge tiles alone, such as the strip that `margin: 1` leaves behind a row of houses, is no yard and gets no door (see [Yards](#yards)).

## By a town wall

The town walls in the `townWalls` extra (see [`layTownWall`](lay-town-wall.md)) are told apart from other walls, and `walls` says what a building does where it reaches one:

- **`'gap'`**, the default: it keeps a tile clear of the town wall on every side, as it does of a building it is not joined to, so the strip along the inside of the wall stays open ground.
- **`'merge'`**: it uses the town wall as its own wall there, like a house built against it. Town-wall tiles may lie in the building's ring of walls, never inside it, and its back may reach the wall, not a tile short. A town wall may touch a building only where it runs on from a stretch the building merged into, so a building is never left standing against the wall without merging. No door, back door or yard door goes through the town wall, since what lies beyond it is outside the town. The building's footprint in its group includes the town-wall tiles it merged into, and they stay reserved `Solid`.
- **Gates**: either way a building keeps a tile clear of a gate, opened or not, so the way through stays open.

Other walls on the map, such as those of other buildings (see `joined`), are not town walls and keep their own rules.

## Hedged gardens

A block that [`layHedges`](lay-hedges.md) put a hedge round is a garden, read from the `hedges` extra, and gets no rows of houses. By the chance `hedged` it takes buildings, and otherwise it is left as it is, a park:

- **One building behind each opening** of the hedge at most, where one fits: inside the hedge, its front door straight in line with the opening, right behind it or, by the chance `setbackChance`, a tile further back. `frontage`, `depth` and `fill` apply as they do along a road, `joined` does not.
- **Behind an avenue** too: the opening may lie any number of tiles back from the road, as long as nothing but free ground is between.
- **The other openings** stay clear, with the tile inside them, and so does the opening of a hedge across the block. No building stands on two sections.
- **The garden stays reachable.** A house may fill the way in from its opening. If hedges block the way in your game and no other opening leads to the ground behind it, the yard rule gives the house a back door (see [Yards](#yards)).
- **A yard** is made where a [square](place-squares.md) lies inside the hedge, whatever `hedged` says: buildings stand all round the square and face it, as they do in a town, with `joined` and `fill` applying as usual, and none behind the openings, which stay clear. This is how a farmyard is made, with `placeSquares({ area: { plots: ['garden'] }, count: { min: 1, max: 1 } })` before this step and `hedged: 0` to keep the other fields free (see the [example](#example-maps)). Where a hedge runs across the block, only the section with the square is a yard. A small field has room for a building or two only, or for none on some sides. With `along: 'squares'` the buildings keep to the yard on a map without hedges too.
- **Templates** with the placement `'street'` or `'square'` keep out of the parks. In a garden that takes buildings one may go wherever it fits.

A block with a hedge only across it is no garden, and is built along like any other.

## Templates

Special buildings, a town hall, a church, a guildhall, are [room templates](../room-templates.md), given in `templates`. They are placed before every other building, in the order of the list, and the other buildings fill in round them.

- **Where.** Each template says where its copies go in `placement`:
  - **`'street'`**, the default: on the frontage of a street, like a house. One of its exit candidates that is an `Exit` or a `Door`, the entrance, faces a street, with the template's `setback` tiles of open ground between, drawn for each copy (none by default). A street is a `Road` tile that no step reserved and that is not a square, so not an opened gate either.
  - **`'square'`**: on the frontage of a square of [`placeSquares`](place-squares.md), its entrance facing the square past `setback` tiles of ground, where a town hall or a church might stand.
  - **`'inSquare'`**: inside a square, on a spot that keeps at least a tile of the square all round it, so the square must be at least 2 tiles larger than the template each way. Every `Exit` and `Door` of it that leads outside opens onto the square, the first of them its entrance. It stands on the square's tiles, which are taken out of the square's room shape; `setback` means nothing there, and is rejected.

  The variant (`rotate`, `mirror`) and the spot are picked at random among those that fit, and a square is one in the step's area, of the rooms of kind `'square'`.

- **Room.** Every cell but the `Unused` ones goes on a free tile (or a tile of the square, in it), and keeps a tile clear, diagonals included, of every other building, of the town walls and their gates, and of every road but on its front, at or past the street or the square it faces. So it never stands on a street or right beside one, but it may take as much of a block as it needs, more than a house, which stops half way to a road behind it. It keeps `margin` tiles clear of the edge of the map, as every building does.
- **Doors.** Every other `Exit` and `Door` that leads outside needs open ground or a road beyond it. `Door` cells are always doors, and `Exit` cells are doors by `doorChance`, or plain openings of `Floor`. `OptionalExit` cells stay wall, unless the yard rule needs one (see [Yards](#yards)) or `backDoors` picks one, and then they are doors. A template's other walls are never opened, and it is not split by inner walls.
- **Results.** Each copy is one room of kind `'buildingRoom'` whose box is the template's box, walls included, with `template`, `templateName`, `rotation` and `mirrored`, as the templated rooms of the dungeons have, its shape the cells as placed, and its exits its outer doors, the entrance first. It is a `'building'` group of its own, whose `front` is the side of its entrance.
- **No spot.** A copy that finds no spot throws a `TemplatePlacementError`, and [`pipeline`](../composing.md#pipeline) builds the map again, then throws: the settings need changing (more streets, a larger square, fewer copies, a smaller setback). A template bigger than the map in every variant throws a `permanent` one, at once.
- **Its own fields.** A town takes `placement` and `setback`, and rejects a template with the fields of the dungeons (`positions`, `areas`, `positionAccuracy`) or of the forest (`clearing`, `chance`, `margin`, `buildOn`) with a `RangeError`. A template also needs an entrance: an `Exit` or a `Door` that leads outside.

## Interiors

Once every building stands, before the back doors, each building is split into rooms. A room is split in two while a side of its floor is longer than `roomSize.max`: by a single wall across its longer side, or across the other one when that has no room, at a random spot that leaves both rooms at least `roomSize.min` across. A wall never ends against a door or an opening in the walls round it, so every doorway keeps floor on both sides, and a room that cannot be split that way stays bigger. Each inner wall gets one opening, at a random tile of it, a `Door` by `doorChance` or else plain `Floor`, so the rooms of a building are always joined, and every room reaches the front door. With the defaults, a building of up to 6 by 6, walls included, is one room; a `roomSize.max` above the largest floor leaves every building one room.

## Yards

The ground behind the buildings is their yards, and everything stays reachable from the roads:

- **Back doors.** Once every building stands, each gets a back door by the chance `backDoors`: a `Door` in the wall opposite its front, but at the corners, onto open ground off the edge of the map.
- **Nothing cut off.** Then every piece of open ground that no road reaches any more, such as a yard closed in on all sides by rows of joined houses, gets a door from a building whose floor a road does reach (through its front door), in that building's back wall where one fits, else in a side wall. This repeats until no such piece is left, so every building, and every piece of ground beside a building, is reached from the roads, but the tiles on the edge of the map, which are not walked (see [By the edge of the map](#by-the-edge-of-the-map)). Ground is joined along edges, and every tile but `Wall`, the town wall and the hedges of `layHedges`, whatever they are made of, counts as open, so a piece across water or trees is not cut off.
- A piece that touches the buildings only at their corners would stay cut off, since a door never goes in a corner; with the layout above it does not come up.
- Rows are never broken up for it: a door through a house is always enough, since the house is reached by its front door.

## Example maps

The maps this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)): a town,

<!-- map: place-buildings -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  placeBuildings,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), placeBuildings()],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""####"===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..+"===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..#"===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""="""""""""""""""#..#"===""""""""######""="""""""""""""""""""
""""""""#####"""""""=""""""""######"####"===""""""""#....#""=########"""######""
"########...######""=""""#####....#""""""===#######"#....#""=#...#..#+###....#""
"#..#...#...#....#""=#####...#....#"#####===#..#..#"####+#""=#...#..#...#....#""
"#..#...#+###....#""=#...#...##.###"#...#===#..#..#"#....#""=###+##.#...###.##""
"#..#...#...#....#""=#...#...#....#"#...#===#.....#"#....#""=#...#..#...#....#""
"#......#...###+##""=#+###...#....#"###+#===#..#..#"###+##""=#...+..##+##....#""
"#+######+###"""""""=""""##+#####+#""""""===##+####"""""""""=#####+##"""####+#""
================================================================================
================================================================================
================================================================================
"#####+##+####"=#+####"#+#####+####+#===###+####+#####+##""==#+#####+###+#####""
"#...+..#....#"=#....#"#...#...#....#===#...#..#..#..#..#""==#..#..#...#..#..#""
"#...#..#....#"=#....#"#...#...#....#===#...#..#..#.....#""==#..#..#...#..#..#""
"###+#########"=######"#...#.####.###===#####..+..#.##.##""==#..+..#...#+###+#""
"""""""""""""""="""""""#####...#....#===""""#######..#..#""==#..#..#...#..#..#""
"""""""""""""""="""""""""""#...#....#===""""""""""#..#..#""==###########.....#""
"""""""""""""""="""""""""""##########===""""""""""#######""==""""""""""#######""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->

a town with empty lots, at `fill: 0.6`:

<!-- map: place-buildings-fill -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  placeBuildings,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [layStreets(), placeBuildings({ fill: 0.6 })],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=######""""""""""""""===""""""""""######="""""""""""""""""""
""""""""""""""""""""=#....#""""""""""""""===""""""""""#....#="""""""""""""""""""
""""""""""""""""""""=#....+""""""""""""""===""""""""""#....#="""""""""""""""""""
""""""""""""""""""""=+....#""""""""""""""===""""""""""##+###="""""""""""""""""""
""""""""""""""""""""=######""""""""""""""===""""""""""#....+="""""""""""""""""""
"######""""""""#####=""""""""""""""""""""===##+####"""#....#="""""""""""""""""""
"#....########"#...#="""""""""""""#####""===#.....#"""#....#="""""""""""""""""""
"#....#..#...#"#...#=#######""""""#...#""===#..#..#"""######=#####""""""""#####"
"#....#..#...#"#...#=#.....#""""""#...#""===#..#..#"""""""""=#...#""""""""#...#"
"#....#......#"#...#=#.....#""""""###+#""===####+##"""""""""=#...#""""""""#...#"
"###+##+######"##+##=###+###"""""""""""""===""""""""""""""""=#+###""""""""##+##"
================================================================================
================================================================================
================================================================================
"####+##+#####"=#######""""""###+#"""===###+#"##+###"""""""==""""""###+##"#+###"
"#..#..#..#..#"=#..+..#""""""#...#"""===#...#"#....#"""""""==""""""#....#"#...#"
"#..+..#..+..#"=#..#..#""""""#...#"""===#...#"#....#"""""""==""""""#....#"#...#"
"#..#..#..#..#"=+..#..+""""""#.###"""===#####"#....#"""""""==""""""#....#"#...#"
"#######..#..#"=#######""""""#...#"""===""""""#....#"""""""==""""""######"#...#"
"""""""#+#####"="""""""""""""#...#"""===""""""######"""""""=="""""""""""""#####"
"""""""""""""""="""""""""""""#####"""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->

a village:

<!-- map: place-buildings-village -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  plantTrees,
  layRoads,
  placeBuildings,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layRoads({ branches: { min: 2, max: 2 } }),
    placeBuildings({ joined: 0 }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T"""""""""""""=======T"""""T"T""""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""####+#======="""""""T""######T"""""T""""""T"""""""""T"""T"T""""""T""
T"""""""""""#....#"======="""""""""#....#""#####T"""""""""""""T""""""T""""""""T"
""""""""""""#....#""========"""T"""#....#T"#...#""T"T""""""""""T"""T""""""""TTT"
""""""""""""##.###""""========"""""####+#""#...#"""T"""""""""""""""""""T"""T""T"
""""""""""""#....#"""""============""""""""#...#TT"""T"TT""""""""""""""""T""""""
""""""""""""#....#""##+##==================#+###""""""T""""""""""""T""""T""T"T"T
""""""""""""######""#...#""=================="""""""""T"""#######"""""""""""""T"
""""""T""""""""T"T""#...#"T#+###==============="""""##+##"#.....#""""""""T"""T""
"""""""""T"""""""T""#...#""#...#""T"""""========""""#...#T#.....#""######""""T"T
"""""""""""T##+##"""#####""#...#""T"""""""======="""#...#"#.....#""#....#TT"""""
""""""T"""""#...#""""T"""""###+#""""""""""""=======T#...#"#.....#""#....#""""T"T
""TT""""""""#...#"######"""""""T"""""""T"""""=======##+##"###+###""#....#"T"""T"
"#####""""""#...#"#....#""""""""""T"""""""""""===================""#....#"""T"""
"#...#"""""T#...#"#....#"""###+#""""""""TT"""TT"===================#+####""T"T""
"#...#""T"""#+###"#+####"""#...#""""""""TT"""TT""====================T""""""T"""
"#+###TT""""=========""""""#...#"""====="T"T"""""""T""T"""==========="T"""""""""
"#...#""""===####+##==="""T##+##====T""====TT""""T""T"""===##+##======""""""""""
"#...#""===""#..#..#""===="""===="#+###T"===="""T""""""==""#...#""====="""###+#"
"#+###==="TTT#..#..#"""""=====T"""#...#""=""===T"""T"==="T"#...#""=====""T#...#"
=======#+###T#..+..#"""""##+#####"#...#""=""T"========"""""#...#"""======"#...#"
T""""""#...#"#+#####"""""#...#..#"#...#T"="""T""""T"TT"""""#...#""""======#...#"
"""""""#...#"T""""""""TT"#......#"#...#""="""""T""""T"""T""#+###""""======##+##"
"""""""#####"""""T""T""""########"#####"==""T""""T""""""""""""""""""""======="T"
""""T"""""""T""TT""""T"""""""""""""""""=="T""""""T"""""""""""""""""""""========"
```

<!-- /map -->

and a town with a church from a template:

<!-- map: place-buildings-templates -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  layStreets,
  placeBuildings,
} from 'angstloch';

const { Unused: _, Floor: F, Wall: W, Door: D, OptionalExit: O } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    placeBuildings({
      templates: [
        {
          name: 'church',
          rotate: [0, 90, 180, 270],
          cells: [
            [_, W, W, W, W, W, _],
            [W, W, F, F, F, W, W],
            [W, F, F, F, F, F, W],
            [O, F, F, F, F, F, W],
            [W, F, F, F, F, F, W],
            [W, W, W, D, W, W, W],
          ],
        },
      ],
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""=""""""""""""""""""""===""""""""""""""""="""""""""""""""""""
""""""""""""""""""""=####""""""""""""""""===####""""""""""""="""""""""""""""""""
""""""""""""""""""""=+..#""""""""""""""""===#..#""""""""""""="""""""""""""""""""
""""""""""""""""""""=#..#""""""""""""""""===+..#""""""""""""="""""""""""""""""""
""""""""""""""""""""=#..#""""""""""""""""===#..+""""""""""""="""""""""""""""""""
""""""""""""""#+####=#..#""""""""""""""""===####""""""""""""=#######"""""######"
"####+##""""""#....#=####""""""####+##"""==="""""""######"""=#..#..#"""""#....#"
"#..#..#####+##....#=""""""""""#.....#"""===########....#"""=#..#..##+####....#"
"#.....#..#...####.#=#+#########..#..#"""===#......#....#"""=##.##.#..#..###+##"
"#..#..#......#....#=#.....#...#..#..#"""===#...#..#....#"""=#..+..#..+..#....#"
"####+##..#...#....#=#.....#...#..#..#"""===#...#..#....#"""=#..#..#..#..#....#"
"""""""##+#######+##=###+###+###+#####"""===#####+###+###"""=#####+#####+###+##"
================================================================================
================================================================================
================================================================================
""""""##+##""""="""""###+###+##+#####===#+#######+##"""""""=="""###+###"##+####"
"##+###...#""""=##+###...#...#......#===#...#......#+####""=="""#.....#"#..#..#"
"#....#...#""""=#....#...#...#..#...#===#...#...#..#....#""=="""#.....#"#..+..#"
"#....#...#""""=#....#...#...#..#...#===#...#...#..#....#""=="""#.....#"#..#..#"
"#....#...#""""=##+###...#####..#...#===############.####""=="""##...##"#######"
"##########""""=#....#####"""########==="""""""""""#....#""==""""#####""""""""""
"""""""""""""""=#....#"""""""""""""""==="""""""""""#....#""=="""""""""""""""""""
"""""""""""""""=######"""""""""""""""==="""""""""""######""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
"""""""""""""""="""""""""""""""""""""==="""""""""""""""""""=="""""""""""""""""""
```

<!-- /map -->

and a square with a town hall facing it and a pavilion in it:

<!-- map: place-buildings-square -->

```ts
import {
  emptyMap,
  pipeline,
  TemplateCell,
  Tile,
  placeSquares,
  layStreets,
  placeBuildings,
} from 'angstloch';

const { Floor: F, Wall: W, Exit: E, Door: D } = TemplateCell;

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    placeSquares(),
    layStreets(),
    placeBuildings({
      templates: [
        {
          name: 'town hall',
          placement: 'square',
          rotate: [0, 90, 180, 270],
          cells: [
            [W, W, W, W, W, W, W],
            [W, F, F, F, F, F, W],
            [W, F, F, F, F, F, W],
            [W, W, W, D, W, W, W],
          ],
        },
        {
          name: 'pavilion',
          placement: 'inSquare',
          cells: [
            [W, E, W],
            [E, F, E],
            [W, E, W],
          ],
        },
      ],
    }),
  ],
  { random: mulberry32(1) },
);
```

```text
"""""""""""""=""""""""""""===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""#####"=####"""#####===""""""""""""""""""""""=="""""""""""="""""""""""""""
"""""""#...#"=#..#"""#...#===######""""""""""""""""=="""""""""""="""""""""""""""
"""""""#...#"=#..#"""#...#===#....#""""""""""######=="""""""""""="""""""""""""""
"""""""#...#"=#..#"""#...+===#....#""""""""""#....#==######+#"""=""""########"""
"""""""#...+"=+..#"""#...#===###+#######"#####....#==#..#...#"""=##+##..#...#"""
"""""""######=####"""#...#===#....#....#"#...#....#==#......#"""=#...#..+...#"""
"""""""#....+=#..#"""#####===#....#....#"#...####+#==##+#####"""=#...#..#...#"""
"""""""#....#=#..#""""""""===###+####+##"##+##"""""=="""""""""""=###+######+#"""
"""""""#....#=+..#""#####"======================================================
"#####"######=####""#...+"======================================================
"#...#"""""""=""""""#...#"======================================================
"#...#"""""""=""""""#...#"=====#+#======""""##+########+#""="""""""""""""###+##"
"#...#"""""""=""""""#...#"=====+.+======###+#....#...#..#""=####+###+###"#....#"
"##+##"""""""=""""""#####"=====#+#======#...#....#...+..#""=#..#...#...#"#....#"
========================================#...####+########""=#..+...#...#"#....#"
========================================#+###....#"""""""""=#..#...#+###"####+#"
========================================""""#....#"""""####=#..#...#...#""""""""
"""""#####+#####+#=#####+#"###+###"""===""""####+#"""""#..#=########...#""""""""
"###+#..#..#.....#=#..+..#"#.....#"""==="""""""""""""""#..+="""""""#####""""""""
"#...#..#..#..#..#=#..#..#"#.....#"""==="""""""""""""""#..#=""""""""""""""""""""
"#...#..#..#######=#######"#######"""==="""""""""""""""####=""""""""""""""""""""
"#...#..+..#""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
"###########""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
""""""""""""""""""=""""""""""""""""""==="""""""""""""""""""=""""""""""""""""""""
```

<!-- /map -->

and such a town with a hedge round every empty lot, a gate in each side:

<!-- map: place-buildings-lots -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  placeBuildings,
  layTownWall,
  openExits,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets(),
    placeBuildings({ fill: 0.6 }),
    layTownWall({
      area: { plots: ['lot'] },
      inset: 0,
      gateWidth: { min: 1, max: 1 },
      tile: Tile.Tree,
    }),
    openExits({ at: 'gates', count: { min: 99, max: 99 } }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""="""""""TT=TT""""""""===""""""""""""""""="""""TTT=TTT"""""""
""""""""""""""""""""=######"T"""TTTT=TTTT===""""""""""######=TT=TTT"""""T"""""""
""""""""""""""""""""=#....#"T"""TT""""""T===""""""""""#....#=T"""TT"""""T"""""""
""""""""""""""""""""=#....+"T"""T=""""""====""""""""""#....#=="""=T"""""T"""""""
""""""""""""""""""""=+....#"T"""TT""""""T===""""""""""##+###=T"""TT"""""="""""""
""""""""""""""""""""=######"T"""=TTT=TTTT===""""""""""#....+=T"""T="""""T"""""""
"######""""""""#####="""""""="""T""""""""===##+####"""#....#=TT=TTT"""""T"""""""
"#....########"#...#="""""""T"""T"#####""===#.....#"""#....#="""""T"""""T"""""""
"#....#..#...#"#...#=#######T"""T"#...#""===#..#..#"""######=#####T"""""T"#####"
"#....#..#...#"#...#=#.....#T"""T"#...#""===#..#..#"""""""""=#...#T"""""T"#...#"
"#....#......#"#...#=#.....#T"""T"###+#""===####+##"""""""""=#...#T"""""T"#...#"
"###+##+######"##+##=###+###TT=TT""""""""===""""""""""""""""=#+###TTT=TTT"##+##"
================================================================================
================================================================================
================================================================================
"####+##+#####"=#######TT=TT"###+#"""===###+#"##+###TTT=TTT==TT=TT"###+##"#+###"
"#..#..#..#..#"=#..+..#T"""T"#...#"""===#...#"#....#T"""""T==T"""T"#....#"#...#"
"#..+..#..+..#"=#..#..#T"""T"#...#"""===#...#"#....#T"""""T==T"""T"#....#"#...#"
"#..#..#..#..#"=+..#..+T"""T"#.###"""===#####"#....#="""""T==T"""T"#....#"#...#"
"#######..#..#"=#######T"""T"#...#"""===""""""#....#T"""""T==T"""="######"#...#"
"""""""#+#####"=TTT=TTT="""="#...#"""===""""""######T"""""===="""T""""""""#####"
"""""""""""""""=T"""""TT"""T"#####"""===""""""""""""T"""""T==T"""T""""""""""""""
"""""""""""""""=T"""""TT"""T"""""""""===""""""""""""T"""""T==T"""T""""""""""""""
"""""""""""""""=TTT=TTTT"""T"""""""""===""""""""""""T"""""T==T"""T""""""""""""""
"""""""""""""""="""""""TT=TT"""""""""===""""""""""""TTT=TTT==TT=TT""""""""""""""
```

<!-- /map -->

and a farmyard in one of the hedged fields:

<!-- map: place-buildings-yard -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  layStreets,
  layHedges,
  placeSquares,
  placeBuildings,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    layStreets({
      openSides: ['top', 'bottom'],
      blockDepth: { min: 14, max: 28 },
      blockLength: 40,
    }),
    layHedges({ around: 1, split: 0 }),
    placeSquares({
      width: { min: 8, max: 10 },
      height: { min: 5, max: 6 },
      area: { plots: ['garden'] },
      count: { min: 1, max: 1 },
    }),
    placeBuildings({ hedged: 0 }),
  ],
  { random: mulberry32(1) },
);
```

```text
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""""""""#######""""""""""""
"""""""""""""""""""""""""""""""""""""""""""""===T""""""""""""#..#..#""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#######..#..#""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T==="""""""#..#..#+##.##""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#.....#.....#""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#..#..#..#..#""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#..#..#+#####""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"####"#+#####""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#..+"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#.##"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"#..#"========"""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"####"####+#+###"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....#...#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....#...#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""####+#...#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....###+#"""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""#....#"""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T""""""######"""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
""""""""""""""""""""""""""""""""""""""""""""T===T"""""""""""""""""""""""""""""""
```

<!-- /map -->
