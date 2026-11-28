import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { cn } from '@/lib/utils';
import { describeWeatherCode } from '@/utils/weatherCodes';

import { weatherIconUrl } from './weatherIconUrls';

interface WeatherIconProps {
  code: number | null;
  isDay?: boolean | null;
  /** Use the animated variant (when the user allows motion). For the hero icon only. */
  isAnimated?: boolean;
  /** Set when a visible text label already names the condition. */
  isDecorative?: boolean;
  className?: string;
}

export function WeatherIcon({
  code,
  isDay = true,
  isAnimated = false,
  isDecorative = false,
  className,
}: WeatherIconProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { label, icon } = describeWeatherCode(code, isDay);
  const src = weatherIconUrl(icon, isAnimated && !prefersReducedMotion);

  if (!src) return null;
  return (
    <img
      src={src}
      alt={isDecorative ? '' : label}
      title={isDecorative ? undefined : label}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={cn('size-10 shrink-0 select-none', className)}
    />
  );
}
