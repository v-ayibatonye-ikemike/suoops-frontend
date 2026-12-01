# Support site deployment

The support/admin app supports both its existing Next.js deployment on
DigitalOcean and a Cloudflare Workers pilot using OpenNext. The pilot does not
change production DNS or replace the DigitalOcean service.

## Cloudflare dashboard and GitHub builds

To select a non-default branch before the first application build, create an
isolated Worker named `suoops-support-pilot` through the dashboard's Hello World
flow. That placeholder is not a successful support-site deployment. Open the
Worker's **Settings > Builds**, connect the frontend repository, and configure:

| Setting | Value |
| --- | --- |
| Worker name | `suoops-support-pilot` |
| Root directory | `support-suoops` |
| Build command | `npm run build:cloudflare` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Build variable | `NEXT_PUBLIC_API_URL=https://api.suoops.com` |
| Node.js version | Latest supported Node 22 release, at least `22.12.0` |

Set **Branch control > Production branch** to the reviewed infrastructure branch,
not `main`, before triggering the application build. Disable preview builds so
unrelated branch pushes do not use the pilot's build allowance. The main frontend
and support app are type-checked independently with their own dependencies and
TypeScript configurations.

Use a restricted user-owned build token with **Workers Scripts: Edit** and
**Account Settings: Read**, limited to the target account. The pilot has no
storage/database bindings or zone Worker-route patterns, so it does not need
write access to those resources. Its single approved Custom Domain is managed
through the Workers API. Cloudflare's automatic token grants substantially
broader permissions.

A custom token must also be registered with Workers Builds using the
[Create build token API](https://developers.cloudflare.com/api/resources/workers_builds/subresources/tokens/methods/create/)
before it appears in the dashboard selector. Keep its one-time secret confined
to the secure registration step; never log it, commit it, or add it as a public
frontend variable. Select that registered token before connecting the
repository, set an appropriate expiration, and arrange rotation before expiry.

Dependency installation and builds run in Cloudflare, not on the production
Droplet. No local CLI login is required for this workflow. Do not put backend
secrets in frontend variables; `NEXT_PUBLIC_*` values are public.

The Worker configuration enables its `workers.dev` address and the separately
approved `support-pilot.suoops.com` Custom Domain. It does not route
`support.suoops.com`. Do not add a production domain or upgrade to a paid plan
without operator approval. If the Free plan's script size or CPU limits are
insufficient, stop and review the minimum paid plan and expected usage first.

## Same-site API access

The approved pilot origin is `https://support-pilot.suoops.com`. The
[API CORS override](./deploy/api-cors.override.yml) preserves the three existing
production origins and adds only that hostname. It does not change cookie
policy, the CORS regex, secrets, or admin IP authorization.

An operator may copy the override to `docker-compose.override.yml` in the active
backend VPS configuration directory **only after checking there is no existing
override to overwrite** and verifying the current three origins still match.
If an override already exists or the origins differ, review and merge the
settings instead.

Keep owner-only hashes/backups of the existing settings, validate the merged
configuration with `docker compose -p suoops-vps config --quiet`, and recreate
only the API with `docker compose -p suoops-vps up -d --no-deps --no-build api`.
Check API health and CORS preflights for all existing origins, the pilot origin,
and an untrusted origin. Include the override in the operator's recovery
configuration; the GitHub application deployer preserves it when copying the
active release, but a fresh server restore must reapply it explicitly.

For rollback, move only this reviewed override aside and recreate the API with
the base configuration. Do not remove an operator's unrelated override changes.

## Runtime requirements

- Keep the middleware and Worker-first rules for `/admin` and `/admin/*`.
  Static assets must use `html_handling: "none"` and
  `not_found_handling: "none"` so asset routing cannot bypass middleware.
- The backend remains responsible for authorization and its independent admin
  IP allowlist. Preserve the real client IP forwarded by Cloudflare.
- The incremental cache uses static assets and supports build-time prerendering
  only. There are currently no ISR or tag/path revalidation calls in this app.
  Adding those features requires reviewing the cache configuration first.
- Keep generated `.open-next` and `.wrangler` directories out of Git and
  TypeScript's source includes.
- Admin context and hooks live outside the special Next.js layout module;
  layouts may export only the fields supported by Next.js.

## Acceptance and cutover

Before any production cutover, check the deployed Worker for:

1. Help pages, FAQ, articles, contact form rendering, mobile layout and genuine
   404 responses.
2. Static asset delivery and immutable caching for `/_next/static/*`.
3. Admin IP rejection on `/admin`, `/admin/login` and nested admin paths, and
   successful routing for an allowed IP.
4. No middleware/cache bypass through direct assets or prefetched admin routes.
5. Login, session refresh, logout and contact submission using controlled tests,
   with no accidental production OTPs or support tickets.

A `workers.dev` address is cross-site to `api.suoops.com`. Production credentialed
API origins and cookie rules must not be weakened just to make a pilot login
work. Public-page/IP-gate checks on that hostname do **not** prove production
admin authentication works. Complete an approved same-site hostname test and
confirm TLS, origin rules and authenticated flows before switching
`support.suoops.com`.

Preserve the existing DNS values and running DigitalOcean support container for
rollback. After an approved cutover, validate the original production hostname
and monitor Worker errors, CPU usage and request limits. Roll back the routing
to DigitalOcean if checks fail. Do not remove the fallback until a successful
observation period.

Moving a frontend alone does not reduce a fixed-price Droplet bill. Measure
post-migration peak memory, CPU and build load before resizing. Retain the API,
database, Redis, Celery, storage and verified backup/restore paths on
DigitalOcean until separately reviewed.
