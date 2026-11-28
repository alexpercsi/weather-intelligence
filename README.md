# Weather Intelligence

A weather dashboard that shows forecasts, interactive weather maps and plain-language
explanations of _why_ the forecast looks the way it does. It runs entirely in the browser on free,
keyless public data sources.

- **Forecasts:** current conditions, 48-hour hourly and 7-day daily forecasts with charts.
- **Weather map:** temperature, wind and humidity layers drawn from real model data.
- **Weather insights:** a rule-based engine that explains upcoming changes, shows the evidence it
  used and separates forecast uncertainty from its own confidence.
- **Customisation:** light, dark and system themes, accent colours and measurement units, saved in
  the browser.

**Status:** under construction. Done: foundation, weather data (search, current conditions,
hourly and 7-day forecasts, charts), the weather map (temperature, wind and humidity layers from
ECMWF model data) and weather insights (rule-based explanations with ensemble uncertainty). Next:
customisation (default location, saved places) and polish.

> Forecasts are computer model predictions and can be wrong. Do not rely on them for
> safety-critical decisions.

## Development

Requires Node 24 (see `.nvmrc`).

```sh
npm install
npm run dev          # http://localhost:5173
npm run check        # typecheck, lint, format check, unit tests
npm run test:e2e     # Playwright smoke tests (APIs mocked with recorded responses)
npm run build        # production build in dist/
```

The dev server proxies `/nominatim/*` to Nominatim with an identifying User-Agent, mirroring the
production nginx proxy. Set `NOMINATIM_USER_AGENT` in `.env.local` to override it.

## Stack

React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix), React Router, TanStack Query,
Zustand, Recharts, MapLibre GL with Open-Meteo's weather map layer, Vitest and Playwright.

## Data sources

| Source                                  | Used for                                                                                                                        | Terms                                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Open-Meteo](https://open-meteo.com/)   | Forecasts, ensembles, map layers, type-ahead place search                                                                       | Free for non-commercial use, [CC BY 4.0](https://open-meteo.com/en/terms)                                                                                                  |
| [Nominatim](https://nominatim.org/)     | Full place search and reverse geocoding                                                                                         | [Usage policy](https://operations.osmfoundation.org/policies/nominatim/): max 1 request/s for the whole app, no autocomplete, identifying User-Agent, caching, attribution |
| Open-Meteo `.om` files on AWS S3        | Weather map layers (ECMWF IFS 9 km), drawn by [`@openmeteo/weather-map-layer`](https://github.com/open-meteo/weather-map-layer) | Model data © ECMWF, CC BY 4.0                                                                                                                                              |
| [OpenFreeMap](https://openfreemap.org/) | Base map tiles                                                                                                                  | Free, no key; © OpenMapTiles, data © OpenStreetMap contributors                                                                                                            |

All weather values shown in the app come from these APIs. Nothing is simulated or hard-coded.

## Deployment

Static files on an nginx VPS, built and uploaded with `deploy/deploy.sh`. See
[DEPLOY.md](DEPLOY.md).

## License

GPL-2.0-or-later (see [LICENSE](LICENSE)). The map layer plugin
[`@openmeteo/weather-map-layer`](https://github.com/open-meteo/weather-map-layer) is GPL-2.0, so
this project is published under a compatible license.
