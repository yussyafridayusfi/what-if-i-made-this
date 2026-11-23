# API reference

The local API runs at `http://localhost:4000/api`. All responses use the envelope:

```json
{ "data": { ... }, "meta": { "requestId": "uuid" } }
```

Errors use:

```json
{ "error": { "code": "SOME_CODE", "message": "human readable" }, "meta": { "requestId": "uuid" } }
```

Authentication uses a signed, HTTP-only cookie session (`gtc.sid`). Sign in with `POST /api/auth/login` using the `APP_ACCESS_TOKEN` from your `.env`. Every route below except `/api/health` and the auth routes requires the session cookie.

State-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) must come from an allowed browser origin (`ALLOWED_ORIGINS`). The origin check is skipped when `NODE_ENV=test`.

Rate limits (per IP, skipped in test mode): 10 login attempts / 15 min, 60 lookup operations / min, 20 CAPTCHA actions / min, 10 registration starts / hour, 3000 global requests / 15 min.

## Health

### `GET /api/health` (public)

```json
{ "data": { "status": "ok", "service": "getcontact-webos", "version": "1.0.0", "time": "..." } }
```

## Auth

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/auth/status` | — | `{ authenticated, loginAt }` |
| `POST` | `/api/auth/login` | `{ token: string }` | Regenerates the session. Wrong token → `401 UNAUTHORIZED`. |
| `POST` | `/api/auth/logout` | — | Destroys the session, clears the cookie. |

## Dashboard

### `GET /api/dashboard`

Aggregates (never throws wholesale — partial failures are reported inline):

```json
{
  "accounts": { "total": 1, "active": "demo", "activeDetails": { ... }, "error": null },
  "quota": { "search": {...}, "numberDetail": {...}, "renewDate": "..." },
  "quotaError": null,
  "recent": [ /* history summaries, max 8 */ ],
  "integration": { "ready": true, "pythonVersion": "...", "accountCount": 1 },
  "limits": { "batchRows": 100, "batchMinDelayMs": 1500 }
}
```

## Accounts

Credentials are **write-only**: the token, finalKey, and deviceId sent here are stored by the Python CLI and are never echoed back by any endpoint.

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/accounts` | — | `{ accounts: [{ name, phoneMasked, active, description }], active }` |
| `POST` | `/api/accounts` | `{ name, token, finalKey, deviceId?, phone?, description?, overwrite? }` | `409 ACCOUNT_EXISTS` unless `overwrite: true`. Validation errors → `400 VALIDATION_ERROR`. |
| `POST` | `/api/accounts/:id/activate` | — | Switches the CLI's active credential. `{ active }` |
| `DELETE` | `/api/accounts/:id` | — | Removes the credential from the local CLI store. |

Constraints: `name` = 1–64 `[A-Za-z0-9][A-Za-z0-9 ._-]*`; `token` = 8–4096 chars; `finalKey` = exactly 64 hex chars; `deviceId` = 8–128 `[A-Za-z0-9_-]`; `description` ≤ 200 chars.

## Lookups

