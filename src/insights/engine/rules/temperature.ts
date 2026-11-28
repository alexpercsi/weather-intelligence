import { HOUR_MS, localHour } from '@/utils/time';

import type { EvidenceItem, Insight, TemplatedText } from '../../types';
import { combine, fromLeadTime, fromSignalStrength, fromTemperatureSpread } from '../confidence';
import { extreme, hoursAhead, mean, upcoming, type Signals } from '../signals';
import { hoursOfDay, value } from './helpers';

const MIN_DAY_CHANGE_C = 3;
const MIN_AIR_MASS_CHANGE_C = 2;

/**
 * Tomorrow's high vs today's. The cause is attributed to an air-mass change only when the
 * 850 hPa temperature (about 1.5 km up, above the daily surface cycle) moves the same way.
 */
export function temperatureChange(signals: Signals): Insight | null {
  const { today, tomorrow } = signals;
  if (!today || !tomorrow || today.temperatureMax === null || tomorrow.temperatureMax === null) {
    return null;
  }
  const delta = tomorrow.temperatureMax - today.temperatureMax;
  if (Math.abs(delta) < MIN_DAY_CHANGE_C) return null;

  const isColder = delta < 0;
  // Compare the air aloft around midday (10:00–16:00 local), when daytime highs form.
  const midday = (dayStart: number) =>
    hoursOfDay(signals, dayStart).filter((hour) => {
      const local = localHour(hour.time, signals.timezone);
      return local >= 10 && local <= 16;
    });
  const aloftToday = mean(midday(today.date), 'temperature850hPa');
  const aloftTomorrow = mean(midday(tomorrow.date), 'temperature850hPa');
  const aloftDelta =
    aloftToday !== null && aloftTomorrow !== null ? aloftTomorrow - aloftToday : null;
  const tomorrowMidday = midday(tomorrow.date)[3] ?? null;
  const tomorrowPeakTime = tomorrowMidday?.time ?? tomorrow.date + 13 * HOUR_MS;
  const windFrom = tomorrowMidday?.windDirection ?? null;

  const evidence: EvidenceItem[] = [
    {
      label: 'Today’s high',
      value: value('temperature', today.temperatureMax),
      source: 'forecast',
    },
    {
      label: 'Tomorrow’s high',
      value: value('temperature', tomorrow.temperatureMax),
      source: 'forecast',
    },
  ];

  let cause: TemplatedText | undefined;
  let isInference = false;
  if (
    aloftDelta !== null &&
    Math.sign(aloftDelta) === Math.sign(delta) &&
    Math.abs(aloftDelta) >= MIN_AIR_MASS_CHANGE_C
  ) {
    isInference = true;
    evidence.push(
      {
        label: 'Temperature at 850 hPa, midday today',
        value: value('temperature', aloftToday!),
        source: 'forecast',
      },
      {
        label: 'Temperature at 850 hPa, midday tomorrow',
        value: value('temperature', aloftTomorrow!),
        source: 'forecast',
      },
    );
    cause = {
      template: `A ${isColder ? 'colder' : 'warmer'} air mass is moving in: about 1.5 km up (850 hPa) the air is forecast to be {aloft} ${isColder ? 'colder' : 'warmer'} than today${windFrom !== null ? ', with winds from the {direction}' : ''}.`,
      values: {
        aloft: value('temperatureDelta', Math.abs(aloftDelta)),
        ...(windFrom !== null ? { direction: value('direction', windFrom) } : {}),
      },
    };
  } else {
    const cloudToday = mean(
      hoursOfDay(signals, today.date).filter((hour) => hour.isDay),
      'cloudCover',
    );
    const cloudTomorrow = mean(
      hoursOfDay(signals, tomorrow.date).filter((hour) => hour.isDay),
      'cloudCover',
    );
    if (
      cloudToday !== null &&
      cloudTomorrow !== null &&
      Math.abs(cloudTomorrow - cloudToday) >= 30
    ) {
      const isCloudier = cloudTomorrow > cloudToday;
      if (isCloudier === isColder) {
        evidence.push(
          {
            label: 'Daytime cloud cover today',
            value: value('percent', cloudToday),
            source: 'forecast',
          },
          {
            label: 'Daytime cloud cover tomorrow',
            value: value('percent', cloudTomorrow),
            source: 'forecast',
          },
        );
        cause = {
          template: `${isCloudier ? 'More' : 'Less'} cloud during the day (about {cloudTomorrow} instead of {cloudToday}) ${isCloudier ? 'blocks' : 'lets through'} more sunshine.`,
          values: {
            cloudToday: value('percent', cloudToday),
            cloudTomorrow: value('percent', cloudTomorrow),
          },
        };
      }
    }
  }

  return {
    id: 'temperature-change',
    category: 'temperature',
    severity: Math.abs(delta) >= 8 ? 'notice' : 'info',
    title: isColder ? 'Colder tomorrow' : 'Warmer tomorrow',
    text: {
      template: `Tomorrow’s high is forecast at {tomorrowMax}, {delta} ${isColder ? 'colder' : 'warmer'} than today’s {todayMax}.`,
      values: {
        tomorrowMax: value('temperature', tomorrow.temperatureMax),
        todayMax: value('temperature', today.temperatureMax),
        delta: value('temperatureDelta', Math.abs(delta)),
      },
    },
    cause,
    evidence,
    ...combine(
      fromLeadTime(hoursAhead(signals, tomorrowPeakTime)),
      fromTemperatureSpread(
        signals.ensemble,
        tomorrowPeakTime - 3 * HOUR_MS,
        tomorrowPeakTime + 3 * HOUR_MS,
      ),
    ),
    isInference,
    validFrom: tomorrow.date,
    validTo: tomorrow.date + 24 * HOUR_MS,
  };
}

