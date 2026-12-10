# FindIQ — AI-Powered Lost & Found Detective

FindIQ connects campus lost-item reports with found-item reports, then coordinates an explainable match and human-reviewed recovery workflow.

## Run the MVP

Only Node.js, MongoDB Atlas and the React frontend are required. Python is not used by the active application.

Backend terminal:
```powershell
cd "C:\Users\Tharun\OneDrive\Desktop\Prompt Wars\backend"
npm install
npx nodemon server.js
```

Frontend terminal:
```powershell
cd "C:\Users\Tharun\OneDrive\Desktop\Prompt Wars\frontend"
npm run dev
```

Open `http://localhost:5173`.

## Configuration

Set values in `backend/.env`; preserve the existing MongoDB connection configuration:

- `GEMINI_API_KEY` — optional Gemini API key. Keep it server-side; never add it to Vite/client variables.
- `GEMINI_VISION_MODEL` — optional visual-analysis model; default `gemini-3.5-flash-lite`.
- `JWT_SECRET` — strong, stable session signing secret.
- `MATCH_THRESHOLD` — minimum heuristic score for a potential match; default `65`.
- `AI_SERVICE_SECRET` and `AI_SERVICE_URL` are legacy and not required by the active Gemini integration.

The active Gemini models are `gemini-embedding-2` for text and image embeddings and `gemini-3.5-flash-lite` for visual extraction. Both embedding modalities use 768-dimensional normalized vectors. The embedding model identifier—not the separate vision model—determines vector compatibility.

## Architecture and workflow

- **React + Vite:** authentication, dashboards, reporting, browsing, matches, review, notifications and recovery screens.
- **Express + Mongoose:** authentication, private report/image handling, API authorization, persistent agent jobs and workflow state.
- **MongoDB:** users, reports, embeddings, matches, jobs, agent activities, claims, notifications and recovery records.
- **Gemini REST API:** consent-gated text/image embeddings and structured image analysis. Sharp creates a bounded JPEG from eligible stored images before analysis.
- **Background orchestrator:** claims report jobs atomically, records agent activity, retries bounded transient failures and computes matches outside the report-submit response.
- **Workflow stages:** Image Intelligence analyzes eligible report data; Matching ranks opposite reports; Reasoning records evidence; Verification creates private ownership questions; notification routes create in-app updates; Recovery issues and validates a single-use handover code.

### Matching methodology

Scores are heuristic similarity scores, never ownership probabilities:

- 40% visual/cross-modal embedding similarity (image-to-image or text-to-image evidence when available)
- 30% semantic text embedding similarity
- 10% structured category/brand/colour evidence
- 10% location similarity
- 10% event-time proximity

Weights are redistributed across available evidence. Incompatible categories are excluded; found reports dated substantially before the lost event are skipped, and reports more than seven days apart receive no time-proximity score. Persisted match records include the score breakdown and evidence summary. Human review is always required to approve a claim.

## Consent, privacy and failure behavior

Cloud AI is optional and requires explicit consent on each report. Private ownership answers and private distinguishing details are not sent to Gemini. Found-item photos remain private; ID-card images are excluded from AI analysis. Do not upload personal, identifying or sensitive images.

Reports are still accepted if Gemini is unavailable. Jobs use bounded retries; structured matching remains available and is identified as `structured_fallback`, not multimodal AI. Successful Gemini analysis is cached and reused on job retries; manual retries are restricted to failed jobs. Similarity scores must not be used to establish ownership.

## Demonstration

Follow [DEMO_GUIDE.md](./DEMO_GUIDE.md) for a synthetic, two-user presentation walkthrough and the identifiers for the verified Atlas test run. See [DEVELOPMENT_STATUS.md](./DEVELOPMENT_STATUS.md) for test results and limitations.

## Deploy to Render (single Node.js web service)

The deployment serves the built Vite application and Express API from one Render service. MongoDB Atlas stores application data and processed WebP images. Python is not used.

### Render service settings

- **Root Directory:** `.`
- **Runtime:** Node.js (the root `package.json` constrains Node to `>=22.12.0 <25`)
- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Instance Type:** Free

The root build script installs each app from its committed lockfile and creates `frontend/dist`. The start script runs Express, which serves that build and handles React Router deep links. Unmatched `/api` paths return JSON 404 responses.

### Required Render environment variables

Set these in the Render service's **Environment** page. Do not put credentials in the repository or `VITE_*` variables.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | MongoDB Atlas connection string for a dedicated, least-privilege database user |
| `MONGO_DB_NAME` | `findiq_demo` |
| `JWT_SECRET` | Stable, randomly generated secret with at least 32 characters; keep it unchanged across restarts |
| `GEMINI_API_KEY` | Server-side Gemini key for real multimodal analysis. If unavailable, reports continue with clearly labeled structured fallback. |
| `GEMINI_VISION_MODEL` | `gemini-3.5-flash-lite` |
| `MATCH_THRESHOLD` | `65` |
| `APP_ORIGIN` | Exact HTTPS origin, e.g. `https://your-service.onrender.com` (no path or trailing slash) |
| `IMAGE_STORAGE_PROVIDER` | `mongodb` |
| `DEMO_REGISTRATION_CODE` | Strong access code to distribute only to intended hackathon participants |

`PORT` is supplied by Render. `CORS_ORIGINS` is optional and is only needed for additional HTTPS browser origins (comma-separated). Production cookies are HTTP-only, Secure and SameSite=Lax; state-changing requests require an allowed `Origin`. The service trusts one Render proxy hop for client IP and rate limiting.

### MongoDB Atlas network access

1. Create or choose a MongoDB Atlas cluster and create a database user with only the permissions the app needs.
2. In **Network Access**, allow Render's outbound connections. Render Free services do not provide a fixed outbound IP, so a demo may need the Atlas entry `0.0.0.0/0`; this exposes the cluster network endpoint broadly. Use a unique strong database password, TLS (Atlas defaults), a least-privilege user, and the isolated `findiq_demo` database. Do not reuse a privileged or development database user.
3. Copy the Atlas SRV connection string into Render's `MONGO_URI` environment variable. Keep the existing development database separate by setting `MONGO_DB_NAME=findiq_demo` in Render; local development defaults to `findiq`.

The app stores new processed WebP photos as bounded binary documents in the private `findiq_images` collection in the configured database. The collection has no public route. Found-item photos remain private; the existing public lost-item image policy and authorization checks are retained. Local development defaults to filesystem storage. Existing local image files and documents are not migrated or deleted.

After setting environment variables, deploy from the connected GitHub repository. Confirm `/api/health` reports a connected database, then register only users who have the demo access code. The worker starts after MongoDB connects and reclaims interrupted jobs after their stale-job timeout.

### Demo safety and free-tier limitations

The production UI labels FindIQ as a hackathon demo. Use synthetic data and photographs only; do not upload sensitive, personal, or identifying information. `GEMINI_API_KEY` is optional for service startup, but live Gemini matching requires a valid key and available model quota. Gemini fallback is not represented as multimodal AI.

Render Free services can sleep and have ephemeral local filesystems, which is why production image storage defaults to MongoDB. Free-tier resource, availability, Atlas limits, and Gemini quotas may affect response times or demo availability. Similarity scores are heuristics, not ownership probabilities; human review is still required. This is a hackathon MVP, not a production service for real lost-property or personal data.

For local Windows Atlas DNS issues, set `MONGO_DNS_SERVERS=8.8.8.8,8.8.4.4` or set `MONGO_USE_GOOGLE_DNS=true`. The workaround is opt-in and is not applied on Render production.
