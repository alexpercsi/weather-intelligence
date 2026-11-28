import { LICENSE_NAME, SOURCE_URL } from '@/config/app';

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2 hover:text-foreground"
    >
      {children}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto w-full max-w-7xl px-4 pb-24 pt-8 text-xs text-muted-foreground md:px-6 md:pb-8">
      <div className="flex flex-col gap-2 border-t pt-4">
        <p>
          Forecasts are computer model predictions and can be wrong. Do not rely on them for
          safety-critical decisions.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <span>
            Weather data: <ExternalLink href="https://open-meteo.com/">Open-Meteo.com</ExternalLink>{' '}
            (
            <ExternalLink href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </ExternalLink>
            )
          </span>
          <span>
            Place search: Open-Meteo Geocoding and{' '}
            <ExternalLink href="https://nominatim.org/">Nominatim</ExternalLink>, ©{' '}
            <ExternalLink href="https://www.openstreetmap.org/copyright">
              OpenStreetMap contributors
            </ExternalLink>
          </span>
          {SOURCE_URL ? (
            <span>
              <ExternalLink href={SOURCE_URL}>Source code</ExternalLink> ({LICENSE_NAME})
            </span>
          ) : null}
        </p>
      </div>
    </footer>
  );
}
