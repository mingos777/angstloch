# Graveyard

Design ready to build, not started. Items marked (decided) were settled in the design talk; option names and defaults are a starting point, to be tuned on the playground. Delete this file once the feature is done and documented in `docs/`.

## Scope

- **Paths from the gates, inside the walls** (decided): the wall comes first, then `layStreets` lays the paths from its gates and keeps them inside the wall (`throughGates: false`).
- **Everything stands along the paths** (decided): special buildings (such as a chapel), tombs and graves go along the paths, and the graves reach some way back from them, leaving room for new graves (decided).
- **Two new steps**: `placeTombs`, small buildings with a door that faces a path (see Tombs), and `placeGraves`, single grave tiles in rows that follow the paths (see Graves).
- **Existing steps for the rest**: the wall from `layTownWall`, which gets a `tile` option (decided), the paths from `layStreets` (decided), and the gates opened by `openExits`.
- **A preset, `generateGraveyard`**, that puts these steps together.
- **Out of scope for now**: winding paths for a garden cemetery, fixed straight rows of graves that ignore the paths (decided: rows follow the paths only), a crypt entrance that leads down to `digCatacombs`, and decay.
- Covers Graveyard in `ROADMAP.md`.

## The map

A sketch, with `:` for path, `+` for grave and `.` for grass. The rows of graves follow the distance from the path: two rows back to back, then a passage, then two more rows. Graves stand alone or in short runs that touch, and the gaps in a run let walkers cross from one passage to the next.

```
###########:###########
#..........:..........#
#+.++..+.++:+..++.+..+#
#..+..++..+:++..+.++..#
#+..+.+..++:.+.++..+.+#
#+.++..+..+:+...+.++.+#
#...+.++.+.:++..+..+..#
#+.+...+.++:.+.++.+..+#
#..........:..........#
#######################
```

## Tile

