import { TemplateCell, Tile } from '../src';
import type { RoomTemplate } from '../src';
import { FOREST_TEMPLATES } from '../demo/forest-templates';
import type { DocExample } from './doc-example';

const ruin = FOREST_TEMPLATES.ruin;
const hut = FOREST_TEMPLATES.hut;
const stones = FOREST_TEMPLATES.stones;
if (!stones) {
  throw new Error('The playground has no stone circle template.');
}
if (!hut) {
  throw new Error('The playground has no hut template.');
}
if (!ruin) {
  throw new Error('The playground has no ruin template.');
}

const {
  Unused: _,
  Floor: F,
  Wall: W,
  Exit: E,
  Door: D,
  OptionalExit: O,
} = TemplateCell;

/** A church for a town: an apse, a door in its front, an optional side door. */
const church: RoomTemplate = {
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
};

/** A chapel for a graveyard, a little way back from its path. */
const chapel: RoomTemplate = {
  name: 'chapel',
  rotate: [0, 90, 180, 270],
  setback: { min: 1, max: 1 },
  cells: [
    [_, W, W, W, _],
    [W, W, F, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

/** A barn that faces the yard of a farm. */
const barn: RoomTemplate = {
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
};

/** A henhouse that faces the yard of a farm. */
const henhouse: RoomTemplate = {
  name: 'henhouse',
  placement: 'square',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W],
    [W, F, F, W],
    [W, F, F, W],
    [W, D, W, W],
  ],
};

/** A town hall that faces the square. */
const townHall: RoomTemplate = {
  name: 'town hall',
  placement: 'square',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W, W, W, W],
    [W, F, F, F, F, F, W],
    [W, F, F, F, F, F, W],
    [W, W, W, D, W, W, W],
  ],
};

/** A pavilion that stands in the square, open on every side. */
const pavilion: RoomTemplate = {
  name: 'pavilion',
  placement: 'inSquare',
  cells: [
    [W, E, W],
    [E, F, E],
    [W, E, W],
  ],
};

/** The size of a map in the README. */
const README = { width: 60, height: 20 };

/** The size of a map on a step or generator page. */
const PAGE = { width: 80, height: 25 };
/** The size of a maze on a step page, odd for the lattice. */
const MAZE = { width: 79, height: 25 };
/** The size of each of the maps before and after, side by side. */
const HALF = { width: 38, height: 22 };
/** The size of each of the mazes before and after, side by side. */
const HALF_MAZE = { width: 37, height: 21 };

const ROCK = { ...PAGE, tile: Tile.Wall };
const GRASS = { ...PAGE, tile: Tile.Grass };
const HALF_ROCK = { ...HALF, tile: Tile.Wall, beforeAfter: true };
const HALF_GRASS = { ...HALF, tile: Tile.Grass, beforeAfter: true };

/**
 * The maps of the docs, keyed by the name in their marker
 * (`<!-- map: dig-corridors -->`). Run `npm run docs:maps` after a change.
 */
