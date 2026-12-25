import {
  Reserve,
  Tile,
  createRoomMap,
  emptyMap,
  measureDistances,
  measureRoomDistances,
  pipeline,
} from '../src';
import type {
  Area,
  CrossingPlan,
  DistanceMetric,
  Exit,
  ForestTemplate,
  Grid,
  MinePassage,
  PlacedClearing,
  Point,
  Plot,
  Room,
  RoomGroup,
  RoomShape,
  StreetEnd,
  TownWall,
} from '../src';
import { findCaveRegions } from '../src/cave/find-cave-regions';
import { isFeatureRoom } from '../src/rooms/is-feature-room';
import { mulberry32 } from '../src/test-helpers/mulberry32';
import { downloadCanvas } from './download-canvas';
import { mapCode } from './map-code';
import { Color, drawGrid } from './draw-grid';
import type { DisplayMode } from './draw-grid';
import { STEP_DEFS } from './step-defs';
import { createTemplateEditor } from './template-editor';
import type { StepDef } from './step-defs';
import { Values } from './step-fields';
import type { Field, FieldValue } from './step-fields';

const form = document.querySelector<HTMLFormElement>('#controls');
const overlays = document.querySelector<HTMLFormElement>('#overlays');
const list = document.querySelector<HTMLElement>('#steps');
const addKind = document.querySelector<HTMLSelectElement>('#add-kind');
const after = document.querySelector<HTMLSelectElement>('#after');
const display = document.querySelector<HTMLSelectElement>('#display');
const download = document.querySelector<HTMLButtonElement>('#download');
const canvas = document.querySelector<HTMLCanvasElement>('#map');
const error = document.querySelector<HTMLElement>('#error');
const stats = document.querySelector<HTMLElement>('#stats');
const failures = document.querySelector<HTMLElement>('#failures');
const distanceLine = document.querySelector<HTMLElement>('#distances');
const roomLine = document.querySelector<HTMLElement>('#room');
const templatePanel = document.querySelector<HTMLElement>('#templates');
const code = document.querySelector<HTMLElement>('#code pre');
const context = canvas?.getContext('2d');

/** A step in the list, with what its controls hold. */
interface Card {
  def: StepDef;
  values: Record<string, FieldValue>;
  folded: boolean;
}

/** What the steps have reported by the time a snapshot was taken. */
interface Extras {
  clearings: PlacedClearing[];
  templates: ForestTemplate[];
  junctions: Point[];
  exits: Point[];
  passages: MinePassage[];
  rooms: Room[];
  roomExits: Exit[];
  roomGroups: RoomGroup[];
  roomShapes: RoomShape[];
  start: Point;
  blocks: Area[];
  plots: Plot[];
  streetEnds: StreetEnd[];
  townWalls: TownWall[];
}

/** The map after a step of the last attempt. */
interface Snapshot {
  name: string;
  grid: Grid;
  reserved: Uint8Array;
  extras: Partial<Extras>;
}

/** Where the steps and the settings of the page are kept between visits. */
const STORAGE_KEY = 'angstloch.steps';

/** What is kept between visits: the steps, by name with their values, and the values of the page's own controls, by name. */
interface Stored {
  cards: [string, Record<string, FieldValue>][];
  controls: Record<string, FieldValue>;
}

/** The steps that were added, in order. */
let cards: Card[] = [];

/** The maps after each step of the last run, in order, starting with the base. */
let snapshots: Snapshot[] = [];

/** What `layRoads` traced in the last attempt: the roads as grown and how they cross the streams. */
let traced: { grown: Point[][]; plans: CrossingPlan[] } | undefined;

/** The place the walking distances are measured from, by its index in `placesOf`. */
let picked = 0;

/** The tile under the mouse, if it is over the map. */
let pointed: Point | undefined;

/** The room id of every tile of each snapshot, made when first needed. */
const roomMaps = new WeakMap<Snapshot, Int32Array>();

/** The room id of every tile of a snapshot, -1 for none. */
function roomMapOf(shown: Snapshot): Int32Array {
  let map = roomMaps.get(shown);
  if (!map) {
    map = createRoomMap({
      grid: shown.grid,
      roomShapes: shown.extras.roomShapes ?? [],
    });
    roomMaps.set(shown, map);
  }
  return map;
}

/** The id of the room under the mouse, -1 for none. */
function pointedRoom(shown: Snapshot): number {
  return pointed
    ? (roomMapOf(shown)[pointed.y * shown.grid.width + pointed.x] ?? -1)
    : -1;
}

/** Tints the floor of the room under the mouse, outlines its exits, and says what it is. */
function paintPointedRoom(
  context: CanvasRenderingContext2D,
  shown: Snapshot,
  tileSize: number,
): void {
  if (!roomLine) {
    return;
  }
  const id = pointedRoom(shown);
  const room = shown.extras.rooms?.[id];
  if (!room) {
    roomLine.textContent =
      'Point at a room, hall, cavern or part of a sewer to see what it is.';
    return;
  }
  const map = roomMapOf(shown);
  context.globalAlpha = 0.35;
  context.fillStyle = Color.BrightMagenta;
  map.forEach((owner, tile) => {
    if (owner === id) {
      context.fillRect(
        (tile % shown.grid.width) * tileSize,
        Math.floor(tile / shown.grid.width) * tileSize,
        tileSize,
        tileSize,
      );
    }
  });
  context.globalAlpha = 1;
  const exits = room.exits.map((index) => shown.extras.roomExits?.[index]);
  for (const exit of exits) {
    if (exit) {
      mark(context, exit.position, Color.BrightMagenta, tileSize);
    }
  }
  const group =
    room.group === undefined
      ? 'no group'
      : `group ${String(room.group)} (${shown.extras.roomGroups?.[room.group]?.kind ?? '?'})`;
  const shared = exits.filter((exit) => (exit?.rooms.length ?? 0) > 1).length;
  // a templated room says which template, and how it was turned
  const template =
    room.template === undefined
      ? ''
      : ` "${room.templateName ?? 'unnamed'}" (template ${String(room.template)}, rotated ${String(room.rotation ?? 0)}°${room.mirrored === true ? ', mirrored' : ''})`;
  roomLine.textContent = [
    `${room.kind} ${String(room.id)}${template}, ${group}, at (${String(room.x)}, ${String(room.y)}), ${String(room.width)} by ${String(room.height)}:`,
    `${String(room.exitCount)} exit(s), ${String(room.doorCount)} with a door, ${String(shared)} shared with another room (outlined).`,
  ].join(' ');
}

function newCard(
  name: string,
  values: Record<string, FieldValue> = {},
): Card | undefined {
  const def = STEP_DEFS.find((candidate) => candidate.name === name);
  return (
    def && {
      def,
      values: {
        ...Object.fromEntries(def.fields.map(({ key, value }) => [key, value])),
        ...values,
      },
      folded: false,
    }
  );
}

/** A step to load, by name, with the values that differ from its card's defaults. */
type CardSpec = string | readonly [string, Record<string, FieldValue>];

/** The controls of the map settings, the overlays and the display. */
function pageControls(): (HTMLInputElement | HTMLSelectElement)[] {
  return [form, overlays, display].flatMap((host) =>
    host
      ? [
          host,
          ...host.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
            'input[name], select[name]',
          ),
        ].filter(
          (control): control is HTMLInputElement | HTMLSelectElement =>
            (control instanceof HTMLInputElement ||
              control instanceof HTMLSelectElement) &&
            keyOf(control) !== '',
        )
      : [],
  );
}

/** The key a control is kept by: its name, or its id when it has none. */
function keyOf(control: HTMLInputElement | HTMLSelectElement): string {
  return control.name || control.id;
}

/** Keeps the steps and the settings for the next visit. */
function store(): void {
  const stored: Stored = {
    cards: cards.map(({ def, values }) => [def.name, values]),
    controls: Object.fromEntries(
      pageControls().map((control) => [
        keyOf(control),
        control instanceof HTMLInputElement && control.type === 'checkbox'
          ? control.checked
          : control.value,
      ]),
    ),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // storage can be blocked, and the page works without it
  }
}

