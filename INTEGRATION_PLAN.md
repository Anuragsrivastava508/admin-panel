# Website and CRM Integration Plan

## Goal and constraints

Connect the existing public HTML site to the existing CRM/backend so the CRM can manage public content and receive website enquiries. Preserve the site's visual design and existing WhatsApp behavior. Reuse existing models/routes/components where appropriate; do not rebuild either application or add duplicate models by default.

This plan tracks the approved phases. Phase 1 audit and Phase 2 defaults are recorded; the approved Phase 4 backend hardening and Phase 5 CRM administration scopes are implemented and verified. No production database, deployment, or public website HTML/design was changed.

## Phase 1 — project discovery and audit (completed)

- Locate and inspect the actual public website, CRM, backend, schemas, migrations, auth, content flows, and deployment configuration.
- Record working, partial, missing, and disconnected behavior in the audit documents.
- Preserve the dirty worktree, tracked development database, and untracked website source.
- Deliverables: [project audit](PROJECT_AUDIT.md), [architecture](EXISTING_ARCHITECTURE.md), [gaps](MISSING_FEATURES.md), and this plan.

## Phase 2 — confirm decisions and integration contract (completed with blockers)

The user approved recording these conservative defaults:

- No public checkout/payment flow in the current scope; retain existing CRM payment records and do not infer a website payment integration.
- Single-admin workflow; do not add staff assignment/role workflows without further approval.
- Reuse the current testimonial model as the initial source for review content; do not add a separate review model by default.
- Defer image-provider selection. Do not treat URL fields as an image-upload/storage solution.
- Do not inspect the tracked frontend ZIP for credentials; its `.env`/`.env.local` entries remain an unresolved potential-exposure risk.
- Hosting, public domain/API origin, and production database were not provided. Leave these unresolved and do not access production systems.

Before public integration, define response shapes and publication semantics for each existing model. Public responses must contain only approved/published fields and must not expose customer records or booking counts.

## Phase 3 — database and security readiness (source-only review completed; execution blocked)

Source-only review results before the Phase 4 remediation:

- The PostgreSQL schema and initial migration omit SQLite enquiry fields `subject`, `whatsappStatus`, and `crmStatus`; monetary fields also use provider-specific `Float`/`Decimal` types.
- Customer, payment, notification, and odometer route groups apply admin authentication. Booking/enquiry management operations are protected, while creation endpoints are public or optional-auth. Role-specific authorization was not found.
- Public `GET /api/content` returns data by arbitrary key without a publication-state check. Package reads include booking counts and all statuses; testimonial reads include non-approved entries; media has no publication state.
- No public-endpoint/login rate limiting was found. Production configuration does enforce a unique JWT secret of at least 32 characters.
- Public enquiry persistence is separate from WhatsApp, but a notification write failure after enquiry creation can still make the request fail after the lead is saved.

No schema/code changes, production access, database migration, or archive inspection was performed. Reconcile schemas and test migrations only after the production database provider and a disposable validation environment are known.

**Gate:** do not proceed to production schema changes without explicit approval and a verified backup/rollback plan.

## Phase 4 — backend API integration (approved hardening scope complete)

- Added published-only public trip and testimonial projections, plus authenticated admin list routes.
- Protected CMS draft and media reads; added an allowlisted public CMS endpoint that requires a publication marker. Saving a draft clears that marker.
- Projected public settings to selected fields.
- Added bounded enquiry validation, per-process public booking/enquiry rate limits (10 per 15 minutes per IP), privacy-safe duplicate acknowledgements, and separately reported notification/WhatsApp failures.
- Updated package/testimonial admin list call sites and API verification scripts.
- No database migration or website HTML integration was performed. Media publication/upload, fleet publication controls, full enquiry workflow fields, and a live publisher remain deferred.
- Validation: 93 backend API assertions passed; 33 frontend proxy E2E assertions passed on isolated ports; frontend production build passed with `BACKEND_URL` set.
- `npm audit --omit=dev` reported three backend dependency advisories (one high, two moderate); they were not automatically fixed as part of this phase.

## Phase 5 — CRM administration (approved scope complete)

- Aligned lead status updates and filters with the agreed lifecycle, preserving legacy status compatibility. Added validated inclusive submission-date filters.
- Expanded testimonial moderation to pending/approved/rejected/hidden, added editing for existing fields/review date, and validated ratings and statuses.
- Added admin editing for existing media URL metadata; unsafe schemes and URL credentials are rejected. The UI clearly distinguishes URL records from uploads or published media.
- Displayed package active/draft/inactive state and validated accepted status values. Existing CMS UI continues to label website content as drafts because live publishing is unavailable.
- No schema changes were made. Follow-up dates, status history, archive flags, media publication/order, fleet publication, and image uploads need further decisions and/or schema/storage work; staff assignment is excluded by the approved single-admin workflow.
- Validation: 108 backend API assertions passed against a disposable SQLite copy; frontend production build passed. Phase 4 proxy E2E had 33 passing assertions.

## Phase 6 — public website integration

- Add a small integration layer to the existing HTML/JavaScript rather than replacing the page.
- Replace only data sources for the existing dynamic sections; preserve markup, styling, assets, animations, and responsive behavior.
- Connect the quote form to the enquiry API and show clear loading, success, and error states while retaining WhatsApp.
- Define graceful empty/error states and safe text rendering to avoid injecting untrusted HTML.
- Resolve hosting/port routing without changing the user-facing design.

## Phase 7 — verification and release preparation

- Test each CRM edit through persistence and public display using a disposable test database.
- Test public enquiry submission, CRM visibility/status updates, validation, duplicate handling, API outage behavior, and unauthorized access.
- Verify only published content is public and private lead/payment data is never returned publicly.
- Run backend/frontend tests and builds; validate the reconciled PostgreSQL migration on a disposable PostgreSQL instance.
- Check the existing website at desktop/mobile sizes for visual parity.
- Document production environment variables, database backup/migration procedure, image storage, domain/origins, and deployment/rollback steps.

## Approval checkpoints

- **Current checkpoint:** The approved Phase 5 CRM scope is complete. Await explicit approval before Phase 6.
- Hosting/database details and archive credential review remain unresolved. No production integration, deployment, or migration can be validated until those blockers are addressed.
- After each subsequent major phase, report completed work, files/schema changes, test results, and remaining risks; then stop for approval before the next phase.
- No production deployment, live migration, credential rotation, or real payment setup should occur without explicit authorization.
