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

Set values in `backend/.env`; preserve the existing MongoDB connection configuration. Firebase web configuration is kept in `frontend/.env`:

- `GEMINI_API_KEY` — optional Gemini API key. Keep it server-side; never add it to Vite/client variables.
- `GEMINI_VISION_MODEL` — optional visual-analysis model; default `gemini-3.5-flash-lite`.
- `MATCH_THRESHOLD` — minimum heuristic score for a potential match; default `65`.
- `FIREBASE_PROJECT_ID` — Firebase project identifier used by Firebase Admin.
- `FIREBASE_SERVICE_ACCOUNT_JSON` — optional complete service-account JSON, stored as a secret environment variable; takes precedence when non-empty.
- `GOOGLE_APPLICATION_CREDENTIALS` — path to the Firebase service-account JSON for local Application Default Credentials. Keep the file outside version control.
- `DEMO_REGISTRATION_CODE` — server-side access code required to enroll new FindIQ accounts.
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID` — Firebase Web app configuration. These public client settings are not service-account credentials.
- `AI_SERVICE_SECRET` and `AI_SERVICE_URL` are legacy and not required by the active Gemini integration.

Firebase Email/Password and Google providers must be enabled in Firebase Authentication. Email/password accounts must verify their email before FindIQ enrollment. Firebase sign-in alone does not grant application access: new Firebase identities must enroll with the server-side demo code. Existing MongoDB profiles are never linked by email alone. Legacy users may explicitly link a verified Firebase identity by proving the existing FindIQ password; this retains their MongoDB ObjectId, role, reports, and ownership relationships.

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

Set these in the Render service's **Environment** page. Never put private credentials in the repository or `VITE_*` variables. Firebase `VITE_*` settings are public browser configuration, not service-account credentials.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | MongoDB Atlas connection string for a dedicated, least-privilege database user |
| `MONGO_DB_NAME` | `findiq_demo` |
| `GEMINI_API_KEY` | Server-side Gemini key for real multimodal analysis. If unavailable, reports continue with clearly labeled structured fallback. |
| `GEMINI_VISION_MODEL` | `gemini-3.5-flash-lite` |
| `MATCH_THRESHOLD` | `65` |
| `APP_ORIGIN` | Exact HTTPS origin, e.g. `https://your-service.onrender.com` (no path or trailing slash). Render's `RENDER_EXTERNAL_URL` is also allowlisted as a fallback. |
| `IMAGE_STORAGE_PROVIDER` | `mongodb` |
| `DEMO_REGISTRATION_CODE` | Strong access code to distribute only to intended hackathon participants |
| `FIREBASE_PROJECT_ID` | Firebase project ID; must match the Firebase Web app project |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Complete Firebase service-account JSON, stored as a Render secret environment variable (recommended) |
| `GOOGLE_APPLICATION_CREDENTIALS` | Optional path to a mounted service-account JSON file; use this instead of `FIREBASE_SERVICE_ACCOUNT_JSON` |
| `VITE_FIREBASE_API_KEY` | Firebase Web app API key (public client configuration) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Web app auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Same Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Web app storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web app messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web app ID |

`PORT` and `RENDER_EXTERNAL_URL` are supplied by Render. `APP_ORIGIN` should be set to the exact public service origin; the automatically supplied Render origin is a fallback. Add any custom HTTPS domain to `CORS_ORIGINS` as a comma-separated origin. State-changing requests require an exact allowed `Origin`. The service trusts one Render proxy hop for client IP and rate limiting.

### Firebase configuration and Admin credentials

1. In Firebase Authentication, enable **Email/Password** and **Google** sign-in providers. Add the deployed `*.onrender.com` domain and any custom domain to Firebase Authentication's **Authorized domains**.
2. In Render's **Environment** page, set all six `VITE_FIREBASE_*` values from the Firebase Web app configuration. Vite reads them during `npm run build`; changing them requires a new deploy/build.
3. Set `FIREBASE_PROJECT_ID` to the same project ID as `VITE_FIREBASE_PROJECT_ID`.
4. In Render, set `FIREBASE_SERVICE_ACCOUNT_JSON` to the complete service-account JSON and mark it secret. Do not place it in `VITE_*` variables, source files, or logs. Alternatively, add a Render **Secret File** named `firebase-service-account.json`, set `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-service-account.json`, and leave `FIREBASE_SERVICE_ACCOUNT_JSON` unset.
5. Local development continues to use `GOOGLE_APPLICATION_CREDENTIALS` with Firebase Admin Application Default Credentials. The JSON environment variable, when non-empty, takes precedence. The service-account project ID must match `FIREBASE_PROJECT_ID`; malformed or mismatched credentials fail startup without logging credential contents.

The browser retains Firebase sessions using Firebase's local persistence and sends refreshed Firebase ID tokens in `Authorization: Bearer` headers. The backend verifies the tokens with Firebase Admin, then resolves the corresponding MongoDB user by Firebase UID. MongoDB remains the source of FindIQ roles and report ownership; Firebase Authentication does not replace MongoDB or migrate data.

For legacy users, do not create a new profile by matching email automatically. A legacy user can sign in to Firebase with the verified email and explicitly link the old FindIQ profile after confirming the old FindIQ password. This updates only the Firebase UID field on that existing MongoDB user and preserves its ObjectId and related records. If the legacy password is unavailable, an administrator must handle account recovery; do not edit IDs or ownership records manually.

### MongoDB Atlas network access

1. Create or choose a MongoDB Atlas cluster and create a database user with only the permissions the app needs.
2. In **Network Access**, allow Render's outbound connections. Render Free services do not provide a fixed outbound IP, so a demo may need the Atlas entry `0.0.0.0/0`; this exposes the cluster network endpoint broadly. Use a unique strong database password, TLS (Atlas defaults), a least-privilege user, and the isolated `findiq_demo` database. Do not reuse a privileged or development database user.
3. Copy the Atlas SRV connection string into Render's `MONGO_URI` environment variable. Keep the existing development database separate by setting `MONGO_DB_NAME=findiq_demo` in Render; local development defaults to `findiq`.

The app stores new processed WebP photos as bounded binary documents in the private `findiq_images` collection in the configured database. The collection has no public route. Found-item photos remain private; the existing public lost-item image policy and authorization checks are retained. Local development defaults to filesystem storage. Existing local image files and documents are not migrated or deleted.

After setting environment variables and configuring either the JSON secret or credential file, deploy from the connected GitHub repository. Confirm `/api/health` reports a connected database, then create/sign in to Firebase accounts and enroll new FindIQ users with the demo access code. The worker starts after MongoDB connects and reclaims interrupted jobs after their stale-job timeout.

### Demo safety and free-tier limitations

The production UI labels FindIQ as a hackathon demo. Use synthetic data and photographs only; do not upload sensitive, personal, or identifying information. `GEMINI_API_KEY` is optional for service startup, but live Gemini matching requires a valid key and available model quota. Gemini fallback is not represented as multimodal AI.

Render Free services can sleep and have ephemeral local filesystems, which is why production image storage defaults to MongoDB. Free-tier resource, availability, Atlas limits, and Gemini quotas may affect response times or demo availability. Similarity scores are heuristics, not ownership probabilities; human review is still required. This is a hackathon MVP, not a production service for real lost-property or personal data.

For local Windows Atlas DNS issues, set `MONGO_DNS_SERVERS=8.8.8.8,8.8.4.4` or set `MONGO_USE_GOOGLE_DNS=true`. The workaround is opt-in and is not applied on Render production.
