# Orchard and vineyard

Design in progress, not started. Items marked (decided) are settled; the rest is proposed. Delete this file once the feature is done and documented in `docs/`.

## Scope

- **Two steps** (decided): `plantOrchard`, spaced trees on a straight grid, and `plantVineyard`, solid rows of vines at any angle, straight or slightly curved.
- **Not one step with an angle.** Spaced trees on angled rows lose their direction: at 45 degrees with a gap of 1, the rows read equally well at right angles to the way they were laid. So angled rows are solid, and spaced trees keep to a straight grid.
- **A preset comes after the steps** (decided), with a design talk of its own: lanes, hedges and a farmhouse, or as part of the farmland.
- **Plots come first** (decided in `designs/plots.md`). Both steps take `area` and `count` like any other, so they get `plots` through `AreaSpec` and need no code of their own to find blocks, lots and gardens.

## Common to both

- They plant on free ground only (`isFree`). What is in the way leaves a hole and shifts nothing.
- They keep clear of doors, gates and hedge openings (`createOpeningCheck`), as `placeGraves` does.
- What is drawn, such as the angle, is drawn for each field, that is each copy of the `area` (decided).

## `plantOrchard`

- Rows run horizontally or vertically, along the longer side of the field.
- `gap`: tiles between two trees of a row, 1 or more.
- `passage`: tiles between two rows, 1 or more.
- `fill`: the chance that a place holds a tree.
- `irregularity`: the chance that a tree stands a tile off its place, along its row only (decided), so a passage is never blocked. This is also the easier way, since `fillGraveRow` does it already.
- `tile`: `Tile.Tree` by default.
- The grid is that of `placeGraves` (`findBlockRows`, `fillGraveRow`), without pairs, family plots and empty ends. The shared part moves out of `graveyard/` to where both may import it.

## `plantVineyard`

- `angle`: the direction of the rows in degrees, or `'random'`, any angle, drawn for each field (decided: random by default).
- `bend`: how far the rows may turn away from that angle, in degrees either way, a `Range` drawn for each field (decided: a setting, kept small). 0 is straight. Proposed: at most 30, and `{ min: 0, max: 8 }` by default, to be tuned on the playground.
- `passage`: the width of the path between two rows, 1 or more (see Spacing).
- `movement`: how the game's creatures move, `'chebyshev'` (decided as the default) or `'manhattan'` (see Closing the rows).
- `fill`: the chance that a plant is there; a missing one is a gap to slip through.
- `headland`: tiles kept clear round the edge of the field, 1 or more, so that solid rows never cut it into sealed strips.
- Cross paths: breaks through all the rows at intervals, so that nobody has to walk a whole row to change lanes. Option name and shape to be settled in task 4.
- `tile`: the new `Tile.Vine` by default (decided). It takes the next free number when it is built.

### The rows

One line is drawn, `y = round(f(x))`, and every other row is a copy of it shifted by a fixed number of tiles, the pitch. So rows never converge or touch, whether `f` is straight or curved. The slope of `f` never passes 45 degrees; a steeper field swaps x and y. A curve therefore stays within 45 degrees of its axis over the whole field: where `bend` would take it further, it is held at 45, so a field close to 45 degrees curves mostly one way.

The curve is one slow wave over the field, not a wobble from tile to tile, and all the rows share it.

### Closing the rows

A row that steps sideways touches itself only at a corner there, and a creature that moves diagonally slips through.

- With 4-way movement (Manhattan) such a corner is already shut, and the row stays one tile thick.
- With 8-way movement (Chebyshev) the row gets one more tile at each step, which closes the corner (decided).

### Spacing

A path must never run through corners only, or the vines on both sides of it read as rows across the path. So the pitch is the smallest that leaves `passage` tiles shared by the path in every two neighboring columns:

| Rows                                                               | Pitch         |
| ------------------------------------------------------------------ | ------------- |
| Straight along the grid                                            | `passage` + 1 |
| Stepping, corners open                                             | `passage` + 2 |
| Stepping, corners closed, never in two columns running             | `passage` + 2 |
| Stepping, corners closed, in two columns running (over 26 degrees) | `passage` + 3 |

The steepest stretch of a curved row decides the pitch of its field.

Measured with a prototype on straight rows at 0, 10, 20, 26, 30, 40 and 45 degrees, with a pitch of 2 to 5. Curved rows with closed corners are not measured yet. At 45 degrees with a passage of 1, closed (pitch 4):

```text
V""VV""VV""VV""V
VV""VV""VV""VV""
"VV""VV""VV""VV"
""VV""VV""VV""VV
```

## Open questions

None left before task 1. The shape of the cross paths is settled in task 4, and the limit and default of `bend` in task 5.

## Tasks

After the plots. Each task includes the playground, the docs with an example map, and the changelog.

1. `plantOrchard`, with the grid shared with `placeGraves`. The graveyard maps must not change.
2. `Tile.Vine` and `plantVineyard` with straight rows: `angle`, `passage`, `headland`, `fill`.
3. `movement`: closed corners and their spacing.
4. Cross paths.
5. `bend`.
6. A design talk about the preset.
