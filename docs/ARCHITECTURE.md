# Architecture

The application is an npm workspace monorepo with independent React/Vite and Express applications plus shared TypeScript contracts.

## Boundaries

Public pages and admin forms call REST endpoints through frontend/src/api.ts. That client obtains CSRF tokens, includes credentials and coordinates refresh requests. TanStack Query owns server data. Zustand stores theme preference. Authentication tokens stay in HTTP-only cookies.

backend/src/app.ts composes middleware and routes. auth.ts owns account/session workflows. content.ts owns validated publication workflows. media.ts owns upload and delivery checks. email.ts owns provider calls and delivery state. Models and configuration have dedicated modules. Modules stay grouped by feature to avoid empty controller/service files.

shared/src/contracts.ts defines strict Zod contracts, resource names and API record types. Both applications import the same source contracts during development. Production compilation emits the backend's required shared files. The separate shared build also emits declarations.

## Persistence

Content uses a tagged collection with a strict Zod schema for each resource. There is a unique kind/slug index, publication/order index, singleton constraints for profile/settings and a unique published resume constraint. Dedicated collections hold users, sessions, password resets, inquiries, media, aggregate analytics and audit records.

Versioned content updates reject stale writes. Publishing and media reference checks share a MongoDB transaction. Media deletion marks an asset unavailable before checking references and contacting the provider. Atlas or another replica set is required.

## Deployment

Vercel serves frontend/dist and a same-origin API gateway. Render serves Express. The gateway keeps cookie scope on the frontend origin, forwards an authenticated visitor IP for rate limiting, and relays provider redirects. All integration credentials stay server-side.

Public route snapshots are generated at build time. Optional PRERENDER_API_URL adds current published project and article snapshots. Client-side API reads remain authoritative after loading. Rebuild snapshots after content changes when crawler-visible HTML must immediately match updates.

## Data flow

Visitor → frontend validation → origin/CSRF and rate checks → server validation → MongoDB → optional transactional email.

Administrator → access cookie and active-session verification → strict content schema → version check and media-reference transaction → audit record.

Uploaded media → MIME/signature/size checks → authenticated Cloudinary asset → metadata record → signed delivery after publication or administrator access checks.