/** The steps and the settings of the last visit, if any were kept. */
function restore(): Stored | undefined {
  try {
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    ) as Partial<Stored> | null;
    return stored &&
      Array.isArray(stored.cards) &&
      stored.controls instanceof Object
      ? { cards: stored.cards, controls: stored.controls }
      : undefined;
  } catch {
    return undefined;
  }
}

/** Puts kept values back into the page's own controls. */
function restoreControls(controls: Record<string, FieldValue>): void {
  for (const control of pageControls()) {
    const value = controls[keyOf(control)];
    // a control with no kept value, one added since, keeps its default
    if (typeof value === 'boolean' && control instanceof HTMLInputElement) {
      control.checked = value;
    } else if (typeof value === 'string') {
      control.value = value;
    }
  }
}

/** The steps of a forest, to start from. */
const FOREST = [
  'plantTrees',
  'layStreams',
  'layRoads',
  'placeClearings',
  'layFootbridges',
];

/** A riparian forest: a forest whose streams flood their banks before the roads cross them, keeping off the floodplain (its `reach.max`) away from the bridges. */
const RIPARIAN_FOREST: CardSpec[] = [
  'plantTrees',
  'layStreams',
  'floodBanks',
  ['layRoads', { streamMargin: '10' }],
  'placeClearings',
  'layFootbridges',
];

/** A swamp: trees, then the flood over them. */
const SWAMP: CardSpec[] = ['plantTrees', 'floodSwamp'];

/** A swamp with a stream laid before the flood, and footbridges across it. */
const SWAMP_STREAM: CardSpec[] = [
  'plantTrees',
  'layStreams',
  'floodSwamp',
  'layFootbridges',
];

/** A swamp with huts in the mud and on stilts in the shallow water. */
const SWAMP_HUTS: CardSpec[] = [
  ...SWAMP,
  [
    'placeTemplates',
    {
      kind: 'hut',
      countMin: '2',
      countMax: '3',
      margin: '0',
      clearing: false,
      buildOnMud: true,
      buildOnShallow: true,
      buildOnReeds: true,
    },
  ],
];

/** The streets of a town on grass. */
const TOWN_STREETS: CardSpec[] = ['layStreets'];

/** The streets of a town, with buildings along them. */
const TOWN: CardSpec[] = ['layStreets', 'placeBuildings'];

/** A town with trees on its empty lots and in its parks, the hedged blocks without houses. */
const TOWN_WITH_WOODS: CardSpec[] = [
  'layStreets',
  'layHedges',
  ['placeBuildings', { fill: '0.6', hedged: '0.5' }],
  [
    'plantTrees',
    {
      areaPlots: 'lot,garden',
      countMin: '',
      countMax: '',
      densityMin: '0.15',
      densityMax: '0.35',
    },
  ],
];

/** An orchard on the whole map. */
const ORCHARD: CardSpec[] = ['plantOrchard'];

/** Orchards in the hedged blocks between streets. */
const HEDGED_ORCHARDS: CardSpec[] = [
  'layStreets',
  ['layHedges', { around: '1' }],
  ['plantOrchard', { areaPlots: 'garden', countMin: '', countMax: '' }],
];

/** A vineyard on the whole map. */
const VINEYARD: CardSpec[] = ['plantVineyard'];

/** Vineyards in the blocks between streets, each with rows at an angle of its own. */
const VINEYARD_FIELDS: CardSpec[] = [
  'layStreets',
  ['plantVineyard', { areaPlots: 'block', countMin: '', countMax: '' }],
];

/** Hedged fields shared by two crops, with the rest left as pasture. */
const MIXED_FIELDS: CardSpec[] = [
  'layStreets',
  ['layHedges', { around: '1' }],
  [
    'plantOrchard',
    { areaPlots: 'garden', areaChance: '0.3', countMin: '', countMax: '' },
  ],
  [
    'plantVineyard',
    { areaPlots: 'garden', areaChance: '0.6', countMin: '', countMax: '' },
  ],
];

/** Hedged fields, one with a farmyard and the others shared by two crops. */
const FARMYARD: CardSpec[] = [
  [
    'layStreets',
    { blockDepthMin: '14', blockDepthMax: '28', blockLength: '34' },
  ],
  ['layHedges', { around: '1', split: '0' }],
  [
    'placeSquares',
    {
      areaPlots: 'garden',
      widthMin: '8',
      widthMax: '10',
      heightMin: '6',
      heightMax: '7',
    },
  ],
  ['placeBuildings', { hedged: '0' }],
  [
    'plantOrchard',
    { areaPlots: 'garden', areaChance: '0.3', countMin: '', countMax: '' },
  ],
  [
    'plantVineyard',
    { areaPlots: 'garden', areaChance: '0.6', countMin: '', countMax: '' },
  ],
  'layYardTracks',
];

/** The yard of `generateFarmland`: one, in a field. */
const FARM_SQUARE: CardSpec = [
  'placeSquares',
  {
    areaPlots: 'garden,block',
    widthMin: '8',
    widthMax: '10',
    heightMin: '6',
    heightMax: '7',
  },
];

/** The crops of `generateFarmland`, in a share of the fields each. */
const FARM_CROPS: CardSpec[] = [
  [
    'plantOrchard',
    {
      areaPlots: 'garden,block',
      areaChance: '0.3',
      countMin: '',
      countMax: '',
    },
  ],
  [
    'plantVineyard',
    {
      areaPlots: 'garden,block',
      areaChance: '0.6',
      countMin: '',
      countMax: '',
    },
  ],
];

/** The lanes of `generateFarmland`. */
const FARM_LANES: CardSpec = [
  'layStreets',
  {
    mainWidthMin: '2',
    mainWidthMax: '2',
    laneWidthMin: '1',
    laneWidthMax: '1',
    blockDepthMin: '10',
    blockDepthMax: '22',
    blockLength: '34',
  },
];

/** The steps of `generateFarmland`, with its defaults. */
const FARMLAND: CardSpec[] = [
  FARM_LANES,
  ['layHedges', { around: '1', split: '0' }],
  FARM_SQUARE,
  ['placeBuildings', { along: 'squares' }],
  ...FARM_CROPS,
];

/** Farm buildings, as the template editor exports them: a barn, a henhouse and a pigsty, all facing the yard. */
const FARM_TEMPLATES = JSON.stringify([
  {
    name: 'barn',
    placement: 'square',
    rotate: [0, 90, 180, 270],
    cells: [
      [2, 2, 2, 2, 2, 2, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 2, 2, 4, 2, 2, 2],
    ],
  },
  {
    name: 'henhouse',
    placement: 'square',
    rotate: [0, 90, 180, 270],
    cells: [
      [2, 2, 2, 2],
      [2, 1, 1, 2],
      [2, 1, 1, 2],
      [2, 4, 2, 2],
    ],
  },
  {
    name: 'pigsty',
    placement: 'square',
    rotate: [0, 90, 180, 270],
    cells: [
      [2, 2, 2, 2, 2],
      [2, 1, 2, 1, 2],
      [2, 1, 1, 1, 2],
      [2, 2, 3, 2, 2],
    ],
  },
]);

/** The farmland of the preset with farm buildings from templates and a track. */
const FARMLAND_WITH_TEMPLATES: CardSpec[] = [
  FARM_LANES,
  ['layHedges', { around: '1', split: '0' }],
  FARM_SQUARE,
  ['placeBuildings', { along: 'squares', templates: FARM_TEMPLATES }],
  ...FARM_CROPS,
  ['layYardTracks', { clearance: '1' }],
];

/** A farmstead on its own in a vineyard, with a track to the world outside. */
const FARMSTEAD: CardSpec[] = [
  [
    'placeSquares',
    { widthMin: '8', widthMax: '10', heightMin: '6', heightMax: '7' },
  ],
  'placeBuildings',
  'plantVineyard',
  'layYardTracks',
];

