# Missing Features and Integration Gaps

This document maps the requested outcome to observed implementation. “Present” means source code exists; it does not mean the feature is connected to the public website or production-verified.

## Completed in the approved Phase 4 scope

- Public package reads now filter to `ACTIVE` and omit booking counts; authenticated admins use `/api/admin/packages`.
- Public testimonial reads now filter to `APPROVED`; authenticated admins use `/api/admin/testimonials`.
- CMS draft and media reads require admin authentication. Public CMS content is allowlisted and requires a publication marker; saving a draft clears that marker.
- Public settings responses use a selected field projection.
- Enquiry inputs are bounded and validated; public booking/enquiry requests are rate limited to 10 attempts per 15 minutes per IP (per process). Notification failures are reported without losing a persisted enquiry, and duplicate acknowledgements omit stored personal details.
- Backend API and frontend proxy tests cover the changed behavior; see [project audit](PROJECT_AUDIT.md).

## Completed in the approved Phase 5 CRM scope

- Enquiry management uses the agreed lifecycle (`NEW`, `CONTACTED`, `FOLLOW_UP`, `QUOTE_SENT`, `CONFIRMED`, `CANCELLED`, `COMPLETED`) and supports validated inclusive submission-date filters. Existing legacy status values remain compatible.
- Testimonial details can be edited; moderation can explicitly set pending, approved, rejected, or hidden. Public API responses still include approved reviews only.
- Trip status is shown in the admin manager and limited to active/draft/inactive values.
- Media records can be added/edited using HTTP(S) URLs and descriptive metadata; unsafe schemes and URL credentials are rejected. The CRM now labels this as URL management, not file upload or public publishing.
- No database schema or migration changes were made.

## Priority 0 — resolve before production exposure

| Gap | Evidence / impact | Required next action |
|---|---|---|
| Potential credentials in tracked archive | `admin-panel/frontend.zip` includes `.env` and `.env.local` entries. Contents were not inspected, so exposure is unconfirmed. | Review the archive in a controlled environment, rotate any real credentials found, and decide how to remove or replace the archive. Do not publish it as-is. |
| PostgreSQL schema/migration mismatch | SQLite `Enquiry` includes `subject`, `whatsappStatus`, and `crmStatus`; PostgreSQL schema and initial migration do not. Other numeric types also differ between providers. | Reconcile the production schema with current application usage, write/review a non-destructive migration, and validate it against a disposable PostgreSQL database before deployment. |
| Production readiness of rate limits | Public booking/enquiry endpoints have an in-memory 10-per-15-minute IP limit. No login rate limit or shared distributed store is configured. | Select a shared store and configure trusted proxy/IP behavior for the chosen production topology; add login protection as a separate approved task. |
| Production configuration is unverified | No deployment manifest/workflow was found; production secrets, allowed origins, TLS, database, backups, and hosting were not verified. | Choose the deployment target and document/configure production settings without committing secrets. |

## Priority 1 — required for the requested integrated system

| Requirement | Existing baseline | Missing work |
|---|---|---|
| Preserve and dynamically serve trips | `TripPackage` CRUD and ACTIVE-only public API responses exist; the CRM exposes its current state. | Connect the existing HTML trip cards to the API response; support a trip detail/slug view only if required by site navigation. The static website remains unchanged and disconnected. |
| Dynamically serve gallery | Media URL/metadata records can be created and edited. | Add publication state and ordering, connect gallery rendering, and provide image storage/upload after selecting a provider. |
| Manage/display testimonials and reviews | `Testimonial` records support edit and pending/approved/rejected/hidden moderation; public reads return approved records only. | Connect the existing public section. A separate customer-submitted review workflow is not part of the current confirmed scope. |
| Dynamically serve fleet | Vehicle records/admin UI and public-safe vehicle fields exist. | Separate operational state from publication state; connect the static fleet section to the published fleet response. |
| Manage website settings | Site settings and generic website-content storage exist; public settings now use an explicit projection. | Define a single field mapping for phone, WhatsApp, email, address, hero, homepage, social links, SEO, and footer; connect these values to the site without altering its design. |
| Persist public enquiries | Backend validation, rate limiting, persistence, duplicate acknowledgement, separate notification/WhatsApp statuses, CRM status updates, and submission-date filters are implemented. | Change the existing form's submit handler to POST to the backend and show loading/success/error states while preserving the independent WhatsApp option. The site currently opens WhatsApp only. |
| Complete lead lifecycle | Canonical statuses, search, status/date filters, internal notes, and confirmed-booking conversion exist. | Follow-up date, status history, and archiving need schema changes. Staff assignment is excluded by the approved single-admin workflow; deletion remains confirmation-protected. |
| Image uploads | Media/package/vehicle editors use URLs; media URLs are HTTP(S)-validated. | Choose storage, implement MIME/type and size validation, persist upload metadata, and handle upload failure. Do not store large image binaries in relational rows. |
| Public media/gallery and fleet publication | Media and vehicle records exist; media has no publication state and fleet operational status is not a publish flag. | Add publication/order controls only after database/provider approval; expose only published records, then connect the existing public sections. |
| Public payment flow | Not in the currently confirmed scope; CRM booking/payment records remain available. | No work planned unless the user changes scope. |
| Full website-to-CRM end-to-end tests | The API and frontend proxy changes have regression tests, but no test proves a real site form submission or CRM content edit renders in the public HTML. | Add end-to-end coverage when the website integration phase is approved. |

## Priority 2 — operational polish and reliability

- Separate the static site's local port from the Next.js admin port, or configure a deliberate reverse proxy. Keep the current site visual design unchanged.
- Fix the local fallback image path: HTML references `rajasthan_amber_fort.jpg`, while the local asset is `rajasthan_amber_fort.jpg.jpeg`.
- Add robust server-side validation and consistent error responses for all public/admin content write operations.
- The new rate limiter uses in-memory storage; configure a shared store and trusted proxy behavior before multi-instance production deployment.
- Define caching and failure behavior for public content; the site should remain usable and clearly handle an API outage.
- Review the out-of-date claims in `admin-panel/README.md` after the integration behavior is implemented. Do not update those claims to imply publishing before it exists.
- Ensure root ignore rules cover local environment-file patterns, while preserving required example files. Review source archives for accidentally bundled environment files.
- Verify mobile behavior and visual parity after integration; no layout/color/font/branding redesign is in scope.

## Existing behavior that should be preserved

- Keep the public site's current layout, colors, fonts, animations, responsive breakpoints, branding, and existing WhatsApp option.
- Continue using the existing CRM/backend and data models wherever they can represent the required content.
- Persist enquiries in the database independently from opening WhatsApp.
- Keep CRM customer/payment/notification/odometer APIs behind authentication; source review confirmed these route groups currently apply admin protection.
- Keep admin/private customer information out of public content responses.
- Treat CMS saves as drafts until a real publication/sync path exists; never report publishing success without successful publication.
