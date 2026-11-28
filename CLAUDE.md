# Weather Intelligence

Static React SPA (Vite) showing forecasts, weather maps and rule-based forecast explanations.
No backend: the browser calls Open-Meteo directly; nginx on the VPS proxies Nominatim. See
README.md for the overview and DEPLOY.md for hosting.

## Commands

- `npm run dev` / `npm run build` / `npm run preview`
- `npm run check`: typecheck, lint, prettier check and unit tests. Run before every commit.
- `npm run test:e2e`: Playwright smoke tests on the production build; all APIs are route-mocked
  with recorded responses in `src/test/fixtures/`.
- `npx shadcn@4.23.1 add <component>` to add shadcn/ui components (style `radix-vega`).

## Architecture rules

- **Data integrity.** Every weather value shown must come from an API response. Never hard-code,
  simulate or interpolate weather values for display. Missing variables render as "Not available",
  never as a placeholder number. Recorded API responses are allowed only as test fixtures.
- **Provider boundary.** UI components use only the types in `src/types/domain.ts`. Provider
  response shapes stay inside `src/services/<area>/<provider>/` and are mapped to domain types there.
- **Units.** Data is stored in canonical metric (°C, km/h, hPa, mm, m) and converted only for
  display (`src/utils/units.ts`). Every displayed value carries its unit.
- **Labels.** Open-Meteo "current" values are model estimates, not observations; label them that
  way. Keep forecast uncertainty (from ensemble data) separate from the app's own insight
  confidence.
- **Open-Meteo limits.** The free API answers bursts of parallel requests from one IP with 429
  "Too many concurrent requests". Route every Open-Meteo call through `openMeteoLimit`
  (`src/services/http/concurrency.ts`), and don't pass the abort signal to forecast queries
  (React StrictMode would abort and re-send them).
- **Nominatim policy.** Never call Nominatim for type-ahead; use Open-Meteo geocoding. Nominatim is
  only for explicit searches and reverse geocoding, always through the `/nominatim/` path.
- **Map.** MapLibre's worker is bundled via `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url` and
  set with `setWorkerUrl` (its default lookup breaks once bundled). The page is cross-origin
  isolated (COOP/COEP, see `deploy/securityHeaders.ts`), so every new cross-origin resource must be
  fetched with CORS. The weather layer plugin is pinned exactly; check its changelog before upgrading.
- **Security headers.** Defined once in `deploy/securityHeaders.ts`; `vite preview` (and so the
  e2e tests) serves them, and a unit test checks `deploy/nginx/weather.conf` matches.
- **Insights.** Rules live in `src/insights/engine/rules/`; each returns an `Insight` or null and
  never guesses. Text uses typed `{placeholders}` (canonical units) that `render.ts` formats in the
  user's units. Give a cause only when the data shows a driver; mark pattern interpretations
  (air masses, fronts, pressure systems) `isInference: true`. Wording follows confidence
  ("expected" / "likely" / "possible"). Any LLM provider must only rephrase rule output (see
  `src/insights/providers/ExplanationProvider.ts`).
- **Theme.** Colours come from CSS variables in `src/index.css`. Accent colours only affect UI
  chrome; weather data colours (charts, map scales) are fixed per variable. If you change surface
  or accent colours, keep `src/theme/tokens.ts` in sync; the contrast tests enforce WCAG AA.

## Code style

Carried over from the koggie frontend style guide:

- Tailwind for styling with theme colours from CSS variables (no hard-coded colours) and `dark:`
  support. No inline styles except for dynamic values.
- Use shadcn components from `src/components/ui` and lucide icons.
- Hooks in the order: state, refs, effects, memos, callbacks. Return early for loading, error and
  empty states.
- `interface` for props, `type` for data models, no `any`.
- Booleans start with `is`/`has`/`should`/`can`; constants are SCREAMING_SNAKE_CASE.
- Prettier: single quotes, trailing commas, print width 100.
- Conventional Commits (`feat(map): …`, `fix(search): …`).
