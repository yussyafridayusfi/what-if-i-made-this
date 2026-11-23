# GetContact WebOS

A local, privacy-conscious web interface for the [getcontact-cli](https://github.com/xdreizein666/getcontact-cli) research project. It wraps the existing Python CLI with a Node/Express backend and a React web workspace so you can run supported lookups, review account quota, handle a CAPTCHA block, register a WhatsApp credential, and manage local results — without typing CLI commands.

> **Independent project.** This is not affiliated with, endorsed by, or connected to GetContact in any way. It drives a third-party private API through the upstream CLI. Use only accounts and phone numbers you are authorized to access, follow applicable privacy law, and respect the service's terms.

## What it does

| Screen | Purpose |
| --- | --- |
| Dashboard | Account status, quota summary, recent local operations, feature map |
| Phone Lookup | Single profile lookup through the CLI |
| Number Tags | Tag lookup for one number, ordered by reported count |
| Batch Lookup | Small CSV **or pasted numbers** → server-side preview → confirmed, sequential, cancellable run with CSV/JSON export |
| Account Quota | Search and number-detail allowance reported by the service |
| Accounts | Add, activate, or remove credentials stored by the CLI (secrets are write-only) |
| CAPTCHA & Verification | Solve a service-issued CAPTCHA challenge, or run the guided WhatsApp registration flow |
| Results History | Review, export, or delete local result files; configurable retention |
| Settings | Theme, safety limits, retention, session, environment info |

**What it deliberately does not do:** mass harvesting, request-rate evasion, automatic infinite retries, CAPTCHA solving or bypassing, or reading result data with browser storage. Batches are capped (default 100 rows / 1 MB), enforced to run sequentially with a minimum 1.5 s delay, support cancellation, and never auto-retry.

## Requirements

- Node.js **20 or newer**
- Python **3.9+** with `requests` and `cryptography` (the setup script installs them)
- Windows, Linux, or macOS for local development

## Quick start

```bash
# 1. Install everything (root, server, and client workspaces)
npm install

# 2. Create your local configuration
copy .env.example .env      # Windows
# cp .env.example .env      # Linux/macOS
# Then edit .env: set APP_ACCESS_TOKEN (the thing you type on the login
# screen) and SESSION_SECRET (32+ random characters).

# 3. Install the Python dependencies for the CLI
npm run setup:python

# 4. Run the backend + frontend together
npm run dev
# server: http://localhost:4000   client: http://localhost:5173
```

Open **http://localhost:5173**, paste your `APP_ACCESS_TOKEN`, and the workspace unlocks.

If you skip editing `.env`, the server generates an ephemeral token, prints a warning, and writes it to `server/data/.dev-access-token` — it rotates on every restart, so editing `.env` is recommended for real use.

### Production-style run (optional)

```bash
npm run build        # builds client/ into client/dist
APP_ACCESS_TOKEN=... SESSION_SECRET=... npm start
# The server serves the built client at http://localhost:4000
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API server and Vite dev server together |
| `npm run dev:server` / `npm run dev:client` | One side only |
| `npm run build` | Production build of the client |
| `npm start` | Serves the built client + API from Node |
| `npm test` | Server and client test suites (vitest) |
| `npm run test:server` / `npm run test:client` | One suite only |
| `npm run lint` | ESLint across the project |
| `npm run setup:python` | Installs `requests` and `cryptography` for the CLI |
| `npm run cli` | Invokes the bundled Python CLI directly (see `--help`) |

## Configuration (`.env`)

Every value is optional except the two secrets. See `.env.example` with inline comments.

| Variable | Default | Notes |
| --- | --- | --- |
| `APP_ACCESS_TOKEN` | ephemeral | The login token for the web UI. Min 12 chars in production. |
| `SESSION_SECRET` | ephemeral | Signs the session cookie. 32+ chars recommended. |
| `PORT` | 4000 | Local API port. |
| `CLIENT_ORIGIN` / `ALLOWED_ORIGINS` | localhost | Browser origins allowed for state-changing requests. |
| `DATA_DIR` | `server/data` | Root for all local state. Gitignored. |
| `RESULT_RETENTION_DAYS` | 7 | Auto-cleanup for history files. `0` disables. |
| `MAX_HISTORY_ENTRIES` | 200 | Oldest results removed first when exceeded. |
| `PYTHON_BIN` | `python` / `python3` | Interpreter used to spawn the bridge. |
| `PYTHON_TIMEOUT_MS` | 120000 | Per-operation timeout for Python calls. |
| `BATCH_MAX_ROWS` | 100 | Hard cap 500. |
| `BATCH_MAX_FILE_BYTES` | 1 MB | Hard cap 5 MB. |
| `BATCH_MIN_DELAY_MS` / `BATCH_MAX_DELAY_MS` | 1500 / 30000 | Batch pacing window. |
| `CAPTCHA_MAX_ATTEMPTS` | 5 | Per challenge, server-enforced. |
| `REGISTRATION_TIMEOUT_MS` | 600000 | Guided registration session lifetime. |

## How the pieces fit

```
browser ──cookie session──▶ Node/Express ──stdin/stdout JSON──▶ python-cli/bridge.py ──▶ python-cli/gtc.py
```

- **`python-cli/gtc.py`** — the upstream CLI, copied **unmodified** (see `python-cli/UPSTREAM-NOTICE.md`).
- **`python-cli/bridge.py`** — a small, new adapter that wraps upstream commands and speaks JSON over stdin/stdout.
- **`server/`** — Express API: session auth, origin checks, rate limits, validation (zod), centralized errors, history persistence, batch orchestration, registration supervision. Convenience rule: when no account is passed and the CLI store holds exactly one credential, it is used automatically (`bridge.py`); the first added credential is also auto-activated there, so a single-account setup needs no manual activation.
- **`client/`** — React + Vite + Tailwind workspace that only talks to the Node API.

Credentials sent from the Accounts or Verification screens travel to the Node server, then to the Python process over stdin. **No token, final key, or device ID is ever returned to the browser** or logged.

## Testing status

- `npm run lint` — clean (5 `react-refresh` warnings about context files are dev-experience notes only).
- `npm test` — 67 tests pass (47 server, 20 client). Server tests cover phone normalization, CSV parsing, history retention/deletion, the public API surface with a stubbed Python bridge, and error-code mapping. Client tests cover the API client behavior and formatting/phone utilities.
- **Live GetContact behavior is not verified by these tests.** No live account credentials were available during development, so real lookups, quotas, CAPTCHA challenges, batch runs against the service, and WhatsApp registration could not be exercised end-to-end. Run them yourself against the real service carefully and at low volume. See `docs/FEATURE-INVENTORY.md` for exactly what is verified versus not.

## Documentation

- `docs/API.md` — every endpoint, request/response shapes, error codes
- `docs/FEATURE-INVENTORY.md` — CLI command → web screen mapping, implementation status
- `docs/SECURITY.md` — threat model, data handling, dependency advisories
- `docs/TROUBLESHOOTING.md` — Python setup, Windows specifics, common errors

## Legal notes

- New code in this repository is MIT licensed (see `LICENSE`).
- The upstream CLI source has **no license file**, so it is included **for local use only** and must not be redistributed. This notice is documented in `python-cli/UPSTREAM-NOTICE.md`.
- All GetContact data (credentials, results, history) stays under `server/data/`, which is gitignored. Delete results you no longer need.