/** Temperature falling below freezing within the next 18 hours while it is above freezing now. */
export function frost(signals: Signals): Insight | null {
  const nowTemperature = signals.current?.temperature ?? null;
  if (nowTemperature === null || nowTemperature <= 0.5) return null;
  const window = upcoming(signals, 18);
  const lowest = extreme(window, 'temperature', 'min');
  if (!lowest || lowest.value > 0) return null;

  const night = window.filter((hour) => hour.isDay === false);
  const cloud = mean(night, 'cloudCover');
  const wind = mean(night, 'windSpeed');
  const isRadiative = cloud !== null && wind !== null && cloud <= 30 && wind <= 10;

  return {
    id: 'frost',
    category: 'temperature',
    severity: 'notice',
    title: 'Frost possible',
    text: {
      template:
        'Temperatures are forecast to drop to {min} around {time}, so frost and icy patches are possible.',
      values: { min: value('temperature', lowest.value), time: value('time', lowest.time) },
    },
    cause: isRadiative
      ? {
          template:
            'Clear skies (about {cloud} cloud) and light winds ({wind}) let the ground lose heat quickly overnight.',
          values: { cloud: value('percent', cloud!), wind: value('windSpeed', wind!) },
        }
      : undefined,
    evidence: [
      {
        label: 'Temperature now',
        value: value('temperature', nowTemperature),
        time: signals.now,
        source: 'forecast',
      },
      {
        label: 'Lowest temperature',
        value: value('temperature', lowest.value),
        time: lowest.time,
        source: 'forecast',
      },
      ...(isRadiative
        ? [
            {
              label: 'Night cloud cover',
              value: value('percent', cloud!),
              source: 'forecast' as const,
            },
            {
              label: 'Night wind speed',
              value: value('windSpeed', wind!),
              source: 'forecast' as const,
            },
          ]
        : []),
    ],
    ...combine(
      fromLeadTime(hoursAhead(signals, lowest.time)),
      fromSignalStrength(lowest.value, -1, 'temperature forecast'),
      fromTemperatureSpread(signals.ensemble, lowest.time - 2 * HOUR_MS, lowest.time + 2 * HOUR_MS),
    ),
    isInference: false,
    validFrom: signals.now,
    validTo: lowest.time,
  };
}

/** Feels-like temperature notably different from the air temperature right now. */
export function feelsLike(signals: Signals): Insight | null {
  const current = signals.current;
  if (!current || current.temperature === null || current.apparentTemperature === null) return null;
  const delta = current.apparentTemperature - current.temperature;
  if (Math.abs(delta) < 3) return null;

  const isColder = delta < 0;
  const wind = current.windSpeed;
  const humidity = current.relativeHumidity;
  let cause: TemplatedText;
  if (isColder && wind !== null && wind >= 10) {
    cause = {
      template:
        'Wind chill: the wind ({wind}) carries heat away from the skin faster than still air.',
      values: { wind: value('windSpeed', wind) },
    };
  } else if (!isColder && humidity !== null && humidity >= 60 && current.temperature >= 24) {
    cause = {
      template:
        'High humidity ({humidity}) makes it harder for sweat to evaporate and cool the body.',
      values: { humidity: value('percent', humidity) },
    };
  } else if (!isColder && current.isDay && (current.cloudCover ?? 100) <= 30) {
    cause = { template: 'Strong sunshine under mostly clear skies adds radiant heat.' };
  } else {
    cause = {
      template: 'The combination of wind, humidity and sunshine changes how the air feels.',
    };
  }

  return {
    id: 'feels-like',
    category: 'comfort',
    severity: Math.abs(delta) >= 8 ? 'notice' : 'info',
    title: isColder ? 'Feels colder than it is' : 'Feels warmer than it is',
    text: {
      template: `It feels like {apparent}, {delta} ${isColder ? 'colder' : 'warmer'} than the air temperature of {temperature}.`,
      values: {
        apparent: value('temperature', current.apparentTemperature),
        temperature: value('temperature', current.temperature),
        delta: value('temperatureDelta', Math.abs(delta)),
      },
    },
    cause,
    evidence: [
      {
        label: 'Air temperature',
        value: value('temperature', current.temperature),
        time: current.time,
        source: 'forecast',
      },
      {
        label: 'Feels like',
        value: value('temperature', current.apparentTemperature),
        time: current.time,
        source: 'forecast',
      },
      ...(wind !== null
        ? [
            {
              label: 'Wind speed',
              value: value('windSpeed', wind),
              time: current.time,
              source: 'forecast' as const,
            },
          ]
        : []),
      ...(humidity !== null
        ? [
            {
              label: 'Humidity',
              value: value('percent', humidity),
              time: current.time,
              source: 'forecast' as const,
            },
          ]
        : []),
    ],
    ...combine(fromLeadTime(0)),
    isInference: false,
    validFrom: current.time,
    validTo: current.time + HOUR_MS,
  };
}