Phone values must be valid E.164 after normalization: Indonesian `08…`/`62…` input is normalized to `+62…`; **every other country requires an explicit `+<country code>`** — the server never guesses a country.

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/lookup/profile` | `{ phone, country?, account? }` | Profile lookup. Saves a history entry. ID returned as `historyId`. |
| `POST` | `/api/lookup/tags` | `{ phone, country?, account? }` | Tag lookup through the number-detail endpoint. |

Successful response (profile shape, tags have an analogous shape):

```json
{
  "phone": "+628123456789",
  "profile": { "displayName": "...", "name": "...", "surname": "...", "email": "...", "displayNumber": "...", "tagCount": 3 },
  "availableFields": ["displayName"],
  "profilePresent": true,
  "tags": [{ "tag": "Coffee", "count": 2 }],
  "account": "demo",
  "hasData": true,
  "fetchedAt": "ISO-8601",
  "historyId": "uuid"
}
```

Fields the service did not return are `null` — they are rendered as "not provided", not guessed.

## Quota

### `GET /api/quota?account=<name>&force=true|false`

Returns the allowance for the explicitly named account, the activated credential, or — as a fallback — the only stored credential when nothing is activated. Refreshes (20 s server-side cache unless `force=true`):

```json
{
  "account": "demo",
  "search": { "remaining": 90, "limit": 100, "used": 10 },
  "numberDetail": { "remaining": 40, "limit": 50, "used": 10 },
  "renewDate": "YYYY-MM-DD",
  "fetchedAt": "ISO-8601"
}
```

Fields the CLI does not report are omitted and shown as "not reported" in the UI.

## CAPTCHA

For use only when the service issues a CAPTCHA / temporary block. The app displays the image and submits your typed answer. It never solves or bypasses challenges, and there is no automatic retry loop.

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/captcha/start` | `{ account? }` | `{ captchaId, image (data URI), attemptsRemaining, account }` |
| `POST` | `/api/captcha/verify` | `{ captchaId, answer }` | `{ verified, image?, attempts, attemptsRemaining, exhausted?, message }` |

Sessions expire after 10 minutes and enforce `CAPTCHA_MAX_ATTEMPTS`.

## Batch

CSV upload limits are server-enforced (`BATCH_MAX_ROWS`, `BATCH_MAX_FILE_BYTES`). Uploads are held in memory only — nothing is written to an uploads directory. The CSV needs a `phone` / `phone_number` / `phonenumber` / `nomor` header (otherwise the first column is used). The web client's "Paste numbers" mode is a convenience: it wraps the pasted lines into an in-memory CSV with a `phone` header and submits it through the same endpoints — no separate API surface.

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/batch/preview` | `multipart/form-data` with `file`. Returns row-level validation: `{ totalRows, validRows, invalidRows, duplicateRows, rows: [{ rowId, rowNumber, raw, phone, masked, valid, duplicateOf?, error }], truncated? }` (max 20 rows shown). |
| `POST` | `/api/batch` | `multipart/form-data`: `file`, `type` (`tags`/`profile`), `delayMs`, `confirmed=true`, `account?`. Returns `202` + job. Missing confirmation → `400 CONFIRMATION_REQUIRED`. |
| `GET` | `/api/batch/:jobId` | Job status: `{ id, status: running\|cancelling\|completed\|cancelled\|failed, totalRows, processedRows, succeeded, failed, rows: [...], fileLabel, type, delayMs, startedAt, error?, cancelRequested?, historyId? }` |
| `POST` | `/api/batch/:jobId/cancel` | Requests cancellation; the in-flight row is stopped. Already-collected results are kept. |
| `GET` | `/api/batch/:jobId/export.csv` | CSV export of all processed rows. |
| `GET` | `/api/batch/:jobId/results` | `?format=csv` → CSV; otherwise JSON `{ job }`. |

Batch semantics: strictly sequential, one active job at a time (`409 BATCH_ACTIVE` otherwise), delay clamped to `[BATCH_MIN_DELAY_MS, BATCH_MAX_DELAY_MS]` (minimum 1500 ms), no automatic retries. Invalid rows are marked `error` and skipped; valid rows that succeed before a stop remain available for export.

## History

Results are stored locally as JSON files with random UUID names under `server/data/history`. List responses contain **masked phone numbers only**.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/history` | `{ entries: [summaries] }` newest first, limited by `MAX_HISTORY_ENTRIES`. |
| `GET` | `/api/history/:id` | Full record including result payloads. |
| `DELETE` | `/api/history/:id` | Deletes one result file. |
| `DELETE` | `/api/history?confirm=true` | Deletes every result file. Returns `{ deleted }`. |
| `GET` | `/api/history/:id/download?format=json\|csv` | CSV only for `batch` entries, else `400 UNSUPPORTED_FORMAT`. |