export const DOC_EXAMPLES: Record<string, DocExample> = {
  'dig-catacombs': { ...ROCK, steps: [{ name: 'digCatacombs' }] },
  'dig-cellular-cave': { ...ROCK, steps: [{ name: 'digCellularCave' }] },
  'dig-corridors': {
    ...HALF_ROCK,
    steps: [{ name: 'placeScatteredRooms' }, { name: 'digCorridors' }],
  },
  'dig-fishbone': { ...ROCK, steps: [{ name: 'digFishbone' }] },
  'dig-maze': { ...MAZE, tile: Tile.Wall, steps: [{ name: 'digMaze' }] },
  'dig-noise-cave': { ...ROCK, steps: [{ name: 'digNoiseCave' }] },
  'dig-pillar-halls': { ...ROCK, steps: [{ name: 'digPillarHalls' }] },
  'dig-rings': { ...ROCK, steps: [{ name: 'digRings' }] },
  'dig-sewers': { ...ROCK, steps: [{ name: 'digSewers' }] },
  'dig-veins': {
    ...HALF_ROCK,
    steps: [{ name: 'placeScatteredRooms' }, { name: 'digVeins' }],
  },
  'flood-banks': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layStreams' },
      { name: 'floodBanks' },
    ],
  },
  'flood-banks-pools': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layStreams' },
      {
        name: 'floodBanks',
        options: { pools: { count: { min: 3, max: 3 } } },
      },
    ],
  },
  'flood-swamp': {
    ...GRASS,
    steps: [{ name: 'plantTrees' }, { name: 'floodSwamp' }],
  },
  'flood-swamp-huts': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'floodSwamp' },
      {
        name: 'placeTemplates',
        options: {
          templates: [
            {
              ...hut,
              count: { min: 3, max: 3 },
              buildOn: [Tile.Mud, Tile.ShallowWater, Tile.Reeds],
            },
          ],
        },
      },
    ],
  },
  'lay-clearing-paths': {
    ...HALF_GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layRoads' },
      {
        name: 'placeClearings',
        options: {
          clearings: [{ radiusX: { min: 4, max: 4 }, path: { width: 1 } }],
        },
      },
      { name: 'layClearingPaths' },
    ],
  },
  'lay-footbridges': {
    ...HALF_GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layStreams', options: { width: { min: 2, max: 3 } } },
      { name: 'layFootbridges', options: { minimum: 2 } },
    ],
  },
  'lay-avenues': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layAvenues', options: { roads: 'main' } },
    ],
  },
  'lay-avenues-boulevard': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'placeBuildings' },
      { name: 'layAvenues', options: { on: 'road', roads: 'main' } },
    ],
  },
  'lay-avenues-road': {
    ...GRASS,
    steps: [{ name: 'layRoads' }, { name: 'layAvenues' }],
  },
  'lay-hedges': {
    ...GRASS,
    steps: [{ name: 'layStreets' }, { name: 'layHedges' }],
  },
  'lay-hedges-avenues': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layAvenues', options: { roads: 'main' } },
      { name: 'layHedges', options: { around: 1, tile: 130 } },
    ],
  },
  'lay-hedges-houses': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layHedges', options: { around: 0.6, split: 0, tile: 130 } },
      { name: 'placeBuildings', options: { hedged: 0.7 } },
    ],
  },
  'lay-hedges-gardens': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { inset: 0 } },
      { name: 'layStreets' },
      { name: 'layHedges', options: { around: 1 } },
    ],
  },
  'place-tombs': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { inset: 0 } },
      { name: 'layStreets', options: { throughGates: false } },
      { name: 'placeTombs', options: { count: { min: 6, max: 6 } } },
      { name: 'placeGraves' },
    ],
  },
  'place-graves': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { inset: 0 } },
      { name: 'layStreets', options: { throughGates: false } },
      { name: 'placeGraves' },
      {
        name: 'openExits',
        options: { at: 'gates', count: { min: 4, max: 4 } },
      },
    ],
  },
  'place-graves-hedges': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layAvenues', options: { roads: 'main' } },
      { name: 'layHedges', options: { around: 0.6, tile: 130 } },
      { name: 'placeGraves', options: { double: 0.5 } },
    ],
  },
  'place-graves-old': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { inset: 0 } },
      { name: 'layStreets', options: { throughGates: false } },
      {
        name: 'placeGraves',
        options: { family: 0.2, irregularity: 0.3, fill: 0.7 },
      },
    ],
  },
  'place-graves-chapel': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { inset: 0 } },
      { name: 'layStreets', options: { throughGates: false } },
      { name: 'layAvenues', options: { roads: 'main' } },
      { name: 'placeGraves', options: { templates: [chapel] } },
    ],
  },
  'place-graves-road': {
    ...GRASS,
    steps: [{ name: 'layRoads' }, { name: 'placeGraves' }],
  },
  'lay-town-wall': {
    ...GRASS,
    steps: [
      { name: 'layTownWall' },
      { name: 'layStreets' },
      {
        name: 'openExits',
        options: { at: 'gates', count: { min: 4, max: 4 } },
      },
    ],
  },
  'lay-town-wall-hedge': {
    ...GRASS,
    steps: [
      { name: 'layTownWall', options: { tile: Tile.Tree } },
      { name: 'layStreets', options: { throughGates: false } },
      {
        name: 'openExits',
        options: { at: 'gates', count: { min: 4, max: 4 } },
      },
    ],
  },
  'area-plots': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      {
        name: 'placeGraves',
        options: { area: { plots: ['block'] }, count: { min: 1, max: 1 } },
      },
      { name: 'placeBuildings' },
    ],
  },
  'area-chance': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layHedges', options: { around: 1 } },
      {
        name: 'plantOrchard',
        options: { area: { plots: ['garden'], chance: 0.3 } },
      },
      {
        name: 'plantVineyard',
        options: { area: { plots: ['garden'], chance: 0.6 } },
      },
    ],
  },
  'lay-streets': { ...GRASS, steps: [{ name: 'layStreets' }] },
  'lay-ridges': { ...GRASS, steps: [{ name: 'layRidges' }] },
  hills: {
    ...GRASS,
    steps: [
      {
        name: 'plantTrees',
        options: {
          tile: 130,
          scaleX: 15,
          scaleY: 15,
          density: { min: 0, max: 0.3 },
        },
      },
      { name: 'plantTrees', options: { density: { min: 0, max: 0.02 } } },
      { name: 'layStreams' },
      { name: 'layRoads', options: { width: { min: 1, max: 1 } } },
      { name: 'layRidges' },
      { name: 'placeTemplates', options: { templates: [stones] } },
      { name: 'layFootbridges' },
    ],
  },
  'lay-ridges-roads': {
    ...GRASS,
    steps: [
      { name: 'layStreams' },
      { name: 'layRoads' },
      { name: 'layRidges' },
    ],
  },
  'lay-roads': {
    ...GRASS,
    steps: [{ name: 'plantTrees' }, { name: 'layRoads' }],
  },
  'lay-shore': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layShore', options: { angle: 0 } },
    ],
  },
  'lay-shore-corner': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      {
        name: 'layShore',
        options: {
          angle: 45,
          windiness: 1,
          sandWidth: { min: 0, max: 6 },
          falloff: 4,
        },
      },
    ],
  },
  'lay-streams': {
    ...GRASS,
    steps: [{ name: 'plantTrees' }, { name: 'layStreams' }],
  },
  'lay-streams-delta': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layShore', options: { angle: 0 } },
      {
        name: 'layStreams',
        options: { angle: 20, width: { min: 4, max: 4 }, delta: {} },
      },
    ],
  },
  'lay-streams-estuary': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layShore', options: { angle: 0 } },
      {
        name: 'layStreams',
        options: { angle: 20, width: { min: 2, max: 2 }, estuary: {} },
      },
    ],
  },
  'open-exits': {
    ...HALF_ROCK,
    steps: [
      { name: 'digCellularCave' },
      { name: 'openExits', options: { count: { min: 2, max: 3 } } },
    ],
  },
  'open-maze-rooms': {
    ...HALF_MAZE,
    tile: Tile.Wall,
    beforeAfter: true,
    steps: [
      { name: 'placeMazeRooms', options: { roomCount: { min: 2, max: 3 } } },
      { name: 'digMaze' },
      { name: 'openMazeRooms' },
    ],
  },
  'place-buildings': {
    ...GRASS,
    steps: [{ name: 'layStreets' }, { name: 'placeBuildings' }],
  },
  'place-buildings-templates': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'placeBuildings', options: { templates: [church] } },
    ],
  },
  'place-buildings-square': {
    ...GRASS,
    steps: [
      { name: 'placeSquares' },
      { name: 'layStreets' },
      { name: 'placeBuildings', options: { templates: [townHall, pavilion] } },
    ],
  },
  'place-buildings-lots': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'placeBuildings', options: { fill: 0.6 } },
      {
        name: 'layTownWall',
        options: {
          area: { plots: ['lot'] },
          inset: 0,
          gateWidth: { min: 1, max: 1 },
          tile: Tile.Tree,
        },
      },
      {
        name: 'openExits',
        options: { at: 'gates', count: { min: 99, max: 99 } },
      },
    ],
  },
  'place-buildings-fill': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'placeBuildings', options: { fill: 0.6 } },
    ],
  },
  'place-buildings-village': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layRoads', options: { branches: { min: 2, max: 2 } } },
      { name: 'placeBuildings', options: { joined: 0 } },
    ],
  },
  'place-squares': {
    ...GRASS,
    steps: [{ name: 'placeSquares' }, { name: 'layStreets' }],
  },
  'place-cell-blocks': { ...ROCK, steps: [{ name: 'placeCellBlocks' }] },
  'place-clearings': {
    ...GRASS,
    steps: [
      // thick woods, for the clearings to show
      { name: 'plantTrees', options: { density: { min: 0.3, max: 0.6 } } },
      { name: 'layRoads' },
      {
        name: 'placeClearings',
        options: {
          clearings: [
            { radiusX: { min: 4, max: 7 } },
            { radiusX: { min: 4, max: 7 } },
          ],
        },
      },
    ],
  },
  'place-clustered-rooms': {
    ...ROCK,
    steps: [{ name: 'placeClusteredRooms' }],
  },
  'place-maze-rooms': {
    ...MAZE,
    tile: Tile.Wall,
    steps: [
      { name: 'placeMazeRooms', options: { roomCount: { min: 3, max: 5 } } },
    ],
  },
  'place-mine-rooms': {
    ...ROCK,
    steps: [{ name: 'digFishbone' }, { name: 'placeMineRooms' }],
  },
  'place-partitioned-rooms': {
    ...ROCK,
    steps: [{ name: 'placePartitionedRooms' }],
  },
  'place-scattered-rooms': {
    ...ROCK,
    steps: [{ name: 'placeScatteredRooms' }],
  },
  'place-templates-beach': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'layShore', options: { angle: 0 } },
      {
        name: 'placeTemplates',
        options: {
          templates: [
            {
              ...hut,
              count: { min: 3, max: 3 },
              terrain: 'beach',
              affinity: 0.5,
            },
          ],
        },
      },
    ],
  },
  'place-templates': {
    ...GRASS,
    steps: [
      { name: 'plantTrees' },
      { name: 'placeTemplates', options: { templates: [ruin] } },
    ],
  },
  'plant-orchard': { ...GRASS, steps: [{ name: 'plantOrchard' }] },
  'plant-orchard-old': {
    ...GRASS,
    steps: [
      {
        name: 'plantOrchard',
        options: { gap: 2, fill: 0.7, irregularity: 0.4 },
      },
    ],
  },
  'plant-orchard-gardens': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layHedges', options: { around: 1, tile: 130 } },
      { name: 'plantOrchard', options: { area: { plots: ['garden'] } } },
    ],
  },
  'plant-trees-lots': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'layHedges', options: { tile: 130 } },
      { name: 'placeBuildings', options: { fill: 0.6, hedged: 0.5 } },
      {
        name: 'plantTrees',
        options: {
          area: { plots: ['lot', 'garden'] },
          density: { min: 0.15, max: 0.35 },
        },
      },
    ],
  },
  'plant-vineyard': {
    ...GRASS,
    steps: [{ name: 'plantVineyard', options: { angle: 20 } }],
  },
  'plant-vineyard-cross-paths': {
    ...GRASS,
    height: 11,
    steps: [
      {
        name: 'plantVineyard',
        options: { angle: 0, bend: { min: 0, max: 0 } },
      },
    ],
  },
  'plant-vineyard-bend': {
    ...GRASS,
    height: 20,
    steps: [
      {
        name: 'plantVineyard',
        options: { angle: 0, bend: { min: 15, max: 15 } },
      },
    ],
  },
  'plant-vineyard-manhattan': {
    ...GRASS,
    height: 15,
    steps: [
      {
        name: 'plantVineyard',
        options: { angle: 40, movement: 'manhattan' },
      },
    ],
  },
  'place-buildings-yard': {
    ...GRASS,
    steps: [
      {
        name: 'layStreets',
        options: {
          openSides: ['top', 'bottom'],
          blockDepth: { min: 14, max: 28 },
          blockLength: 40,
        },
      },
      { name: 'layHedges', options: { around: 1, split: 0 } },
      {
        name: 'placeSquares',
        options: {
          width: { min: 8, max: 10 },
          height: { min: 5, max: 6 },
          area: { plots: ['garden'] },
          count: { min: 1, max: 1 },
        },
      },
      { name: 'placeBuildings', options: { hedged: 0 } },
    ],
  },
  'lay-yard-tracks': {
    ...GRASS,
    steps: [
      {
        name: 'placeSquares',
        options: { width: { min: 8, max: 10 }, height: { min: 5, max: 6 } },
      },
      { name: 'placeBuildings' },
      { name: 'plantVineyard' },
      { name: 'layYardTracks', options: { clearance: 1 } },
    ],
  },
  'lay-yard-tracks-fields': {
    ...GRASS,
    steps: [
      {
        name: 'layStreets',
        options: {
          openSides: ['top', 'bottom'],
          blockDepth: { min: 14, max: 28 },
          blockLength: 40,
        },
      },
      { name: 'layHedges', options: { around: 1, split: 0 } },
      {
        name: 'placeSquares',
        options: {
          width: { min: 8, max: 10 },
          height: { min: 5, max: 6 },
          area: { plots: ['garden'] },
          count: { min: 1, max: 1 },
        },
      },
      { name: 'placeBuildings', options: { hedged: 0 } },
      { name: 'plantOrchard', options: { area: { plots: ['garden'] } } },
      { name: 'layYardTracks', options: { angle: 180, clearance: 1 } },
    ],
  },
  'plant-vineyard-road': {
    ...GRASS,
    height: 20,
    steps: [
      { name: 'plantVineyard', options: { angle: 20 } },
      {
        name: 'layRoads',
        options: { angle: 60, width: { min: 2, max: 2 }, clearance: 1 },
      },
    ],
  },
  'plant-vineyard-fields': {
    ...GRASS,
    steps: [
      { name: 'layStreets' },
      { name: 'plantVineyard', options: { area: { plots: ['block'] } } },
    ],
  },
  'plant-trees': { ...GRASS, steps: [{ name: 'plantTrees' }] },
  'generate-cave': { generator: 'generateCave', options: { ...PAGE } },
  'generate-dig-dungeon': {
    generator: 'generateDigDungeon',
    options: { ...PAGE },
  },
  'generate-forest': {
    generator: 'generateForest',
    options: { ...PAGE, streams: {}, roads: {} },
  },
  'generate-forest-shore': {
    generator: 'generateForest',
    options: {
      ...PAGE,
      shore: { angle: 0 },
      streams: { angle: 0, width: { min: 3, max: 3 } },
      roads: { angle: 30 },
    },
  },
  'generate-forest-banks': {
    generator: 'generateForest',
    options: {
      ...PAGE,
      streams: {},
      banks: { reach: { min: 3, max: 6 } },
      roads: { streamMargin: 6 },
    },
  },
  'generate-maze': { generator: 'generateMaze', options: { ...MAZE } },
  'generate-swamp': { generator: 'generateSwamp', options: { ...PAGE } },
  'generate-swamp-stream': {
    generator: 'generateSwamp',
    options: { ...PAGE, streams: {} },
  },
  'generate-farmland': {
    generator: 'generateFarmland',
    options: { ...PAGE },
  },
  'generate-farmland-templates': {
    generator: 'generateFarmland',
    options: {
      width: 80,
      height: 30,
      lanes: { blockDepth: { min: 14, max: 22 } },
      buildings: { templates: [barn, henhouse] },
      track: {},
    },
  },
  'generate-farmland-hermit': {
    generator: 'generateFarmland',
    options: {
      ...PAGE,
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
    },
  },
  'generate-graveyard': {
    generator: 'generateGraveyard',
    options: { ...PAGE },
  },
  'generate-graveyard-open': {
    generator: 'generateGraveyard',
    options: {
      ...PAGE,
      wall: false,
      avenues: false,
      hedges: false,
      tombs: {
        count: { min: 1, max: 1 },
        templates: [chapel],
      },
      graves: { family: 0.1, irregularity: 0.3, fill: 0.7 },
    },
  },
  'generate-town': { generator: 'generateTown', options: { ...PAGE } },
  'generate-town-open': {
    generator: 'generateTown',
    options: { ...PAGE, wall: false },
  },
  'generate-town-trees': {
    generator: 'generateTown',
    options: {
      ...PAGE,
      avenues: {},
      hedges: {},
      buildings: { hedged: 0.7 },
    },
  },
  'generate-mine': { generator: 'generateMine', options: { ...PAGE } },
  'generate-noise-cave': {
    generator: 'generateNoiseCave',
    options: { ...PAGE },
  },
  'generate-room-dungeon': {
    generator: 'generateRoomDungeon',
    options: { ...PAGE },
  },
  'readme-cave': {
    generator: 'generateCave',
    options: { ...README },
    mapOnly: true,
  },
  'readme-dungeon': {
    generator: 'generateRoomDungeon',
    options: { ...README },
    mapOnly: true,
  },
  'readme-forest': {
    generator: 'generateForest',
    options: { ...README, streams: { width: { min: 2, max: 3 } }, roads: {} },
    mapOnly: true,
  },
  'readme-mine': {
    generator: 'generateMine',
    options: { ...README, pillars: {} },
    mapOnly: true,
  },
};
