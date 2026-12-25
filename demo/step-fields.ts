import type {
  AreaGravity,
  AreaSpec,
  DistanceMetric,
  Range,
  Tile,
  Verge,
} from '../src';

/** What a control of a step holds: text for numbers and selects, a boolean for a checkbox. */
export type FieldValue = string | boolean;

/** A control in the card of a step. */
export interface Field {
  key: string;
  label: string;
  type: 'number' | 'checkbox' | 'select' | 'json';
  value: FieldValue;
  /** Attributes of a number input, such as `min`, `max` and `step`. */
  attrs?: Record<string, string>;
  /** The choices of a select, as value and label. */
  options?: readonly (readonly [string, string])[];
}

/** A number input. An empty `value` leaves the option out. */
export function number(
  key: string,
  label: string,
  value: number | '',
  attrs: Record<string, string> = {},
): Field {
  return { key, label, type: 'number', value: String(value), attrs };
}

/** Two number inputs, `keyMin` and `keyMax`, for a `Range`. */
export function pair(
  key: string,
  label: string,
  min: number,
  max: number,
  attrs: Record<string, string> = {},
): Field[] {
  return [
    number(`${key}Min`, `${label} min`, min, attrs),
    number(`${key}Max`, `${label} max`, max, attrs),
  ];
}

export function check(key: string, label: string, value: boolean): Field {
  return { key, label, type: 'checkbox', value };
}

export function select(
  key: string,
  label: string,
  value: string,
  options: readonly (readonly [string, string])[],
): Field {
  return { key, label, type: 'select', value, options };
}

/** A text area for JSON. Blank means the option is left out. */
export function json(key: string, label: string, value = ''): Field {
  return { key, label, type: 'json', value };
}

/** The tiles that can be picked for a step. */
export const TILES = [
  ['4', 'tree'],
  ['0', 'wall'],
  ['12', 'stone'],
  ['1', 'floor'],
  ['3', 'grass'],
  ['11', 'dead tree'],
  ['9', 'mud'],
  ['14', 'sand'],
  ['15', 'vine'],
  ['130', "game's own (130)"],
] as const;

/** The three fields of a `Verge`. */
export function vergeFields(clearance: number, falloff: number): Field[] {
  return [
    number('clearance', 'Clearance', clearance, { min: '0' }),
    number('falloff', 'Falloff', falloff, { min: '0' }),
    select('distance', 'Distance', 'chebyshev', [
      ['chebyshev', 'chebyshev'],
      ['manhattan', 'manhattan'],
      ['euclidean', 'euclidean'],
    ]),
  ];
}

/** The fields of `area` and `count` of a feature step: sizes blank for the size of the map, windows blank for anywhere, gravity (none by default), the plots to use instead, unless `plots` is false, and how many copies, unless `copies` is false. */
export function areaFields({ copies = true, plots = true } = {}): Field[] {
  const size = { min: '1' };
  return [
    number('areaWidthMin', 'Area width min (blank: map)', '', size),
    number('areaWidthMax', 'Area width max (blank: map)', '', size),
    number('areaHeightMin', 'Area height min (blank: map)', '', size),
    number('areaHeightMax', 'Area height max (blank: map)', '', size),
    number('areaXMin', 'Area x window min (blank: anywhere)', ''),
    number('areaXMax', 'Area x window max (blank: anywhere)', ''),
    select('areaXAnchor', 'Area x anchor', 'center', [
      ['left', 'left'],
      ['center', 'center'],
      ['right', 'right'],
    ]),
    number('areaYMin', 'Area y window min (blank: anywhere)', ''),
    number('areaYMax', 'Area y window max (blank: anywhere)', ''),
    select('areaYAnchor', 'Area y anchor', 'center', [
      ['top', 'top'],
      ['center', 'center'],
      ['bottom', 'bottom'],
    ]),
    select('areaGravity', 'Area gravity (with no window)', 'none', [
      ['none', 'none'],
      ['left', 'left'],
      ['top left', 'top left'],
      ['top', 'top'],
      ['top right', 'top right'],
      ['right', 'right'],
      ['bottom right', 'bottom right'],
      ['bottom', 'bottom'],
      ['bottom left', 'bottom left'],
      ['center', 'center'],
    ]),
    number('areaGravityStrength', 'Area gravity strength', 1, {
      min: '0',
      max: '1',
      step: '0.1',
    }),
    ...(plots
      ? [
          select('areaPlots', 'Area plots (instead of all above)', 'none', [
            ['none', 'none'],
            ['block', 'block'],
            ['lot', 'lot'],
            ['garden', 'garden'],
            ['lot,garden', 'lot and garden'],
            ['garden,block', 'garden and block (every field)'],
          ]),
          number('areaChance', 'Chance of each plot (needs blank copies)', '', {
            min: '0',
            max: '1',
            step: '0.05',
          }),
        ]
      : []),
    ...(copies
      ? pair(
          'count',
          plots ? 'Copies (blank: 1, or every plot)' : 'Copies',
          1,
          1,
          { min: '0' },
        )
      : []),
  ];
}

