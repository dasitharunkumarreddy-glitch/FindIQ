# FindIQ — AI-Powered Lost & Found Detective

FindIQ connects campus lost-item reports with found-item reports, then coordinates an explainable match and human-reviewed recovery workflow.

## Run the MVP

Only Node.js, MongoDB Atlas and the React frontend are required. Python is not used by the active application.

Backend terminal:
```powershell
cd "C:\Users\Tharun\OneDrive\Desktop\Prompt Wars\backend"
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

## Prototype limitations

Local filesystem image storage and the current prototype authentication/session configuration are not production-ready. No email/SMS delivery, production deployment configuration or external cloud storage is included.
