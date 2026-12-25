import {
  layClearingPaths,
  layYardTracks,
  openExits,
  layFootbridges,
  layRoads,
  layStreams,
  digCorridors,
  digMaze,
  digNoiseCave,
  digFishbone,
  digPillarHalls,
  digRings,
  digVeins,
  digCellularCave,
  placeClusteredRooms,
  openMazeRooms,
  placePartitionedRooms,
  placeClearings,
  placeMazeRooms,
  placeMineRooms,
  placeTemplates,
  plantTrees,
  plantOrchard,
  plantVineyard,
  floodSwamp,
  floodBanks,
  placeScatteredRooms,
  placeCellBlocks,
  digSewers,
  digCatacombs,
  layStreets,
  placeBuildings,
  placeSquares,
  layTownWall,
  layRidges,
  layShore,
  layAvenues,
  layHedges,
  placeGraves,
  placeTombs,
  Tile,
} from '../src';
import type {
  AnyStep,
  CaveNeighborhood,
  CavePlacement,
  ClearingSpec,
  CorridorSymmetry,
  DistanceMetric,
  LayoutSymmetry,
  MazeSymmetry,
  MineHallEntrances,
  MineRingShape,
  NoiseCaveShape,
  Placement,
  RoadEntry,
  RoomConnection,
  RoomTemplate,
  TownSide,
  TemplateTerrain,
} from '../src';
import { FOREST_TEMPLATES } from './forest-templates';
import {
  areaFields,
  check,
  json,
  number,
  pair,
  select,
  TILES,
  vergeFields,
} from './step-fields';
import type { Field, Values } from './step-fields';

/** A step that the playground can add, with the controls for its options. */
export interface StepDef {
  /** The name of the step, which is also the name of the function. */
  name: string;
  /** What the step does, in a few words. */
  summary: string;
  fields: Field[];
  /** Makes the step from the values of its controls. Throws for a bad option. */
  make: (values: Values) => MadeStep;
}

/** A step, with the options it was made with, for the code the playground shows. */
export interface MadeStep {
  step: AnyStep;
  options: unknown;
}

/** Makes a step and keeps its options. */
function withOptions<O>(
  create: (options: O) => AnyStep,
  options: NoInfer<O>,
): MadeStep {
  return { step: create(options), options };
}

const POSITIVE = { min: '1' };
const FRACTION = { min: '0', max: '1', step: '0.05' };
const LEVEL = { min: '-1', max: '1', step: '0.05' };

/** The choices of a `LayoutSymmetry`. */
const SYMMETRIES = [
  ['none', 'none'],
  ['horizontal', 'horizontal'],
  ['vertical', 'vertical'],
  ['both', 'both'],
  ['rotational', 'rotational'],
] as const;

/** The `buildOn` of a template from the checkboxes of its card, left out when none is checked. */
function buildOn(v: Values): { buildOn?: Tile[] } {
  const tiles = (
    [
      ['buildOnMud', Tile.Mud],
      ['buildOnShallow', Tile.ShallowWater],
      ['buildOnReeds', Tile.Reeds],
    ] as const
  )
    .filter(([key]) => v.flag(key))
    .map(([, tile]) => tile);
  return tiles.length > 0 ? { buildOn: tiles } : {};
}

/** The fields that `digCellularCave` and `digNoiseCave` share. */
function caveFields(): Field[] {
  return [
    check('borderWalls', 'Border walls', true),
    select('symmetry', 'Symmetry', 'none', SYMMETRIES),
    number('symmetryChance', 'Symmetry chance', 1, FRACTION),
    number('minRegionSize', 'Min cavern size', 0, { min: '0' }),
    check('largestOnly', 'Largest cavern only', false),
    ...areaFields(),
    select('placement', 'Placement', 'free', [
      ['free', 'free'],
      ['beside', 'beside'],
      ['overlap', 'overlap'],
    ]),
    ...pair('overlapShare', 'Overlap share', 0, 1, FRACTION),
  ];
}

/** The shared options of a cave step, from the controls of `caveFields`; `overlapShare` only with `placement: 'overlap'`. */
function caveOptions(v: Values) {
  return {
    borderWalls: v.flag('borderWalls'),
    symmetry: v.text('symmetry') as LayoutSymmetry,
    symmetryChance: v.number('symmetryChance'),
    minRegionSize: v.number('minRegionSize'),
    largestOnly: v.flag('largestOnly'),
    area: v.area(),
    count: v.optionalRange('count'),
    placement: v.text('placement') as CavePlacement,
    ...(v.text('placement') === 'overlap'
      ? { overlapShare: v.range('overlapShare') }
      : {}),
  };
}

/** The fields that `placeScatteredRooms`, `placePartitionedRooms` and `placeClusteredRooms` share. */
function roomPlacementFields(): Field[] {
  return [
    select('placement', 'Placement', 'free', [
      ['free', 'free'],
      ['lattice', 'lattice'],
    ]),
    ...pair('roomWidth', 'Room width', 3, 7, POSITIVE),
    ...pair('roomHeight', 'Room height', 3, 7, POSITIVE),
    number('sizeUniformity', 'Size uniformity', 0, FRACTION),
    number('roomCountMin', 'Rooms min', 1, { min: '0' }),
    number('roomCountMax', 'Rooms max (blank: no limit)', '', { min: '0' }),
    number('roomSpacing', 'Room spacing', 1, POSITIVE),
    number('fill', 'Fill', 0.12, FRACTION),
    number('spacingUniformity', 'Spacing uniformity', 0, FRACTION),
    json('templates', 'Templates (JSON, as the template editor exports them)'),
    check('templateSymmetry', 'Mirror templates', false),
    number('doorChance', 'Door chance (templates)', 1, FRACTION),
    select('symmetry', 'Symmetry', 'none', SYMMETRIES),
    number('symmetryChance', 'Symmetry chance', 1, FRACTION),
    ...areaFields(),
  ];
}

/** The options of a room placement step, from the controls of `roomPlacementFields`, but its `spacingUniformity`, which `placeClusteredRooms` has not. */
function roomPlacementOptions(v: Values) {
  return {
    placement: v.text('placement') as Placement,
    roomWidth: v.range('roomWidth'),
    roomHeight: v.range('roomHeight'),
    sizeUniformity: v.number('sizeUniformity'),
    roomCount: {
      min: v.number('roomCountMin'),
      max: v.optional('roomCountMax') ?? Number.MAX_SAFE_INTEGER,
    },
    roomSpacing: v.number('roomSpacing'),
    fill: v.number('fill'),
    templates: v.json('templates') as RoomTemplate[] | undefined,
    templateSymmetry: v.flag('templateSymmetry'),
    doorChance: v.number('doorChance'),
    symmetry: v.text('symmetry') as LayoutSymmetry,
    symmetryChance: v.number('symmetryChance'),
    area: v.area(),
    count: v.optionalRange('count'),
  };
}

