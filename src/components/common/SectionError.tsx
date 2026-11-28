import { CloudAlert, RotateCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { describeError } from '@/services/http/errors';

interface SectionErrorProps {
  error: unknown;
  /** What failed, e.g. "The forecast service". */
  subject: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

/** Error state for one section, so the rest of the page keeps working. */
export function SectionError({
  error,
  subject,
  onRetry,
  isRetrying,
  className,
}: SectionErrorProps) {
  const { title, detail } = describeError(error, subject);
  return (
    <div
      role="alert"
      className={cn(
        'glass flex flex-col items-center gap-2 rounded-2xl px-6 py-8 text-center',
        className,
      )}
    >
      <CloudAlert aria-hidden className="size-8 text-destructive" />
      <p className="font-medium">{title}</p>
      <p className="max-w-md text-sm text-muted-foreground">{detail}</p>
      {onRetry ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-2"
        >
          <RotateCw
            aria-hidden
            className={cn(isRetrying && 'animate-spin motion-reduce:animate-none')}
          />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