Retention: files older than `RESULT_RETENTION_DAYS` (default 7) are removed on startup; the entry count cap prunes oldest first. `0` disables the age-based cleanup.

## Registration (guided WhatsApp flow)

Runs `python gtc.py generate <phone> --name <alias>` and supervises it. One active session at a time; state is in-memory and disappears if the server restarts. The generated token / finalKey / deviceId printed by the CLI are parsed as **ignored lines** and never surfaced.

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/registration` | Body `{ phone, country?, accountName? }`. Returns the session: `{ id, status, phoneMasked, accountName, instructions: { link, code }, stages: [], startedAt, expiresAt, canConfirm }`. `409 REGISTRATION_ACTIVE` if one exists. |
| `GET` | `/api/registration/active` | Active session or `null`. |
| `GET` | `/api/registration/:id` | Current state. |
| `POST` | `/api/registration/:id/confirm` | Sends "Enter" to the CLI stdin (your confirmation that WhatsApp shows two checkmarks). Requires status `awaiting_confirmation`. |
| `POST` | `/api/registration/:id/cancel` | Stops the process; no credential is saved. |

Status lifecycle: `starting → awaiting_confirmation (you complete the WhatsApp step) → verifying → completed`
or `failed` / `expired` (after `REGISTRATION_TIMEOUT_MS`) / `cancelled`.

## Settings

### `GET /api/settings`

Public safety configuration only — no secrets:

```json
{
  "version": "1.0.0",
  "environment": "development",
  "batch": { "maxRows": 100, "maxFileBytes": 1048576, "minDelayMs": 1500, "maxDelayMs": 30000 },
  "retentionDays": 7,
  "maxHistoryEntries": 200,
  "captchaMaxAttempts": 5,
  "registrationTimeoutMs": 600000,
  "autoRetry": false,
  "storage": "local filesystem",
  "disclaimer": "..."
}
```

## Error code catalogue

| HTTP | `code` | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | zod validation failure (`details` lists fields) |
| 400 | `INVALID_PHONE` / `INVALID_COUNTRY` | phone normalization |
| 400 | `EMPTY_FILE`, `FILE_TOO_LARGE`, `TOO_MANY_ROWS`, `INVALID_CSV`, `INVALID_FILE_TYPE`, `FILE_REQUIRED` | CSV upload |
| 400 | `CONFIRMATION_REQUIRED` | missing `confirmed=true` (batch) / `?confirm=true` (history clear) |
| 400 | `UNSUPPORTED_FORMAT` | CSV download requested for a non-batch entry |
| 400 | `INVALID_CAPTCHA`, `CAPTCHA_EXPIRED`, `NO_CAPTCHA` | CAPTCHA flow |
| 400 | `INVALID_ACCOUNT*`, `ACCOUNT_NOT_FOUND(404)` | credential validation |
| 401 | `UNAUTHORIZED` | no/invalid session |
| 403 | `FORBIDDEN` | origin not allowed |
| 404 | `NOT_FOUND`, `INVALID_ID` | route or history id |
| 409 | `ACCOUNT_EXISTS`, `NO_ACTIVE_ACCOUNT`, `BROKEN_CREDENTIAL`, `CREDENTIAL_EXPIRED`, `BATCH_ACTIVE`, `REGISTRATION_ACTIVE`, `REGISTRATION_NOT_READY`, `REGISTRATION_NOT_ACTIVE` | state conflicts |
| 429 | `RATE_LIMITED`, `QUOTA_EXHAUSTED`, `CAPTCHA_REQUIRED`, `CAPTCHA_ATTEMPTS_EXCEEDED` | throttling (generic or upstream-issued) |
| 503 | `PYTHON_UNAVAILABLE`, `UPSTREAM_TIMEOUT`, `UPSTREAM_UNAVAILABLE`, `UPSTREAM_ERROR`, `CREDENTIAL_STORE_ERROR` | integration failures |
| 500 | `INTERNAL_ERROR` | unexpected (message hidden; logged with request id only) |
