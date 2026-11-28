import { TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

interface SectionErrorBoundaryProps {
  /** Section name for the fallback message, e.g. "Charts". */
  name: string;
  children: ReactNode;
  /** Changing this value resets the boundary (e.g. the selected location id). */
  resetKey?: unknown;
}

interface SectionErrorBoundaryState {
  error: Error | null;
  resetKey: unknown;
}

/**
 * Contains a rendering error to one dashboard section. Data-fetching errors are handled by the
 * sections themselves; this catches unexpected bugs so one broken section cannot blank the page.
 */
export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<SectionErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: SectionErrorBoundaryProps,
    state: SectionErrorBoundaryState,
  ): Partial<SectionErrorBoundaryState> | null {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[${this.props.name}] render error`, error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="glass flex flex-col items-center gap-2 rounded-2xl px-6 py-8 text-center"
      >
        <TriangleAlert aria-hidden className="size-6 text-destructive" />
        <p className="font-medium">{this.props.name} could not be displayed</p>
        <p className="text-sm text-muted-foreground">The rest of the page is unaffected.</p>
        <Button variant="outline" size="sm" onClick={() => this.setState({ error: null })}>
          Try again
        </Button>
      </div>
    );
  }
}
