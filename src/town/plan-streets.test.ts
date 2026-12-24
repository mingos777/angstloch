import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import { mulberry32 } from '../test-helpers/mulberry32';
import { planStreets } from './plan-streets';
import type {
  PlanGate,
  StreetLayout,
  StreetPlan,
  StreetSettings,
} from './plan-streets';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const WIDTH = 80;
const HEIGHT = 40;

const DEFAULTS: StreetSettings = {
  openSides: ['top', 'right', 'bottom', 'left'],
  mainWidth: { min: 3, max: 3 },
  laneWidth: { min: 1, max: 2 },
  blockDepth: { min: 6, max: 14 },
  blockLength: 24,
  irregularity: 0.3,
};

function plan(settings: Partial<StreetSettings> = {}, seed = 1): StreetPlan {
  return planStreets(WIDTH, HEIGHT, mulberry32(seed), {
    ...DEFAULTS,
    ...settings,
  });
}

/** Every tile of the boxes, as indices. */
function tilesOf(boxes: readonly Area[]): number[] {
  return boxes.flatMap(({ x, y, width, height }) =>
    Array.from({ length: width * height }, (_, i) => {
      return (y + Math.floor(i / width)) * WIDTH + x + (i % width);
    }),
  );
}

/** How many of the street tiles a flood along edges reaches from the first. */
function reachedStreetTiles({ streets }: StreetPlan): [number, number] {
  const open = new Set(tilesOf(streets.map(({ area }) => area)));
  const [first] = open;
  if (first === undefined) {
    return [0, 0];
  }
  const seen = new Set([first]);
  for (const queue = [first]; queue.length > 0;) {
    const at = queue.pop() as number;
    const x = at % WIDTH;
    for (const next of [
      x > 0 ? at - 1 : -1,
      x < WIDTH - 1 ? at + 1 : -1,
      at - WIDTH,
      at + WIDTH,
    ]) {
      if (open.has(next) && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return [seen.size, open.size];
}

describe('planStreets', () => {
  it('joins every street to every other', () => {
    for (const openSides of [
      DEFAULTS.openSides,
      ['left'],
      ['top', 'left'],
      ['bottom', 'right'],
      ['top', 'bottom'],
    ] as const) {
      for (const seed of SEEDS) {
        // given
        const settings = { openSides, irregularity: 1 };

        // when
        const [reached, total] = reachedStreetTiles(plan(settings, seed));

        // then
        expect(reached, `${openSides.join()} seed ${String(seed)}`).toBe(total);
      }
    }
  });

  it('keeps the blocks off the streets and off each other, inside the area', () => {
    for (const seed of SEEDS) {
      // given
      const { streets, blocks } = plan({}, seed);

      // when
      const tiles = tilesOf([...streets.map(({ area }) => area), ...blocks]);

      // then
      expect(new Set(tiles).size).toBe(tiles.length);
      expect(tiles.every((at) => at >= 0 && at < WIDTH * HEIGHT)).toBe(true);
      for (const { x, y, width, height } of blocks) {
        expect(x + width <= WIDTH && y + height <= HEIGHT).toBe(true);
      }
    }
  });

  it('leaves no block shallower than blockDepth.min', () => {
    for (const seed of SEEDS) {
      // given
      const settings = { blockDepth: { min: 5, max: 9 } };

      // when
      const { blocks } = plan(settings, seed);

      // then
      for (const block of blocks) {
        expect(Math.min(block.width, block.height)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('cuts the blocks down to blockDepth.max and blockLength where there is room', () => {
    for (const seed of SEEDS) {
      // given
      const settings = { irregularity: 0 };

      // when
      const { blocks } = plan(settings, seed);

      // then
      for (const block of blocks) {
        expect(Math.min(block.width, block.height)).toBeLessThanOrEqual(14);
        expect(Math.max(block.width, block.height)).toBeLessThanOrEqual(24);
      }
    }
  });

  it('keeps the streets off the sides that are not open', () => {
    for (const seed of SEEDS) {
      // given
      const settings = { openSides: ['left'] as const };

      // when
      const { streets } = plan(settings, seed);

      // then
      for (const { area } of streets) {
        expect(area.y).toBeGreaterThan(0);
        expect(area.y + area.height).toBeLessThan(HEIGHT);
        expect(area.x + area.width).toBeLessThan(WIDTH);
      }
    }
  });

  it('reports the ends of the streets on the open sides', () => {
    for (const seed of SEEDS) {
      // given
      const settings = { openSides: ['top', 'right'] as const };

      // when
      const { streets, ends } = plan(settings, seed);

      // then
      const tiles = new Set(tilesOf(streets.map(({ area }) => area)));
      expect(ends.length).toBeGreaterThan(0);
      for (const end of ends) {
        expect(end.side === 'top' ? end.y : end.x).toBe(
          end.side === 'top' ? 0 : WIDTH - 1,
        );
        for (let i = 0; i < end.width; ++i) {
          const along =
            end.side === 'top'
              ? end.y * WIDTH + end.x + i
              : (end.y + i) * WIDTH + end.x;
          expect(tiles.has(along)).toBe(true);
        }
      }
    }
  });

  it('lays a spine and a main street from each side across it to the spine', () => {
    // given
    const settings = { irregularity: 0 };

    // when
    const { streets } = plan(settings);

    // then
    const mains = streets.filter(({ rank }) => rank === 'main');
    expect(mains.map(({ orientation }) => orientation)).toEqual([
      'horizontal',
      'vertical',
      'vertical',
    ]);
  });

  it('lines up the main streets across the spine at irregularity 0', () => {
    // given
    const settings = { irregularity: 0 };

    // when
    const { streets } = plan(settings);

    // then
    const crossing = streets.filter(
      ({ rank, orientation }) => rank === 'main' && orientation === 'vertical',
    );
    expect(new Set(crossing.map(({ area }) => area.x)).size).toBe(1);
  });

  it('runs the spine the way of the pair of sides that are both open', () => {
    // given
    const settings = { openSides: ['top', 'bottom', 'left'] as const };

    // when
    const { streets } = plan(settings);

    // then
    expect(streets[0]?.orientation).toBe('vertical');
  });

  it('lays streets that lead nowhere without an open side, all joined', () => {
    for (const seed of SEEDS) {
      // given
      const settings = { openSides: [] };

      // when
      const laid = plan(settings, seed);

      // then
      const [reached, total] = reachedStreetTiles(laid);
      expect(laid.streets[0]?.rank).toBe('main');
      expect(laid.ends).toEqual([]);
      expect(reached).toBe(total);
    }
  });

  it('ends some lanes short of a street at full irregularity', () => {
    // given
    const settings = { irregularity: 1 };

    // when
    const plans = SEEDS.map((seed) => plan(settings, seed));

    // then
    const tiles = (p: StreetPlan) =>
      new Set(tilesOf(p.streets.map(({ area }) => area)));
    const deadEnds = plans.flatMap((p) => {
      const roads = tiles(p);
      return p.streets.filter(({ rank, orientation, area }) => {
        if (rank !== 'lane') {
          return false;
        }
        // the tile past each end, in the map and not a street
        const past =
          orientation === 'horizontal'
            ? [
                [area.x - 1, area.y],
                [area.x + area.width, area.y],
              ]
            : [
                [area.x, area.y - 1],
                [area.x, area.y + area.height],
              ];
        return past.some(
          ([x = -1, y = -1]) =>
            x >= 0 &&
            y >= 0 &&
            x < WIDTH &&
            y < HEIGHT &&
            !roads.has(y * WIDTH + x),
        );
      });
    });
    expect(deadEnds.length).toBeGreaterThan(0);
  });

  it('gives a planned town the same streets for the same seed', () => {
    // given
    const seed = 7;

    // when
    const first = plan({}, seed);
    const second = plan({}, seed);

    // then
    expect(second).toEqual(first);
  });

  describe('with a square', () => {
    const SQUARE = { x: 33, y: 16, width: 12, height: 8 };

    const touches = (a: Area, b: Area) =>
      a.x <= b.x + b.width &&
      b.x <= a.x + a.width &&
      a.y <= b.y + b.height &&
      b.y <= a.y + a.height &&
      // not only at a corner
      (a.x < b.x + b.width && b.x < a.x + a.width
        ? true
        : a.y < b.y + b.height && b.y < a.y + a.height);

    function planWithSquare(settings: Partial<StreetSettings> = {}, seed = 1) {
      return planStreets(
        WIDTH,
        HEIGHT,
        mulberry32(seed),
        { ...DEFAULTS, ...settings },
        { square: SQUARE, walled: [], gates: [], wallStreet: false },
      );
    }

    it('leads a main street from each open side to the square', () => {
      for (const seed of SEEDS) {
        // given
        const settings = {};

        // when
        const { streets, ends } = planWithSquare(settings, seed);

        // then
        const mains = streets.filter(({ rank }) => rank === 'main');
        expect(mains.length).toBe(4);
        expect(new Set(ends.slice(0, 4).map(({ side }) => side)).size).toBe(4);
        for (const { area } of mains) {
          expect(touches(area, SQUARE)).toBe(true);
        }
      }
    });

    it('runs each main street flush with a side of the square', () => {
      for (const seed of SEEDS) {
        // given
        const settings = {};

        // when
        const { streets } = planWithSquare(settings, seed);

        // then
        for (const { area, orientation } of streets.filter(
          ({ rank }) => rank === 'main',
        )) {
          const flush =
            orientation === 'vertical'
              ? area.x === SQUARE.x ||
                area.x + area.width === SQUARE.x + SQUARE.width
              : area.y === SQUARE.y ||
                area.y + area.height === SQUARE.y + SQUARE.height;
          expect(flush).toBe(true);
        }
      }
    });

    it('stops the main streets short of the sides that are not open', () => {
      for (const seed of SEEDS) {
        // given
        const settings = { openSides: ['left', 'top'] as const };

        // when
        const { streets, ends } = planWithSquare(settings, seed);

        // then
        const mains = streets.filter(({ rank }) => rank === 'main');
        expect(mains.length).toBe(4);
        for (const { area } of mains) {
          expect(area.x + area.width).toBeLessThan(WIDTH);
          expect(area.y + area.height).toBeLessThan(HEIGHT);
        }
        expect(
          ends.every(({ side }) => side === 'left' || side === 'top'),
        ).toBe(true);
      }
    });

    it('keeps the streets and blocks off the square and off each other', () => {
      for (const seed of SEEDS) {
        // given
        const settings = { irregularity: 1 };

        // when
        const { streets, blocks } = planWithSquare(settings, seed);

        // then
        const tiles = tilesOf([
          ...streets.map(({ area }) => area),
          ...blocks,
          SQUARE,
        ]);
        expect(new Set(tiles).size).toBe(tiles.length);
      }
    });

    it('joins every street through the square', () => {
      for (const seed of SEEDS) {
        for (const openSides of [
          DEFAULTS.openSides,
          ['right'],
          ['top', 'bottom'],
        ] as const) {
          // given
          const settings = { openSides, irregularity: 1 };

          // when
          const plan = planWithSquare(settings, seed);

          // then
          const withSquare = {
            ...plan,
            streets: [
              ...plan.streets,
              {
                rank: 'main' as const,
                orientation: 'horizontal' as const,
                width: 1,
                area: SQUARE,
              },
            ],
          };
          const [reached, total] = reachedStreetTiles(withSquare);
          expect(reached).toBe(total);
        }
      }
    });
  });

  describe('inside a town wall', () => {
    const WALLED = {
      walled: ['top', 'right', 'bottom', 'left'] as const,
      wallStreet: false,
    };
    const GATES: PlanGate[] = [
      { side: 'top', at: 20, width: 3 },
      { side: 'right', at: 9, width: 3 },
      { side: 'bottom', at: 50, width: 3 },
      { side: 'left', at: 28, width: 3 },
    ];

    function planWalled(layout: Partial<StreetLayout> = {}, seed = 1) {
      return planStreets(WIDTH, HEIGHT, mulberry32(seed), DEFAULTS, {
        ...WALLED,
        gates: GATES,
        ...layout,
      });
    }

    /** Whether a street tile lies right inside the gate. */
    function joined(gate: PlanGate, { streets }: StreetPlan): boolean {
      const tiles = new Set(tilesOf(streets.map(({ area }) => area)));
      return Array.from({ length: gate.width }, (_, i) => {
        const along = gate.at + i;
        return gate.side === 'top'
          ? along
          : gate.side === 'bottom'
            ? (HEIGHT - 1) * WIDTH + along
            : gate.side === 'left'
              ? along * WIDTH
              : along * WIDTH + WIDTH - 1;
      }).some((at) => tiles.has(at));
    }

    it('reaches every gate with a street', () => {
      for (const seed of SEEDS) {
        for (const square of [
          undefined,
          { x: 30, y: 14, width: 12, height: 8 },
        ]) {
          // given
          const layout = { ...(square && { square }) };

          // when
          const laid = planWalled(layout, seed);

          // then
          for (const gate of GATES) {
            expect(
              joined(gate, laid),
              `seed ${String(seed)} ${gate.side}`,
            ).toBe(true);
          }
        }
      }
    });

    it('joins every street to every other inside the wall', () => {
      for (const seed of SEEDS) {
        // given
        const square = { x: 30, y: 14, width: 12, height: 8 };

        // when
        const laid = planWalled({}, seed);
        const round = planWalled({ square }, seed);

        // then
        const [reached, total] = reachedStreetTiles(laid);
        expect(reached).toBe(total);
        const [aroundReached, aroundTotal] = reachedStreetTiles({
          ...round,
          streets: [
            ...round.streets,
            { rank: 'main', orientation: 'horizontal', width: 1, area: square },
          ],
        });
        expect(aroundReached).toBe(aroundTotal);
      }
    });

    describe('round a square the gates lie off', () => {
      // every gate lies outside the span of the square's side it faces
      const SQUARE = { x: 30, y: 14, width: 12, height: 8 };

      /** The main streets and the square, as tiles of the plan. */
      function mainTiles(laid: StreetPlan): Set<number> {
        return new Set(
          tilesOf([
            ...laid.streets
              .filter(({ rank }) => rank === 'main')
              .map(({ area }) => area),
            SQUARE,
          ]),
        );
      }

      /** The tiles of the plan right inside a gate. */
      function inside(gate: PlanGate): number[] {
        return Array.from({ length: gate.width }, (_, i) => {
          const along = gate.at + i;
          return gate.side === 'top'
            ? along
            : gate.side === 'bottom'
              ? (HEIGHT - 1) * WIDTH + along
              : gate.side === 'left'
                ? along * WIDTH
                : along * WIDTH + WIDTH - 1;
        });
      }

      it('opens every gate onto a main street as wide as the gate', () => {
        for (const seed of SEEDS) {
          // given
          const layout = { square: SQUARE };

          // when
          const laid = planWalled(layout, seed);

          // then
          const main = mainTiles(laid);
          for (const gate of GATES) {
            expect(
              inside(gate).every((at) => main.has(at)),
              `seed ${String(seed)} ${gate.side}`,
            ).toBe(true);
          }
        }
      });

      it('leads every gate along main streets to the square', () => {
        for (const seed of SEEDS) {
          // given
          const layout = { square: SQUARE };

          // when
          const laid = planWalled(layout, seed);

          // then
          const main = mainTiles(laid);
          for (const gate of GATES) {
            const [first] = inside(gate);
            const seen = new Set([first]);
            for (const queue = [first as number]; queue.length > 0;) {
              const at = queue.pop() as number;
              const x = at % WIDTH;
              for (const next of [
                x > 0 ? at - 1 : -1,
                x < WIDTH - 1 ? at + 1 : -1,
                at - WIDTH,
                at + WIDTH,
              ]) {
                if (main.has(next) && !seen.has(next)) {
                  seen.add(next);
                  queue.push(next);
                }
              }
            }
            expect(seen.has(SQUARE.y * WIDTH + SQUARE.x)).toBe(true);
          }
        }
      });

      it('lays no main street into a wall where there is no gate', () => {
        for (const seed of SEEDS) {
          // given
          const layout = { square: SQUARE };

          // when
          const { streets } = planWalled(layout, seed);

          // then
          for (const { area, rank } of streets) {
            if (rank !== 'main') {
              continue;
            }
            const sides = [
              ['top', area.y === 0, area.x, area.width],
              ['bottom', area.y + area.height === HEIGHT, area.x, area.width],
              ['left', area.x === 0, area.y, area.height],
              ['right', area.x + area.width === WIDTH, area.y, area.height],
            ] as const;
            for (const [side, touches, at, width] of sides) {
              if (touches) {
                expect(
                  GATES.some(
                    (gate) =>
                      gate.side === side &&
                      at >= gate.at &&
                      at + width <= gate.at + gate.width,
                  ),
                ).toBe(true);
              }
            }
          }
        }
      });

      it('keeps the streets and blocks apart round the bends', () => {
        for (const seed of SEEDS) {
          // given
          const layout = { square: SQUARE };

          // when
          const { streets, blocks } = planWalled(layout, seed);

          // then
          const tiles = tilesOf([
            ...streets.map(({ area }) => area),
            ...blocks,
            SQUARE,
          ]);
          expect(new Set(tiles).size).toBe(tiles.length);
        }
      });

      it('joins a gate straight to the streets where a bend has no room', () => {
        for (const seed of SEEDS) {
          // given
          const layout = {
            square: { x: 30, y: 2, width: 12, height: 8 },
            gates: [{ side: 'top' as const, at: 20, width: 3 }],
          };

          // when
          const laid = planWalled(layout, seed);

          // then
          const gate = layout.gates[0] as PlanGate;
          const tiles = new Set(tilesOf(laid.streets.map(({ area }) => area)));
          expect(inside(gate).some((at) => tiles.has(at))).toBe(true);
        }
      });
    });

    it('reaches every gate of a crowded side, by the corner too', () => {
      for (const seed of SEEDS) {
        // given
        const crowded: PlanGate[] = [
          { side: 'top', at: 30, width: 3 },
          ...[1, 9, 20, 32, 45, 58, 70].map((at) => ({
            side: 'bottom' as const,
            at,
            width: 3,
          })),
        ];

        // when
        const laid = planWalled({ gates: crowded }, seed);

        // then
        for (const gate of crowded) {
          expect(
            joined(gate, laid),
            `seed ${String(seed)} at ${String(gate.at)}`,
          ).toBe(true);
        }
      }
    });

    it('starts the spine at a gate', () => {
      // given
      const layout = {};

      // when
      const { streets } = planWalled(layout);

      // then
      const spine = streets[0];
      expect(spine?.rank).toBe('main');
      expect(
        GATES.some(
          (gate) =>
            (gate.side === 'left' || gate.side === 'right') &&
            spine?.orientation === 'horizontal' &&
            spine.area.y === gate.at,
        ),
      ).toBe(true);
    });

    it('starts the other main street at the gate of its own side when the spine runs along the far edge', () => {
      // given
      const settings = { ...DEFAULTS, laneWidth: { min: 2, max: 2 } };
      const gates: PlanGate[] = [
        { side: 'left', at: 2, width: 3 },
        { side: 'top', at: 20, width: 2 },
        { side: 'bottom', at: 50, width: 4 },
      ];

      // when
      const { streets } = planStreets(WIDTH, HEIGHT, mulberry32(1), settings, {
        ...WALLED,
        gates,
        wallStreet: true,
      });

      // then
      const mains = streets.filter(({ rank }) => rank === 'main');
      expect(mains.map(({ area }) => area)).toEqual([
        { x: 2, y: 2, width: 76, height: 3 },
        { x: 50, y: 5, width: 4, height: 33 },
      ]);
    });

    it('reports no street end on a walled side', () => {
      // given
      const layout = {};

      // when
      const { ends } = planWalled(layout);

      // then
      expect(ends).toEqual([]);
    });

    it('lays a lane along every wall with wallStreet', () => {
      // given
      const layout = { wallStreet: true };

      // when
      const { streets } = planWalled(layout);

      // then
      const tiles = new Set(tilesOf(streets.map(({ area }) => area)));
      for (let x = 0; x < WIDTH; ++x) {
        expect(tiles.has(x)).toBe(true);
        expect(tiles.has((HEIGHT - 1) * WIDTH + x)).toBe(true);
      }
      for (let y = 0; y < HEIGHT; ++y) {
        expect(tiles.has(y * WIDTH)).toBe(true);
        expect(tiles.has(y * WIDTH + WIDTH - 1)).toBe(true);
      }
    });

    it('keeps the open sides of a wall that is not all round open', () => {
      // given
      const layout = { walled: ['right', 'bottom'] as const, gates: [] };

      // when
      const { ends } = planWalled(layout);

      // then
      expect(ends.length).toBeGreaterThan(0);
      expect(ends.every(({ side }) => side === 'top' || side === 'left')).toBe(
        true,
      );
    });

    it('keeps the streets and blocks apart inside the wall', () => {
      for (const seed of SEEDS) {
        // given
        const layout = {
          gates: [...GATES, { side: 'top' as const, at: 60, width: 2 }],
        };

        // when
        const { streets, blocks } = planWalled(layout, seed);

        // then
        const tiles = tilesOf([...streets.map(({ area }) => area), ...blocks]);
        expect(new Set(tiles).size).toBe(tiles.length);
      }
    });
  });
});