/** A vineyard with a road through it, which clears the vines beside it. */
const VINEYARD_ROAD: CardSpec[] = [
  'plantVineyard',
  ['layRoads', { widthMin: '2', widthMax: '2', clearance: '1' }],
];

/** A town with one of its blocks taken as a churchyard: graves in a plot, then buildings along the rest. */
const TOWN_WITH_CHURCHYARD: CardSpec[] = [
  'layStreets',
  ['placeGraves', { areaPlots: 'block' }],
  'placeBuildings',
];

/** Every gate of a wall, opened as road. */
const OPEN_GATES: CardSpec = [
  'openExits',
  {
    at: 'gates',
    countMin: String(Number.MAX_SAFE_INTEGER),
    countMax: String(Number.MAX_SAFE_INTEGER),
    tile: '5',
  },
];

/** A town with some lots left empty, and a hedge round each, with a gate in every side. */
const TOWN_WITH_LOTS: CardSpec[] = [
  'layStreets',
  ['placeBuildings', { fill: '0.6' }],
  [
    'layTownWall',
    {
      areaPlots: 'lot',
      countMin: '',
      countMax: '',
      inset: '0',
      gateWidthMin: '1',
      gateWidthMax: '1',
      tile: '4',
    },
  ],
  OPEN_GATES,
];

/** A town round a market square. */
const TOWN_WITH_SQUARE: CardSpec[] = [
  'placeSquares',
  'layStreets',
  'placeBuildings',
];

/** The steps of `generateTown`, with its defaults: every gate opened as road. */
const WALLED_TOWN: CardSpec[] = [
  'layTownWall',
  'placeSquares',
  'layStreets',
  'placeBuildings',
  OPEN_GATES,
];

/** The town of the preset with `avenues` and `hedges`: boulevards, hedged gardens and parks. */
const TOWN_WITH_TREES: CardSpec[] = [
  'layTownWall',
  'placeSquares',
  'layStreets',
  'layHedges',
  ['placeBuildings', { hedged: '0.7' }],
  ['layAvenues', { on: 'road', roads: 'main' }],
  OPEN_GATES,
];

/** The steps of `generateGraveyard`, with its defaults: every gate opened as road. */
const GRAVEYARD: CardSpec[] = [
  [
    'layTownWall',
    {
      inset: '0',
      totalGatesMin: '1',
      totalGatesMax: '2',
      gateWidthMin: '2',
      gateWidthMax: '2',
    },
  ],
  [
    'layStreets',
    {
      mainWidthMin: '2',
      mainWidthMax: '2',
      laneWidthMin: '1',
      laneWidthMax: '1',
      irregularity: '0.1',
      throughGates: false,
    },
  ],
  ['layAvenues', { roads: 'main' }],
  ['layHedges', { around: '0.25', split: '0.1' }],
  'placeTombs',
  'placeGraves',
  OPEN_GATES,
];

/** Special buildings of a town, as the template editor exports them: a church with an apse and a guildhall on the streets, a town hall facing the square and a pavilion in it. */
const TOWN_TEMPLATES = JSON.stringify([
  {
    name: 'church',
    rotate: [0, 90, 180, 270],
    setback: { min: 0, max: 1 },
    cells: [
      [0, 2, 2, 2, 2, 2, 0],
      [2, 2, 1, 1, 1, 2, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [5, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 2, 2, 4, 2, 2, 2],
    ],
  },
  {
    name: 'guildhall',
    rotate: [0, 90, 180, 270],
    cells: [
      [2, 2, 2, 2, 2, 2, 2, 2],
      [2, 1, 1, 1, 2, 1, 1, 2],
      [2, 1, 1, 1, 3, 1, 1, 2],
      [2, 1, 1, 1, 2, 1, 1, 2],
      [2, 2, 2, 4, 2, 2, 2, 2],
    ],
  },
  {
    name: 'town hall',
    placement: 'square',
    rotate: [0, 90, 180, 270],
    cells: [
      [2, 2, 2, 2, 2, 2, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 2, 2, 4, 2, 2, 2],
    ],
  },
  {
    name: 'pavilion',
    placement: 'inSquare',
    cells: [
      [2, 3, 2],
      [3, 1, 3],
      [2, 3, 2],
    ],
  },
]);

/** The town of the preset, with special buildings from templates. */
const TOWN_WITH_TEMPLATES: CardSpec[] = [
  'layTownWall',
  'placeSquares',
  'layStreets',
  ['placeBuildings', { templates: TOWN_TEMPLATES }],
  OPEN_GATES,
];

/** Hills: heather (a tile of the game's own, 130), a few trees, a stream, a track one tile wide, ridges of rock, a stone circle and footbridges. */
const HILLS: CardSpec[] = [
  [
    'plantTrees',
    {
      scaleX: '15',
      scaleY: '15',
      densityMin: '0',
      densityMax: '0.3',
      tile: '130',
    },
  ],
  ['plantTrees', { densityMin: '0', densityMax: '0.02' }],
  'layStreams',
  ['layRoads', { widthMin: '1', widthMax: '1' }],
  'layRidges',
  ['placeTemplates', { kind: 'stones', clearing: false, margin: '0' }],
  'layFootbridges',
];

/** A coast: trees, the sea on the right with a beach, a stream that runs into it, a road that ends at the beach, and footbridges. */
const COAST: CardSpec[] = [
  'plantTrees',
  ['layShore', { angle: '0' }],
  ['layStreams', { angle: '0' }],
  ['layRoads', { angle: '30' }],
  'layFootbridges',
];

/** The same coast, with a river that widens into an estuary. */
const ESTUARY: CardSpec[] = [
  'plantTrees',
  ['layShore', { angle: '0' }],
  ['layStreams', { angle: '0', widthMin: '2', widthMax: '3', estuary: true }],
  ['layRoads', { angle: '90' }],
  'layFootbridges',
];

/** The same coast, with a wide river that splits into a delta. */
const DELTA: CardSpec[] = [
  'plantTrees',
  ['layShore', { angle: '0' }],
  ['layStreams', { angle: '0', widthMin: '4', widthMax: '6', delta: true }],
  ['layRoads', { angle: '90' }],
  'layFootbridges',
];

/** The coast with huts drawn to the beach. */
const BEACH_HUTS: CardSpec[] = [
  'plantTrees',
  ['layShore', { angle: '0' }],
  ['layStreams', { angle: '0' }],
  ['layRoads', { angle: '30' }],
  [
    'placeTemplates',
    {
      kind: 'hut',
      countMin: '3',
      countMax: '5',
      margin: '0',
      clearing: false,
      terrain: 'beach',
      affinity: '0.5',
    },
  ],
  'layFootbridges',
];

/** A village: trees, a road with two branches, and free-standing buildings along them. */
const VILLAGE: CardSpec[] = [
  'plantTrees',
  ['layRoads', { branches: '2' }],
  ['placeBuildings', { joined: '0' }],
];

/** The tunnels of the cave and mine presets: single-width veins that only join the pieces. */
const TUNNELS: CardSpec = [
  'digVeins',
  { density: '0', veinWidthMin: '1', veinWidthMax: '1' },
];

/** The steps of `generateMine`, with its defaults. It is dug out of wall, so the base tile is set to wall. */
const MINE: CardSpec[] = ['digFishbone'];

/** The steps of `generateMine` with `caverns: {}`: the caverns get the preset's defaults, which differ from the step's. */
const MINE_WITH_CAVERNS: CardSpec[] = [
  'digFishbone',
  [
    'digNoiseCave',
    {
      scaleX: '7',
      scaleY: '7',
      largestOnly: true,
      areaWidthMin: '12',
      areaWidthMax: '24',
      areaHeightMin: '12',
      areaHeightMax: '24',
      placement: 'beside',
    },
  ],
  TUNNELS,
];

/** The steps of `generateCave`, with its defaults. It is dug out of wall too. */
const CAVE: CardSpec[] = ['digCellularCave', TUNNELS];

/** The steps of `generateNoiseCave`, with its defaults. */
const NOISE_CAVE: CardSpec[] = ['digNoiseCave', TUNNELS];

/** The steps of `generateMaze`, with its defaults. It is carved out of wall too. */
const MAZE: CardSpec[] = ['digMaze'];

/** The steps of `generateMaze` with rooms and exits, the exits on the lattice so their doors face the cells of the maze. */
const MAZE_WITH_ROOMS: CardSpec[] = [
  ['placeMazeRooms', { roomCountMin: '3', roomCountMax: '5' }],
  'digMaze',
  'openMazeRooms',
  ['openExits', { lattice: true }],
];

/** The steps of `generateRoomDungeon`, with its defaults. It is carved out of wall too. */
const DUNGEON: CardSpec[] = ['placeScatteredRooms', 'digCorridors'];

/** The steps of `generateDigDungeon`, with its defaults. It is carved out of wall too. */
const GROWN_DUNGEON: CardSpec[] = ['placeClusteredRooms', 'digCorridors'];

/** Rooms scattered round a pillar hall and a noise cavern, which `digCorridors` joins as stand-ins: the features run of check:dungeon. */
const DUNGEON_WITH_FEATURES: CardSpec[] = [
  [
    'digPillarHalls',
    {
      areaWidthMin: '16',
      areaWidthMax: '16',
      areaHeightMin: '12',
      areaHeightMax: '12',
    },
  ],
  [
    'digNoiseCave',
    {
      largestOnly: true,
      areaWidthMin: '14',
      areaWidthMax: '18',
      areaHeightMin: '10',
      areaHeightMax: '14',
    },
  ],
  'placeScatteredRooms',
  'digCorridors',
];

/** A cavern in part of the map and a few rooms, joined by cave tunnels that enter the rooms through their potential exits. */
const CAVE_WITH_ROOMS: CardSpec[] = [
  [
    'digCellularCave',
    {
      areaWidthMin: '24',
      areaWidthMax: '24',
      areaHeightMin: '16',
      areaHeightMax: '16',
    },
  ],
  ['placeScatteredRooms', { roomCountMin: '4', roomCountMax: '6' }],
  TUNNELS,
];

/** A cell block or two, then rooms round them, joined by corridors that enter each block at its entrance. */
const PRISON: CardSpec[] = [
  ['placeCellBlocks', { blocksMin: '1', blocksMax: '2', guardRoom: true }],
  'placeScatteredRooms',
  'digCorridors',
];

/** The prison on the lattice, which every step is given, on a map of odd size. */
const LATTICE_PRISON: CardSpec[] = [
  [
    'placeCellBlocks',
    { blocksMin: '1', blocksMax: '2', guardRoom: true, placement: 'lattice' },
  ],
  ['placeScatteredRooms', { placement: 'lattice' }],
  ['digCorridors', { placement: 'lattice' }],
];

/** A sewer, then rooms in the rock round it, joined by corridors that reach its walkways, and a way out at an outfall or two. */
const SEWER: CardSpec[] = [
  'digSewers',
  'placeScatteredRooms',
  'digCorridors',
  ['openExits', { at: 'outfalls' }],
];

/** The same with a cistern or two. */
const SEWER_WITH_CISTERNS: CardSpec[] = [
  ['digSewers', { cisternsMin: '1', cisternsMax: '2' }],
  ...SEWER.slice(1),
];

/** A catacomb in the middle part of the map, then rooms round it, joined by corridors that reach its galleries on its boundary. */
const CATACOMBS: CardSpec[] = [
  [
    'digCatacombs',
    {
      areaWidthMin: '36',
      areaWidthMax: '44',
      areaHeightMin: '24',
      areaHeightMax: '28',
    },
  ],
  'placeScatteredRooms',
  'digCorridors',
];

/** A crypt of 5 by 3 behind a door, in any rotation, two or three of them. */
const CRYPT_TEMPLATES = JSON.stringify([
  {
    name: 'crypt',
    cells: [
      [2, 2, 2, 2, 2, 2, 2],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 1, 1, 1, 1, 4],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 2, 2, 2, 2, 2, 2],
    ],
    count: { min: 2, max: 3 },
    rotate: [0, 90, 180, 270],
  },
]);

