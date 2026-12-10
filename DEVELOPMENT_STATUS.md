# FindIQ Development Status

## Active architecture

The runnable MVP is React/Vite, Express/Mongoose and optional, explicit-consent Gemini REST calls from Express. Python/FastAPI/PyTorch/Transformers source under `ai-service/` is retained but not started or required. Render serves the built Vite SPA and API from one Node.js service. Production image storage uses a private MongoDB binary collection; local development keeps filesystem storage.

## Implemented

- Cookie JWT registration/login/logout/current-user routes and authenticated, owner-scoped reports.
- Validated image uploads, metadata removal, private found-item image storage and optional public lost-item photos.
- Consent-gated Gemini text/image embeddings using `gemini-embedding-2` at 768 dimensions and structured visual extraction using `gemini-3.5-flash-lite`.
- Persistent MongoDB report jobs and activity history, atomic job claims, bounded retries, cached-analysis reuse and structured fallback when Gemini fails or consent is absent. Manual retry is restricted to failed jobs.
- Image Intelligence, Matching and Reasoning worker steps; Verification generates evidence-relevant private questions; notification APIs persist in-app updates; Recovery issues a hashed, expiring, single-use handover code.
- Persisted match scores/evidence, duplicate-pair protection, category/time guards and user-scoped AI Matches.
- Human-reviewed claims, private answer access, authorized finder/admin decisions and recovery state transitions.
- Frontend registration/login, dashboard statistics, report forms, Browse Items, My Reports, AI Matches with evidence, agent activity, notifications, claim review and recovery UI.
- Render production safeguards: stable JWT secret validation, HTTPS origin allowlist and CSRF Origin checks, one-hop proxy trust, registration/demo-code controls and bounded auth/report/Gemini retry/status rate limits.

## Verified synthetic Atlas run

Run identifier: `fw-20261209094351-c42852`. Only the following newly created synthetic user/report workflow records are listed here; the existing MongoDB connection configuration and unrelated records were preserved.

| Record | Identifier |
|---|---|
| Student A claimant | User `6b1922d95a52b876c89ea671`; `findiq-fw-20261209094351-c42852-a@example.invalid` |
| Student B finder | User `6b1922da5a52b876c89ea672`; `findiq-fw-20261209094351-c42852-b@example.invalid` |
| Lost earbuds report | Item `6b1923233cdca18868e1d675` (recovered) |
| Found earbuds/photo report | Item `6b19232f3cdca18868e1d67a` (recovered; photo remains private) |
| Primary Gemini match | Match `6b192338af37ffd3bcd2354d` (recovered) |
| Verification claim | Verification `6b1923c166a91edf5f31df70` (approved) |
| Recovery | Recovery `6b1923c6af37ffd3bcd2358a` (recovered; code stored hashed) |
| Lost-report job | Job `6b192323af37ffd3bcd23539` (completed, 1 attempt) |
| Found-report job | Job `6b19232faf37ffd3bcd23548` (completed, 2 attempts) |

The primary match was independently recomputed from persisted embeddings: **94.3 heuristic similarity**, with visual/cross-modal 86, text 99, attributes 100, location 100 and time 100. The visual component matched the normalized lost-text-to-found-image cosine calculation. The reports stored 768-dimensional text and image embeddings under `gemini-embedding-2`; the found report stored structured visual attributes under `gemini-3.5-flash-lite`.

The worker first recorded a structured-fallback attempt and completed the retry with Gemini output. A second automatically created fallback candidate, match `6b192337af37ffd3bcd2354a` (66.5), paired the new found report with the pre-existing synthetic lost report `6b190c4e49a0b284346f934b` (“Wireless Earbuds”). The old report remains open; that secondary match was marked recovered when the shared found report was handed over. This illustrates that same-category candidates can still be false positives and require human review.

The primary match has seven associated in-app notifications (potential match, claim submitted, approval and recovery updates) and 14 agent-activity entries linked to the two report IDs. Some entries are failed/interrupted steps from the development-server reload during testing; the worker retried and completed. No private answer, raw handover code or image storage key is included here.

## Render deployment smoke test

The production server smoke test used the isolated database `findiq_render_smoke_20261209`; it did not touch `findiq` or `findiq_demo`.

