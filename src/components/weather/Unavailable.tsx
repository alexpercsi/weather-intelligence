import { cn } from '@/lib/utils';
import { NOT_AVAILABLE } from '@/utils/format';

interface UnavailableProps {
  className?: string;
  /** Shorter text for tight spaces, e.g. "n/a". The full wording stays available to assistive tech. */
  short?: string;
}

/** Shown wherever the provider did not supply a value. Never replaced by a placeholder number. */
export function Unavailable({ className, short }: UnavailableProps) {
  const title = 'The forecast provider did not supply this value';
  return (
    <span title={title} className={cn('text-sm font-normal text-muted-foreground', className)}>
      {short ? (
        <>
          <span aria-hidden>{short}</span>
          <span className="sr-only">{NOT_AVAILABLE}</span>
        </>
      ) : (
        NOT_AVAILABLE
      )}
    </span>
  );
}
