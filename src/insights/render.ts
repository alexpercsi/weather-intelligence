import { joinValue, type Formatters } from '@/utils/format';
import { formatTime, formatWeekday, localDateKey } from '@/utils/time';
import {
  UNIT_SYMBOLS,
  convertPressure,
  convertTemperatureDelta,
  type UnitPreferences,
} from '@/utils/units';
import { compassName } from '@/utils/wind';

import type { InsightValue, TemplatedText } from './types';

export interface RenderContext {
  format: Formatters;
  units: UnitPreferences;
  /** The forecast location's time zone. */
  timeZone: string;
  now: number;
}

const round = (value: number, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/** Formats one typed value in the user's units. */
export function formatInsightValue(
  { quantity, value }: InsightValue,
  context: RenderContext,
): string {
  const { format, units, timeZone, now } = context;
  const joined = (formatted: ReturnType<Formatters['temperature']>) =>
    formatted ? joinValue(formatted) : '';
  switch (quantity) {
    case 'temperature':
      return joined(format.temperature(value));
    case 'temperatureDelta':
      return `${round(convertTemperatureDelta(value, units.temperature))}${UNIT_SYMBOLS.temperature[units.temperature]}`;
    case 'windSpeed':
      return joined(format.windSpeed(value));
    case 'pressure':
      return joined(format.pressure(value));
    case 'pressureDelta': {
      const digits = units.pressure === 'inHg' ? 2 : 1;
      return `${round(Math.abs(convertPressure(value, units.pressure)), digits)} ${UNIT_SYMBOLS.pressure[units.pressure]}`;
    }
    case 'precipitation':
      return joined(format.precipitation(value));
    case 'percent':
      return `${round(value)}%`;
    case 'share':
      return `${round(value * 100)}%`;
    case 'distance':
      return joined(format.distance(value));
    case 'uvIndex':
    case 'index':
      return String(round(value, 1));
    case 'cape':
      return `${round(value)} J/kg`;
    case 'direction':
      return compassName(value).replace(/^from the /, '');
    case 'time': {
      const time = formatTime(value, timeZone);
      return localDateKey(value, timeZone) === localDateKey(now, timeZone)
        ? time
        : `${formatWeekday(value, timeZone)} ${time}`;
    }
  }
}

/** Fills `{name}` placeholders. Unknown placeholders are left visible rather than dropped. */
export function renderText(text: TemplatedText, context: RenderContext): string {
  return text.template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = text.values?.[key];
    return value ? formatInsightValue(value, context) : placeholder;
  });
}