- **New tile `Grave`** (decided): the next free number when it is built (13, or 14 if the shore's `Sand` comes first).
- **Glyph**: a White `+` (decided), told from the Yellow `+` of a `Door` by its color.
- **Walkable or not is the game's call.** The user's game lets you walk over graves and dig them for loot.

## Tombs

A tomb is a small building that holds burials, such as a mausoleum or a family crypt. It always has an inside and a door (decided), and it always stands beside a path (decided). It does not need a template: a rectangle with a door is easy to make procedurally, and a template only pays off for a special building.

```
#..........:...........
#.+.++.#####:.++.+.++..
#..+...#+.+#:..+..++.+.
#.+.+..#...+:.++..+....
#......#+.+#:.+.++..+..
#.++.+.#####:..+...++.+
```

In the sketch, the `+` in the right wall of the tomb is its `Door`, and the four `+` inside are graves.

### How it works

- **The shape**: a rectangle of `Wall` with a `Floor` inside, sized from `width` and `depth`, 3 by 3 at least so there is an inside. Its door is in the middle of the side that faces the path, and the tile in front of the door is kept clear.
- **Burials inside**: graves along the inner walls, by a `burials` chance.
- **Templates** are optional (decided), placed first along the paths as `placeBuildings` places its templates along streets (`placement: 'street'`, with a `setback`): a chapel, or a family vault with a stair cell that the game fills in itself. `placeGraves` takes them too (decided), so a chapel needs no tombs and no step of the town. Both steps place them with the same code (see Templates along the paths). A templated room is of kind `'room'` with its `template` and `templateName` (decided); only the tombs `placeTombs` builds itself are of kind `'tomb'`.
- **Order**: after the paths and before `placeGraves`, so that the graves flow round the tombs and the graves' `clearance` keeps the doors clear.
- **Reserving**: each one is a `Room` of a new kind `'tomb'` (decided), with its shape in `roomShapes` and its door in `roomExits`. That gives a game what it needs to put stairs down to a catacomb level of its own, since multi-level maps are left to the game.

### Options (a starting point)

| Option      | Default              | Meaning                                                          |
| ----------- | -------------------- | ---------------------------------------------------------------- |
| `count`     | `{ min: 1, max: 4 }` | How many tombs to build, not counting the templates; 0 for none. |
| `width`     | `{ min: 3, max: 6 }` | The outer width, walls included, 3 or more.                      |
| `depth`     | `{ min: 3, max: 5 }` | The outer depth, walls included, 3 or more.                      |
| `burials`   | `0.7`                | The chance that each spot along an inner wall holds a grave.     |
| `setback`   | `{ min: 0, max: 2 }` | How far a tomb stands back from its path.                        |
| `templates` | none                 | Room templates (a chapel, a family vault), placed first.         |
| `area`      | the whole map        | The part of the map to build in.                                 |

### The name (decided)

The step is `placeTombs`, with the preset key `tombs` and the room kind `'tomb'`. The catacombs' internal `placeCrypts` (`src/catacombs/place-crypts.ts`) keeps its name, and `placeMausoleums` was dropped, since the word is too narrow. A grave is a kind of tomb too, so the docs must say plainly how the two steps differ: a grave is a single marker tile on open ground, and a tomb is a building, with walls and a door, that may hold graves inside.

## Graves

### How `placeGraves` works

1. Find the ground the rows start from: the path tiles (`Road`) in the area.
2. Measure how far each tile is from the paths, by a walk over every tile that is not reserved, so trees and hedges do not bend the rows; walls, tombs and templates do. Tiles at the same distance make a row, so the rows run alongside the paths and bend where the paths bend. Graves only go on free ground, so a tree or a hedge leaves a hole in its row.
3. Cut the distances into banks of graves and passages: with a bank of 2 and a passage of 1, distances 1 and 2 are graves, 3 is a passage, 4 and 5 are graves, and so on. Every grave then touches a path or a passage.
4. Stop after `banks` banks, drawn for each side of each path, so some paths have deep fields of graves and others a single row, and the land further back is left as grass, room for new graves (decided: the graves do not fill all the land by default).
5. Along each row of graves, put runs of touching graves (family plots) with gaps between them, and leave some spots empty at random.
6. Plant trees by `trees` on spots where a grave could stand and does not: a spot left empty by `fill`, or a spot in the land beyond the banks, where the pattern of rows, runs and gaps goes on unseen. Never on a passage or a gap, so a tree never blocks the way to a grave (decided: trees between graves and on empty plots are wanted, as long as they block no access).
7. Keep a margin clear next to walls and buildings, so no grave blocks a door or a gate.

- **No pass that keeps the ground in one piece** (decided). The passages and gaps are there for looks; the docs say that every tile is not promised to be reachable for a game that makes graves block.

### Options (a starting point, to be tuned on the playground)

| Option      | Default              | Meaning                                                                                     |
| ----------- | -------------------- | ------------------------------------------------------------------------------------------- |
| `bank`      | `{ min: 2, max: 2 }` | How many rows of graves stand back to back between two passages, 1 or 2.                    |
| `banks`     | `{ min: 1, max: 2 }` | How many banks to lay back from each side of each path, drawn for each.                     |
| `passage`   | `1`                  | The width of a passage between two banks.                                                   |
| `plot`      | `{ min: 1, max: 3 }` | How many graves touch in a run along a row.                                                 |
| `gap`       | `{ min: 1, max: 2 }` | How many empty tiles lie between two runs.                                                  |
| `fill`      | `0.8`                | The chance that each spot really holds a grave. Lower values make an old, gappy churchyard. |
| `clearance` | `1`                  | How many tiles to keep clear next to walls, buildings and gates.                            |
| `templates` | none                 | Room templates (a chapel, say), placed along the paths before the graves.                   |
| `trees`     | `0.1`                | The chance that a spot where a grave could stand, and none does, holds a tree.              |
| `treeTile`  | `Tile.Tree`          | The tile of those trees.                                                                    |
| `tile`      | `Tile.Grave`         | The tile to place.                                                                          |
| `area`      | the whole map        | The part of the map to fill.                                                                |
| `count`     | `{ min: 1, max: 1 }` | How many areas to fill.                                                                     |

- **Adds** `graves`, a flat list of grave positions (decided), appended to those of the steps before it, the graves inside tombs included.

## `layTownWall` gets a `tile` (decided)

A `tile` option, `Tile.Wall` by default, as `plantTrees` takes one: a fence of the game's own, or a hedge of `Tree`. Towns are not released yet, so it joins the town's Added entry in the changelog.

## Templates along the paths

`placeTombs` and `placeGraves` both take `templates` (decided), so whichever steps a graveyard uses, it can have a chapel. `placeBuildings` is not needed for it and is left unchanged (the `houses` option was dropped).

- **Where**: along the paths, the entrance (an `Exit` or `Door` that leads outside) facing a path, with the template's `setback` tiles of ground between, as `placeBuildings` places its templates with `placement: 'street'`. Both steps share that code, built on the town's `layTemplateBuildings` (`src/town/lay-template-buildings.ts`) where it fits.
- **When**: first in their step, before the tombs or the graves, which then go round them.
- **No spot**: a `TemplatePlacementError`, which `pipeline` answers with a new map, and a `permanent` one for a template that can never fit.
- **The preset brings no chapel** (decided): a chapel is a template, so the caller gives one.

## Decorations

Polish graveyards have old trees among the graves, avenues of trees along the main paths, and sections (blocks between paths) closed in by a hedge.

- **Trees among the graves** and on empty plots: by `placeGraves` itself (see Graves), not by `plantTrees`, which knows nothing of the passages and could block them.
- **Two new steps, `layAvenues` and `layHedges`** (decided), separate from the graveyard steps, run after the paths and before the tombs (decided), so that the tombs and graves go round them. Neither is tied to graveyards (see In towns).

### `layAvenues`

Rows of trees along the roads, on one or both sides, a tree every few tiles. `lay`, since it lays a linear feature. Options might be:

- `spacing`: a `Range`, the tiles between two trees. 0 gives an unbroken row, which with a hedge tile is a hedge along a path, so `layAvenues` covers that case too.
- `sides`: `'one'` or `'both'`.
- `roads`: `'main'` or `'all'`: only the main streets of `layStreets`, or the lanes too.
- `chance`: that a road gets an avenue at all.
- `on`: `'verge'`, on free ground beside the road (a graveyard), or `'road'`, on the outer tiles of a road wide enough to keep a way between them (a boulevard in a town, which leaves the frontage free for `placeBuildings`).
- `setback`: with `'verge'`, the tiles between the road and the trees, 0 by default.
- `tile`: `Tile.Tree` by default.

It reads the `streets` extra for which roads are main; on a map with no `streets` (a forest road), every `Road` tile counts as a lane.

### `layHedges`

Hedges round and across the `blocks` of `layStreets` (decided: configurable). Options might be:

- `around`: the chance that a block gets a hedge round it, on its edge along the streets, with openings where it faces a street.
- `openings`: a `Range`, how many openings a hedged block gets, at least one on a side that faces a street.
- `openingWidth`: a `Range`.
- `split`: the chance that a block is cut across by a hedge, with an opening, into two sections. A hedge across a block may be wanted without one round it.
- `tile`: `Tile.Tree` by default, or the game's own hedge tile.

A hedge along a single path is `layAvenues` with a `spacing` of 0 (see above). The graves fill a hedged section with their rows still measured from the paths outside it (see Graves).

### In towns

The user finds towns boring, so both steps are meant for `generateTown` too.

- **Boulevards**: `layAvenues` with `on: 'road'` and `roads: 'main'`, after `layStreets` and before `placeBuildings`, plants trees down the edges of the wide main streets. A tree on a road tile never blocks a door, since `placeBuildings` puts its doors on the frontage.
- **Gardens and parks**: `layHedges` before `placeBuildings` hedges a block in; with the hedge between it and the street, the block has no frontage, so `placeBuildings` leaves it alone, and it becomes a park or a garden, which `plantTrees` in its area can fill.
- **Trees round a square**: `layAvenues` along the edges of the market square of `placeSquares` would need the square's edges as roads. Out of scope for now.
- **`generateTown` gets `avenues` and `hedges` keys** in this feature (decided), off by default, so the plain town stays plain. Towns are not released yet (they came after `v1.0.0`), so the keys can change freely until the next release.
- **A playground preset shows them off** (decided): "Town with trees" on the steps page, a town with boulevards, hedged gardens and parks, with an example map in the town docs, as the riparian forest is. No exported preset of its own.

### Out of scope

Benches, taps, lamps and a central cross where the main paths meet are things a game places itself, or templates; a monument at a crossing may become a step later.

## The preset `generateGraveyard`

The steps, in order:

1. `layTownWall`, under the key `wall`: the outer wall, with fewer and narrower gates than a town has.
2. `layStreets`, under the key `paths`: narrow main paths and lanes from the gates, `throughGates: false`, and a low `irregularity`, which gives an axial cross or a grid.
3. `layAvenues`, under the key `avenues`, along the main paths, on by default to show it off (decided).
4. `layHedges`, under the key `hedges`, round some of the sections, on by default (decided).
5. `placeTombs`, under the key `tombs`: its templates first, then the tombs.
6. `placeGraves`, under the key `graves`, with its trees.
7. `openExits`, under the key `gates`.

Each key keeps its step's own defaults, apart from the preset's own defaults (no config inheritance).

## Layout

- A new directory, `src/graveyard/`, with `placeTombs`, `placeGraves`, the code they share for templates along the paths, and the preset. It uses `core/`, `pipeline/` and `rooms/`, plus `town/` and `planting/` for the preset's steps.
- **A new directory, `src/planting/`** (decided), for `layAvenues` and `layHedges`, after `wetlands/` and before the families, so that `town/` and `graveyard/` may both use it. It uses `core/`, `pipeline/` and `rooms/`. It reads the `streets` and `blocks` extras by their keys and does not import `town/`, so `Street` (`src/town/street.ts`) moves to `rooms/`, beside the town's groups (decided).

## Open questions

None left.

## Tasks

Each task extends the playground, documents what it adds in `docs/` and adds its entries to `CHANGELOG.md` (under 1.1.0's `Unreleased`, Added only for what is new since `v1.0.0`).

1. **Groundwork**: move `Street` from `src/town/` to `rooms/`; give `layTownWall` a `tile` option. Playground: the tile field on the wall step.
2. **`layAvenues`** in the new `src/planting/`: rows of trees along roads, `on: 'verge'` and `'road'`, main streets or all. Docs page, example map, a playground step.
3. **`layHedges`** in `src/planting/`: hedges round and across the blocks of `layStreets`, with openings. Docs page, example map, a playground step.
4. **The town**: `avenues` and `hedges` keys on `generateTown`, off by default; the "Town with trees" playground preset; its example map in the town docs.
5. **`placeGraves`, the rows**: the `Grave` tile and its glyph, rows measured from the paths, banks and passages, `banks`, runs and gaps, `fill`, `clearance`, the `graves` extra. Docs page, example map, a playground step.
6. **`placeGraves`, the trees**: `trees` and `treeTile`, on empty spots and beyond the banks, never on a passage or a gap.
7. **Templates along the paths**: the shared code, and `templates` on `placeGraves`, rooms of kind `'room'`.
8. **`placeTombs`**: tombs of kind `'tomb'` beside the paths, with a door that faces the path and burials inside, and `templates` through the shared code. Docs page (with how a tomb differs from a grave), example map, a playground step.
9. **`generateGraveyard`**: `createGraveyardSteps`, the preset, its playground preset, `docs/generators/graveyard.md`, a line in the README, and the Steps-at-a-glance and table-of-contents entries; the step-naming table and the layout in `CLAUDE.md`; Graveyard out of `ROADMAP.md`.
