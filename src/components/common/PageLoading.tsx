import { LoaderCircle } from 'lucide-react';

export function PageLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[40vh] items-center justify-center text-muted-foreground"
    >
      <LoaderCircle aria-hidden className="size-6 animate-spin motion-reduce:animate-none" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