export const STEP_DEFS: StepDef[] = [
  {
    name: 'plantTrees',
    summary: 'noise decides where ground cover grows',
    fields: [
      number('scaleX', 'Scale x', 40, POSITIVE),
      number('scaleY', 'Scale y', 40, POSITIVE),
      number('rotation', 'Rotation', 0, { step: '5' }),
      number('octaves', 'Octaves', 1, POSITIVE),
      number('persistence', 'Persistence', 0.2, FRACTION),
      number('lacunarity', 'Lacunarity', 1, { min: '0.1', step: '0.1' }),
      ...pair('density', 'Density', 0, 0.25, FRACTION),
      select('tile', 'Planted tile', '4', TILES),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(plantTrees, {
        scaleX: v.number('scaleX'),
        scaleY: v.number('scaleY'),
        rotation: v.number('rotation'),
        octaves: v.number('octaves'),
        persistence: v.number('persistence'),
        lacunarity: v.number('lacunarity'),
        density: v.range('density'),
        tile: v.tile('tile'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'plantOrchard',
    summary:
      'trees in a straight grid, with passages between the rows, on the whole map, an area or the plots of earlier steps',
    fields: [
      number('gap', 'Tiles between trees of a row', 1, POSITIVE),
      number('passage', 'Passage width', 2, POSITIVE),
      number('clearance', 'Clear tiles round buildings and walls', 1, {
        min: '0',
      }),
      number('fill', 'Fill (chance a place holds a tree)', 0.9, FRACTION),
      number('irregularity', 'Irregularity', 0, FRACTION),
      select('tile', 'Planted tile', '4', TILES),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(plantOrchard, {
        gap: v.number('gap'),
        passage: v.number('passage'),
        clearance: v.number('clearance'),
        fill: v.number('fill'),
        irregularity: v.number('irregularity'),
        tile: v.tile('tile'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'plantVineyard',
    summary:
      'solid rows of vines at any angle, with paths between them, on the whole map, an area or the plots of earlier steps',
    fields: [
      number('angle', 'Angle (blank: random for each field)', '', {
        step: '5',
      }),
      ...pair('bend', 'Bend (degrees either way, up to 30)', 0, 8, {
        min: '0',
        max: '30',
      }),
      number('passage', 'Path width', 1, POSITIVE),
      select('movement', 'Creatures move', 'chebyshev', [
        ['chebyshev', 'in 8 directions (corners closed)'],
        ['manhattan', 'in 4 directions (corners open)'],
      ]),
      check('crossPaths', 'Cross paths', true),
      ...pair('crossSpacing', 'Cross path spacing', 12, 18, POSITIVE),
      ...pair('crossWidth', 'Cross path width', 1, 1, POSITIVE),
      number('headland', 'Clear tiles round the field', 1, POSITIVE),
      number('clearance', 'Clear tiles round buildings and walls', 1, {
        min: '0',
      }),
      number('fill', 'Fill (chance of a vine on each tile)', 0.95, FRACTION),
      select('tile', 'Planted tile', '15', TILES),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(plantVineyard, {
        angle: v.optional('angle') ?? 'random',
        bend: v.range('bend'),
        passage: v.number('passage'),
        movement: v.text('movement') as 'chebyshev' | 'manhattan',
        crossPaths: v.flag('crossPaths') && {
          spacing: v.range('crossSpacing'),
          width: v.range('crossWidth'),
        },
        headland: v.number('headland'),
        clearance: v.number('clearance'),
        fill: v.number('fill'),
        tile: v.tile('tile'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'floodSwamp',
    summary: 'noise floods the ground into water, reeds and mud',
    fields: [
      number('scaleX', 'Scale x', 40, POSITIVE),
      number('scaleY', 'Scale y', 40, POSITIVE),
      number('rotation', 'Rotation', 0, { step: '5' }),
      number('octaves', 'Octaves', 3, POSITIVE),
      number('persistence', 'Persistence', 0.5, FRACTION),
      number('lacunarity', 'Lacunarity', 2, { min: '0.1', step: '0.1' }),
      number('deepLevel', 'Deep level', -0.55, LEVEL),
      number('reedLevel', 'Reed level', -0.35, LEVEL),
      number('waterLevel', 'Water level', -0.15, LEVEL),
      number('mudLevel', 'Mud level', 0.15, LEVEL),
      number('mudPatchLevel', 'Mud patch level (-1: none)', -0.35, LEVEL),
      number('mudPatchScaleX', 'Mud patch scale x', 25, POSITIVE),
      number('mudPatchScaleY', 'Mud patch scale y', 25, POSITIVE),
      number('reedDensity', 'Reed density', 0.2, FRACTION),
      number('standingTrees', 'Standing trees', 0.5, FRACTION),
      number('deadTrees', 'Dead trees', 0.3, FRACTION),
    ],
    make: (v) =>
      withOptions(floodSwamp, {
        scaleX: v.number('scaleX'),
        scaleY: v.number('scaleY'),
        rotation: v.number('rotation'),
        octaves: v.number('octaves'),
        persistence: v.number('persistence'),
        lacunarity: v.number('lacunarity'),
        deepLevel: v.number('deepLevel'),
        reedLevel: v.number('reedLevel'),
        waterLevel: v.number('waterLevel'),
        mudLevel: v.number('mudLevel'),
        mudPatches: {
          level: v.number('mudPatchLevel'),
          scaleX: v.number('mudPatchScaleX'),
          scaleY: v.number('mudPatchScaleY'),
        },
        reedDensity: v.number('reedDensity'),
        standingTrees: v.number('standingTrees'),
        deadTrees: v.number('deadTrees'),
      }),
  },
  {
    name: 'floodBanks',
    summary: 'lays mud on the banks of the streams',
    fields: [
      ...pair('reach', 'Reach', 4, 10, POSITIVE),
      number('reachScale', 'Reach scale', 50, POSITIVE),
      select('distance', 'Distance', 'euclidean', [
        ['chebyshev', 'chebyshev'],
        ['manhattan', 'manhattan'],
        ['euclidean', 'euclidean'],
      ]),
      number('roughness', 'Roughness', 0.5, FRACTION),
      number('scaleX', 'Scale x', 12, POSITIVE),
      number('scaleY', 'Scale y', 12, POSITIVE),
      number('rotation', 'Rotation', 0, { step: '5' }),
      number('octaves', 'Octaves', 3, POSITIVE),
      number('persistence', 'Persistence', 0.5, FRACTION),
      number('lacunarity', 'Lacunarity', 2, { min: '0.1', step: '0.1' }),
      number('mudLevel', 'Mud level', 0.35, LEVEL),
      ...pair('poolCount', 'Pools', 0, 0, { min: '0' }),
      ...pair('poolSize', 'Pool radius', 2, 4, POSITIVE),
      number('poolDeepLevel', 'Pool deep level', -0.5, LEVEL),
      number('poolReedLevel', 'Pool reed level', -0.2, LEVEL),
      number('poolReedDensity', 'Pool reed density', 0.2, FRACTION),
      number('poolStandingTrees', 'Pool standing trees', 0.5, FRACTION),
      number('poolDeadTrees', 'Pool dead trees', 0.3, FRACTION),
    ],
    make: (v) =>
      withOptions(floodBanks, {
        reach: v.range('reach'),
        reachScale: v.number('reachScale'),
        distance: v.text('distance') as DistanceMetric,
        roughness: v.number('roughness'),
        scaleX: v.number('scaleX'),
        scaleY: v.number('scaleY'),
        rotation: v.number('rotation'),
        octaves: v.number('octaves'),
        persistence: v.number('persistence'),
        lacunarity: v.number('lacunarity'),
        mudLevel: v.number('mudLevel'),
        pools: {
          count: v.range('poolCount'),
          size: v.range('poolSize'),
          deepLevel: v.number('poolDeepLevel'),
          reedLevel: v.number('poolReedLevel'),
          reedDensity: v.number('poolReedDensity'),
          standingTrees: v.number('poolStandingTrees'),
          deadTrees: v.number('poolDeadTrees'),
        },
      }),
  },
  {
    name: 'layShore',
    summary: 'the sea along one side of the map, with a beach',
    fields: [
      number('angle', 'Angle (blank: random)', '', { step: '5' }),
      ...pair('reach', 'Reach', 0.25, 0.4, {
        min: '0.05',
        max: '0.95',
        step: '0.05',
      }),
      number('windiness', 'Windiness', 0.5, FRACTION),
      ...pair('shoreWidth', 'Shore width', 2, 4, { min: '0' }),
      ...pair('sandWidth', 'Sand width', 1, 4, { min: '0' }),
      select('sandTile', 'Sand tile', '14', TILES),
      ...vergeFields(0, 2),
    ],
    make: (v) =>
      withOptions(layShore, {
        angle: v.optional('angle') ?? 'random',
        reach: v.range('reach'),
        windiness: v.number('windiness'),
        shoreWidth: v.range('shoreWidth'),
        sandWidth: v.range('sandWidth'),
        sandTile: v.tile('sandTile'),
        ...v.verge(),
      }),
  },
  {
    name: 'layStreams',
    summary: 'a stream or river, with tributaries',
    fields: [
      number('angle', 'Angle (blank: random)', '', { step: '5' }),
      ...pair('width', 'Width', 1, 3, POSITIVE),
      number('windiness', 'Windiness', 0.5, FRACTION),
      number('shoreWidth', 'Shore width', 1, { min: '0' }),
      check('spring', 'Spring', false),
      number('tributaries', 'Tributaries', 1, { min: '0' }),
      ...pair('tributaryWidth', 'Tributary width', 1, 1, POSITIVE),
      ...pair('tributaryAngle', 'Tributary angle', 30, 60, {
        min: '1',
        max: '179',
      }),
      number(
        'tributaryLength',
        'Tributary length (blank: to the edge)',
        '',
        POSITIVE,
      ),
      check('estuary', 'Estuary (with a shore)', false),
      ...pair('estuaryLength', 'Estuary length', 10, 20, POSITIVE),
      ...pair('estuaryWidth', 'Estuary width', 8, 12, POSITIVE),
      check('delta', 'Delta (with a shore)', false),
      ...pair('deltaBranches', 'Delta branches', 2, 4, POSITIVE),
      ...pair('deltaLength', 'Delta length', 15, 25, POSITIVE),
      ...vergeFields(0, 2),
    ],
    make: (v) =>
      withOptions(layStreams, {
        angle: v.optional('angle') ?? 'random',
        width: v.range('width'),
        windiness: v.number('windiness'),
        shoreWidth: v.number('shoreWidth'),
        spring: v.flag('spring'),
        tributaries: v.fixed('tributaries'),
        tributaryWidth: v.range('tributaryWidth'),
        tributaryAngle: v.range('tributaryAngle'),
        tributaryLength: v.fixed('tributaryLength'),
        ...(v.flag('estuary') && {
          estuary: {
            length: v.range('estuaryLength'),
            width: v.range('estuaryWidth'),
          },
        }),
        ...(v.flag('delta') && {
          delta: {
            branches: v.range('deltaBranches'),
            length: v.range('deltaLength'),
          },
        }),
        ...v.verge(),
      }),
  },
  {
    name: 'layRoads',
    summary: 'roads, crossings and branches; bends to cross streams',
    fields: [
      number('angle', 'Angle (blank: random)', '', { step: '5' }),
      ...pair('width', 'Width', 3, 3, POSITIVE),
      number('windiness', 'Windiness', 0.3, FRACTION),
      number('crossings', 'Crossings', 0, { min: '0' }),
      ...pair('crossingAngle', 'Crossing angle', 45, 90, {
        min: '1',
        max: '179',
      }),
      number('branches', 'Branches', 0, { min: '0' }),
      ...pair('branchWidth', 'Branch width', 1, 1, POSITIVE),
      ...pair('branchAngle', 'Branch angle', 20, 70, { min: '1', max: '179' }),
      number(
        'branchLength',
        'Branch length (blank: to the edge)',
        '',
        POSITIVE,
      ),
      ...pair('bridgeAngle', 'Bridge angle', 75, 90, { min: '1', max: '179' }),
      number('streamMargin', 'Stream margin', 1, { min: '0' }),
      ...vergeFields(1, 2),
      json('specs', 'Exact roads (JSON, blank: generated)'),
    ],
    make: (v) =>
      withOptions(layRoads, {
        angle: v.optional('angle') ?? 'random',
        width: v.range('width'),
        windiness: v.number('windiness'),
        crossings: v.fixed('crossings'),
        crossingAngle: v.range('crossingAngle'),
        branches: v.fixed('branches'),
        branchWidth: v.range('branchWidth'),
        branchAngle: v.range('branchAngle'),
        branchLength: v.fixed('branchLength'),
        bridgeAngle: v.range('bridgeAngle'),
        streamMargin: v.number('streamMargin'),
        specs: v.json('specs') as RoadEntry[] | undefined,
        ...v.verge(),
      }),
  },
  {
    name: 'layRidges',
    summary: 'noise lays broken ridges of rock on free ground',
    fields: [
      number('scaleX', 'Scale x', 30, POSITIVE),
      number('scaleY', 'Scale y', 30, POSITIVE),
      number('rotation', 'Rotation', 0, { step: '5' }),
      number('octaves', 'Octaves', 1, POSITIVE),
      number('persistence', 'Persistence', 0.5, FRACTION),
      number('lacunarity', 'Lacunarity', 2, { min: '0.1', step: '0.1' }),
      number('thickness', 'Thickness', 0.12, {
        min: '0',
        max: '1',
        step: '0.01',
      }),
      number('gaps', 'Gaps', 0.4, FRACTION),
      number('gapScale', 'Gap scale', 10, POSITIVE),
      number('minLength', 'Min length', 4, POSITIVE),
      number('clearance', 'Clearance', 1, { min: '0' }),
      select('tile', 'Rock tile', '12', TILES),
    ],
    make: (v) =>
      withOptions(layRidges, {
        scaleX: v.number('scaleX'),
        scaleY: v.number('scaleY'),
        rotation: v.number('rotation'),
        octaves: v.number('octaves'),
        persistence: v.number('persistence'),
        lacunarity: v.number('lacunarity'),
        thickness: v.number('thickness'),
        gaps: v.number('gaps'),
        gapScale: v.number('gapScale'),
        minLength: v.number('minLength'),
        clearance: v.number('clearance'),
        tile: v.tile('tile'),
      }),
  },
  {
    name: 'layTownWall',
    summary:
      'a town wall along the chosen sides, with gates that openExits opens, for layStreets to plan inside',
    fields: [
      check('wallTop', 'Wall top', true),
      check('wallRight', 'Wall right', true),
      check('wallBottom', 'Wall bottom', true),
      check('wallLeft', 'Wall left', true),
      number('inset', 'Inset', 3, { min: '0' }),
      select('thickness', 'Thickness', '1', [
        ['1', '1'],
        ['2', '2'],
      ]),
      number(
        'gatesMin',
        'Gates per side min (blank: 1, or none with a total)',
        '',
        {
          min: '0',
        },
      ),
      number(
        'gatesMax',
        'Gates per side max (blank: 1, or no limit with a total)',
        '',
        {
          min: '0',
        },
      ),
      number('totalGatesMin', 'Gates in all min (blank: per side only)', '', {
        min: '0',
      }),
      number('totalGatesMax', 'Gates in all max (blank: per side only)', '', {
        min: '0',
      }),
      ...pair('gateWidth', 'Gate width', 3, 3, POSITIVE),
      select('tile', 'Wall tile', '0', TILES),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(layTownWall, {
        sides: (
          [
            ['wallTop', 'top'],
            ['wallRight', 'right'],
            ['wallBottom', 'bottom'],
            ['wallLeft', 'left'],
          ] as const
        ).flatMap(([key, side]): TownSide[] => (v.flag(key) ? [side] : [])),
        inset: v.number('inset'),
        thickness: v.number('thickness'),
        ...(v.optionalRange('gates') && { gates: v.optionalRange('gates') }),
        ...(v.optionalRange('totalGates') && {
          totalGates: v.optionalRange('totalGates'),
        }),
        gateWidth: v.range('gateWidth'),
        tile: v.tile('tile'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'placeSquares',
    summary:
      'a market square of road near the middle of its area, for layStreets to lead its main streets to',
    fields: [
      ...pair('width', 'Width', 10, 14, POSITIVE),
      ...pair('height', 'Height', 6, 9, POSITIVE),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(placeSquares, {
        width: v.range('width'),
        height: v.range('height'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'layStreets',
    summary:
      'the streets of a town: main streets in from the open sides, lanes that cut blocks',
    fields: [
      check('openTop', 'Open top', true),
      check('openRight', 'Open right', true),
      check('openBottom', 'Open bottom', true),
      check('openLeft', 'Open left', true),
      ...pair('mainWidth', 'Main street width', 3, 3, POSITIVE),
      ...pair('laneWidth', 'Lane width', 1, 2, POSITIVE),
      ...pair('blockDepth', 'Block depth', 6, 14, POSITIVE),
      number('blockLength', 'Block length', 24, POSITIVE),
      number('irregularity', 'Irregularity', 0.3, FRACTION),
      check('throughGates', 'On through the gates', true),
      check('wallStreet', 'Lane along the wall', false),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(layStreets, {
        openSides: (
          [
            ['openTop', 'top'],
            ['openRight', 'right'],
            ['openBottom', 'bottom'],
            ['openLeft', 'left'],
          ] as const
        ).flatMap(([key, side]): TownSide[] => (v.flag(key) ? [side] : [])),
        mainWidth: v.range('mainWidth'),
        laneWidth: v.range('laneWidth'),
        blockDepth: v.range('blockDepth'),
        blockLength: v.number('blockLength'),
        irregularity: v.number('irregularity'),
        throughGates: v.flag('throughGates'),
        wallStreet: v.flag('wallStreet'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'placeBuildings',
    summary:
      'buildings along the roads, in rows or free-standing, doors facing the road, split into rooms by inner walls, back doors into yards so none is cut off',
    fields: [
      ...pair('frontage', 'Frontage', 5, 8, { min: '3' }),
      ...pair('depth', 'Depth', 4, 7, { min: '3' }),
      number('fill', 'Fill (chance a plot is built on)', 1, FRACTION),
      number('margin', 'Margin (tiles from the map edge)', 1, { min: '0' }),
      number('joined', 'Joined', 0.7, FRACTION),
      number('setbackChance', 'Setback chance', 0.15, FRACTION),
      number('backDoors', 'Back door chance', 0.25, FRACTION),
      number('hedged', 'Chance a hedged block takes buildings', 1, FRACTION),
      select('walls', 'By a town wall', 'gap', [
        ['gap', 'keep a gap'],
        ['merge', 'merge into it'],
      ]),
      select('along', 'Along', 'roads', [
        ['roads', 'every road and square'],
        ['squares', 'the squares only'],
      ]),
      ...pair('roomSize', 'Room size', 2, 4, POSITIVE),
      number(
        'doorChance',
        'Door chance (inner walls, template exits)',
        0.5,
        FRACTION,
      ),
      json(
        'templates',
        'Templates (JSON, as the template editor exports them, for town buildings)',
      ),
      ...areaFields({ plots: false }),
    ],
    make: (v) =>
      withOptions(placeBuildings, {
        frontage: v.range('frontage'),
        depth: v.range('depth'),
        fill: v.number('fill'),
        margin: v.number('margin'),
        joined: v.number('joined'),
        setbackChance: v.number('setbackChance'),
        backDoors: v.number('backDoors'),
        hedged: v.number('hedged'),
        walls: v.text('walls') as 'gap' | 'merge',
        along: v.text('along') as 'roads' | 'squares',
        roomSize: v.range('roomSize'),
        doorChance: v.number('doorChance'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'layAvenues',
    summary:
      'rows of trees along the streets and roads; on the road itself, put it after placeBuildings',
    fields: [
      ...pair('spacing', 'Tiles between trees', 2, 3, { min: '0' }),
      select('sides', 'Sides', 'both', [
        ['both', 'both'],
        ['one', 'one'],
      ]),
      select('roads', 'Roads', 'all', [
        ['all', 'all'],
        ['main', 'main streets only'],
      ]),
      number('chance', 'Chance a road gets trees', 1, FRACTION),
      select('on', 'On', 'verge', [
        ['verge', 'the verge'],
        ['road', 'the road'],
      ]),
      number('setback', 'Setback (on the verge)', 0, { min: '0' }),
      select('tile', 'Planted tile', '4', TILES),
    ],
    make: (v) =>
      withOptions(layAvenues, {
        spacing: v.range('spacing'),
        sides: v.text('sides') as 'one' | 'both',
        roads: v.text('roads') as 'main' | 'all',
        chance: v.number('chance'),
        on: v.text('on') as 'verge' | 'road',
        setback: v.number('setback'),
        tile: v.tile('tile'),
      }),
  },
  {
    name: 'layHedges',
    summary:
      'hedges round and across the blocks of layStreets, with openings onto the streets (needs layStreets)',
    fields: [
      number('around', 'Chance of a hedge round a block', 0.5, FRACTION),
      ...pair('openings', 'Openings per block', 1, 2, POSITIVE),
      ...pair('openingWidth', 'Opening width', 1, 2, POSITIVE),
      number('split', 'Chance of a hedge across a block', 0.25, FRACTION),
      select('avenues', 'By the trees of layAvenues', 'behind', [
        ['behind', 'behind them'],
        ['join', 'join them'],
      ]),
      select('tile', 'Hedge tile', '4', TILES),
    ],
    make: (v) =>
      withOptions(layHedges, {
        around: v.number('around'),
        openings: v.range('openings'),
        openingWidth: v.range('openingWidth'),
        split: v.number('split'),
        avenues: v.text('avenues') as 'behind' | 'join',
        tile: v.tile('tile'),
      }),
  },
  {
    name: 'placeTombs',
    summary:
      'small buildings along the roads, with a door that faces one and graves inside; put it before placeGraves',
    fields: [
      ...pair('count', 'Tombs', 1, 4, { min: '0' }),
      ...pair('width', 'Width (with walls)', 3, 6, { min: '3' }),
      ...pair('depth', 'Depth (with walls)', 3, 5, { min: '3' }),
      ...pair('setback', 'Setback from the road', 0, 2, { min: '0' }),
      number('burials', 'Chance of a grave in each spot inside', 0.7, FRACTION),
      select('tile', 'Grave tile', '13', [['13', 'grave'], ...TILES]),
      json(
        'templates',
        'Templates (JSON, as the template editor exports them, for town buildings)',
      ),
      number('doorChance', 'Door chance (template exits)', 0.5, FRACTION),
      ...areaFields({ copies: false }),
    ],
    make: (v) =>
      withOptions(placeTombs, {
        count: v.range('count'),
        width: v.range('width'),
        depth: v.range('depth'),
        setback: v.range('setback'),
        burials: v.number('burials'),
        tile: v.tile('tile'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        doorChance: v.number('doorChance'),
        area: v.area(),
      }),
  },
  {
    name: 'placeGraves',
    summary:
      'graves in a straight grid in each block, or in rows along the roads where there are none, and trees on empty places',
    fields: [
      number('gap', 'Tiles between graves', 1, POSITIVE),
      number('passage', 'Passage width', 1, POSITIVE),
      number('double', 'Chance of double rows (per block)', 0, FRACTION),
      number('family', 'Chance of a family plot (per grave)', 0, FRACTION),
      number('irregularity', 'Irregularity', 0, FRACTION),
      number('fill', 'Fill (chance a place holds a grave)', 0.9, FRACTION),
      number('unfinished', 'Chance of an empty end (per block)', 0.3, FRACTION),
      ...pair('rows', 'Rows along a road (no blocks)', 2, 4, { min: '0' }),
      number(
        'clearance',
        'Clear of walls, buildings, hedges and the map edge',
        1,
        {
          min: '0',
        },
      ),
      number('trees', 'Chance an empty place holds a tree', 0.1, FRACTION),
      select('treeTile', 'Tree tile', '4', TILES),
      select('tile', 'Grave tile', '13', [['13', 'grave'], ...TILES]),
      json(
        'templates',
        'Templates (JSON, as the template editor exports them, for town buildings)',
      ),
      number('doorChance', 'Door chance (template exits)', 0.5, FRACTION),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(placeGraves, {
        gap: v.number('gap'),
        passage: v.number('passage'),
        double: v.number('double'),
        family: v.number('family'),
        irregularity: v.number('irregularity'),
        fill: v.number('fill'),
        unfinished: v.number('unfinished'),
        rows: v.range('rows'),
        clearance: v.number('clearance'),
        trees: v.number('trees'),
        treeTile: v.tile('treeTile'),
        tile: v.tile('tile'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        doorChance: v.number('doorChance'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'placeClearings',
    summary: 'glades with ragged edges, free of trees',
    fields: [
      number('random', 'Random clearings', 2, { min: '0' }),
      number('branchEnds', 'At branch ends', 0, { min: '0' }),
      number('onStreams', 'On streams', 0, { min: '0' }),
      ...pair('radius', 'Radius', 4, 7, POSITIVE),
      number('irregularity', 'Irregularity', 0.5, FRACTION),
      check('path', 'Ask for a path', false),
      number('pathWidth', 'Path width', 1, POSITIVE),
      number('pathWindiness', 'Path windiness', 0.3, FRACTION),
      number('spacing', 'Spacing', 2, { min: '0' }),
      number('falloff', 'Falloff', 3, { min: '0' }),
      select('distance', 'Distance', 'chebyshev', [
        ['chebyshev', 'chebyshev'],
        ['manhattan', 'manhattan'],
        ['euclidean', 'euclidean'],
      ]),
      json('exact', 'Exact clearings (JSON, added first)'),
    ],
    make: (v) => {
      const shape = {
        radiusX: v.range('radius'),
        irregularity: v.number('irregularity'),
        path: v.flag('path')
          ? {
              width: v.number('pathWidth'),
              windiness: v.number('pathWindiness'),
            }
          : undefined,
      };
      const several = (count: number, at?: 'branch-end' | 'stream') =>
        Array.from({ length: count }, (): ClearingSpec => ({ at, ...shape }));
      return withOptions(placeClearings, {
        clearings: [
          ...((v.json('exact') as ClearingSpec[] | undefined) ?? []),
          ...several(v.number('random')),
          ...several(v.number('branchEnds'), 'branch-end'),
          ...several(v.number('onStreams'), 'stream'),
        ],
        spacing: v.number('spacing'),
        falloff: v.number('falloff'),
        distance: v.verge().distance,
      });
    },
  },
  {
    name: 'placeTemplates',
    summary: 'a ruin, a camp, an arena, a hut or a stone circle',
    fields: [
      select('kind', 'Template', 'ruin', [
        ['ruin', 'ruin'],
        ['camp', 'camp'],
        ['arena', 'arena'],
        ['hut', 'hut'],
        ['stones', 'stone circle'],
      ]),
      ...pair('count', 'Count', 1, 1, { min: '0' }),
      number('chance', 'Chance', 1, FRACTION),
      number('margin', 'Margin', 3, { min: '0' }),
      check('clearing', 'Needs a clearing', true),
      check('buildOnMud', 'Build on mud', false),
      check('buildOnShallow', 'Build on shallow water', false),
      check('buildOnReeds', 'Build on reeds', false),
      select('terrain', 'Terrain', '', [
        ['', 'any'],
        ['grassland', 'grassland'],
        ['beach', 'beach'],
        ['clearing', 'clearing'],
        ['road', 'road'],
      ]),
      number('affinity', 'Affinity (with a terrain)', 1, FRACTION),
      select('distance', 'Distance', 'chebyshev', [
        ['chebyshev', 'chebyshev'],
        ['manhattan', 'manhattan'],
        ['euclidean', 'euclidean'],
      ]),
    ],
    make: (v) =>
      withOptions(placeTemplates, {
        templates: [
          {
            ...(FOREST_TEMPLATES[v.text('kind')] ?? { cells: [] }),
            count: v.range('count'),
            chance: v.number('chance'),
            margin: v.number('margin'),
            clearing: v.flag('clearing'),
            ...buildOn(v),
            ...(v.text('terrain') !== '' && {
              terrain: v.text('terrain') as TemplateTerrain,
              affinity: v.number('affinity'),
            }),
          },
        ],
        distance: v.verge().distance,
      }),
  },
  {
    name: 'layClearingPaths',
    summary: 'the paths that clearings asked for',
    fields: vergeFields(1, 2),
    make: (v) => withOptions(layClearingPaths, v.verge()),
  },
  {
    name: 'layYardTracks',
    summary: 'a winding track from each square to the edge of the map',
    fields: [
      ...pair('width', 'Width', 1, 1, POSITIVE),
      number('windiness', 'Windiness', 0.5, FRACTION),
      number('angle', 'Angle (blank: random)', '', { step: '5' }),
      select('roadTile', 'Track tile', '5', TILES),
      ...vergeFields(1, 0),
    ],
    make: (v) =>
      withOptions(layYardTracks, {
        width: v.range('width'),
        windiness: v.number('windiness'),
        angle: v.optional('angle') ?? 'random',
        roadTile: v.tile('roadTile'),
        ...v.verge(),
      }),
  },
  {
    name: 'layFootbridges',
    summary: 'footbridges that join land the water cuts apart',
    fields: [number('minimum', 'At least this many bridges', 0, { min: '0' })],
    make: (v) => withOptions(layFootbridges, { minimum: v.number('minimum') }),
  },
  {
    name: 'digFishbone',
    summary:
      'a main shaft with roughly parallel side tunnels off it (needs a wall map)',
    fields: [
      number('density', 'Density', 0.15, FRACTION),
      ...pair('shaftWidth', 'Shaft width', 2, 3, POSITIVE),
      number('shaftWindiness', 'Shaft windiness', 0.1, FRACTION),
      number('angle', 'Angle (blank: random)', '', { step: '5' }),
      ...pair('aditWidth', 'Adit width', 1, 2, POSITIVE),
      number('aditWindiness', 'Adit windiness', 0.1, FRACTION),
      ...pair('aditLength', 'Adit length', 15, 50, POSITIVE),
      ...pair('branchAngle', 'Branch angle', 45, 90, {
        min: '1',
        max: '179',
      }),
      number('aditSpread', 'Adit spread', 10, { min: '0', max: '90' }),
      number('crosscuts', 'Crosscuts', 0.1, FRACTION),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(digFishbone, {
        density: v.number('density'),
        shaftWidth: v.range('shaftWidth'),
        shaftWindiness: v.number('shaftWindiness'),
        angle: v.optional('angle') ?? 'random',
        aditWidth: v.range('aditWidth'),
        aditWindiness: v.number('aditWindiness'),
        aditLength: v.range('aditLength'),
        branchAngle: v.range('branchAngle'),
        aditSpread: v.number('aditSpread'),
        crosscuts: v.number('crosscuts'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'digVeins',
    summary:
      'veins through the rock that join every piece of floor, rooms and halls included, into one network, and a web of their own up to the density',
    fields: [
      number('density', 'Density (0: only join)', 0.15, FRACTION),
      ...pair('veinWidth', 'Vein width', 1, 2, POSITIVE),
      number('veinWindiness', 'Vein windiness', 0.5, FRACTION),
      number('veinSpacing', 'Vein spacing', 16, { min: '3' }),
      select('hallEntrances', 'Entrances', 'facing', [
        ['facing', 'facing'],
        ['edge', 'edge'],
      ]),
      select('symmetry', 'Symmetry', 'none', SYMMETRIES),
      number('symmetryChance', 'Symmetry chance', 1, FRACTION),
    ],
    make: (v) =>
      withOptions(digVeins, {
        density: v.number('density'),
        veinWidth: v.range('veinWidth'),
        veinWindiness: v.number('veinWindiness'),
        veinSpacing: v.number('veinSpacing'),
        hallEntrances: v.text('hallEntrances') as MineHallEntrances,
        symmetry: v.text('symmetry') as LayoutSymmetry,
        symmetryChance: v.number('symmetryChance'),
      }),
  },
  {
    name: 'digPillarHalls',
    summary:
      'large halls with pillars left standing (needs a wall map); join them with digVeins',
    fields: [
      number('density', 'Density', 0.35, FRACTION),
      ...pair('halls', 'Halls', 2, 4, POSITIVE),
      number('hallSizeMin', 'Hall size min (blank: density)', '', POSITIVE),
      number('hallSizeMax', 'Hall size max (blank: density)', '', POSITIVE),
      number('hallRagged', 'Hall ragged', 0.5, FRACTION),
      ...pair('pillarSize', 'Pillar size', 2, 5, POSITIVE),
      ...pair('pillarSpacing', 'Pillar spacing', 2, 4, POSITIVE),
      number('pillarRagged', 'Pillar ragged', 0.5, FRACTION),
      number('pillarJitter', 'Pillar jitter', 0.5, FRACTION),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(digPillarHalls, {
        density: v.number('density'),
        halls: v.range('halls'),
        hallSize: v.optionalRange('hallSize'),
        hallRagged: v.number('hallRagged'),
        pillarSize: v.range('pillarSize'),
        pillarSpacing: v.range('pillarSpacing'),
        pillarRagged: v.number('pillarRagged'),
        pillarJitter: v.number('pillarJitter'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'digRings',
    summary: 'concentric rings joined by spokes (needs a wall map)',
    fields: [
      number('density', 'Density', 0.3, FRACTION),
      number('ringsMin', 'Rings min (blank: density)', '', POSITIVE),
      number('ringsMax', 'Rings max (blank: density)', '', POSITIVE),
      select('ringShape', 'Ring shape', 'oval', [
        ['oval', 'oval'],
        ['circle', 'circle'],
      ]),
      ...pair('ringWidth', 'Ring width', 2, 3, POSITIVE),
      number('ringWobble', 'Ring wobble', 0.5, FRACTION),
      ...pair('spokes', 'Spokes', 1, 3, { min: '0' }),
      ...pair('veinWidth', 'Spoke width', 1, 2, POSITIVE),
      number('veinWindiness', 'Spoke windiness', 0.5, FRACTION),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(digRings, {
        density: v.number('density'),
        rings: v.optionalRange('rings'),
        ringShape: v.text('ringShape') as MineRingShape,
        ringWidth: v.range('ringWidth'),
        ringWobble: v.number('ringWobble'),
        spokes: v.range('spokes'),
        veinWidth: v.range('veinWidth'),
        veinWindiness: v.number('veinWindiness'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'placeMineRooms',
    summary:
      'rooms beside the floor, joined to it by tunnels (needs a wall map)',
    fields: [
      ...pair('roomCount', 'Rooms', 1, 1, { min: '0' }),
      ...pair('roomWidth', 'Room width', 3, 7, POSITIVE),
      ...pair('roomHeight', 'Room height', 3, 7, POSITIVE),
      number('sizeUniformity', 'Size uniformity', 0, FRACTION),
      json(
        'templates',
        'Templates (JSON, as the template editor exports them)',
      ),
      ...pair('exitsPerRoom', 'Exits per room', 1, 3, POSITIVE),
      number('doorChance', 'Door chance', 1, FRACTION),
      ...pair('veinWidth', 'Tunnel width', 1, 2, POSITIVE),
      number('veinWindiness', 'Tunnel windiness', 0.5, FRACTION),
    ],
    make: (v) =>
      withOptions(placeMineRooms, {
        roomCount: v.range('roomCount'),
        roomWidth: v.range('roomWidth'),
        roomHeight: v.range('roomHeight'),
        sizeUniformity: v.number('sizeUniformity'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        exitsPerRoom: v.range('exitsPerRoom'),
        doorChance: v.number('doorChance'),
        veinWidth: v.range('veinWidth'),
        veinWindiness: v.number('veinWindiness'),
      }),
  },
  {
    name: 'digCellularCave',
    summary:
      'caverns grown from random noise by a cellular automaton (needs a wall map)',
    fields: [
      number('fillChance', 'Fill chance', 0.45, FRACTION),
      number('iterations', 'Iterations', 4, { min: '0' }),
      select('neighborhood', 'Neighborhood', 'moore', [
        ['moore', 'moore'],
        ['von-neumann', 'von Neumann'],
      ]),
      number('birthLimit', 'Birth limit (blank: default)', '', { min: '0' }),
      number('survivalLimit', 'Survival limit (blank: default)', '', {
        min: '0',
      }),
      ...caveFields(),
    ],
    make: (v) =>
      withOptions(digCellularCave, {
        fillChance: v.number('fillChance'),
        iterations: v.number('iterations'),
        neighborhood: v.text('neighborhood') as CaveNeighborhood,
        birthLimit: v.optional('birthLimit'),
        survivalLimit: v.optional('survivalLimit'),
        ...caveOptions(v),
      }),
  },
  {
    name: 'digNoiseCave',
    summary: 'caverns where the noise is high (needs a wall map)',
    fields: [
      select('shape', 'Shape', 'blobs', [
        ['blobs', 'blobs'],
        ['veins', 'veins'],
      ]),
      number('fill', 'Fill', 0.45, FRACTION),
      number('cornerBias', 'Corner bias', 4, { min: '0' }),
      number('scaleX', 'Scale x', 12, POSITIVE),
      number('scaleY', 'Scale y', 12, POSITIVE),
      number('rotation', 'Rotation', 0, { step: '5' }),
      number('octaves', 'Octaves', 3, POSITIVE),
      number('persistence', 'Persistence', 0.5, FRACTION),
      number('lacunarity', 'Lacunarity', 2, { min: '1', step: '0.1' }),
      number('iterations', 'Smoothing passes', 0, { min: '0' }),
      ...caveFields(),
    ],
    make: (v) =>
      withOptions(digNoiseCave, {
        shape: v.text('shape') as NoiseCaveShape,
        fill: v.number('fill'),
        cornerBias: v.number('cornerBias'),
        scaleX: v.number('scaleX'),
        scaleY: v.number('scaleY'),
        rotation: v.number('rotation'),
        octaves: v.number('octaves'),
        persistence: v.number('persistence'),
        lacunarity: v.number('lacunarity'),
        iterations: v.number('iterations'),
        ...caveOptions(v),
      }),
  },
  {
    name: 'placeMazeRooms',
    summary:
      'rooms on the lattice of a maze, not opened yet (needs a wall map)',
    fields: [
      ...pair('roomCount', 'Rooms', 1, 1, { min: '0' }),
      ...pair('roomWidth', 'Room width', 3, 7, POSITIVE),
      ...pair('roomHeight', 'Room height', 3, 7, POSITIVE),
      number('sizeUniformity', 'Size uniformity', 0, FRACTION),
      json(
        'templates',
        'Templates (JSON, as the template editor exports them)',
      ),
      number('doorChance', 'Door chance', 1, FRACTION),
      number('keepClearX', 'Keep clear x (blank: none)', '', { min: '0' }),
      number('keepClearY', 'Keep clear y (blank: none)', '', { min: '0' }),
      ...areaFields({ copies: false }),
    ],
    make: (v) => {
      const x = v.optional('keepClearX');
      const y = v.optional('keepClearY');
      return withOptions(placeMazeRooms, {
        roomCount: v.range('roomCount'),
        roomWidth: v.range('roomWidth'),
        roomHeight: v.range('roomHeight'),
        sizeUniformity: v.number('sizeUniformity'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        doorChance: v.number('doorChance'),
        keepClear: x === undefined || y === undefined ? undefined : { x, y },
        area: v.area(),
      });
    },
  },
  {
    name: 'digMaze',
    summary:
      'a maze carved round what is there, by the recursive backtracker (needs a wall map)',
    fields: [
      number('horizontalBias', 'Horizontal bias', 0, { min: '0' }),
      number('verticalBias', 'Vertical bias', 0, { min: '0' }),
      number('loopChance', 'Loop chance', 0, FRACTION),
      number('fill', 'Fill', 1, FRACTION),
      number('straight', 'Straight', 0, FRACTION),
      select('pattern', 'Pattern', 'none', [
        ['none', 'none'],
        ['whirlpool', 'whirlpool'],
        ['snowflake', 'snowflake'],
      ]),
      number('patternChance', 'Pattern chance', 1, FRACTION),
      number('startX', 'Start x (blank: middle)', '', { min: '1' }),
      number('startY', 'Start y (blank: middle)', '', { min: '1' }),
      ...areaFields(),
    ],
    make: (v) => {
      const x = v.optional('startX');
      const y = v.optional('startY');
      return withOptions(digMaze, {
        horizontalBias: v.number('horizontalBias'),
        verticalBias: v.number('verticalBias'),
        loopChance: v.number('loopChance'),
        fill: v.number('fill'),
        straight: v.number('straight'),
        pattern: v.text('pattern') as MazeSymmetry,
        patternChance: v.number('patternChance'),
        start: x === undefined || y === undefined ? undefined : { x, y },
        area: v.area(),
        count: v.optionalRange('count'),
      });
    },
  },
  {
    name: 'openMazeRooms',
    summary: 'openings from the rooms onto the maze round them',
    fields: [
      ...pair('exitsPerRoom', 'Exits per room', 1, 3, POSITIVE),
      number('doorChance', 'Door chance', 1, FRACTION),
    ],
    make: (v) =>
      withOptions(openMazeRooms, {
        exitsPerRoom: v.range('exitsPerRoom'),
        doorChance: v.number('doorChance'),
      }),
  },
  {
    name: 'placeCellBlocks',
    summary:
      'cell blocks of a prison: cells along a corridor, entered at one end (needs a wall map)',
    fields: [
      ...pair('blocks', 'Blocks', 1, 1, { min: '0' }),
      ...pair('cellWidth', 'Cell width', 3, 3, POSITIVE),
      ...pair('cellDepth', 'Cell depth', 3, 3, POSITIVE),
      ...pair('cellsPerSide', 'Cells per side', 4, 6, POSITIVE),
      ...pair('sides', 'Sides', 2, 2, { min: '1', max: '2' }),
      ...pair('corridorWidth', 'Corridor width', 1, 1, POSITIVE),
      select('orientation', 'Orientation', 'any', [
        ['any', 'any'],
        ['horizontal', 'horizontal'],
        ['vertical', 'vertical'],
      ]),
      select('cellDoors', 'Cell doors', 'centered', [
        ['centered', 'centered'],
        ['jittered', 'jittered'],
      ]),
      select('placement', 'Placement', 'free', [
        ['free', 'free'],
        ['lattice', 'lattice'],
      ]),
      check('guardRoom', 'Guard room', false),
      number('guardChance', 'Guard room chance', 1, FRACTION),
      ...pair('guardWidth', 'Guard room width', 5, 5, POSITIVE),
      ...pair('guardDepth', 'Guard room depth', 3, 3, POSITIVE),
      select('guardPlacement', 'Guard room placement', 'beside', [
        ['beside', 'beside'],
        ['through', 'through'],
        ['any', 'any'],
      ]),
      ...pair('guardTunnel', 'Tunnel past its door', 2, 4, { min: '0' }),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(placeCellBlocks, {
        blocks: v.range('blocks'),
        cellSize: { width: v.range('cellWidth'), depth: v.range('cellDepth') },
        cellsPerSide: v.range('cellsPerSide'),
        sides: v.range('sides'),
        corridorWidth: v.range('corridorWidth'),
        orientation: v.text('orientation') as 'horizontal' | 'vertical' | 'any',
        cellDoors: v.text('cellDoors') as 'centered' | 'jittered',
        placement: v.text('placement') as Placement,
        ...(v.flag('guardRoom') && {
          guardRoom: {
            chance: v.number('guardChance'),
            size: {
              width: v.range('guardWidth'),
              depth: v.range('guardDepth'),
            },
            placement: v.text('guardPlacement') as 'beside' | 'through' | 'any',
            tunnel: v.range('guardTunnel'),
          },
        }),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'digSewers',
    summary:
      'a sewer: a trunk canal with branches at right angles, chambers and cisterns where they meet, walkways and bridges (needs a wall map)',
    fields: [
      select('orientation', 'Trunk orientation', 'any', [
        ['any', 'any'],
        ['horizontal', 'horizontal'],
        ['vertical', 'vertical'],
      ]),
      ...pair('trunkWidth', 'Trunk width', 2, 3, POSITIVE),
      ...pair('branchWidth', 'Branch width', 1, 1, POSITIVE),
      ...pair('branches', 'Branches', 3, 6, { min: '0' }),
      ...pair('branchLength', 'Branch length', 5, 12, POSITIVE),
      ...pair('chamberSize', 'Chamber size', 5, 9, POSITIVE),
      number('headChance', 'Head chamber chance', 0.5, FRACTION),
      number('bridgeChance', 'Extra bridge chance', 0.25, FRACTION),
      ...pair('cisterns', 'Cisterns', 0, 0, { min: '0' }),
      ...pair('cisternSize', 'Cistern size', 7, 11, POSITIVE),
      ...pair('cisternLedges', 'Cistern ledges', 1, 4, { min: '1', max: '4' }),
      number('columnChance', 'Column chance', 0.5, FRACTION),
      ...pair('columnSpacing', 'Column spacing', 2, 3, POSITIVE),
      ...pair('outfalls', 'Outfalls', 1, 2, { min: '0', max: '2' }),
      check('pierceBorder', 'Water pierces the border', false),
      ...areaFields(),
    ],
    make: (v) =>
      withOptions(digSewers, {
        orientation: v.text('orientation') as 'horizontal' | 'vertical' | 'any',
        trunkWidth: v.range('trunkWidth'),
        branchWidth: v.range('branchWidth'),
        branches: v.range('branches'),
        branchLength: v.range('branchLength'),
        chamberSize: v.range('chamberSize'),
        headChance: v.number('headChance'),
        bridgeChance: v.number('bridgeChance'),
        cisterns: v.range('cisterns'),
        cisternSize: v.range('cisternSize'),
        cisternLedges: v.range('cisternLedges'),
        columnChance: v.number('columnChance'),
        columnSpacing: v.range('columnSpacing'),
        outfalls: v.range('outfalls'),
        pierceBorder: v.flag('pierceBorder'),
        area: v.area(),
        count: v.optionalRange('count'),
      }),
  },
  {
    name: 'digCatacombs',
    summary:
      'one section of a catacomb: a lattice of straight galleries, main and side, with loops, few dead ends, niches and burial chambers along the walls, and crypts from templates; it enters the rooms placed before it (needs a wall map)',
    fields: [
      ...pair('mainGalleries', 'Main galleries', 1, 2, { min: '0' }),
      ...pair('mainWidth', 'Main width', 2, 3, POSITIVE),
      ...pair('sideWidth', 'Side width', 1, 1, POSITIVE),
      ...pair('spacing', 'Spacing (besides niches, chambers)', 1, 2, POSITIVE),
      number('loopChance', 'Loop chance', 0.3, FRACTION),
      number('deadEndChance', 'Dead end chance', 0.1, FRACTION),
      number('nichesWeight', 'Niche segments weight', 3, { min: '0' }),
      number('chambersWeight', 'Chamber segments weight', 1, { min: '0' }),
      number('bareWeight', 'Bare segments weight', 1, { min: '0' }),
      ...pair('nicheDepth', 'Niche depth', 1, 2, POSITIVE),
      ...pair('nicheSpacing', 'Niche spacing', 1, 1, POSITIVE),
      ...pair('nicheSides', 'Niche sides', 1, 2, { min: '1', max: '2' }),
      ...pair('chamberWidth', 'Chamber width', 3, 5, POSITIVE),
      ...pair('chamberDepth', 'Chamber depth', 2, 3, POSITIVE),
      ...pair('chamberSpacing', 'Chamber spacing', 1, 2, POSITIVE),
      ...pair('chamberSides', 'Chamber sides', 1, 2, { min: '1', max: '2' }),
      number('chamberNicheChance', 'Niches in chambers chance', 0.5, FRACTION),
      number('deadEndChamberChance', 'Dead end chamber chance', 0.5, FRACTION),
      json(
        'templates',
        'Crypts (JSON templates, as the template editor exports them)',
      ),
      check('templateSymmetry', 'Mirror crypts', false),
      number('doorChance', 'Door chance (crypts and rooms)', 1, FRACTION),
      select('symmetry', 'Symmetry', 'none', SYMMETRIES),
      number(
        'symmetryChance',
        'Symmetry chance (niches, chambers)',
        1,
        FRACTION,
      ),
      ...areaFields({ copies: false }),
    ],
    make: (v) =>
      withOptions(digCatacombs, {
        mainGalleries: v.range('mainGalleries'),
        mainWidth: v.range('mainWidth'),
        sideWidth: v.range('sideWidth'),
        spacing: v.range('spacing'),
        loopChance: v.number('loopChance'),
        deadEndChance: v.number('deadEndChance'),
        segments: {
          niches: v.number('nichesWeight'),
          chambers: v.number('chambersWeight'),
          bare: v.number('bareWeight'),
        },
        nicheDepth: v.range('nicheDepth'),
        nicheSpacing: v.range('nicheSpacing'),
        nicheSides: v.range('nicheSides'),
        chamberSize: {
          width: v.range('chamberWidth'),
          depth: v.range('chamberDepth'),
        },
        chamberSpacing: v.range('chamberSpacing'),
        chamberSides: v.range('chamberSides'),
        chamberNicheChance: v.number('chamberNicheChance'),
        deadEndChamberChance: v.number('deadEndChamberChance'),
        templates: v.json('templates') as RoomTemplate[] | undefined,
        templateSymmetry: v.flag('templateSymmetry'),
        doorChance: v.number('doorChance'),
        symmetry: v.text('symmetry') as LayoutSymmetry,
        symmetryChance: v.number('symmetryChance'),
        area: v.area(),
      }),
  },
  {
    name: 'placeScatteredRooms',
    summary:
      'dungeon rooms tried at random spots, not opened yet (needs a wall map)',
    fields: roomPlacementFields(),
    make: (v) =>
      withOptions(placeScatteredRooms, {
        ...roomPlacementOptions(v),
        spacingUniformity: v.number('spacingUniformity'),
      }),
  },
  {
    name: 'placePartitionedRooms',
    summary:
      'dungeon rooms, one in each part of a binary space partition, not opened yet (needs a wall map)',
    fields: roomPlacementFields(),
    make: (v) =>
      withOptions(placePartitionedRooms, {
        ...roomPlacementOptions(v),
        spacingUniformity: v.number('spacingUniformity'),
      }),
  },
  {
    name: 'placeClusteredRooms',
    summary:
      'dungeon rooms grown from a seed, each beyond the wall of another, not opened yet (needs a wall map)',
    fields: [
      ...pair('gap', 'Gap', 1, 8, { min: '0' }),
      number('horizontalBias', 'Horizontal bias', 0, { min: '0' }),
      number('verticalBias', 'Vertical bias', 0, { min: '0' }),
      ...roomPlacementFields().filter(({ key }) => key !== 'spacingUniformity'),
    ],
    make: (v) =>
      withOptions(placeClusteredRooms, {
        ...roomPlacementOptions(v),
        gap: v.range('gap'),
        horizontalBias: v.number('horizontalBias'),
        verticalBias: v.number('verticalBias'),
      }),
  },
  {
    name: 'digCorridors',
    summary:
      'corridors and doors that join the rooms, dropping rooms that cannot be joined',
    fields: [
      select('connection', 'Connection', 'nearest', [
        ['nearest', 'nearest'],
        ['bsp', 'bsp'],
        ['bsp-random', 'bsp-random'],
      ]),
      ...pair('exitsPerRoom', 'Exits per room', 1, 3, POSITIVE),
      number('loopChance', 'Loop chance', 0.1, FRACTION),
      number('deadEndChance', 'Dead end chance', 0, FRACTION),
      number('doorChance', 'Door chance', 1, FRACTION),
      number('straight', 'Straight', 0.5, FRACTION),
      number('horizontalBias', 'Horizontal bias', 0, { min: '0' }),
      number('verticalBias', 'Vertical bias', 0, { min: '0' }),
      select('placement', 'Placement', 'free', [
        ['free', 'free'],
        ['lattice', 'lattice'],
      ]),
      select('symmetry', 'Symmetry', 'none', SYMMETRIES),
      number('symmetryChance', 'Symmetry chance', 1, FRACTION),
      select('corridorSymmetry', 'Corridor symmetry', 'none', [
        ['none', 'none'],
        ['whirlpool', 'whirlpool'],
        ['snowflake', 'snowflake'],
      ]),
      number('corridorSymmetryChance', 'Corridor symmetry chance', 1, FRACTION),
    ],
    make: (v) =>
      withOptions(digCorridors, {
        connection: v.text('connection') as RoomConnection,
        exitsPerRoom: v.range('exitsPerRoom'),
        loopChance: v.number('loopChance'),
        deadEndChance: v.number('deadEndChance'),
        doorChance: v.number('doorChance'),
        straight: v.number('straight'),
        horizontalBias: v.number('horizontalBias'),
        verticalBias: v.number('verticalBias'),
        placement: v.text('placement') as Placement,
        symmetry: v.text('symmetry') as LayoutSymmetry,
        symmetryChance: v.number('symmetryChance'),
        corridorSymmetry: v.text('corridorSymmetry') as CorridorSymmetry,
        corridorSymmetryChance: v.number('corridorSymmetryChance'),
      }),
  },
  {
    name: 'openExits',
    summary:
      'doors on the border, with tunnels to the nearest floor, or at the outfalls of the sewers, or the gates of a town wall',
    fields: [
      select('at', 'At', 'border', [
        ['border', 'the border'],
        ['outfalls', 'the sewer outfalls'],
        ['gates', 'the town gates'],
      ]),
      ...pair('count', 'Exits', 1, 2, { min: '0' }),
      check('lattice', 'Odd coordinates only (maze)', false),
      select('symmetry', 'Symmetry', 'none', SYMMETRIES),
      number('symmetryChance', 'Symmetry chance', 1, FRACTION),
      select('tile', 'Door tile', '2', [
        ['2', 'door'],
        ['1', 'floor'],
        ['5', 'road'],
      ]),
    ],
    make: (v) =>
      withOptions(openExits, {
        at: v.text('at') as 'border' | 'outfalls' | 'gates',
        count: v.range('count'),
        lattice: v.flag('lattice'),
        symmetry: v.text('symmetry') as LayoutSymmetry,
        symmetryChance: v.number('symmetryChance'),
        tile: v.tile('tile'),
      }),
  },
];
