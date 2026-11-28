import { Navigation2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { compassName } from '@/utils/wind';

interface WindArrowProps {
  /** Meteorological direction the wind blows FROM, in degrees. */
  degrees: number;
  className?: string;
}

/** Arrow pointing where the wind blows TO (downwind), labelled with where it comes from. */
export function WindArrow({ degrees, className }: WindArrowProps) {
  return (
    <Navigation2
      role="img"
      aria-label={`Wind ${compassName(degrees)}`}
      className={cn('size-4 shrink-0 fill-current', className)}
      style={{ transform: `rotate(${degrees + 180}deg)` }}
    />
  );
}
