import { useMemo } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { usePreferences } from '@/store/preferences';
import type { EnsembleSummary, Forecast } from '@/types/domain';
import {
  formatDayAndDate,
  formatHour,
  formatWeekday,
  HOUR_MS,
  localDateKey,
  localHour,
} from '@/utils/time';
import { compassPoint } from '@/utils/wind';

import {
  buildDailyRows,
  buildHourlyRows,
  chartUnits,
  type ChartMetric,
  type ChartUnits,
  type DailyChartRow,
  type HourlyChartRow,
} from './chartData';

export type ChartView = 'hourly' | 'daily';

const CONFIG = {
  temperature: { label: 'Temperature', color: 'var(--wx-temperature)' },
  low: { label: 'Low', color: 'var(--wx-temperature-low)' },
  ensemble: { label: 'Ensemble range', color: 'var(--wx-temperature)' },
  apparent: { label: 'Feels like', color: 'var(--wx-apparent)' },
  humidity: { label: 'Humidity', color: 'var(--wx-humidity)' },
  wind: { label: 'Wind', color: 'var(--wx-wind)' },
  gusts: { label: 'Gusts', color: 'var(--wx-gusts)' },
  precipProbability: { label: 'Chance', color: 'var(--wx-precip-probability)' },
  precip: { label: 'Amount', color: 'var(--wx-precip)' },
} satisfies ChartConfig;

type SeriesKey = keyof typeof CONFIG;

interface LegendItem {
  key: SeriesKey;
  label: string;
  isDashed?: boolean;
  isBar?: boolean;
  /** Shaded band (ensemble range). */
  isBand?: boolean;
}

const LEGENDS: Record<ChartView, Record<ChartMetric, LegendItem[]>> = {
  hourly: {
    temperature: [
      { key: 'temperature', label: 'Temperature' },
      { key: 'apparent', label: 'Feels like', isDashed: true },
    ],
    humidity: [{ key: 'humidity', label: 'Relative humidity' }],
    wind: [
      { key: 'wind', label: 'Wind speed' },
      { key: 'gusts', label: 'Gusts', isDashed: true },
    ],
    precipitation: [
      { key: 'precipProbability', label: 'Chance of precipitation', isBar: true },
      { key: 'precip', label: 'Amount (right axis)' },
    ],
  },
  daily: {
    temperature: [
      { key: 'temperature', label: 'High' },
      { key: 'low', label: 'Low' },
    ],
    humidity: [{ key: 'humidity', label: 'Average (band: min–max)' }],
    wind: [
      { key: 'wind', label: 'Max wind', isBar: true },
      { key: 'gusts', label: 'Max gusts', isDashed: true },
    ],
    precipitation: [
      { key: 'precipProbability', label: 'Highest chance', isBar: true },
      { key: 'precip', label: 'Total (right axis)', isBar: true },
    ],
  },
};

function round(value: number | null, digits = 0): string {
  return value === null ? 'n/a' : value.toFixed(digits);
}

interface TooltipBodyProps {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  view: ChartView;
  metric: ChartMetric;
  units: ChartUnits;
  timeZone: string;
}

