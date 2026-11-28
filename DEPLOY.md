# Deploying Weather Intelligence

The site is a static build served by host nginx on the existing VPS (the same pattern as
praxis-services.ro and paulapercsi.eu). nginx also proxies and caches Nominatim. There is no
backend process, database or container.

```
dist/                      built locally by deploy/deploy.sh   →  /var/www/<domain>/
deploy/nginx/weather.conf  installed once (domain substituted)  →  /etc/nginx/sites-available/<domain>
```

In the commands below, `DOMAIN` is the site's hostname (e.g. `weather.example.com`) and `vps` is
the ssh host alias.

## 0. One-time prerequisites

- A DNS `A` record (and `AAAA` if the VPS has IPv6) for `DOMAIN` pointing at the VPS. Keep any
  Cloudflare proxy **off**, so certbot's HTTP-01 challenge reaches nginx.
- The public repository URL in `.env.production` (`VITE_SOURCE_URL=`). The map layer plugin is
  GPL-2.0, so the site must link to its source; `deploy.sh` refuses to deploy without it.

## 1. First deploy (on the VPS)

```sh
ssh vps
DOMAIN=weather.example.com

# Web root, writable by the ssh user so deploy.sh can rsync into it without sudo.
sudo mkdir -p /var/www/$DOMAIN
sudo chown "$USER": /var/www/$DOMAIN

# Nominatim cache directory.
sudo mkdir -p /var/cache/nginx/wi-nominatim
sudo chown www-data: /var/cache/nginx/wi-nominatim
```

Copy the nginx config from your laptop (it lives in this repo, not on the server):

```sh
# On the laptop, from the repo root:
DOMAIN=weather.example.com
sed "s/weather\.example\.com/$DOMAIN/g" deploy/nginx/weather.conf | ssh vps "cat > /tmp/$DOMAIN.conf"
```

Back on the VPS:

```sh
sudo mv /tmp/$DOMAIN.conf /etc/nginx/sites-available/$DOMAIN
sudo ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/$DOMAIN
sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d $DOMAIN --redirect
sudo certbot renew --dry-run
```

Then run the first upload (next section).

## 2. Every deploy (from the laptop)

```sh
deploy/deploy.sh vps weather.example.com
```

The script refuses uncommitted changes (the deployed build must match the published source), runs
`npm ci`, `npm run check` and `npm run build`, then rsyncs `dist/` to the web root. Content changes
need no nginx reload.

## 3. Checks after a deploy

```sh
D=https://weather.example.com
curl -sI $D/ | grep -iE 'content-security|permissions-policy|strict-transport'
curl -s -o /dev/null -w '%{http_code}\n' $D/map                   # 200 (SPA fallback)
curl -sI "$D/nominatim/reverse?lat=46.770&lon=23.590&format=jsonv2&zoom=10" | grep -i x-cache-status
curl -sI "$D/nominatim/reverse?lat=46.770&lon=23.590&format=jsonv2&zoom=10" | grep -i x-cache-status
# first MISS, then HIT
```

Open the site with DevTools open and check the console for CSP violations on every page.

## Changing the nginx config later

Copying the file over the live one drops the HTTPS lines certbot added. Install it as in step 1,
then reinstall the existing certificate:

```sh
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d $DOMAIN --reinstall --redirect
```

## Notes

- **Nominatim policy.** nginx limits the whole app to 1 request/s to Nominatim, caches answers for
  30 days and sends an identifying User-Agent, as required by the
  [usage policy](https://operations.osmfoundation.org/policies/nominatim/). The limit also applies
  to cached answers (bursts above 5 queued requests get HTTP 429, which the app handles).
- **Open-Meteo** is called directly from visitors' browsers, so its free-tier limit
  (non-commercial use, 10,000 calls/day) is counted per visitor IP rather than for the VPS.
- **Rollback:** check out the previous commit and run `deploy/deploy.sh` again.
