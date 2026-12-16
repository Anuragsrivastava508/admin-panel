# Existing Architecture

## System overview

```text
Public visitor
  ├─ Static HTML website: admin-panel/website/
  │    └─ Quote action → WhatsApp link
  │       (no CRM API submission found)
  │
  └─ No current public-site → CRM content read path
     (safe API reads exist but the page does not call them)

Admin
  └─ Next.js frontend: admin-panel/frontend/
       └─ Express REST API: admin-panel/backend/ (default local port 5000)
            └─ Prisma → SQLite development schema / PostgreSQL schema
                 └─ CRM records and draft website content

Authenticated website-source handoff
  └─ ZIP stored under backend/uploads/website-handoff/
     (not a publisher or deployment pipeline)
```

The static website server uses port `3000`, which is also the conventional local Next.js development port. The two applications therefore need separate hosting/ports or a deliberate reverse-proxy arrangement.

## Repository components

| Component | Location | Responsibility |
|---|---|---|
| Public website | [`admin-panel/website/index.html`](admin-panel/website/index.html) | One-page static site with inline HTML/CSS/JavaScript, responsive styling, remote image URLs, and WhatsApp interactions. |
| Website design reference | [`admin-panel/website/DESIGN.md`](admin-panel/website/DESIGN.md) | Documents the existing visual system; use it to preserve the website's design during any future integration. |
| Static development server | [`admin-panel/website/server.js`](admin-panel/website/server.js) | Serves the website locally; defaults to port 3000 and binds to all interfaces. |
| Admin frontend | [`admin-panel/frontend`](admin-panel/frontend) | Next.js 14/React 18 dashboard and CMS editors. |
| Backend API | [`admin-panel/backend/src/app.js`](admin-panel/backend/src/app.js) | Express application, middleware, and `/api` route mounting. |
| Local database schema | [`admin-panel/backend/prisma/schema.prisma`](admin-panel/backend/prisma/schema.prisma) | SQLite Prisma schema used for local development. |
| PostgreSQL schema | [`admin-panel/backend/prisma/schema.postgresql.prisma`](admin-panel/backend/prisma/schema.postgresql.prisma) | PostgreSQL-targeted schema; differs from the SQLite schema in fields and numeric types. |
| Initial migration | [`admin-panel/backend/prisma/migrations/0_init/migration.sql`](admin-panel/backend/prisma/migrations/0_init/migration.sql) | PostgreSQL-style initial migration; it does not include all fields in the current SQLite schema. |
| Website handoff | [`admin-panel/backend/src/controllers/websiteHandoffController.js`](admin-panel/backend/src/controllers/websiteHandoffController.js) | Stores and lists website ZIP handoffs; does not publish the archive. |

## Existing data model and reuse opportunities

The current schema has 16 models. Relevant existing records include:

| Existing model | Current use / integration relevance |
|---|---|
| `TripPackage` | Trip title, slug, destination, duration, description/overview, price, included/excluded services, images string, featured flag, and status. Reuse before considering a new trip model. |
| `MediaItem` | Image URL and metadata such as title, category, alt text, and featured flag. No binary upload, publication state, or order field was found. |
| `Testimonial` | Customer name, location, rating, content, featured flag, review date, and status. Could support testimonials/reviews after publication and moderation semantics are made explicit. |
| `Vehicle` | Fleet data, including image URL, seating-related attributes, features, description, and operational status. Operational status is not equivalent to public visibility. |
| `WebsiteContent` | Key/value content stored as JSON/text for CMS sections. It is not currently consumed by the static website. |
| `SiteSetting` | Business contact and operational defaults. Its fields overlap some website-content editor fields and should be mapped rather than duplicated. |
| `Enquiry` | Website/CRM lead data, status, internal notes, source, timestamps, and optional customer relation. SQLite has additional subject/WhatsApp/CRM status fields absent from PostgreSQL schema/migration. |
| `Booking` / `Payment` | Existing CRM booking and payment records. No public checkout integration was found. |
| `User` | Admin identity and role data. Authentication exists; role-based authorization behavior was not found. |

No separate `TripImage` or `Review` model exists in the inspected schema. Do not add models until existing fields and the actual content requirements have been reconciled.

## API and authentication shape

