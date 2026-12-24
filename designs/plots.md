# Plots

Design in progress, not started. Items marked (decided) are settled; the user left the technical choices to Claude, and asked for a critical look at whether the idea is worth it (see Is it worth it). Delete this file once the feature is done and documented in `docs/`.

## Scope

- **Steps mark pieces of ground as plots, and later steps can be told to work only in open plots** (decided). For example: `layStreets`, then `placeBuildings` with a `fill` below 1, then `plantTrees` only on the plots left empty.
- **Towns first** (decided). Other generators may mark free ground the same way later, if they show a need.
- Covers "Areas for the forest steps" in `ROADMAP.md` for `plantTrees`, which needs an `area` first.

## The extra

`plots`, a list of `Plot`, appended to by every step that marks some:

- `kind`: what made it, such as `'block'`, `'lot'` or `'garden'`, for a later step to choose by.
- `area`: its rectangle. Rectangles only: every step with an `area` already builds in a box, so it can use a plot as it is.
- `usedBy`: the name of the step that filled it, if any.

## Which plots are open

A plot is open when both hold:

- every tile of it is free (`isFree`), read from the map when the step runs, so a road or a building laid since counts;
- no step has claimed it, nor a plot that overlaps it. This is needed because trees of `plantTrees` are ground cover and so still count as free: without a claim, an orchard would be planted over a wood.

## Who marks plots

| Step             | Kind       | What                                                     |
| ---------------- | ---------- | -------------------------------------------------------- |
| `layStreets`     | `'block'`  | Each of its `blocks`.                                    |
| `placeBuildings` | `'lot'`    | Each plot that `fill` left empty (see Lots).             |
| `layHedges`      | `'garden'` | Each of the `sections` of a block with a hedge round it. |

Clearings of a forest are ragged, not rectangles, so they wait.

## Who uses them

A `plots` field in `AreaSpec`, beside `width`, `x` and `gravity`, so that every step that takes an `area` gets it at once:

    plantTrees({ area: { plots: ['lot'] } })

- It names the kinds to use, and only open ones are used. The step runs once in each, and claims it.
- `count` says how many plots to use, picked at random; without it, all of them.
- With no open plot of that kind the step does nothing, rather than failing the map.

## Lots

An empty lot is the footprint of the building left out, grown away from the street over the free ground behind it, a row at a time while the whole row is free (decided). It is measured once every building stands, so it never reaches into a house, and lots do not overlap. That gives an orchard or a garden more room than a house's 5 to 8 by 4 to 7 tiles.

## Is it worth it

- **In towns, yes.** An `area` goes on a random free spot, which may be a back yard or the ground outside the wall. Nothing tells a later step which plots along the streets were left empty.
- **In dungeons, hardly.** `area` does most of it already. Over 40 maps of 80 by 50 from `placePartitionedRooms` at its defaults, every one had a free rectangle of at least 150 tiles, and `digNoiseCave` in an `area` of 12 by 10, then `digCorridors`, worked at the first attempt on 36; 16 by 12 on 19, and 22 by 14 on 9. `pipeline` makes 3 attempts.
- What plots would add in a dungeon is an area sized to the gap. The user's idea, a binary space partition where some parts get no room and become plots, fits `placePartitionedRooms`, which gives every part a room today: a chance to leave parts empty, marked as plots. It waits until a dungeon needs it. The user's argument for it: an `area` is decided by hand, while known empty plots would be passed on by the pipeline itself.
- A step that only divides a map into plots is dropped: the windows of `area` do that.
- **Versions**: all of it is optional additions, so a minor version is enough.

## When

Next, before the orchard, which is its first real user (decided).

## Open questions

- Whether `plots` takes a list of kinds only, or also `'any'`. Proposed: kinds only, until something needs more.

## Tasks

1. The `Plot` type, the claims and `AreaSpec.plots`, with `layStreets` marking its blocks.
2. `placeBuildings` marks its empty lots, and `layHedges` its gardens.
3. An `area` for `plantTrees`: trees on empty lots and in parks.
