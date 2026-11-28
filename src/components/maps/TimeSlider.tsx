import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import type { ModelRun } from '@/services/map/weatherLayers';
import { formatDateTime, formatRelative } from '@/utils/time';

/** The viewer's own time zone: map times are not tied to one location. */
const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function describeOffset(time: number, now: number): string {
  if (Math.abs(time - now) < 30 * 60_000) return 'now';
  return formatRelative(time, now);
}

interface TimeSliderProps {
  run: ModelRun;
  index: number;
  onChange: (index: number) => void;
  now: number;
  modelLabel: string;
  className?: string;
}

export function TimeSlider({ run, index, onChange, now, modelLabel, className }: TimeSliderProps) {
  const time = run.validTimes[index] ?? run.validTimes[0] ?? now;
  const lastIndex = run.validTimes.length - 1;
  const label = `${formatDateTime(time, LOCAL_TIME_ZONE)} (${describeOffset(time, now)})`;
  const isPast = time < now - 30 * 60_000;

  return (
    <div
      className={cn('glass flex w-full flex-col gap-2 rounded-xl px-3 py-2 shadow-sm', className)}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="flex items-center gap-1.5 font-semibold">
          <Clock aria-hidden className="size-3.5" />
          <span aria-live="polite">{label}</span>
        </p>
        <span
          className={cn(
            'rounded px-1.5 py-0.5 text-[10px] font-medium',
            isPast ? 'bg-muted text-muted-foreground' : 'bg-primary/12 text-primary',
          )}
        >
          {isPast ? 'Model analysis' : 'Forecast'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous time step"
          disabled={index <= 0}
          onClick={() => onChange(index - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Slider
          min={0}
          max={lastIndex}
          step={1}
          value={[index]}
          onValueChange={([next]) => next !== undefined && onChange(next)}
          aria-label="Forecast time"
          aria-valuetext={label}
          className="flex-1"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next time step"
          disabled={index >= lastIndex}
          onClick={() => onChange(index + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        {modelLabel} · run {formatDateTime(run.referenceTime, 'UTC')} UTC · times in your time zone
      </p>
    </div>
  );
}
