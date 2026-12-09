# FindIQ Hackathon Demo Guide

## Presentation walkthrough

### Prepare

1. Start the backend and frontend using the commands in [README.md](./README.md).
2. Before the demo, sign in to two separate browser profiles and check that **AI Matches** reports Gemini as available.
3. Use only synthetic accounts, non-sensitive item descriptions and a synthetic illustration/photo. Never use a real ID card, personal photo, serial number or ownership secret.

### Demo data

- **Student A / claimant:** `Demo Student A`, `demo-owner@example.invalid`.
- **Student B / finder:** `Demo Student B`, `demo-finder@example.invalid`.
- **Lost report:** Black wireless earbuds, Electronics, black, last seen at the campus library study tables today. Description: “Black wireless earbuds and a compact charging case were last seen beside the library study tables.”
- **Found report:** Black wireless earbuds and charging case, Electronics, black, found at the same library area today. Upload a synthetic image of black earbuds and enable the explicit Google Gemini consent option.
- **Private evidence:** Put one distinctive, non-sensitive feature in the found report’s private distinguishing details. Keep it out of the public description and image; make sure the claimant persona knows it so they can answer the generated question.

### Live flow

1. As Student A, submit the lost report with consent enabled. Keep the report’s visible details useful but do not disclose the private clue.
2. As Student B, submit the matching found report, synthetic image, private clue and consent.
3. Wait for the report job to finish. On **AI Matches**, point out the mode label, evidence breakdown and similarity score. Explain that this is a heuristic candidate score, not proof of ownership.
4. As Student A, start ownership verification and answer the private question.
5. Switch to Student B. Review the submitted answer and approve or reject it; only the finder or an administrator can decide.
6. For an approved claim, share the generated single-use code only at the designated handover point. Confirm recovery from the authorized finder account.
7. Return to the Dashboard and **My Reports** to show recovered statuses and updated counts. The claimant’s and finder’s in-app notifications record the progression.

If Gemini is unavailable, reports still submit and the application uses clearly labeled `structured_fallback` matching. Do not present fallback matches as multimodal Gemini results.

## Previously verified Atlas records

These are synthetic records from the approved run `fw-20261209094351-c42852`. The primary pair is already recovered; inspect it as evidence of the completed workflow, but use fresh demo reports for a live claim/recovery presentation.

| Record | Identifier |
|---|---|
| Student A claimant | User `6b1922d95a52b876c89ea671` — `findiq-fw-20261209094351-c42852-a@example.invalid` |
| Student B finder | User `6b1922da5a52b876c89ea672` — `findiq-fw-20261209094351-c42852-b@example.invalid` |
| Lost earbuds report | Item `6b1923233cdca18868e1d675` — recovered |
| Found earbuds report and private synthetic photo | Item `6b19232f3cdca18868e1d67a` — recovered; photo remains private |
| Gemini multimodal match | Match `6b192338af37ffd3bcd2354d` — 94.3 heuristic similarity, recovered |
| Additional fallback candidate | Match `6b192337af37ffd3bcd2354a` — 66.5, linked to the pre-existing synthetic lost item `6b190c4e49a0b284346f934b`; that item remains open |
| Verification | `6b1923c166a91edf5f31df70` — approved |
| Recovery | `6b1923c6af37ffd3bcd2358a` — recovered; the raw code is not stored |
| Lost-report job | `6b192323af37ffd3bcd23539` — completed in 1 attempt |
| Found-report job | `6b19232faf37ffd3bcd23548` — completed in 2 attempts |

Primary-match notification IDs: `6b192339af37ffd3bcd2354f`, `6b19233aaf37ffd3bcd23550`, `6b1923c366a91edf5f31df74`, `6b1923c766a91edf5f31df79`, `6b1923c766a91edf5f31df7a`, `6b1923cb66a91edf5f31df7b`, `6b1923cb66a91edf5f31df7c`. The additional fallback candidate notification is `6b192338af37ffd3bcd2354c`.

The 14 real agent-activity records are linked to the two report IDs above. Development-server reloads interrupted some initial steps; those entries are marked failed, and the jobs subsequently retried and completed. The found image was stored privately by the local prototype; do not remove it or its report.

Agent-activity IDs: `6b1923263cdca18868e1d676`, `6b19232a3cdca18868e1d677`, `6b19232b3cdca18868e1d678`, `6b19232b3cdca18868e1d679`, `6b1923303cdca18868e1d67b`, `6b1923353cdca18868e1d67c`, `6b1923363cdca18868e1d67d`, `6b1923393cdca18868e1d67f`, `6b19233b3cdca18868e1d680`, `6b19233f3cdca18868e1d681`, `6b1923423cdca18868e1d682`, `6b1923433cdca18868e1d683`, `6b1923433cdca18868e1d685`, `6b1923443cdca18868e1d686`.

## What was verified

- Real `gemini-embedding-2` text and image embeddings (768 dimensions) and `gemini-3.5-flash-lite` visual extraction.
- Automatically persisted multimodal match and score breakdown recomputed from the stored vectors.
- Notifications, agent activity, relevant verification question, claimant submission, authorized finder approval and single-use recovery.
- Unrelated category exclusion, unauthorized approval rejection, private photo/data checks, invalid and reused handover code rejection, duplicate-match prevention and fallback after a controlled Gemini error.
- Browser page rendering for dashboard, browse/detail, reports, both report forms, matches, notifications and About; the complete transaction was exercised through the HTTP APIs.

