import { LoaderCircle, Sparkles } from 'lucide-react';
import { useMemo } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormatters } from '@/hooks/useFormatters';
import { useInsights } from '@/hooks/useInsights';
import { renderText, type RenderContext } from '@/insights/render';
import { usePreferences } from '@/store/preferences';
import type { EnsembleSummary, Forecast } from '@/types/domain';

import { InsightCard } from './InsightCard';

interface InsightsSectionProps {
  forecast: Forecast;
  ensemble: EnsembleSummary | null;
  isEnsembleLoading: boolean;
  now: number;
}

export function InsightsSection({
  forecast,
  ensemble,
  isEnsembleLoading,
  now,
}: InsightsSectionProps) {
  const format = useFormatters();
  const units = usePreferences((state) => state.units);
  const { data: result, isPending, isError } = useInsights(forecast, ensemble, now);

  const context: RenderContext = useMemo(
    () => ({ format, units, timeZone: forecast.meta.timezone, now }),
    [format, units, forecast.meta.timezone, now],
  );
  // While the ensemble is still loading, its "unavailable" caveat would be premature.
  const notes = (result?.notes ?? []).filter(
    (note) => !(isEnsembleLoading && note.template.startsWith('Ensemble data is unavailable')),
  );

  return (
    <Card role="region" aria-labelledby="insights-heading">
      <CardHeader>
        <CardTitle id="insights-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles aria-hidden className="size-5 text-primary" />
          Why this forecast?
        </CardTitle>
        <CardDescription>
          Explanations derived by rules from the forecast data. They describe likely causes; they
          are not observations, and forecasts can change.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isPending ? (
          <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : isError || !result ? (
          <p role="alert" className="text-sm text-muted-foreground">
            The explanations could not be generated for this forecast.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {result.insights.map((insight) => (
              <InsightCard key={insight.id} insight={insight} context={context} />
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">
          {notes.map((note) => (
            <p key={note.template}>{renderText(note, context)}</p>
          ))}
          <p>
            <span className="font-medium text-foreground">Two kinds of certainty.</span>{' '}
            {ensemble ? (
              <>
                Forecast uncertainty comes from the {ensemble.modelLabel}, {ensemble.memberCount}{' '}
                runs of the same model; it is shown as the shaded band on the temperature chart. The
                main forecast blends several models, so its line can fall outside that band, which
                is itself a sign of uncertainty.
              </>
            ) : isEnsembleLoading ? (
              <span className="inline-flex items-center gap-1">
                <LoaderCircle
                  aria-hidden
                  className="size-3 animate-spin motion-reduce:animate-none"
                />
                Loading ensemble data for forecast uncertainty…
              </span>
            ) : (
              'Forecast uncertainty (ensemble data) is not available right now.'
            )}{' '}
            The confidence badges are this app’s own estimate from lead time, signal strength and
            ensemble agreement.
          </p>
          <p>Source: {result?.provider.label ?? 'rule-based analysis'}.</p>
        </div>
      </CardContent>
    </Card>
  );
}
