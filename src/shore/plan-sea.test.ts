import { describe, expect, it } from 'vitest';
import { planSea } from './plan-sea';
import type { SeaPlan } from './plan-sea';

const PLAN: SeaPlan = {
  mapWidth: 10,
  mapHeight: 6,
  angle: 0,
  reach: 0.3,
  windiness: 0,
  bend: () => 0,
};

function rows(sea: Uint8Array, width: number): string[] {
  return (
    Array.from(sea, (wet) => (wet ? '~' : '.'))
      .join('')
      .match(new RegExp(`.{${String(width)}}`, 'g')) ?? []
  );
}

describe('planSea', () => {
  it.each([
    [0, '.......~~~', '.......~~~'],
    [Math.PI, '~~~.......', '~~~.......'],
    [Math.PI / 2, '..........', '~~~~~~~~~~'],
    [-Math.PI / 2, '~~~~~~~~~~', '..........'],
  ])('puts the sea on the side of the angle %d', (angle, top, bottom) => {
    // given
    const plan = { ...PLAN, angle };

    // when
    const map = rows(planSea(plan), 10);

    // then
    expect([map[0], map[5]]).toEqual([top, bottom]);
  });

  it('puts the sea in a corner for an angle in between', () => {
    // given
    const plan = { ...PLAN, angle: Math.PI / 4 };

    // when
    const map = rows(planSea(plan), 10);

    // then
    expect([map[0]?.[0], map[0]?.[9], map[5]?.[0], map[5]?.[9]]).toEqual([
      '.',
      '.',
      '.',
      '~',
    ]);
  });

  it.each([-1, 1])(
    'keeps a tile of sea and of land however far the bends stray (%i)',
    (stray) => {
      // given
      const plan = { ...PLAN, windiness: 1, bend: () => stray };

      // when
      const [row = ''] = rows(planSea(plan), 10);

      // then
      expect(row.startsWith('.') && row.endsWith('~')).toBe(true);
    },
  );
});
