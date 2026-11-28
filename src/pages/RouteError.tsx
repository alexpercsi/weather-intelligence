import { TriangleAlert } from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { Button } from '@/components/ui/button';

/** Last-resort error screen for errors that escape the per-section error boundaries. */
export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error';

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="glass flex max-w-md flex-col items-center gap-3 rounded-2xl p-8 text-center">
        <TriangleAlert aria-hidden className="size-8 text-destructive" />
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          The page failed to load. Reloading usually fixes this.
        </p>
        <p className="break-all font-mono text-xs text-muted-foreground">{message}</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    </div>
  );
}