/** Rooms first, then a catacomb on the whole map with crypts, which routes round the rooms and enters them, and corridors for the rooms it could not enter. */
const CATACOMBS_WITH_CRYPTS: CardSpec[] = [
  ['placeScatteredRooms', { roomCountMin: '3', roomCountMax: '5' }],
  ['digCatacombs', { templates: CRYPT_TEMPLATES }],
  'digCorridors',
];

/** A catacomb on the whole map, mirrored four ways, with a crypt in each quarter. */
const SYMMETRIC_CATACOMBS: CardSpec[] = [
  [
    'digCatacombs',
    {
      symmetry: 'both',
      templates: JSON.stringify(
        (JSON.parse(CRYPT_TEMPLATES) as object[]).map((template) => ({
          ...template,
          count: { min: 1, max: 1 },
        })),
      ),
      templateSymmetry: true,
    },
  ],
];

/** Outlines a tile. */
function mark(
  context: CanvasRenderingContext2D,
  { x, y }: Point,
  color: string,
  tileSize: number,
): void {
  context.strokeStyle = color;
  context.lineWidth = Math.max(1, tileSize / 6);
  context.strokeRect(
    x * tileSize + 1,
    y * tileSize + 1,
    tileSize - 2,
    tileSize - 2,
  );
}

/** A place to measure the walk to: what the steps reported, its tiles, and where to write its distance. */
interface Place {
  name: string;
  tiles: Point[];
  center: Point;
}

/** A room by the floor `createRoomMap` gives it, written on the center of its box. */
function roomPlace(name: string, room: Area, floor: Point[]): Place {
  const { x, y, width, height } = room;
  return {
    name,
    tiles: floor,
    center: { x: x + Math.floor(width / 2), y: y + Math.floor(height / 2) },
  };
}

function pointPlace(name: string, point: Point): Place {
  return { name, tiles: [point], center: point };
}

/**
 * The places the steps reported, to measure the walk between: rooms, halls
 * and caverns first, by their floor from `createRoomMap` and in the order of
 * their ids, then clearings by their centers, and exits.
 */
function placesOf(shown: Snapshot): Place[] {
  const { extras, grid } = shown;
  const floors: Point[][] = (extras.rooms ?? []).map(() => []);
  roomMapOf(shown).forEach((id, tile) => {
    const x = tile % grid.width;
    floors[id]?.push({ x, y: (tile - x) / grid.width });
  });
  return [
    ...(extras.rooms ?? []).map((room, id) =>
      roomPlace(`${room.kind} ${String(room.id)}`, room, floors[id] ?? []),
    ),
    ...(extras.clearings ?? []).map(({ x, y }, index) =>
      pointPlace(`clearing ${String(index)}`, { x, y }),
    ),
    ...(extras.exits ?? []).map((exit, index) =>
      pointPlace(`exit ${String(index)}`, exit),
    ),
  ];
}

