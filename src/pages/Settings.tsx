import { Check, RotateCcw } from 'lucide-react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';
import type { ReactNode } from 'react';

import { PageTitle } from '@/components/common/PageTitle';
import { THEME_OPTIONS } from '@/components/layout/themeOptions';
import { PlacesSettings } from '@/components/settings/PlacesSettings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { FORECAST_VIEWS, usePreferences, type ForecastView } from '@/store/preferences';
import { ACCENT_IDS, ACCENTS, isAccentId } from '@/theme/accents';
import { formatOklch } from '@/theme/color';
import { isThemeMode } from '@/theme/theme';
import {
  DISTANCE_UNITS,
  PRECIPITATION_UNITS,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS,
  UNIT_LABELS,
  UNIT_SYMBOLS,
  WIND_SPEED_UNITS,
  type UnitPreferences,
} from '@/utils/units';

const SELECTED_ITEM =
  'data-[state=on]:bg-primary/12 data-[state=on]:font-semibold data-[state=on]:text-primary';

interface SettingRowProps {
  label: string;
  description?: string;
  id: string;
  children: ReactNode;
}

function SettingRow({ label, description, id, children }: SettingRowProps) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p id={id} className="font-medium">
          {label}
        </p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

interface UnitToggleProps<K extends keyof UnitPreferences> {
  kind: K;
  options: readonly UnitPreferences[K][];
  labelId: string;
}

function UnitToggle<K extends keyof UnitPreferences>({
  kind,
  options,
  labelId,
}: UnitToggleProps<K>) {
  const value = usePreferences((state) => state.units[kind]);
  const setUnits = usePreferences((state) => state.setUnits);
  const symbols: Record<string, string> = UNIT_SYMBOLS[kind];
  const labels: Record<string, string> = UNIT_LABELS[kind];

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      value={value}
      aria-labelledby={labelId}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate === next);
        if (option) setUnits({ [kind]: option } as Partial<UnitPreferences>);
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          aria-label={labels[option]}
          className={cn(SELECTED_ITEM, 'min-w-14')}
        >
          {symbols[option]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function AccentPicker({ labelId }: { labelId: string }) {
  const accent = usePreferences((state) => state.accent);
  const setAccent = usePreferences((state) => state.setAccent);

  return (
    <RadioGroupPrimitive.Root
      value={accent}
      aria-labelledby={labelId}
      orientation="horizontal"
      className="flex flex-wrap gap-2"
      onValueChange={(value) => {
        if (isAccentId(value)) setAccent(value);
      }}
    >
      {ACCENT_IDS.map((id) => {
        const { label, light, dark } = ACCENTS[id];
        return (
          <RadioGroupPrimitive.Item
            key={id}
            value={id}
            aria-label={label}
            title={label}
            className="group relative flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:ring-2 data-[state=checked]:ring-foreground/60 motion-reduce:transition-none"
          >
            <span
              aria-hidden
              className="absolute inset-0 rounded-full dark:hidden"
              style={{ backgroundColor: formatOklch(light.primary) }}
            />
            <span
              aria-hidden
              className="absolute inset-0 hidden rounded-full dark:block"
              style={{ backgroundColor: formatOklch(dark.primary) }}
            />
            {/* Every light-theme accent takes white text and every dark-theme accent takes dark
                text, so the current primary-foreground works for all swatches. */}
            <RadioGroupPrimitive.Indicator className="relative text-primary-foreground">
              <Check aria-hidden className="size-4" />
            </RadioGroupPrimitive.Indicator>
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );
}

const FORECAST_VIEW_LABELS: Record<ForecastView, string> = { hourly: 'Hourly', daily: '7 days' };

export function SettingsPage() {
  const forecastView = usePreferences((state) => state.forecastView);
  const setForecastView = usePreferences((state) => state.setForecastView);
  const themeMode = usePreferences((state) => state.themeMode);
  const setThemeMode = usePreferences((state) => state.setThemeMode);
  const resetPreferences = usePreferences((state) => state.resetPreferences);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <PageTitle title="Settings" />
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Preferences are stored in this browser only.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Theme and accent colour.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          <SettingRow
            id="setting-theme"
            label="Theme"
            description="System follows your device setting."
          >
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={0}
              value={themeMode}
              aria-labelledby="setting-theme"
              onValueChange={(value) => {
                if (isThemeMode(value)) setThemeMode(value);
              }}
            >
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <ToggleGroupItem
                  key={value}
                  value={value}
                  className={cn(SELECTED_ITEM, 'gap-1.5 px-3')}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </SettingRow>
          <SettingRow
            id="setting-accent"
            label="Accent colour"
            description="Used for buttons, links and highlights. Weather data colours stay fixed."
          >
            <AccentPicker labelId="setting-accent" />
          </SettingRow>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Units</CardTitle>
          <CardDescription>
            Changing units converts existing data; nothing is downloaded again.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          <SettingRow id="setting-temperature" label="Temperature">
            <UnitToggle
              kind="temperature"
              options={TEMPERATURE_UNITS}
              labelId="setting-temperature"
            />
          </SettingRow>
          <SettingRow id="setting-wind" label="Wind speed">
            <UnitToggle kind="windSpeed" options={WIND_SPEED_UNITS} labelId="setting-wind" />
          </SettingRow>
          <SettingRow id="setting-pressure" label="Pressure">
            <UnitToggle kind="pressure" options={PRESSURE_UNITS} labelId="setting-pressure" />
          </SettingRow>
          <SettingRow id="setting-precipitation" label="Precipitation">
            <UnitToggle
              kind="precipitation"
              options={PRECIPITATION_UNITS}
              labelId="setting-precipitation"
            />
          </SettingRow>
          <SettingRow id="setting-distance" label="Visibility distance">
            <UnitToggle kind="distance" options={DISTANCE_UNITS} labelId="setting-distance" />
          </SettingRow>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Forecast</CardTitle>
          <CardDescription>How the dashboard forecast opens.</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingRow
            id="setting-forecast-view"
            label="Preferred forecast view"
            description="You can still switch on the dashboard; the last choice is remembered."
          >
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={0}
              value={forecastView}
              aria-labelledby="setting-forecast-view"
              onValueChange={(value) => {
                const view = FORECAST_VIEWS.find((option) => option === value);
                if (view) setForecastView(view);
              }}
            >
              {FORECAST_VIEWS.map((view) => (
                <ToggleGroupItem key={view} value={view} className={cn(SELECTED_ITEM, 'px-3')}>
                  {FORECAST_VIEW_LABELS[view]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </SettingRow>
        </CardContent>
      </Card>

      <PlacesSettings />

      <div className="flex flex-col items-end gap-1">
        <Button variant="outline" onClick={resetPreferences}>
          <RotateCcw aria-hidden />
          Reset to defaults
        </Button>
        <p className="text-xs text-muted-foreground">
          Resets appearance, units, forecast view and the default location. Saved places are kept.
        </p>
      </div>
    </div>
  );
}
