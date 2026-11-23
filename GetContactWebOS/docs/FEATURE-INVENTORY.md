# Feature inventory

Every capability of the upstream `getcontact-cli` mapped to the web interface, with implementation status. "Verified" means an automated test or manual browser check covers it; **"unverified against the live service" means no GetContact account was available during development**, so those paths run through a stubbed bridge in tests and must be tried manually against the real service.

## Upstream CLI capabilities

| CLI capability | Web surface | Status |
| --- | --- | --- |
| `lookup` (profile) | Phone Lookup page → `POST /api/lookup/profile` | Implemented. Bridge protocol + history tested with stub. **Live lookup unverified.** |
| `lookup` (number detail / tags) | Number Tags page → `POST /api/lookup/tags` | Implemented. Tag list, counts, filter, bar ranking. **Unverified live.** |
| Quota / subscription info | Account Quota page → `GET /api/quota` | Implemented with 20 s cache + force refresh. Fields absent from the service are shown as "not reported" rather than invented. **Unverified live.** |
| CAPTCHA handling (manual solve) | CAPTCHA & Verification → CAPTCHA tab | Implemented: challenge fetch, image display, limited attempts (default 5), 10-min session, no auto-retry or bypass. **Unverified live.** |
| Account management (add/use/remove credentials) | Accounts page | Implemented: write-only secrets, alias validation, activation, removal. The first added credential is auto-activated; removing the active one promotes the first remaining credential (`bridge.py`). When no credential is marked active and exactly one is stored, lookups fall back to it automatically. |
| WhatsApp registration (`generate`) | Verification → Account registration tab | Implemented: console UX in web form — link + code capture, manual WhatsApp message step required, confirm/cancel, redacted output. Cannot be verified without a real WhatsApp number; the happy-path parser and error redaction are unit-tested indirectly via the redaction helpers and status lifecycle code review, **not end-to-end**. |
| Batch `lookup` from CSV | Batch Lookup page | Implemented: upload a CSV **or paste numbers directly** (one per line, wrapped into an in-memory CSV — same validation), header detection (`phone`, `phone_number`, `phonenumber`, `nomor`), row preview (first 20), confirm gate, sequential execution with ≥1.5 s delay, live progress polling, cancellation, partial-result retention, CSV/JSON export, history entry. Parsing, validation, and job API tested; **the run against the upstream service is unverified.** |
| Result retention/cleanup | History page & Settings | Implemented server-side: UUID-named JSON files, retention days limit, entry count cap, per-item and bulk delete, JSON/CSV download. Fully tested. |
| `status` | Dashboard (`integration` block) | Implemented: Python version, readiness, account count. |

## Web-app capabilities added by this project

- Token-based single-user session auth with HTTP-only cookies, sameSite=strict, 8-hour expiry.
- Origin allowlist for state-changing requests, security headers (helmet), request IDs, structured JSON logging (no request/response bodies).
- Rate limits tuned per operation type, all disabled in `NODE_ENV=test`.
- Centralized error mapping (bridge errors → stable client codes like `CAPTCHA_REQUIRED`, `QUOTA_EXHAUSTED`, `CREDENTIAL_EXPIRED`).
- History summaries only ever expose masked phone numbers; download endpoints serve full data to the authenticated local user.
- Responsive light/dark interface with keyboard-accessible dialogs, empty/error/loading states everywhere, and toasts for feedback.

## Deliberately excluded

- Mass-harvesting features (multi-account rotation for volume, proxy pools, parallel lookups).
- Automatic retries of failed service calls; retry-on-hint is absent everywhere.
- CAPTCHA solving, outsourcing, or bypassing.
- Reading any secret back to the browser, or storing session secrets in browser storage.
- Automatic infinite processing loops; batch rows and file sizes are hard-capped.

## Test coverage summary

Automated suites (`npm test`, 67 tests, all passing):

- **Phone normalization** (server + client): ID `08…` → `+62`, other countries require `+`, libphonenumber validation, masking.
- **CSV parsing/export** (server): header detection (EN + Indonesian), first-column fallback, invalid/duplicate rows, row and byte caps, BOM, quoted value escaping.
- **History store** (server): UUID ids, sanitized summaries, newest-first listing, single delete, 404s, traversal-safe ids, entry cap enforcement, clear, corrupted-file tolerance.
- **HTTP API** (server, stubbed PythonBridge): health, 401 envelope, login/logout/status, zod validation errors, lookup → history write, failure mapping to `CAPTCHA_REQUIRED`/`QUOTA_EXHAUSTED`/`CREDENTIAL_EXPIRED`/`PYTHON_UNAVAILABLE`, account store never leaking `finalKey`, quota, CAPTCHA start/verify incl. bad UUID, batch `confirmed` gate and non-CSV rejection, settings without secrets.
- **Client**: API client envelope unwrapping, error mapping, unauthorized broadcast (and login-specific suppression), network-failure message, FormData uploads; phone/formatting utilities.

Not yet exercised (requires live credentials or a real WhatsApp number): every `python-cli → GetContact service` interaction, i.e., real lookups, real quota values, a real CAPTCHA image solve, real batch pacing behavior, and WhatsApp registration completion. The `account-add` overwrite path is also only stub-tested.
