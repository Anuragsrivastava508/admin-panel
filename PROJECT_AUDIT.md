# Project Audit

## Executive summary

The repository contains both the requested public website and an existing CRM/admin application. They are separate applications today:

- The public site is a static HTML page in [`admin-panel/website/index.html`](admin-panel/website/index.html), served by a small local static server.
- The CRM is a Next.js frontend and Express/Prisma backend under [`admin-panel/frontend`](admin-panel/frontend) and [`admin-panel/backend`](admin-panel/backend).
- The CRM already stores several relevant kinds of data, including trip packages, enquiries, media, testimonials, vehicles, website content, and site settings.
- The public HTML does not load those records from the backend. Its sections and quote form remain static/WhatsApp-driven, so saving CRM content does not publish it to the public site.
- After Phases 4 and 5, public APIs filter active trips and approved testimonials, while CRM managers support the approved lead lifecycle/date filters, testimonial moderation/editing, trip state visibility, and media URL metadata editing. CMS draft/media reads require admin authentication. The website itself is still not connected to those APIs.

**Overall finding:** the CRM/backend foundation is partially implemented, with improved public API boundaries. CMS publishing, dynamic public-site sections, and website-form-to-CRM submission remain incomplete. The project is not yet verified as production-deployable.

## Scope and method

Inspected the public website files, CRM frontend, backend routes/controllers/middleware/services, Prisma schemas and migration, package/configuration files, and available deployment-related file patterns. The repository's current dirty state and user-owned website folder were preserved.

This was a source/configuration audit, not a live production audit. No production database, deployment account, or production secrets were accessed. Environment-file contents were not inspected. A tracked frontend archive contains `.env` and `.env.local` filenames; whether those files contain live credentials is unknown and must be checked safely before deployment or sharing.

## Findings by status

### Working or present

| Area | Evidence and observed behavior |
|---|---|
| Public website source | Existing responsive, branded HTML site with hero, fleet, destinations, gallery, reviews, FAQs, contact details, and WhatsApp actions. Its visual design is documented in [`admin-panel/website/DESIGN.md`](admin-panel/website/DESIGN.md). |
| Admin and API foundation | Next.js admin frontend and Express API exist. Backend APIs are mounted under `/api`; the backend uses Prisma. |
| Authentication foundation | Admin login uses bcrypt password hashing and JWT authentication. The token is also set in an HttpOnly cookie; production cookie settings include `Secure` and `SameSite=Lax`. Registration is intended as a one-time bootstrap and then requires authentication. No default credential was verified. |
| Enquiry storage | The public enquiry API persists enquiries. The backend attempts WhatsApp notification separately, so opening WhatsApp is not the database persistence mechanism. A short-window duplicate check exists. |
| CRM enquiry controls | The authenticated admin can view/search enquiries, filter by canonical status and submission date, update statuses, add internal notes, and delete records with confirmation. Legacy `CONVERTED`, `CLOSED`, and `RESOLVED` values remain readable and normalize to the current lifecycle when updated. |
| Existing content records | Prisma has reusable `TripPackage`, `MediaItem`, `Testimonial`, `Vehicle`, `WebsiteContent`, `SiteSetting`, and `Enquiry` models. Existing trip status fields and testimonial moderation are used; no duplicate models were added. |
| CMS draft storage | Admin-only `/api/content` reads/writes CMS drafts. Public `/api/public/content` serves only allowlisted keys with a non-null publication marker; saving a draft clears that marker. The sync endpoint explicitly reports that a publisher is not configured. |
| Public API projections | Public trip responses include only `ACTIVE` packages and safe fields; public testimonial responses include only `APPROVED` records. Media listing and CMS draft reads require admin authentication because media has no publication state. Public settings return selected business/fare/advisory fields. |
| CRM content editing | Admins can add/edit/delete testimonial content and moderation state, and create/edit/delete media URL metadata. Package active/draft/inactive state is visible in the manager. Media records use validated HTTP(S) URLs, not binary uploads. |
| Website source handoff | An authenticated ZIP handoff stores and lists supplied website archives under backend uploads. It is a source handoff only; it does not extract, publish, or deploy a website. |
| Backend baseline protections | Helmet and credential-aware CORS are configured. Customer, payment, notification, and odometer routes are admin-protected; booking/enquiry management operations are protected while creation endpoints are public or optional-auth. Production startup requires a unique JWT secret of at least 32 characters. Some public vehicle/driver responses are projected to omit private fields. |

### Partially implemented