/** Tooltip rendered from the row itself so every value shows with its unit. */
function TooltipBody({ active, payload, view, metric, units, timeZone }: TooltipBodyProps) {
  const row = payload?.[0]?.payload as HourlyChartRow | DailyChartRow | undefined;
  if (!active || !row) return null;

  const lines: [string, string][] = [];
  if (view === 'hourly') {
    const hour = row as HourlyChartRow;
    if (metric === 'temperature') {
      lines.push(['Temperature', `${round(hour.temperature)}${units.temperature}`]);
      lines.push(['Feels like', `${round(hour.apparentTemperature)}${units.temperature}`]);
      if (hour.ensembleRange) {
        lines.push([
          'Ensemble 10–90%',
          `${round(hour.ensembleRange[0])}–${round(hour.ensembleRange[1])}${units.temperature}`,
        ]);
      }
    } else if (metric === 'humidity') {
      lines.push(['Humidity', `${round(hour.relativeHumidity)}%`]);
    } else if (metric === 'wind') {
      const direction =
        hour.windDirection === null ? '' : ` from ${compassPoint(hour.windDirection)}`;
      lines.push(['Wind', `${round(hour.windSpeed)} ${units.windSpeed}${direction}`]);
      lines.push(['Gusts', `${round(hour.windGusts)} ${units.windSpeed}`]);
    } else {
      lines.push(['Chance', `${round(hour.precipitationProbability)}%`]);
      lines.push(['Amount', `${round(hour.precipitation, 1)} ${units.precipitation}`]);
    }
  } else {
    const day = row as DailyChartRow;
    if (metric === 'temperature') {
      lines.push(['High', `${round(day.temperatureMax)}${units.temperature}`]);
      lines.push(['Low', `${round(day.temperatureMin)}${units.temperature}`]);
    } else if (metric === 'humidity') {
      lines.push(['Average', `${round(day.relativeHumidityMean)}%`]);
      if (day.humidityRange)
        lines.push(['Range', `${round(day.humidityRange[0])}–${round(day.humidityRange[1])}%`]);
    } else if (metric === 'wind') {
      const direction =
        day.windDirection === null ? '' : ` from ${compassPoint(day.windDirection)}`;
      lines.push(['Max wind', `${round(day.windSpeedMax)} ${units.windSpeed}${direction}`]);
      lines.push(['Max gusts', `${round(day.windGustsMax)} ${units.windSpeed}`]);
    } else {
      lines.push(['Highest chance', `${round(day.precipitationProbabilityMax)}%`]);
      lines.push(['Total', `${round(day.precipitationSum, 1)} ${units.precipitation}`]);
    }
  }

  const isPast = view === 'hourly' && (row as HourlyChartRow).isPast;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-medium">
        {view === 'hourly'
          ? `${formatWeekday(row.time, timeZone)} ${formatHour(row.time, timeZone)}`
          : formatDayAndDate(row.time, timeZone)}
        <span className="ml-2 font-normal text-muted-foreground">
          {isPast ? 'Recent (model)' : 'Forecast'}
        </span>
      </p>
      <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 tabular-nums">
        {lines.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Legend({ items, showsPast }: { items: LegendItem[]; showsPast: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(({ key, label, isDashed, isBar, isBand }) => (
        <li key={key} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={isBar || isBand ? 'size-2.5 rounded-sm' : 'h-0.5 w-4 rounded-full'}
            style={
              isBand
                ? { backgroundColor: CONFIG[key].color, opacity: 0.3 }
                : isDashed
                  ? {
                      backgroundImage: `linear-gradient(to right, ${CONFIG[key].color} 50%, transparent 50%)`,
                      backgroundSize: '6px 2px',
                    }
                  : { backgroundColor: CONFIG[key].color }
            }
          />
          {label}
        </li>
      ))}
      {showsPast ? (
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-sm border"
            style={{ backgroundColor: 'var(--wx-past)' }}
          />
          Shaded: recent hours (model values, not observations)
        </li>
      ) : null}
    </ul>
  );
}

interface ForecastChartProps {
  forecast: Forecast;
  /** Ensemble summary for the uncertainty band on the hourly temperature chart. */
  ensemble?: EnsembleSummary | null;
  view: ChartView;
  metric: ChartMetric;
  now: number;
}

export function ForecastChart({
  forecast,
  ensemble = null,
  view,
  metric,
  now,
}: ForecastChartProps) {
  const units = usePreferences((state) => state.units);
  const { timezone } = forecast.meta;
  const unitSymbols = chartUnits(units);

  const hourlyRows = useMemo(
    () => (view === 'hourly' ? buildHourlyRows(forecast, units, now, ensemble) : []),
    [forecast, units, now, view, ensemble],
  );
  const dailyRows = useMemo(
    () => (view === 'daily' ? buildDailyRows(forecast, units, now) : []),
    [forecast, units, now, view],
  );
  const rows: (HourlyChartRow | DailyChartRow)[] = view === 'hourly' ? hourlyRows : dailyRows;

  // Category axis: one band per hour/day. Label every 6 local hours (hourly) or every day.
  const ticks = useMemo(
    () =>
      rows
        .filter((row) => view === 'daily' || localHour(row.time, timezone) % 6 === 0)
        .map((row) => row.time),
    [rows, view, timezone],
  );

  const firstRow = hourlyRows[0];
  const nowRow = hourlyRows.find((row) => row.time <= now && now < row.time + HOUR_MS);
  const showsPast =
    view === 'hourly' &&
    firstRow !== undefined &&
    nowRow !== undefined &&
    firstRow.time < nowRow.time;

  if (rows.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        No data to chart for this period.
      </p>
    );
  }

  const tickFormatter = (time: number) => {
    if (view === 'daily') return formatWeekday(time, timezone);
    const previous = rows[rows.findIndex((row) => row.time === time) - 1];
    // Show the weekday at local midnight, the hour otherwise.
    return previous && localDateKey(previous.time, timezone) !== localDateKey(time, timezone)
      ? formatWeekday(time, timezone)
      : formatHour(time, timezone);
  };

  const hasEnsembleBand =
    view === 'hourly' && metric === 'temperature' && hourlyRows.some((row) => row.ensembleRange);
  const legendItems: LegendItem[] = hasEnsembleBand
    ? [
        ...LEGENDS[view][metric],
        { key: 'ensemble', label: 'ECMWF ensemble range (10–90%)', isBand: true },
      ]
    : LEGENDS[view][metric];
  const description = `${view === 'hourly' ? 'Hourly' : 'Daily'} ${metric} chart for ${rows.length} ${view === 'hourly' ? 'hours' : 'days'}. Use the forecast table above for exact values.`;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{description}</figcaption>
      <Legend items={legendItems} showsPast={showsPast} />
      <ChartContainer config={CONFIG} className="aspect-auto h-60 w-full md:h-72">
        <ComposedChart data={rows} margin={{ top: 12, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="time"
            type="category"
            ticks={ticks}
            tickFormatter={tickFormatter}
            tickLine={false}
            axisLine={false}
            minTickGap={8}
          />
          {metric === 'temperature' ? (
            <YAxis
              unit={unitSymbols.temperature}
              tickLine={false}
              axisLine={false}
              width={48}
              domain={['auto', 'auto']}
              allowDecimals={false}
            />
          ) : metric === 'humidity' ? (
            <YAxis unit="%" tickLine={false} axisLine={false} width={48} domain={[0, 100]} />
          ) : metric === 'wind' ? (
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              domain={[0, 'auto']}
              allowDecimals={false}
              label={{
                value: unitSymbols.windSpeed,
                angle: -90,
                position: 'insideLeft',
                offset: 16,
                className: 'fill-muted-foreground text-[10px]',
              }}
            />
          ) : (
            <>
              <YAxis
                yAxisId="probability"
                unit="%"
                tickLine={false}
                axisLine={false}
                width={48}
                domain={[0, 100]}
              />
              <YAxis
                yAxisId="amount"
                orientation="right"
                tickLine={false}
                axisLine={false}
                width={40}
                domain={[0, (max: number) => Math.max(1, Math.ceil(max))]}
                label={{
                  value: unitSymbols.precipitation,
                  angle: 90,
                  position: 'insideRight',
                  offset: 8,
                  className: 'fill-muted-foreground text-[10px]',
                }}
              />
            </>
          )}

          {showsPast && firstRow && nowRow ? (
            <ReferenceArea
              x1={firstRow.time}
              x2={nowRow.time}
              {...(metric === 'precipitation' ? { yAxisId: 'probability' } : {})}
              fill="var(--wx-past)"
              fillOpacity={1}
              ifOverflow="extendDomain"
            />
          ) : null}
          {view === 'hourly' && nowRow ? (
            <ReferenceLine
              x={nowRow.time}
              {...(metric === 'precipitation' ? { yAxisId: 'probability' } : {})}
              stroke="var(--foreground)"
              strokeOpacity={0.5}
              strokeDasharray="4 3"
              label={{
                value: 'Now',
                position: 'insideTopLeft',
                className: 'fill-foreground text-[10px] font-medium',
              }}
            />
          ) : null}

          <Tooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.4 }}
            content={({ active, payload }) => (
              <TooltipBody
                active={active}
                payload={payload}
                view={view}
                metric={metric}
                units={unitSymbols}
                timeZone={timezone}
              />
            )}
          />

          {view === 'hourly' && metric === 'temperature' ? (
            <>
              {hasEnsembleBand ? (
                <Area
                  dataKey="ensembleRange"
                  stroke="none"
                  fill="var(--color-ensemble)"
                  fillOpacity={0.15}
                  isAnimationActive={false}
                />
              ) : null}
              <Line
                dataKey="apparentTemperature"
                stroke="var(--color-apparent)"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="temperature"
                stroke="var(--color-temperature)"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </>
          ) : null}
          {view === 'daily' && metric === 'temperature' ? (
            <>
              <Area
                dataKey="temperatureRange"
                stroke="none"
                fill="var(--color-temperature)"
                fillOpacity={0.12}
                isAnimationActive={false}
              />
              <Line
                dataKey="temperatureMax"
                stroke="var(--color-temperature)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
              <Line
                dataKey="temperatureMin"
                stroke="var(--color-low)"
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </>
          ) : null}

          {view === 'hourly' && metric === 'humidity' ? (
            <Area
              dataKey="relativeHumidity"
              stroke="var(--color-humidity)"
              strokeWidth={2.5}
              fill="var(--color-humidity)"
              fillOpacity={0.15}
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
          {view === 'daily' && metric === 'humidity' ? (
            <>
              <Area
                dataKey="humidityRange"
                stroke="none"
                fill="var(--color-humidity)"
                fillOpacity={0.15}
                isAnimationActive={false}
              />
              <Line
                dataKey="relativeHumidityMean"
                stroke="var(--color-humidity)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </>
          ) : null}

          {view === 'hourly' && metric === 'wind' ? (
            <>
              <Line
                dataKey="windGusts"
                stroke="var(--color-gusts)"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="windSpeed"
                stroke="var(--color-wind)"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </>
          ) : null}
          {view === 'daily' && metric === 'wind' ? (
            <>
              <Bar
                dataKey="windSpeedMax"
                fill="var(--color-wind)"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
              <Line
                dataKey="windGustsMax"
                stroke="var(--color-gusts)"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </>
          ) : null}

          {metric === 'precipitation' ? (
            view === 'hourly' ? (
              <>
                <Bar
                  yAxisId="probability"
                  dataKey="precipitationProbability"
                  fill="var(--color-precipProbability)"
                  fillOpacity={0.7}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="amount"
                  dataKey="precipitation"
                  stroke="var(--color-precip)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            ) : (
              <>
                <Bar
                  yAxisId="probability"
                  dataKey="precipitationProbabilityMax"
                  fill="var(--color-precipProbability)"
                  fillOpacity={0.7}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
                <Bar
                  yAxisId="amount"
                  dataKey="precipitationSum"
                  fill="var(--color-precip)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </>
            )
          ) : null}
        </ComposedChart>
      </ChartContainer>
    </figure>
  );
}
