const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

const COMPASS_NAMES: Record<(typeof COMPASS_POINTS)[number], string> = {
  N: 'north',
  NNE: 'north-northeast',
  NE: 'northeast',
  ENE: 'east-northeast',
  E: 'east',
  ESE: 'east-southeast',
  SE: 'southeast',
  SSE: 'south-southeast',
  S: 'south',
  SSW: 'south-southwest',
  SW: 'southwest',
  WSW: 'west-southwest',
  W: 'west',
  WNW: 'west-northwest',
  NW: 'northwest',
  NNW: 'north-northwest',
};

function compassIndex(degrees: number): number {
  const normalised = ((degrees % 360) + 360) % 360;
  return Math.round(normalised / 22.5) % 16;
}

/** 16-point compass abbreviation for the direction the wind comes FROM, e.g. "NNE". */
export function compassPoint(degrees: number): string {
  return COMPASS_POINTS[compassIndex(degrees)] ?? 'N';
}

/** Spoken form for screen readers, e.g. "from the north-northeast". */
export function compassName(degrees: number): string {
  const point = COMPASS_POINTS[compassIndex(degrees)] ?? 'N';
  return `from the ${COMPASS_NAMES[point]}`;
}