- Backend endpoints are mounted under `/api` and follow existing route modules; the suggested `/api/public/*` and `/api/admin/*` namespaces are not the current route layout.
- Authentication endpoints support setup-status, login, one-time registration, logout, current-user lookup, and password update.
- Admin routes use JWT authentication. The login token is returned to the frontend and also set in an HttpOnly cookie; production cookies use secure transport settings.
- Customer, payment, notification, and odometer route groups apply `protectAdmin`. Booking reads/updates/deletes and enquiry reads/updates/deletes are protected; booking creation accepts optional auth and enquiry creation is public.
- `GET /api/content` is admin-protected. `GET /api/public/content` is unauthenticated but accepts only `homepage_config`, `contact_info`, or `seo_config`, and returns data only when `lastPublishedAt` is set. Saving a draft clears that marker; no publishing service is connected.
- Public package reads return only `ACTIVE` packages and safe fields; `/api/admin/packages` exposes all records to admins. Public testimonial reads return only `APPROVED` records; `/api/admin/testimonials` is the authenticated CRM view.
- Package status writes accept only `ACTIVE`, `DRAFT`, or `INACTIVE`. Testimonial moderation supports `PENDING`, `APPROVED`, `REJECTED`, and `HIDDEN`; only approved reviews are returned by the public API.
- Enquiry admin list filters support status plus inclusive `from`/`to` submission dates. The supported lifecycle is `NEW`, `CONTACTED`, `FOLLOW_UP`, `QUOTE_SENT`, `CONFIRMED`, `CANCELLED`, and `COMPLETED`; legacy converted/closed/resolved values are kept compatible.
- Media reads require admin authentication because the model has no publication state. The settings GET is public but now projects selected business, fare, and route-advisory fields.
- Public booking and enquiry submissions use separate in-memory limits of 10 requests per 15 minutes per IP. No login rate limit or role-specific authorization policy was found.
- Express uses Helmet and origin-based CORS with credentials. Content Security Policy is disabled in the API's Helmet configuration; the public static site has no reviewed production security-header configuration.

## Existing enquiry flow

1. A visitor fills the static quote form.
2. The page builds a WhatsApp action and opens the WhatsApp destination.
3. Separately, the backend exposes an enquiry-creation endpoint that stores a lead and attempts WhatsApp notification.
4. The CRM can list/search leads, update status, add internal notes, and delete records.

The public form does not call the persistence endpoint, so step 3 is not part of the current website flow. Backend duplicate suppression is a short-window phone check; follow-up scheduling, staff assignment, and status-history records were not found.

The enquiry endpoint validates bounded input types, phone/email formats, dates, and estimated fare. It acknowledges duplicate submissions without returning the stored customer's details. After persisting a lead, notification and WhatsApp failures are separately reported; they do not turn the saved lead into a failed submission response. CRM status edits are allowlisted; date filters validate calendar dates and inclusive bounds.

## Existing CMS and image behavior

- CMS editors persist data in the admin database, but the public website is not connected to those values.
- CMS synchronization is explicitly unconfigured; a saved draft is not proof of website publication.
- Public CMS content is limited to an allowlist and a non-null publication marker; saving changes clears the marker until a real publisher is configured.
- The media editor now adds and edits title, category, alt text, featured state, and external HTTP(S) image URLs. URL credentials and unsafe schemes are rejected; file upload/cloud storage and media publication/order fields remain absent.
- Media has no publication/order fields, so its list endpoint is admin-only and the public gallery is not yet available through API.
- `backend/uploads/website-handoff/` is for source ZIPs, not for individual gallery/trip/fleet assets.

## Phase 5 CRM administration changes

- The existing enquiry model supports the approved status flow and submission-date filters without schema changes. `followUpAt`, status history, and archive fields do not exist; adding them requires a separate schema/migration decision.
- Testimonial records can be edited and moderated through the existing model, including review date and rating.
- Media records can be edited as URL metadata; the UI explicitly distinguishes these from uploaded or publicly published files.
- The trip manager displays existing active/draft/inactive state and documents that the static website is not yet connected.
- No database schema, migration, production deployment, or public website HTML/design was changed.

## Deployment and configuration observations

- Local configuration examples point the admin frontend at a backend on port `5000`.
- The website launch scripts start a static server on port `3000`, binding to `0.0.0.0`.
- No Docker/compose, common platform manifest, or GitHub Actions deployment workflow was found in the inspected patterns.
- Production hosting, database provisioning/backups, DNS, TLS, allowed origins, secret management, and image storage remain unverified.
- Do not use the tracked/modified SQLite development database as a production migration target.