| Test record | Identifier |
|---|---|
| Synthetic registration/login account | User `6b192cccd4178c7c486b60c4`; `render-smoke-1796811980008-cc9acb@example.invalid` |
| Synthetic processed WebP image | `items/c654ae992f3ca937631175a5e22a13f4041838c7ef1c5bf6.webp` (598 bytes) |

These are the only persistent records created for this deployment smoke test. No report, job, match, notification, verification or recovery records were added. The image was retrieved byte-identically after disconnect/reconnect and again from a separate Node process. Registration, login and `/api/auth/me` succeeded; the session cookie carried `HttpOnly`, `Secure` and `SameSite=Lax`.

## Final validation

- **Gemini model availability:** authenticated API status returned HTTP 200 for `gemini-embedding-2` and `gemini-3.5-flash-lite`.
- **Live Gemini inference:** text and image embeddings each returned 768 dimensions; visual extraction returned all expected structured fields.
- **Full API workflow:** registered two users; created both reports with consent; automatically analyzed, matched, notified, questioned, reviewed, approved and recovered the item pair. Both reports and the primary match are persisted as recovered.
- **Negative cases:** a Books-vs-Electronics pair was excluded; claimant approval returned 403; public found-photo access returned 404; private ownership details were absent from public item data; incorrect recovery code returned 400, valid code returned 200 and reuse returned 409; idempotent upsert retained one primary match and the unique-pair index exists.
- **Gemini failure behavior:** a controlled invalid test key returned HTTP 400; structured fallback still scored eligible synthetic reports and backend health remained HTTP 200. The server-side configured key was not changed.
- **Backend/MongoDB:** `/api/health` and `/api/db-test` both passed; database name reported `findiq`.
- **Frontend browser smoke:** registration/login pages and Dashboard, Browse Items/detail, My Reports, both report forms, AI Matches, Notifications and About rendered while authenticated; no browser page errors were recorded. Dashboard showed 9 reports and 4 recovered reports at final check.
- **Build/lint/syntax:** frontend production build passed, frontend lint passed, and syntax checks passed for changed backend files.
- **Render production-mode smoke:** root lockfile build passed; `/`, `/matches` and nested browser routes returned the built SPA; unknown `/api` route returned JSON 404; `/api/health` returned 200 with MongoDB connected; allowed origin was echoed and invalid/missing origins and wrong registration code were rejected with 403.
- **MongoDB image persistence:** one synthetic WebP was stored in `findiq_images`, retrieved after reconnect and read from a separate process. The isolated test records above remain in `findiq_render_smoke_20261209`.
- **Security audit:** backend production dependencies and frontend lockfile install reported no vulnerabilities. The backend development-only `nodemon` dependency has a moderate transitive `minimatch` advisory and is excluded from the Render production install.

The full ownership/recovery transaction was exercised through the real HTTP APIs. Browser automation verified page rendering and displayed real dashboard/match/notification data, but did not click through every ownership and handover control end to end.

## Known limitations

- Scores rank candidate reports only; they do not prove ownership. Private evidence is reviewed by a person.
- Same-category false positives may be surfaced; verify the evidence before review.
- Gemini is an external optional dependency. If unavailable, the application accepts reports and clearly labels structured fallback results.
- The prior full Gemini-backed workflow was verified with the existing local image provider. A new report/job was not created in the isolated deployment database, so the complete agent workflow was not rerun against MongoDB-backed image storage.
- This is a hackathon demo for synthetic data, not a production service for real personal, identifying or sensitive information. Render Free may sleep and Atlas/Gemini free quotas can affect availability.
- Admin account provisioning remains manual; there is no email/SMS delivery. The demo registration code limits new registrations but must be shared only with intended participants.
- The Render service has not been created or deployed; review and push these workspace changes, then configure the Render service using [README.md](./README.md).

## Start commands

Backend: `cd backend` then `npm ci` and `npx nodemon server.js`
Frontend: `cd frontend` then `npm run dev`

For Render settings and required environment variables, see the deployment section in [README.md](./README.md). See [DEMO_GUIDE.md](./DEMO_GUIDE.md) for the synthetic presentation walkthrough.
