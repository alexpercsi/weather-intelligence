import { useMemo } from 'react';

import { usePreferences } from '@/store/preferences';
import { createFormatters, type Formatters } from '@/utils/format';

/** Unit-aware formatters for the user's current unit preferences. */
export function useFormatters(): Formatters {
  const units = usePreferences((state) => state.units);
  return useMemo(() => createFormatters(units), [units]);
}
