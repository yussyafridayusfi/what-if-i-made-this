# Security & data handling

This is a single-user, localhost application that handles two sensitive categories of data: **GetContact account credentials** and **lookup results about people**. The design decisions below are the contract; if you change one, update this document.

## Threat model

Assumptions:

- The machine is trusted and has only one intended operator (you).
- The Node server never binds externally: it listens on `localhost` (set `PORT` to change the port only).
- The browser origin allowlist controls which web pages can drive state-changing requests.
- Upstream traffic goes through the Python CLI using its own private API protocol; the Node layer never modifies that behavior beyond pacing.

Out of scope: protecting against a fully compromised local machine, or the privacy/legal posture of how you use the service.

## Authentication & sessions

- Login is a single shared secret (`APP_ACCESS_TOKEN`) that you type in the browser. It is compared using a digest + `crypto.timingSafeEqual` (no timing-dependent string comparison).
- The session token is an express-session cookie: HTTP-only, `sameSite=strict`, `secure` when in production mode, 8-hour max age. No session or token is stored in browser storage.
- Login failure regenerates the session (no fixation) and is rate-limited to 10 attempts / 15 minutes.
- Requests with a session-expired cookie receive `401 UNAUTHORIZED`, and the client broadcasts an internal event to drop the UI back to the login screen.
- URLs of protected pages are never accepted from the client for redirect except their own pathname (post-login `state.from`).

## Credential (token/finalKey) handling

- Credentials posted to `POST /api/accounts` pass zod validation and go to the Python CLI **over stdin**, not the command line — no shell, no argument interpolation, no ability to inject through values.
- The CLI stores them in its own config file under the `GTC_CONFIG_DIR`; the Node server never writes credential files itself.
- The HTTP API never returns token, finalKey, or deviceId values. Account responses are limited to `{ name, phoneMasked, active, description }`.
- Removing an account re-downs the CLI store; result history is intentionally not touched.
- During WhatsApp registration the CLI prints credentials to stdout. `registrationService` parses output line-by-line and **hard-skips** any line matching `clientDeviceId|finalKey|token`; only the WhatsApp `link:` and `code:` values are surfaced, validated and truncated. Error text is scrubbed of long hex strings before display.
- The `APP_ACCESS_TOKEN` and `SESSION_SECRET` are never part of any API response (checked in tests), and logs record method, path, status, duration, and request id only — no bodies, no secrets, no user data.

## Lookup results (personal data)

- Every result is stored as a JSON file under `server/data/history/` with a **random UUID name** (never a phone number), written via temp-file rename with restrictive file modes where supported.
- List/summary responses mask phones (`+628…` → `+628****89`); full detail is only available to the authenticated local session or through the explicit download endpoints.
- Retention is configurable: `RESULT_RETENTION_DAYS` (default 7) age-based cleanup on boot and `MAX_HISTORY_ENTRIES` (default 200) a count cap with oldest-first pruning. `0` disables the age cap entirely.
- Individual entries and the whole store can be deleted from the UI. Deleting an account does not delete history.
- Browser copy/export of result data remains available (that is the point of a research tool), but nothing is committed to Git: `server/data/` and friends are in `.gitignore`.

## Upstream interaction safety

- All Python invocations use fixed argv via `child_process.spawn(..., { shell: false })`. Payloads are JSON over stdin; nothing is string-interpolated into a shell.
- Node enforces conservative defaults the CLI does not: batch ≤ 100 rows (hard 500), ≤ 1 MB CSV (hard 5 MB), ≥ 1.5 s delay between requests, one active batch, mandatory explicit confirmation, in-memory uploads only.
- Python output size is capped (4 MB) and tool timeouts (`PYTHON_TIMEOUT_MS`, default 2 min) avoid runaway processes.
- Error texts from the service are classified into stable internal codes; raw service payloads are not forwarded to the browser beyond the parsed result.
- There is no retry loop anywhere. A blocked account surfaces as `CAPTCHA_REQUIRED` and stops.

## Node hardening

- `helmet` security headers (production CSP), `no-referrer` referrer policy, Permissions-Policy disabling camera/microphone/geolocation, `x-powered-by` disabled.
- Body size limits (128 KB JSON), upload single-file limits, and zod validation on every mutating endpoint.
- Origin allowlist (`ALLOWED_ORIGINS`) checked for `POST/PUT/PATCH/DELETE` — cross-site pages cannot drive destructive actions even with a stolen same-origin cookie.
- Centralized error handler sanitizes failures: internal error text is replaced by a generic `INTERNAL_ERROR` message and only the code + request-id is logged.

## Known dependency advisories (as of 2026-10-21)

`npm audit` currently reports **7 advisories (2 moderate, 5 high)**, all inside **build-time tooling**, not in the shipped server/client runtime:

| Package | Severity | Why it is not fixed here |
| --- | --- | --- |
| `braces` (CVE-2026-93687, via `chokidar → tailwindcss 3`) | High | **No patched release exists** (affected ≤ 3.0.3; "Patched versions: None"). The only effective mitigation is migrating to Tailwind 4, which changes the glob stack. Reachability: process files on the local CSS build of trusted local sources — no untrusted input reaches `braces`. |
| `postcss-selector-parser` (CVE-2026-104844, via `postcss-nested → tailwindcss 3`) | Moderate | Advisory itself states "ordinary build-time use on trusted sources is not affected"; the fix requires major-version force-overrides inside Tailwind 3's dependency tree. |
| `react-router` (2 moderates) | Moderate | **Fixed** by upgrading to react-router-dom 7.18.4 during this work; the remaining count covers only the two build-time chains above. |

Both affected packages run only during `npm run dev` / `npm run build` on files you author; neither is present in the browser bundle or the server runtime. If Tailwind is ever upgraded to v4, `npm audit` should return to zero.

## CSP note

In development the CSP is disabled so the Vite HMR overlay works. In production (`NODE_ENV=production`) the policy is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; ...`. `style-src` keeps `unsafe-inline` because Tailwind utility classes require inline style attributes for a few width/progress animations.
