# `layStreams`

`layStreams(options?)` is a step that lays a stream or a river across the map: a main stream from one border to the opposite one (or from a spring), with shallow banks, deep water in the middle when it is wide enough, and optional tributaries. It paints over whatever is there, so it does not matter whether it runs before or after `plantTrees`, but only a `plantTrees` that ran before it lets it clear trees. A stream is a road made of water, so most options work like those of a [road](../generators/forest.md#roads) and are described in [Streams and rivers](../generators/forest.md#streams-and-rivers); the same fields are accepted here, apart from the bridges, which belong to the steps that lay them (`bridges` and `bridgeAngle` are not options of this step).

```ts
const { grid, streams } = pipeline(
  emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
  [
    plantTrees(),
    layStreams({
      width: { min: 2, max: 3 },
      tributaries: { min: 1, max: 2 },
      clearance: 1,
      falloff: 3,
    }),
  ],
  { random: mulberry32(42) },
);
```

- **Options.** `angle`, `spring`, `width`, `windiness`, `shoreWidth`, `tributaries`, `tributaryWidth`, `tributaryAngle` and `tributaryLength` as in [Streams and rivers](../generators/forest.md#streams-and-rivers) with the same defaults; `estuary`, which widens the stream towards the sea ([see below](#estuaries)); `delta`, which splits it there ([see below](#deltas)); `shallowTile` (default `Tile.ShallowWater`) and `deepTile` (default `Tile.DeepWater`); and the verge kept clear of trees beside the water, `clearance`, `falloff` and `distance` ([see above](../composing.md#verges-and-pruneverge)), which default to 0, 0 and `'chebyshev'`, so trees grow right up to the water. The verge replaces `bankClearance` and `bankFalloff` of the forest. Every option is checked when the step is made.
- **Adds `streams`**: an array of roads, `{ kind, width, points }`, the main stream first, then the distributaries of its [delta](#deltas), if it has one, and then the tributaries. The `points` run with the water: a tributary runs from its source to where it joins. Later steps (roads that cross the stream, footbridges, clearings on the water) work from this list alone. A stream with an [estuary](#estuaries) or a delta also has `widths`, its width at each of its `points`.
- **Water tiles** are stamped over what is there, so they are not prunable, and the trees are cleared beside them by the verge.
- **Order.** It must come after `layShore`, if there is one, and before the steps that lay roads, so that the roads can cross it. With `roads` already in the state it throws a `TypeError` at once, without retrying, since no other map would help.

## The sea

After a [`layShore`](lay-shore.md) the main stream runs into the sea:

- **The mouth.** The stream ends at the waterline: the last of its `points` is the first tile of the sea it meets, and its mouth cuts across the sand. It meets the sea as soon as its water comes near it: where fewer than about 2 tiles of land would be left between them, it bends into the sea there, rather than pass it by and loop round a headland to the same shore. The branches of a [delta](#deltas) do the same. How long the stream gets is up to its `angle`: one with the `angle` of the shore runs straight at the sea, one along the coast ends where it first touches it, and one that never meets the sea runs from border to border as always.
- **Deep water.** The deep water of the stream goes on through the shallows of the sea in a channel, as wide as it is at the mouth. The channel goes on the way the stream runs and curves to meet the deep water of the sea at a right angle, more tightly where there is little room, or straight where no curve fits. The rest of the sea stays as it was laid. The step knows the deep sea by its own `deepTile`, so give `layShore` and `layStreams` the same one; with different ones, or with a stream or a sea that has no deep water, there is no channel.
- **The way it runs.** Water never comes out of the sea: a stream whose `angle` would make it do so is turned round, and runs into the sea the other way. One that meets the sea both ways, across a headland, rises at a spring in between.
- **Springs** rise on land, off the edge of the sea, and a stream without one passes such a point near the middle of the map.
- **Tributaries** keep off the sea: they join a little way up from the mouth and are cut short before the coast.

### Estuaries

With `estuary` the main stream widens towards its mouth, and the deep water in its middle widens with it: over its last tiles it goes evenly from its own width to that of the estuary. `estuary: {}` takes the defaults.

| Estuary option | Default                | Meaning                                                                                                                                                           |
| -------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `length`       | `{ min: 10, max: 20 }` | How many tiles before the mouth the stream starts to widen, a `Range` of whole numbers, 1 or more. A stream shorter than that widens all the way from its source. |
| `width`        | `{ min: 8, max: 12 }`  | Width in tiles at the mouth, a `Range` of whole numbers, 1 or more. A stream that is wider already keeps its own width.                                           |

Only a stream that runs into the sea gets an estuary: without a `layShore` before it, or with an `angle` that misses the sea, the option changes nothing. Tributaries never have one. In `streams` the `width` of the stream is that above the estuary, and `widths` lists the width at each of the `points`. The later steps go by it: roads and footbridges cross an estuary where it is as wide as it is there, and the footbridges that join the land look for a narrow place first.

The map this code makes with seed 1:

<!-- map: lay-streams-estuary -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  plantTrees,
  layShore,
  layStreams,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layShore({ angle: 0 }),
    layStreams({ angle: 20, width: { min: 2, max: 2 }, estuary: {} }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T"""""""""""""""~~"""T"""""T"T""""""""""""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""T"~~~"""""""""""T"""T""""T""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""""""~~~~"""""""""""""""""""""""~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""T"""~~~"""""""""T""""T""""T""~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""""""~~~T"""""""""""""""""~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""T""""""~~~~~""T""""""~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""~~~~~~~~~~~~~~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""""~~~~~~~~~~~~~"""""~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""T"T""""""""T""""T""""T"T"T"~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""T"""""""T""""""""""""""""T""""""""~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""TT"""""""""""""""""""""T"""""""""~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""""""""T""""""""""""""""""""""~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""TT""""""""""""""""T""""""""""T"""""""T""""":~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"T""""""""""""""""""""""""""""""""T"""""""""":::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T"""""""""""""""""""""""""""""""TT"""T:::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"TT""""T"""""""""""""""""""""""T""""T"T"":::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"TT""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""T"T"""""T"""""T""""""""""""""""T"T""T""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""TT"""""""""""T"""""""""""T"""""T"":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T:~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""T""T""""""""""T""""""""T"""T""::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""""T""TT""""T""""""""""""""""""""T"""":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
```

<!-- /map -->

### Deltas

With `delta` the main stream splits near its mouth into branches that fan out to the sea, with land between them. The main stream goes on as one of them, and the others, the distributaries, leave it one after another, to either side in turn. All of them are narrower than the stream, and the narrower the more there are (a stream 1 tile wide splits into branches as wide as itself). `delta: {}` takes the defaults.

| Delta option | Default                | Meaning                                                                                                                                          |
| ------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `branches`   | `{ min: 2, max: 4 }`   | How many mouths the delta has, that of the main stream included, a `Range` of whole numbers, 1 or more; 1 does not split.                        |
| `length`     | `{ min: 15, max: 25 }` | How many tiles before the mouth the stream splits, a `Range` of whole numbers, 1 or more. A delta takes up at most three quarters of the stream. |

- **Fewer branches** are made when they do not fit with land between them: where the coast bends away, where the stream runs along it, on a small map, or below a wide estuary. When none fits, the stream stays whole.
- **With an `estuary` too** the river widens first, then splits: it reaches the width of the estuary where the first branch leaves it, and the widths of the branches are worked out from that.
- **In `streams`** a distributary is a road of `kind` `'branch'`, like a tributary, but it runs the other way: its first point is on the main stream and its last in the sea. The `widths` of the main stream drop where it splits.
- **Without a sea** at its mouth a stream has no delta, as with an estuary. Tributaries never split, and keep off the delta as they keep off the sea.
- **The land between the branches** is joined by [`layFootbridges`](lay-footbridges.md), if the branches are at least 2 tiles wide; islets of fewer than 20 tiles stay islets.

The map this code makes with seed 1:

<!-- map: lay-streams-delta -->

```ts
import {
  emptyMap,
  pipeline,
  Tile,
  plantTrees,
  layShore,
  layStreams,
} from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [
    plantTrees(),
    layShore({ angle: 0 }),
    layStreams({ angle: 20, width: { min: 4, max: 4 }, delta: {} }),
  ],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""~≈≈~""T"""""T"T""""""""""""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""T~≈≈≈~""""""""""T"""T""""T""""::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T""""""""""""""""~≈≈≈≈~""""""""""""""""""""""T::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""T""~≈≈≈~""""""""T""""T""""T""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""~≈≈≈~~"""""""""""""""""""T::::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""T"""""~≈≈≈≈≈~~~~"""""~~~~~~~~~~"::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""""""""""""""~≈≈≈≈≈≈≈≈~~~~~~~~~~~~~~~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""""""~~≈≈≈≈≈≈~~~~~~~"""""T~~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""T"T"""""~~~~~~~~T""""T"T"T"""T":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""T"""""""T""""""""""~~~~""T""""""""""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""TT""""""""""""""""~~~~"T""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""T""""""""""""""T""""""""~~~~~""""""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""TT""""""""""""""""T""""""""""~~~~~~""T"""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"T"""""""""""""""""""""""""""""""~~~~~"""""""::::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""T"T"""""TTT""T"T""""""""""""""""~~~~~TT"""T:::~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T"""""""""""""""""""""""""""~~~~~T"""T:::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"TT""""T"""""""""""""""""""""""T"~~~~~T"":::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""T"T""""""T"T""""T"""""""T"T""~~~~~T""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""T"T"""""T"""""T""""""""""""""""T"~~~~""::~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""T""TTT"""T"""""""""T"""T""""""""""T~~~~"::~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""TT"T"T"""""TT""""""T""""""""T"""""""~~~"":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
T"""""""""""""TT"""""""""""T"""""""""""T""""~~~":~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""""""T""""T""""""""TT"T"T""""""""T"T"""""~~~~:~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
"""""""""""""""""T""T""""""""""T""""""""T"""T~~~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
""""T"""""""T""TT""""T""""""""""""""""""""T"""~~~~~~≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
```

<!-- /map -->

## Example map

The map this code makes with seed 1 (`mulberry32` is defined in the [quick start](../../README.md#quick-start)):

<!-- map: lay-streams -->

```ts
import { emptyMap, pipeline, Tile, plantTrees, layStreams } from 'angstloch';

const result = pipeline(
  emptyMap({ width: 80, height: 25, tile: Tile.Grass }),
  [plantTrees(), layStreams()],
  { random: mulberry32(1) },
);
```

```text
""T""""""""""""""""""""T""~~~T"T""""""""""""""""""""""""""""T"""""T"T"""""T""""T
""""""""""""""""T"""""""""""~"""T"""T""""T"""""T""""""T"""""""""T"""T"T""""""T""
T"""""""""""""""""""""""""""~~~""""""""""""""T""T"""""""""""""T""""""T""""""""T"
"""""""""""""""T""""T"""""""""~~~"""T""""T""""""""T"T""""""""""T"""T""""""""TTT"
"""""""""""""""""""""""T""""""""~~~"""""""""T"T""""T"""""""""""""""""""T"""T""T"
"""""""""""""T"""""""""""""T""""""~~~""""""""T""TT"""T"TT""""""""""""""""T""""""
"""""""""""""""""""""""""""T""""""""~~~~""""""""""""""T""""""""""""T""""T""T"T"T
""""""""""""""""""""""""""""""""T""""""~~~""""""""""""T"""""""""""""""""""""""T"
""""""T""""""""T"T""""""""T""""T""""T"T"T~~~T""""""""""""""""""T"""""""""T"""T""
"""""""""T"""""""T""""""""""""""""T""""""""~"TT""""""""T"T""""""""""""""T""""T"T
"""""""""""TT"""""""""""""""""""""T""""""""~~"TT"""""""""""""""""""""""T"TT"""""
""""""T""""""""""""""T""""""""""""""""""""""~T""T""T"""""""""""""""""""T"""""T"T
""TT""""""""""""""""T""""""""""T"""""""T""""~""""TT"""""""T"""""""""""""""T"""T"
"T""""""""""""""""""""""""""""""""T"""""""""~~""""""T"""""""""""""""""""""""T"""
"""T"T"""""TTT""T"T"""""""""""""""""""""TT"""~T""""""""""""""""""""""""""""T"T""
""""""""T"""""""""""""""""""""""""""""""TT"""~T""T"""""T"T"""""""""""T""""""T"""
""""T"TT""""T"""""""""""""""""""""""T""""T"T"~~""""T""T"""""""""""""""T"""""""""
""""T"""""T"T""""""T"T""""T"""""""T"T""""T"TT"~~"T""T"""T"""""""""""T"""""""""""
""""T"""T"T"""""T"""""T""""""""""""""""T"T""T""~~~~""""""""T""""""""""T"""""T"T"
"""""""T""TTT"""T"""""""""T"""T""""""""""T""T""T""~~~~~~"T"""""""""""""""T""""""
"""""""TT"T"T"""""TT""""""T""""""""T""""""""T""""""T"T"~~~~"""""""""""""""""""""
T"""""""""""""TT"""""""""""T"""""""""""T"""""T""""T"TT""""~~~""""""""""""""T""""
""""""""T""""T""""""""TT"T"T""""""""T"T""""""""T""""T"""T"""~~""""""""""""""""""
"""""""""""""""""T""T""""""""""T""""""""T"""T""""T"""""""""""~""""""""""""""T"T"
""""T"""""""T""TT""""T""""""""""""""""""""T""""""T"""""""""""~~"""""""""""""""""
```

<!-- /map -->