/** Writes the walk from the picked place to every other place on the map. */
function paintDistances(
  context: CanvasRenderingContext2D,
  shown: Snapshot,
  tileSize: number,
  show: FormData,
): void {
  if (!distanceLine) {
    return;
  }
  distanceLine.textContent = '';
  if (!show.has('showDistances')) {
    return;
  }
  // rooms only: the rooms, halls and caverns, which come first in `placesOf`
  const roomsOnly = show.get('between') === 'rooms';
  const places = placesOf(shown).slice(
    0,
    roomsOnly ? (shown.extras.rooms?.length ?? 0) : undefined,
  );
  const from = places[picked] ?? places[0];
  if (!from) {
    distanceLine.textContent = roomsOnly
      ? 'No rooms, halls or caverns to measure between.'
      : 'No rooms, halls, caverns, clearings or exits to measure between.';
    return;
  }
  const given = show.get('costs');
  const costs = typeof given === 'string' ? given.trim() : '';
  let row: number[];
  const started = performance.now();
  try {
    const options = {
      metric: show.get('metric') as DistanceMetric,
      costs: costs ? (JSON.parse(costs) as Partial<Record<Tile, number>>) : {},
    };
    const distances = roomsOnly
      ? measureRoomDistances(
          {
            grid: shown.grid,
            roomShapes: shown.extras.roomShapes ?? [],
          },
          options,
        )
      : measureDistances(
          shown.grid,
          places.map(({ tiles }) => tiles),
          options,
        );
    row = distances[places.indexOf(from)] ?? [];
  } catch (e) {
    distanceLine.textContent = `Distances: ${e instanceof Error ? e.message : String(e)}`;
    return;
  }
  const took = performance.now() - started;
  const farthest = Math.max(0, ...row);
  // a white outline round the picked place
  const xs = from.tiles.map(({ x }) => x);
  const ys = from.tiles.map(({ y }) => y);
  context.strokeStyle = Color.BrightWhite;
  context.lineWidth = Math.max(1, tileSize / 6);
  context.strokeRect(
    Math.min(...xs) * tileSize,
    Math.min(...ys) * tileSize,
    (Math.max(...xs) - Math.min(...xs) + 1) * tileSize,
    (Math.max(...ys) - Math.min(...ys) + 1) * tileSize,
  );
  // the distance on the center of every other place: red for the farthest,
  // yellow for at least 70% of it, gray for no way
  context.font = `bold ${String(Math.max(9, tileSize))}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  places.forEach((place, index) => {
    const distance = row[index] ?? -1;
    if (place === from) {
      return;
    }
    const text = distance < 0 ? '×' : String(Math.round(distance * 10) / 10);
    const cx = (place.center.x + 0.5) * tileSize;
    const cy = (place.center.y + 0.5) * tileSize;
    const width = context.measureText(text).width + 4;
    context.fillStyle = Color.Black;
    context.fillRect(
      cx - width / 2,
      cy - tileSize / 2 - 1,
      width,
      tileSize + 2,
    );
    context.fillStyle =
      distance < 0
        ? Color.BrightBlack
        : distance === farthest
          ? Color.BrightRed
          : distance >= 0.7 * farthest
            ? Color.BrightYellow
            : Color.BrightWhite;
    context.fillText(text, cx, cy);
  });
  const far = places
    .filter((_, index) => row[index] === farthest && farthest > 0)
    .map(({ name }) => name);
  distanceLine.textContent = [
    roomsOnly
      ? `Walking distances of measureRoomDistances from ${from.name}; click a room, hall or cavern to measure from it.`
      : `Walking distances of measureDistances from ${from.name}; click a room, hall, cavern, clearing or exit to measure from it.`,
    far.length > 0
      ? `Farthest: ${far.join(', ')} at ${String(Math.round(farthest * 10) / 10)}; yellow is at least 70% of that, × no way.`
      : 'Nothing else can be reached.',
    `${String(places.length)} places measured in ${took.toFixed(1)} ms.`,
  ].join(' ');
}

function paint(): void {
  if (!form || !overlays || !after || !display || !canvas || !context) {
    return;
  }
  // the overlays and the display only paint, so they are kept here
  store();
  const at = Number(after.value);
  const shown = snapshots[at];
  if (!shown) {
    return;
  }
  const tileSize = Number(new FormData(form).get('tileSize'));
  const show = new FormData(overlays);
  const { extras } = shown;
  drawGrid(
    canvas,
    context,
    shown.grid,
    tileSize,
    display.value as DisplayMode,
    [
      ...(show.has('showExits') ? (extras.exits ?? []) : []),
      // room openings without a door
      ...(show.has('showGaps')
        ? (extras.roomExits ?? [])
            .filter(({ door }) => !door)
            .map(({ position }) => position)
        : []),
    ],
  );
  if (show.has('showReserved')) {
    // a tinted square on every reserved tile, one color for each kind
    context.globalAlpha = 0.5;
    shown.reserved.forEach((kind, tile) => {
      if (kind !== Reserve.None) {
        context.fillStyle =
          kind === Reserve.Solid ? Color.Red : Color.BrightCyan;
        context.fillRect(
          (tile % shown.grid.width) * tileSize,
          Math.floor(tile / shown.grid.width) * tileSize,
          tileSize,
          tileSize,
        );
      }
    });
    context.globalAlpha = 1;
  }
  if (show.has('showClearings')) {
    // an outlined square on the center of every clearing
    for (const center of extras.clearings ?? []) {
      mark(context, center, Color.BrightYellow, tileSize);
    }
  }
  if (show.has('showTemplates')) {
    // an outline round the box of every template
    context.strokeStyle = Color.BrightMagenta;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { x, y, width, height } of extras.templates ?? []) {
      context.strokeRect(
        x * tileSize,
        y * tileSize,
        width * tileSize,
        height * tileSize,
      );
    }
  }
  if (show.has('showTunnels')) {
    // a small square on the middle line of every passage: red for a main
    // shaft, blue for every other tunnel
    for (const { kind, tiles } of extras.passages ?? []) {
      context.fillStyle = kind === 'shaft' ? Color.BrightRed : Color.BrightBlue;
      for (const { x, y } of tiles) {
        context.fillRect(
          x * tileSize + tileSize / 3,
          y * tileSize + tileSize / 3,
          tileSize / 3,
          tileSize / 3,
        );
      }
    }
  }
  if (show.has('showHalls')) {
    // an outline round the box of every hall
    context.strokeStyle = Color.BrightYellow;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { x, y, width, height } of (extras.rooms ?? []).filter(
      ({ kind }) => kind === 'pillarHall',
    )) {
      context.strokeRect(
        x * tileSize,
        y * tileSize,
        width * tileSize,
        height * tileSize,
      );
    }
  }
  if (show.has('showCaverns')) {
    // an outline round the area of every cave
    context.strokeStyle = Color.BrightCyan;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { x, y, width, height } of (extras.roomGroups ?? []).flatMap(
      (group) => (group.kind === 'cave' ? [group.area] : []),
    )) {
      context.strokeRect(
        x * tileSize,
        y * tileSize,
        width * tileSize,
        height * tileSize,
      );
    }
  }
  if (show.has('showRooms')) {
    // an outline round the floor of every room, but the halls and caverns,
    // which have overlays of their own
    context.strokeStyle = Color.BrightGreen;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { x, y, width, height } of (extras.rooms ?? []).filter(
      (room) => !isFeatureRoom(room),
    )) {
      context.strokeRect(
        x * tileSize,
        y * tileSize,
        width * tileSize,
        height * tileSize,
      );
    }
  }
  if (show.has('showSewers')) {
    // an outline round every chamber of a sewer, yellow, and every cistern,
    // cyan, and a mark on every mouth: red on the water, yellow on the wall it
    // meets, and green on the way out of every outfall
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { kind, x, y, width, height } of (extras.rooms ?? []).filter(
      ({ kind }) => kind === 'sewerChamber' || kind === 'cistern',
    )) {
      context.strokeStyle =
        kind === 'cistern' ? Color.BrightCyan : Color.BrightYellow;
      context.strokeRect(
        x * tileSize,
        y * tileSize,
        width * tileSize,
        height * tileSize,
      );
    }
    for (const group of extras.roomGroups ?? []) {
      if (group.kind === 'sewer') {
        for (const { position, wall } of group.mouths) {
          mark(context, position, Color.BrightRed, tileSize);
          if (wall) {
            mark(context, wall, Color.BrightYellow, tileSize);
          }
        }
        for (const { position } of group.outfalls) {
          mark(context, position, Color.BrightGreen, tileSize);
        }
      }
    }
  }
  if (show.has('showCatacombs')) {
    // an outline round the floor of every segment of a catacomb's galleries,
    // yellow on a main gallery and cyan on a side one, solid when its walls
    // are lined with niches or chambers and dashed when they are bare, a
    // magenta mark on every niche, a green outline round every burial
    // chamber, red when it closes a dead end, and a white one round every
    // crypt, walls included
    context.lineWidth = Math.max(1, tileSize / 8);
    for (const group of extras.roomGroups ?? []) {
      if (group.kind === 'catacomb') {
        for (const { floor, main, character } of group.segments) {
          context.strokeStyle = main ? Color.BrightYellow : Color.BrightCyan;
          context.setLineDash(
            character === 'bare' ? [tileSize / 3, tileSize / 4] : [],
          );
          context.strokeRect(
            floor.x * tileSize + 1,
            floor.y * tileSize + 1,
            floor.width * tileSize - 2,
            floor.height * tileSize - 2,
          );
        }
        context.setLineDash([]);
        for (const { tiles } of group.niches) {
          for (const tile of tiles) {
            mark(context, tile, Color.BrightMagenta, tileSize);
          }
        }
        for (const { room, deadEnd } of group.chambers) {
          const floor = extras.rooms?.[room];
          if (floor) {
            context.strokeStyle = deadEnd ? Color.BrightRed : Color.BrightGreen;
            context.strokeRect(
              floor.x * tileSize + 1,
              floor.y * tileSize + 1,
              floor.width * tileSize - 2,
              floor.height * tileSize - 2,
            );
          }
        }
        context.strokeStyle = Color.BrightWhite;
        for (const id of group.crypts) {
          const box = extras.rooms?.[id];
          if (box) {
            context.strokeRect(
              box.x * tileSize + 1,
              box.y * tileSize + 1,
              box.width * tileSize - 2,
              box.height * tileSize - 2,
            );
          }
        }
      }
    }
  }
  if (show.has('showBlocks')) {
    // an outline round the footprint of every cell block, its tunnel and its
    // guard room, walls included, and a mark on its entrance
    context.strokeStyle = Color.BrightMagenta;
    context.lineWidth = Math.max(1, tileSize / 6);
    const blocks = (extras.roomGroups ?? []).flatMap((group) =>
      group.kind === 'cellBlock' ? [group] : [],
    );
    const guards = (extras.rooms ?? [])
      .filter(({ kind }) => kind === 'guardRoom')
      .map(({ x, y, width, height }) => ({
        x: x - 1,
        y: y - 1,
        width: width + 2,
        height: height + 2,
      }));
    const tunnels = blocks.flatMap(({ tunnel }) =>
      // between its walls, across a tunnel that is one tile wide
      tunnel
        ? [
            tunnel.height === 1
              ? { ...tunnel, y: tunnel.y - 1, height: 3 }
              : { ...tunnel, x: tunnel.x - 1, width: 3 },
          ]
        : [],
    );
    for (const box of [
      ...blocks.map(({ footprint }) => footprint),
      ...guards,
      ...tunnels,
    ]) {
      context.strokeRect(
        box.x * tileSize,
        box.y * tileSize,
        box.width * tileSize,
        box.height * tileSize,
      );
    }
    for (const { entrance } of blocks) {
      mark(context, entrance, Color.BrightYellow, tileSize);
    }
  }
  if (show.has('showTownBlocks')) {
    // an outline round every block of a town
    context.strokeStyle = Color.BrightMagenta;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { x, y, width, height } of extras.blocks ?? []) {
      context.strokeRect(
        x * tileSize + 1,
        y * tileSize + 1,
        width * tileSize - 2,
        height * tileSize - 2,
      );
    }
  }
  if (show.has('showPlots')) {
    // an outline inside every plot, white while no step has claimed it
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { area, usedBy } of extras.plots ?? []) {
      context.strokeStyle =
        usedBy === undefined ? Color.BrightWhite : Color.BrightBlack;
      context.strokeRect(
        area.x * tileSize + tileSize / 2,
        area.y * tileSize + tileSize / 2,
        (area.width - 1) * tileSize,
        (area.height - 1) * tileSize,
      );
    }
  }
  if (show.has('showGates')) {
    // an outline round every gate of a town wall
    context.strokeStyle = Color.BrightYellow;
    context.lineWidth = Math.max(1, tileSize / 6);
    for (const { area } of (extras.townWalls ?? []).flatMap(
      ({ gates }) => gates,
    )) {
      context.strokeRect(
        area.x * tileSize,
        area.y * tileSize,
        area.width * tileSize,
        area.height * tileSize,
      );
    }
  }
  if (show.has('showStreetEnds')) {
    // an outlined square on every tile where a street runs off its area
    for (const end of extras.streetEnds ?? []) {
      for (let i = 0; i < end.width; ++i) {
        const across = end.side === 'top' || end.side === 'bottom';
        mark(
          context,
          { x: end.x + (across ? i : 0), y: end.y + (across ? 0 : i) },
          Color.BrightCyan,
          tileSize,
        );
      }
    }
  }
  if (show.has('showStart') && extras.start) {
    // a green square on the cell the maze was carved from
    context.fillStyle = Color.BrightGreen;
    context.fillRect(
      extras.start.x * tileSize + tileSize / 4,
      extras.start.y * tileSize + tileSize / 4,
      tileSize / 2,
      tileSize / 2,
    );
  }
  if (show.has('showJunctions')) {
    // a red square on every junction
    context.fillStyle = '#d23c3c';
    for (const { x, y } of extras.junctions ?? []) {
      context.fillRect(
        x * tileSize + tileSize / 4,
        y * tileSize + tileSize / 4,
        tileSize / 2,
        tileSize / 2,
      );
    }
  }
  // what layRoads traced belongs to the map from that step on
  const roadsAt = snapshots.findIndex(({ name }) => name === 'layRoads');
  if (traced && roadsAt !== -1 && at >= roadsAt) {
    if (show.has('showGrown')) {
      // a small dot on every tile of a road as it was grown
      context.fillStyle = Color.BrightMagenta;
      for (const { x, y } of traced.grown.flat()) {
        context.fillRect(
          x * tileSize + tileSize / 3,
          y * tileSize + tileSize / 3,
          tileSize / 3,
          tileSize / 3,
        );
      }
    }
    if (show.has('showPlans')) {
      // outlined squares on the ends of the roads and where they cross water
      for (const { start, end, crossings } of traced.plans) {
        mark(context, start, Color.BrightCyan, tileSize);
        mark(context, end, Color.BrightCyan, tileSize);
        for (const { approach, entry, exit, departure } of crossings) {
          mark(context, approach, Color.BrightCyan, tileSize);
          mark(context, departure, Color.BrightCyan, tileSize);
          mark(context, entry, Color.BrightYellow, tileSize);
          mark(context, exit, Color.BrightYellow, tileSize);
        }
      }
    }
  }
  paintDistances(context, shown, tileSize, show);
  paintPointedRoom(context, shown, tileSize);
}

/** Runs the steps in the list and shows the last attempt. */
function render(): void {
  if (!form || !after || !error || !stats || !failures) {
    return;
  }
  store();
  const data = new FormData(form);
  const value = (name: string): number => Number(data.get(name));
  const kept = after.value;
  // a view of the last step follows the last step, as steps are added or moved
  const followsLast = kept === '' || Number(kept) === after.options.length - 1;

  let summary = '';
  let failed: { attempt: number; step: string; error: unknown }[] = [];
  snapshots = [];
  traced = undefined;
  try {
    // a bad option throws when its step is made
    const made = cards.map(({ def, values }) => def.make(new Values(values)));
    const steps = made.map(({ step }) => step);
    const base = {
      width: value('width'),
      height: value('height'),
      tile: value('baseTile') as Tile,
    };
    if (code) {
      code.textContent = mapCode({
        ...base,
        attempts: value('attempts'),
        steps: made.map(({ step, options }) => ({
          name: step.stepName,
          options,
        })),
      });
    }
    const makeBase = emptyMap(base);
    const run = pipeline(
      () => {
        // a new attempt starts here, so keep the snapshots of the last one only
        const state = makeBase();
        traced = undefined;
        snapshots = [
          {
            name: 'base',
            grid: state.grid.clone(),
            reserved: state.reserved.slice(),
            extras: {},
          },
        ];
        return state;
      },
      steps,
      {
        random: mulberry32(value('seed')),
        attempts: value('attempts'),
        trace: (_name, traceData) => {
          traced = traceData as { grown: Point[][]; plans: CrossingPlan[] };
        },
        onStep: (name, state) => {
          const extras = state as unknown as Partial<Extras>;
          snapshots.push({
            name,
            grid: state.grid.clone(),
            reserved: state.reserved.slice(),
            extras: {
              clearings: extras.clearings,
              templates: extras.templates,
              junctions: extras.junctions,
              exits: extras.exits,
              passages: extras.passages,
              rooms: extras.rooms,
              roomExits: extras.roomExits,
              roomGroups: extras.roomGroups,
              roomShapes: extras.roomShapes,
              start: extras.start,
              blocks: extras.blocks,
              plots: extras.plots,
              streetEnds: extras.streetEnds,
              townWalls: extras.townWalls,
            },
          });
        },
      },
    );
    const done = run as unknown as Partial<Record<string, unknown[]>>;
    const counts = [
      'roads',
      'streams',
      'bridges',
      'clearings',
      'templates',
      'passages',
      'rooms',
      'roomExits',
      'roomGroups',
    ]
      .filter((name) => done[name])
      .map((name) => `${String(done[name]?.length)} ${name}`);
    // the regions of floor of the finished map, which says whether it is in one piece
    const regions = findCaveRegions(run.grid).length;
    // the rooms by kind, which tells apart what the room steps made
    const kinds = new Map<string, number>();
    for (const { kind } of (done.rooms ?? []) as Room[]) {
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    }
    summary = [
      `${String(run.attempts)} attempt(s), ${String(run.failures.length)} failure(s)`,
      ...counts,
      ...(kinds.size > 0
        ? [
            `rooms by kind: ${[...kinds].map(([kind, count]) => `${String(count)} ${kind}`).join(', ')}`,
          ]
        : []),
      ...(regions > 0 ? [`${String(regions)} regions of floor`] : []),
    ].join(', ');
    failed = run.failures;
    error.textContent = '';
  } catch (e) {
    error.textContent = e instanceof Error ? e.message : String(e);
  }

  after.replaceChildren(
    ...snapshots.map(({ name }, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = `${String(index)}: ${name}`;
      return option;
    }),
  );
  after.value =
    !followsLast && snapshots[Number(kept)]
      ? kept
      : String(snapshots.length - 1);
  stats.textContent = summary;
  failures.textContent = failed
    .map(
      ({ attempt, step: name, error: e }) =>
        `attempt ${String(attempt)}: step "${name}" threw ${e instanceof Error ? e.message : String(e)}`,
    )
    .join('\n');
  paint();
}

/** Makes the control of a field. */
function control(card: Card, field: Field): HTMLLabelElement {
  const label = document.createElement('label');
  label.append(field.label);
  const input =
    field.type === 'select'
      ? document.createElement('select')
      : field.type === 'json'
        ? document.createElement('textarea')
        : document.createElement('input');
  input.dataset.field = field.key;
  if (input instanceof HTMLSelectElement) {
    for (const [value, text] of field.options ?? []) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      input.append(option);
    }
  } else if (input instanceof HTMLInputElement) {
    input.type = field.type;
    for (const [name, attribute] of Object.entries(field.attrs ?? {})) {
      input.setAttribute(name, attribute);
    }
  }
  const current = card.values[field.key] ?? field.value;
  if (input instanceof HTMLInputElement && field.type === 'checkbox') {
    input.checked = current === true;
  } else {
    input.value = String(current);
  }
  label.append(input);
  if (field.type === 'json') {
    label.classList.add('wide');
  }
  return label;
}

/** Draws the list of cards again, after a step was added, moved or removed. */
function renderCards(): void {
  list?.replaceChildren(
    ...cards.map((card, index) => {
      const box = document.createElement('details');
      box.className = 'step';
      box.dataset.index = String(index);
      box.open = !card.folded;
      box.addEventListener('toggle', () => {
        card.folded = !box.open;
      });
      const head = document.createElement('summary');
      const title = document.createElement('strong');
      title.textContent = `${String(index + 1)}. ${card.def.name}`;
      const summary = document.createElement('span');
      summary.textContent = card.def.summary;
      head.append(title, summary);
      for (const [action, text] of [
        ['up', '↑'],
        ['down', '↓'],
        ['remove', '×'],
      ] as const) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.action = action;
        button.textContent = text;
        head.append(button);
      }
      const fields = document.createElement('div');
      fields.className = 'fields';
      fields.append(...card.def.fields.map((field) => control(card, field)));
      box.append(head, fields);
      return box;
    }),
  );
}

function setCards(specs: readonly CardSpec[]): void {
  cards = specs.flatMap((spec) =>
    typeof spec === 'string'
      ? (newCard(spec) ?? [])
      : (newCard(spec[0], spec[1]) ?? []),
  );
  renderCards();
  render();
}

addKind?.replaceChildren(
  ...STEP_DEFS.map(({ name }) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    return option;
  }),
);
document.querySelector('#add-step')?.addEventListener('click', () => {
  const card = addKind && newCard(addKind.value);
  if (card) {
    cards.push(card);
    renderCards();
    render();
  }
});
document.querySelector('#load-forest')?.addEventListener('click', () => {
  setCards(FOREST);
});
/** Loads steps that dig out of rock, on a base of wall. */
function setWallCards(specs: readonly CardSpec[]): void {
  const base = form?.elements.namedItem('baseTile');
  if (base instanceof HTMLSelectElement) {
    base.value = String(Tile.Wall);
  }
  setCards(specs);
}

/** Loads steps that build on open ground, on a base of grass. */
function setGrassCards(specs: readonly CardSpec[]): void {
  const base = form?.elements.namedItem('baseTile');
  if (base instanceof HTMLSelectElement) {
    base.value = String(Tile.Grass);
  }
  setCards(specs);
}

document
  .querySelector('#load-riparian-forest')
  ?.addEventListener('click', () => {
    setGrassCards(RIPARIAN_FOREST);
  });
document.querySelector('#load-swamp')?.addEventListener('click', () => {
  setGrassCards(SWAMP);
});
document.querySelector('#load-swamp-stream')?.addEventListener('click', () => {
  setGrassCards(SWAMP_STREAM);
});
document.querySelector('#load-swamp-huts')?.addEventListener('click', () => {
  setGrassCards(SWAMP_HUTS);
});
document.querySelector('#load-town-streets')?.addEventListener('click', () => {
  setGrassCards(TOWN_STREETS);
});
document.querySelector('#load-town')?.addEventListener('click', () => {
  setGrassCards(TOWN);
});
document.querySelector('#load-town-lots')?.addEventListener('click', () => {
  setGrassCards(TOWN_WITH_LOTS);
});
document.querySelector('#load-town-woods')?.addEventListener('click', () => {
  setGrassCards(TOWN_WITH_WOODS);
});
document
  .querySelector('#load-town-churchyard')
  ?.addEventListener('click', () => {
    setGrassCards(TOWN_WITH_CHURCHYARD);
  });
document.querySelector('#load-town-square')?.addEventListener('click', () => {
  setGrassCards(TOWN_WITH_SQUARE);
});
document.querySelector('#load-walled-town')?.addEventListener('click', () => {
  setGrassCards(WALLED_TOWN);
});
document.querySelector('#load-orchard')?.addEventListener('click', () => {
  setGrassCards(ORCHARD);
});
document
  .querySelector('#load-hedged-orchards')
  ?.addEventListener('click', () => {
    setGrassCards(HEDGED_ORCHARDS);
  });
document.querySelector('#load-vineyard')?.addEventListener('click', () => {
  setGrassCards(VINEYARD);
});
document
  .querySelector('#load-vineyard-fields')
  ?.addEventListener('click', () => {
    setGrassCards(VINEYARD_FIELDS);
  });
document.querySelector('#load-mixed-fields')?.addEventListener('click', () => {
  setGrassCards(MIXED_FIELDS);
});
document.querySelector('#load-farmyard')?.addEventListener('click', () => {
  setGrassCards(FARMYARD);
});
document.querySelector('#load-farmland')?.addEventListener('click', () => {
  setGrassCards(FARMLAND);
});
document
  .querySelector('#load-farmland-templates')
  ?.addEventListener('click', () => {
    setGrassCards(FARMLAND_WITH_TEMPLATES);
  });
document.querySelector('#load-farmstead')?.addEventListener('click', () => {
  setGrassCards(FARMSTEAD);
});
document.querySelector('#load-vineyard-road')?.addEventListener('click', () => {
  setGrassCards(VINEYARD_ROAD);
});
document.querySelector('#load-graveyard')?.addEventListener('click', () => {
  setGrassCards(GRAVEYARD);
});
document.querySelector('#load-town-trees')?.addEventListener('click', () => {
  setGrassCards(TOWN_WITH_TREES);
});
document
  .querySelector('#load-town-templates')
  ?.addEventListener('click', () => {
    setGrassCards(TOWN_WITH_TEMPLATES);
  });
document.querySelector('#load-hills')?.addEventListener('click', () => {
  setGrassCards(HILLS);
});
document.querySelector('#load-coast')?.addEventListener('click', () => {
  setGrassCards(COAST);
});
document.querySelector('#load-estuary')?.addEventListener('click', () => {
  setGrassCards(ESTUARY);
});
document.querySelector('#load-delta')?.addEventListener('click', () => {
  setGrassCards(DELTA);
});
document.querySelector('#load-beach-huts')?.addEventListener('click', () => {
  setGrassCards(BEACH_HUTS);
});
document.querySelector('#load-village')?.addEventListener('click', () => {
  setGrassCards(VILLAGE);
});
document.querySelector('#load-mine')?.addEventListener('click', () => {
  setWallCards(MINE);
});
document.querySelector('#load-mine-caverns')?.addEventListener('click', () => {
  setWallCards(MINE_WITH_CAVERNS);
});
document.querySelector('#load-cave')?.addEventListener('click', () => {
  setWallCards(CAVE);
});
document.querySelector('#load-noise-cave')?.addEventListener('click', () => {
  setWallCards(NOISE_CAVE);
});
document.querySelector('#load-maze')?.addEventListener('click', () => {
  setWallCards(MAZE);
});
document.querySelector('#load-maze-rooms')?.addEventListener('click', () => {
  setWallCards(MAZE_WITH_ROOMS);
});
document.querySelector('#load-dungeon')?.addEventListener('click', () => {
  setWallCards(DUNGEON);
});
/** Sets the size of the map to the one that check:dungeon measures. */
function setDungeonSize(): void {
  for (const [name, size] of [
    ['width', 61],
    ['height', 41],
  ] as const) {
    const input = form?.elements.namedItem(name);
    if (input instanceof HTMLInputElement) {
      input.value = String(size);
    }
  }
}

document.querySelector('#load-grown-dungeon')?.addEventListener('click', () => {
  setDungeonSize();
  setWallCards(GROWN_DUNGEON);
});
document
  .querySelector('#load-dungeon-features')
  ?.addEventListener('click', () => {
    setDungeonSize();
    setWallCards(DUNGEON_WITH_FEATURES);
  });
document.querySelector('#load-cave-rooms')?.addEventListener('click', () => {
  setDungeonSize();
  setWallCards(CAVE_WITH_ROOMS);
});
document.querySelector('#load-sewer')?.addEventListener('click', () => {
  setWallCards(SEWER);
});
document
  .querySelector('#load-sewer-cisterns')
  ?.addEventListener('click', () => {
    setWallCards(SEWER_WITH_CISTERNS);
  });
document.querySelector('#load-catacombs')?.addEventListener('click', () => {
  setWallCards(CATACOMBS);
});
document
  .querySelector('#load-catacombs-crypts')
  ?.addEventListener('click', () => {
    setWallCards(CATACOMBS_WITH_CRYPTS);
  });
document
  .querySelector('#load-catacombs-symmetric')
  ?.addEventListener('click', () => {
    setWallCards(SYMMETRIC_CATACOMBS);
  });
document.querySelector('#load-prison')?.addEventListener('click', () => {
  setWallCards(PRISON);
});
document
  .querySelector('#load-lattice-prison')
  ?.addEventListener('click', () => {
    setDungeonSize();
    setWallCards(LATTICE_PRISON);
  });
// the room cards take the templates as JSON, which the editor exports
if (templatePanel) {
  createTemplateEditor(templatePanel, () => undefined);
}

document.querySelector('#copy-code')?.addEventListener('click', () => {
  void navigator.clipboard.writeText(code?.textContent ?? '');
});
document.querySelector('#clear-steps')?.addEventListener('click', () => {
  setCards([]);
});

list?.addEventListener('click', (event) => {
  const target = event.target;
  const box =
    target instanceof HTMLElement && target.closest<HTMLElement>('.step');
  const action = target instanceof HTMLElement && target.dataset.action;
  const index = Number(box && box.dataset.index);
  if (!box || !action) {
    return;
  }
  // the buttons sit in the summary, which would fold the step otherwise
  event.preventDefault();
  const card = cards[index];
  if (action === 'remove') {
    cards.splice(index, 1);
  } else if (card) {
    const to = action === 'up' ? index - 1 : index + 1;
    const other = cards[to];
    if (other) {
      cards[to] = card;
      cards[index] = other;
    }
  }
  renderCards();
  render();
});
list?.addEventListener('input', (event) => {
  const target = event.target;
  const box =
    target instanceof HTMLElement && target.closest<HTMLElement>('.step');
  const card = box && cards[Number(box.dataset.index)];
  if (
    card &&
    (target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement) &&
    target.dataset.field
  ) {
    card.values[target.dataset.field] =
      target instanceof HTMLInputElement && target.type === 'checkbox'
        ? target.checked
        : target.value;
    render();
  }
});
form?.addEventListener('input', render);
// only the picture changes, so do not run the pipeline again
after?.addEventListener('input', paint);
display?.addEventListener('input', paint);
overlays?.addEventListener('input', paint);
/** The tile of the map under the mouse. */
function tileAt(event: MouseEvent, grid: Grid): Point | undefined {
  if (!canvas) {
    return undefined;
  }
  const bounds = canvas.getBoundingClientRect();
  const x = Math.floor(
    ((event.clientX - bounds.left) / bounds.width) * grid.width,
  );
  const y = Math.floor(
    ((event.clientY - bounds.top) / bounds.height) * grid.height,
  );
  return grid.inBounds(x, y) ? { x, y } : undefined;
}
// a click on a place measures the walking distances from it
canvas?.addEventListener('click', (event) => {
  const shown = snapshots[Number(after?.value)];
  const tile = shown && tileAt(event, shown.grid);
  if (!shown || !tile) {
    return;
  }
  const index = placesOf(shown).findIndex(({ tiles }) =>
    tiles.some(({ x, y }) => tile.x === x && tile.y === y),
  );
  if (index !== -1) {
    picked = index;
    paint();
  }
});
// the room under the mouse is painted again only when it changes
canvas?.addEventListener('mousemove', (event) => {
  const shown = snapshots[Number(after?.value)];
  if (!shown) {
    return;
  }
  const was = pointedRoom(shown);
  pointed = tileAt(event, shown.grid);
  if (pointedRoom(shown) !== was) {
    paint();
  }
});
canvas?.addEventListener('mouseleave', () => {
  const shown = snapshots[Number(after?.value)];
  const was = shown ? pointedRoom(shown) : -1;
  pointed = undefined;
  if (was !== -1) {
    paint();
  }
});
download?.addEventListener('click', () => {
  if (canvas) {
    downloadCanvas(canvas, 'angstloch-steps.png');
  }
});
// the steps and the settings of the last visit, or a forest on the first
const stored = restore();
if (stored) {
  restoreControls(stored.controls);
  setCards(stored.cards);
} else {
  setCards(FOREST);
}
