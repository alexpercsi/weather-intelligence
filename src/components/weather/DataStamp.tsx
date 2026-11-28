import { CloudOff, Database } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ForecastMeta } from '@/types/domain';
import { formatRelative, formatTime } from '@/utils/time';

interface DataStampProps {
  meta: ForecastMeta;
  now: number;
  /** Data is being shown from cache because the latest refresh failed. */
  isStale?: boolean;
  className?: string;
}

/** Where the data came from and when: provider, model, location time zone and fetch time. */
export function DataStamp({ meta, now, isStale = false, className }: DataStampProps) {
  return (
    <p
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground',
        className,
      )}
    >
      <span>
        <Database aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
        <a
          href={meta.provider.url}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-2 hover:underline"
        >
          {meta.provider.name}
        </a>
        <span> · {meta.modelLabel}</span>
      </span>
      <span>
        Fetched {formatRelative(meta.fetchedAt, now)} ({formatTime(meta.fetchedAt, meta.timezone)}{' '}
        {meta.timezoneAbbreviation})
      </span>
      {isStale ? (
        <Badge variant="outline" className="gap-1 border-warning/50 text-warning">
          <CloudOff aria-hidden className="size-3" />
          Not refreshed: showing saved data
        </Badge>
      ) : null}
    </p>
  );
}
