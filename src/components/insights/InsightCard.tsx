import {
  Cloud,
  CloudRain,
  Eye,
  Gauge,
  Info,
  ListChecks,
  Smile,
  Sun,
  Thermometer,
  TriangleAlert,
  Wind,
  type LucideIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatInsightValue, renderText, type RenderContext } from '@/insights/render';
import type { Insight, InsightCategory, InsightConfidence } from '@/insights/types';
import { cn } from '@/lib/utils';
import { formatTime, formatWeekday, localDateKey } from '@/utils/time';

const CATEGORY_ICONS: Record<InsightCategory, LucideIcon> = {
  temperature: Thermometer,
  precipitation: CloudRain,
  wind: Wind,
  pressure: Gauge,
  comfort: Smile,
  visibility: Eye,
  sun: Sun,
  clouds: Cloud,
  summary: ListChecks,
};

const CONFIDENCE_LABELS: Record<InsightConfidence, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

const CONFIDENCE_DOTS: Record<InsightConfidence, string> = {
  high: 'bg-[var(--wx-wind)]',
  medium: 'bg-warning',
  low: 'bg-muted-foreground',
};

function ConfidenceBadge({ insight, context }: { insight: Insight; context: RenderContext }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="cursor-help gap-1.5" tabIndex={0}>
          <span
            aria-hidden
            className={cn('size-1.5 rounded-full', CONFIDENCE_DOTS[insight.confidence])}
          />
          {CONFIDENCE_LABELS[insight.confidence]}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p className="mb-1 font-medium">App estimate, not a forecast probability</p>
        <ul className="list-disc space-y-0.5 pl-4">
          {insight.confidenceReasons.map((reason) => (
            <li key={reason.template}>{renderText(reason, context)}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

function timeWindow(insight: Insight, context: RenderContext): string {
  const { timeZone, now } = context;
  const label = (time: number) =>
    localDateKey(time, timeZone) === localDateKey(now, timeZone)
      ? formatTime(time, timeZone)
      : `${formatWeekday(time, timeZone)} ${formatTime(time, timeZone)}`;
  // Whole-day insights (local midnight to midnight) read better as the day itself.
  const isWholeDay =
    insight.validTo - insight.validFrom === 24 * 3_600_000 &&
    formatTime(insight.validFrom, timeZone) === formatTime(insight.validTo, timeZone);
  if (isWholeDay) return `All day ${formatWeekday(insight.validFrom, timeZone)}`;
  const from = Math.max(insight.validFrom, now);
  return `${label(from)} – ${label(insight.validTo)}`;
}

interface InsightCardProps {
  insight: Insight;
  context: RenderContext;
}

export function InsightCard({ insight, context }: InsightCardProps) {
  const Icon = insight.severity === 'warning' ? TriangleAlert : CATEGORY_ICONS[insight.category];

  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-xl border bg-card/60 p-4',
        insight.severity === 'warning' && 'border-destructive/40 bg-destructive/5',
        insight.severity === 'notice' && 'border-warning/40',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary',
            insight.severity === 'warning' && 'bg-destructive/10 text-destructive',
            insight.severity === 'notice' && 'bg-warning/10 text-warning',
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-tight">{insight.title}</h3>
          <p className="text-xs text-muted-foreground">{timeWindow(insight, context)}</p>
        </div>
      </div>

      <p className="text-sm">{renderText(insight.text, context)}</p>
      {insight.cause ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Why: </span>
          {renderText(insight.cause, context)}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <ConfidenceBadge insight={insight} context={context} />
        {insight.isInference ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="secondary" className="cursor-help gap-1" tabIndex={0}>
                <Info aria-hidden className="size-3" />
                Inferred
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              An interpretation of a pattern in the forecast data, not a value the forecast states.
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <details className="group text-xs">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Based on {insight.evidence.length} forecast value
          {insight.evidence.length === 1 ? '' : 's'}
        </summary>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 tabular-nums">
          {insight.evidence.map((item) => (
            <div key={`${item.label}-${item.time ?? ''}`} className="contents">
              <dt className="text-muted-foreground">
                {item.label}
                {item.time !== undefined
                  ? ` (${formatWeekday(item.time, context.timeZone)} ${formatTime(item.time, context.timeZone)})`
                  : ''}
              </dt>
              <dd className="text-right font-medium">{formatInsightValue(item.value, context)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  );
}