/** Reads the values of a card. */
export class Values {
  constructor(private readonly raw: Record<string, FieldValue>) {}

  number(key: string): number {
    return Number(this.raw[key]);
  }

  /** The number, or nothing for a blank control. */
  optional(key: string): number | undefined {
    const value = this.raw[key];
    return value === '' || value === undefined ? undefined : Number(value);
  }

  flag(key: string): boolean {
    return this.raw[key] === true;
  }

  text(key: string): string {
    return String(this.raw[key]);
  }

  tile(key: string): Tile {
    return this.number(key) as Tile;
  }

  /** The `Range` of the controls `keyMin` and `keyMax`. */
  range(key: string): Range {
    return {
      min: this.number(`${key}Min`),
      max: this.number(`${key}Max`),
    };
  }

  /** A single number as a range of that one value, or nothing when it is blank. */
  fixed(key: string): Range | undefined {
    const value = this.optional(key);
    return value === undefined ? undefined : { min: value, max: value };
  }

  /** The range of the controls `keyMin` and `keyMax`, or nothing when both are blank. One that is blank takes the value of the other. */
  optionalRange(key: string): Range | undefined {
    const min = this.optional(`${key}Min`);
    const max = this.optional(`${key}Max`);
    if (min === undefined && max === undefined) {
      return undefined;
    }
    return { min: min ?? max ?? 0, max: max ?? min ?? 0 };
  }

  /** The `area` option, from the controls of `areaFields`. */
  area(): AreaSpec {
    const width = this.optionalRange('areaWidth');
    const height = this.optionalRange('areaHeight');
    const x = this.optionalRange('areaX');
    const y = this.optionalRange('areaY');
    const toward = this.text('areaGravity');
    // a card without the control, or one kept from before there was one, has none
    const plots = this.raw.areaPlots ?? 'none';
    const chance = this.optional('areaChance');
    return {
      ...(width && { width }),
      ...(height && { height }),
      ...(x && {
        x: {
          ...x,
          anchor: this.text('areaXAnchor') as 'left' | 'center' | 'right',
        },
      }),
      ...(y && {
        y: {
          ...y,
          anchor: this.text('areaYAnchor') as 'top' | 'center' | 'bottom',
        },
      }),
      ...(toward !== 'none' && {
        gravity: {
          toward: toward as AreaGravity['toward'],
          strength: this.number('areaGravityStrength'),
        },
      }),
      ...(plots !== 'none' && {
        plots: String(plots).split(','),
        ...(chance !== undefined && { chance }),
      }),
    };
  }

  verge(): Verge {
    return {
      clearance: this.number('clearance'),
      falloff: this.number('falloff'),
      distance: this.text('distance') as DistanceMetric,
    };
  }

  /** The parsed JSON of a text area, or nothing when it is blank. */
  json(key: string): unknown {
    const text = this.text(key).trim();
    return text === '' ? undefined : (JSON.parse(text) as unknown);
  }
}
