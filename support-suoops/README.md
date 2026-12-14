# Support site

## Admin storefronts

Open **Review visibility** on the dashboard. **Not in search** includes disabled
stores; **Live without badge** finds visible stores without either current
approval. Verified Seller covers identity and personal payout ownership;
Verified Business also covers registration and authority to represent the business.
Badge requirements are separate from public listing requirements.
Use **Review merchant submissions** for existing applications. Quality scores and
sales are not search requirements. The corporate transfer test UI is retired;
payment reviews and merchant verification remain separate admin tools.

The merchant verification queue separates **Automated checks** from **Evidence
still needed**. A provider review is not identity approval. FastCAC's recorded
name and registration match does not establish current active status or company
authority. Approval now also requires FastCAC to have reported active status
within the last 30 days. Ask the merchant to recheck missing or stale results
from their Verification settings. Review authority and current directors or
beneficial owners against official evidence. The server rechecks identity and the linked payout name on
approval; don't repeat the bank name match manually. For a BN using a personal
account, confirm sole ownership from official records. Record the evidence
ticket reference, not identity numbers or account details. Changed registration
or payout details require resubmission.

## Customer experience

The home page searches reviewed task-based guidance in `app/help-topics.ts`,
including inline keyboard-accessible quick steps and a no-results recovery.
`/articles/troubleshooting` covers safe retries, missing wallet settlement,
WhatsApp references, invoice delivery uncertainty and escalation.

The primary **My tickets** entry opens
`https://suoops.com/dashboard/support`. Private authentication stays on the main
app: never copy tokens into support URLs or local storage on this hostname.
That dashboard supports grounded assistant guidance, safe-context escalation,
ticket history and adding details to an existing ticket. Public `/contact`
remains available to people who cannot sign in and shows a receipt only after
the API confirms persistence. Public receipts are not private account tickets.
No support UI should instruct an already-charged customer to pay again.

The root frontend's `src/features/support/__tests__/smart-support.test.tsx`
exercises search, accessible journeys, submission failures, real receipts,
same-ticket follow-up and reporting failure states with mocked APIs. Run it
with the root frontend's Vitest setup. Type-check both apps separately with
their existing TypeScript configurations when deployment dependencies are
installed. No production build or provider request is needed for those tests.

Backend contracts and migration sequencing are documented in
`docs/smart-support.md` in the backend repository. Apply the support migration
after the invoice-delivery migration before releasing the account ticket UI.

## Deployment

The support/admin app serves production through Cloudflare Workers using
OpenNext. Its existing Next.js deployment on DigitalOcean remains available as
a warm rollback service; this cutover does not resize or remove that service.

## Cloudflare dashboard and GitHub builds

For an initial isolated deployment, select a non-default branch before the first
application build: create an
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

During the initial pilot, set **Branch control > Production branch** to the
reviewed infrastructure branch before triggering the application build. After
the release checks pass and the pull request is merged, change it to `main` for
production updates. Keep preview builds disabled and watch paths restricted to
`support-suoops/**`. The main frontend and support app are type-checked
independently with their own dependencies and TypeScript configurations.

Use a restricted user-owned build token with **Workers Scripts: Edit** and
**Account Settings: Read**, limited to the target account. The Worker has no
storage/database bindings or zone Worker-route patterns, so it does not need
write access to those resources. Its approved Custom Domains are managed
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

The Worker configuration enables the approved `support.suoops.com` production
Custom Domain, `support-pilot.suoops.com`, and its `workers.dev` address. The
Worker keeps its existing `suoops-support-pilot` name to preserve the verified
deployment and pilot URLs. Do not add other domains or upgrade to a paid plan
without operator approval. If the Free plan's script size or CPU limits are
insufficient, stop and review the minimum paid plan and expected usage first.

## Production routing and rollback

The approved production cutover replaces only the support hostname's proxied
origin DNS record with a Worker Custom Domain. Save its exact DNS configuration
privately before deployment. Wrangler's non-interactive Custom Domain publishing
can replace conflicting DNS records; review the complete configured domain list
before pushing a routing change. Keep API and main frontend DNS unchanged.

The existing production support origin is already allowed by the API. Do not
change CORS, cookies, admin permissions, or backend settings for this cutover.
Keep the VPS support container and Caddy host configuration running during the
observation period. The VPS deployer still checks that fallback container's
health and checks public support HTTPS for success; it does not require the
public response to carry the VPS origin marker.

For emergency rollback, pause further Cloudflare builds, detach only the
`support.suoops.com` Custom Domain, and restore the exact saved proxied DNS
record. Verify public HTTPS, `X-SuoOps-Origin: vps`, and admin access. Remove the
production domain from this Wrangler configuration before resuming builds so a
later deployment cannot silently undo the rollback. Do not change API/main DNS
or remove the same-site pilot domain.

Check the warm origin directly from the VPS with the production hostname
resolved to loopback; a public hostname check now exercises Cloudflare instead.
External direct-origin requests may be blocked by the firewall. If retaining
the fallback long-term, review its TLS renewal path because public ACME
challenges now reach the Worker. Retiring the fallback or resizing the Droplet
is a separate, measured change after the observation period.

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