| Area | Current limitation |
|---|---|
| Authentication/authorization | Authentication is present, but no role-specific permission policy was found; roles do not appear to control individual actions. No CSRF-token mechanism or login rate limiter was found. |
| Trip management | The CRM has trip-package CRUD and the backend now has published-only public responses plus a separate authenticated admin list. The public website still has its own hardcoded cards and does not call either route. |
| Testimonials/reviews | Public reads now include only approved testimonials; the CRM has an authenticated all-status view. A separate customer-submitted review flow was not selected for the current scope. |
| Fleet | Vehicle records and admin controls exist, and public responses have a safe-field projection. Vehicle operational status is not a website publication flag, and the static public fleet is not connected to the API. |
| Media/gallery | Media records can store image URLs and metadata. The admin media editor is URL-based; there is no image upload/storage service, publication flag, or display-order field. Public media reads are blocked until publication controls exist. The public gallery remains static. |
| Enquiry lifecycle | Public enquiry and booking submissions are rate limited to 10 attempts per 15 minutes per process/IP; enquiry inputs now have bounded type/format validation. The CRM supports the agreed status lifecycle and submission-date filtering. Post-save notification failures are reported without losing the lead. Follow-up scheduling, status history, and archive workflow remain absent; staff assignment is not in the approved single-admin workflow. Duplicate suppression is still a short-window phone match. |
| Website settings/content | Site settings and JSON website-content records can be edited in the CRM. The settings response is projected to public-safe fields, but neither settings nor CMS content currently drive the static HTML. The publisher remains unconfigured. |
| Database portability | Both SQLite and PostgreSQL Prisma schemas exist, but they differ. The PostgreSQL schema and checked-in initial migration do not contain the SQLite enquiry `subject`, `whatsappStatus`, or `crmStatus` fields. Production schema/migration consistency must be resolved before deploying. |

### Missing, disconnected, or not verified

- No public-site JavaScript/API integration was found for trips, gallery, testimonials/reviews, fleet, settings, or SEO.
- The public quote form opens WhatsApp; it does not submit to the CRM enquiry API.
- No live website publisher, CMS-to-site synchronization, or automated deployment path is connected.
- No binary image upload or cloud/local image-storage workflow for CMS images was found.
- No public checkout/payment flow was found in the website source; public checkout is outside the currently confirmed scope.
- No deployment manifest or CI deployment workflow was found in the inspected repository patterns. Hosting, DNS, production environment variables, database provisioning, backups, and TLS were not verified.
- No end-to-end test was found that proves a CRM edit appears on the public site or that a public website submission appears in the CRM.
- Media binary uploads/order/publication controls and website fleet publication controls remain unimplemented; no schema migration was approved or run.

## Important risks and defects

1. **Potential credential exposure:** the tracked `admin-panel/frontend.zip` archive includes `.env` and `.env.local` entries. Its contents were deliberately not inspected, per the user's choice. Treat credentials in the archive as potentially exposed until reviewed; rotate any real credentials found before production use or distribution.
2. **Rate-limit deployment caveat:** the new limiter uses an in-memory store (10 attempts per 15 minutes per IP, separately for enquiries and bookings). A multi-instance deployment needs a shared store and correct trusted-proxy configuration; login rate limiting is not implemented.
3. **Publishing remains incomplete:** CMS drafts are now protected and public content reads are allowlisted/marker-gated, but there is no connected publisher. Media has no publication state and has no public read route.
4. **Database mismatch:** PostgreSQL schema/migration omit enquiry fields present in the SQLite schema. Currency fields also use SQLite `Float` versus PostgreSQL `Decimal`. Do not deploy or migrate until a reviewed migration plan reconciles schema and runtime behavior.
5. **Static server configuration:** `website/server.js` and its fallback bind to `0.0.0.0` on port `3000`. That conflicts with the Next.js admin development port and is a local-development setup, not a verified production web-server configuration.
6. **Broken local image fallback:** the HTML refers to `rajasthan_amber_fort.jpg` as a fallback, while the provided file is named `rajasthan_amber_fort.jpg.jpeg`.
7. **Source-control hygiene:** the public `admin-panel/website/` folder is currently untracked. The root ignore rules do not cover all `.env.*` names. Preserve the website source and address tracking/ignore policy deliberately.

## Validation evidence

Validation performed for the approved backend/CRM work:

- Backend API suite: 108 assertions passed against a disposable SQLite copy after Phase 5.
- Frontend-to-backend proxy suite: 33 assertions passed on isolated local ports during Phase 4.
- Frontend production build passed with `BACKEND_URL=http://localhost:5000`.
- Earlier PostgreSQL Prisma schema validation/client generation passed; no production migration was run.

These checks do **not** validate public-site integration, production PostgreSQL migrations, live credentials, or deployment. Phase 4/5 changed backend API behavior and CRM managers; no application database schema or public website HTML/design was changed. `npm audit --omit=dev` reported three dependency advisories (one high, two moderate) in the current backend dependency tree; they were not automatically fixed.

## Related audit documents

- [Existing architecture](EXISTING_ARCHITECTURE.md)
- [Missing features and risks](MISSING_FEATURES.md)
- [Integration plan](INTEGRATION_PLAN.md)
