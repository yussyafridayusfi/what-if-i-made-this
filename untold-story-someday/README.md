# untold story, someday

A private, multi-user journal: daily entries tagged with a mood, a calendar of how your days felt, and letters to your future self.

Monorepo:

```
untold-story-someday/
├─ apps/
│  ├─ api/                    Express (ES modules) + Drizzle + Postgres
│  │  ├─ drizzle/             generated SQL migrations (drizzle-kit)
│  │  ├─ drizzle.config.js
│  │  └─ src/
│  │     ├─ index.js          server start + graceful shutdown
│  │     ├─ app.js            helmet, CORS, JSON, cookies, routes
│  │     ├─ config.js         env validation (Zod)
│  │     ├─ db/               schema.js, pool, signup seed (default moods)
│  │     ├─ lib/              session (JWT cookie), password (bcrypt), validators
│  │     ├─ middleware/       requireAuth, validate, rate limits, error handler
│  │     └─ routes/           auth.js
│  └─ web/                    React + Vite + React Router + TanStack Query
│     └─ src/
│        ├─ features/auth/    hooks, password rules, idle sign-out
│        ├─ components/       app shell + sidebar, auth gates, form parts
│        ├─ pages/
│        └─ styles/index.css  design tokens (light + dark)
├─ scripts/backup.sh          pg_dump to backups/<db>_<date>.dump
├─ docker-compose.yml         Postgres 17
└─ .env.example               one env file for compose, API and Vite
```

## Setup

Requirements: Node 20.12+ (22 recommended), Docker (or any Postgres 14+).

```bash
# 1. Install dependencies (all workspaces)
npm install

# 2. Create your env file and set a real JWT secret
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # paste into JWT_SECRET

# 3. Start Postgres (host port 5433, so it won't clash with a local Postgres on 5432)
docker compose up -d

# 4. Create the tables
npm run db:migrate

# 5. Run the API (http://localhost:4000) and web app (http://localhost:5173)
npm run dev          # both at once
# or in two terminals:
npm run dev:api
npm run dev:web
```

Open http://localhost:5173 and create an account.

No Docker? Point `DATABASE_URL` in `.env` at any Postgres database you own and skip step 3.

### Database scripts

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Apply pending migrations in `apps/api/drizzle/` |
| `npm run db:generate` | After editing `schema.js`: write a new migration (run `npx drizzle-kit generate --name=<name>` inside `apps/api` to name it) |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm test` | API integration tests (`apps/api/test/`). They use the database in `DATABASE_URL`, create accounts under `@auth-test.invalid` and delete them afterwards |
| `npm run backup` | `bash scripts/backup.sh`: dump to `backups/` (see the script header for options and restore) |

## Accounts and sessions

- **Sign up** creates the user, their settings row and 12 default moods in one transaction. The browser's time zone becomes the default for the calendar.
- **Passwords** need at least 10 characters with a lowercase letter, an uppercase letter, a number and a symbol (max 72 bytes, bcrypt's limit). They're hashed with bcrypt (cost 12). The sign-up form shows the rules as a live checklist, and the API enforces the same rules.
- **Sessions** are a JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) and expire after **5 minutes of inactivity** (`SESSION_MINUTES`). Every API call slides the expiry forward. The web app warns you in the last minute ("Stay signed in"), then signs you out and says why. Whatever the activity, a session ends **12 hours after sign-in** (`SESSION_MAX_HOURS`), so a stolen cookie can't be kept alive forever.
- `/auth` routes are rate-limited: 10 failed sign-ins per 15 minutes, 10 sign-ups per hour, 300 requests per 15 minutes overall (per IP). Behind a reverse proxy, set `TRUST_PROXY` so limits see real client IPs.

## API (phase 1)

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, password, displayName, timezone? }` → 201 `{ user, settings, session }` + cookie |
| POST | `/auth/login` | `{ email, password }` → `{ user, settings, session }` + cookie |
| POST | `/auth/logout` | 204, clears the cookie |
| GET | `/auth/me` | current user, or 401 |
| GET | `/health` | `{ ok: true }` when the DB answers |

Errors are JSON: `{ error }`, plus `issues: [{ path, message }]` for validation failures (400).

## Security rules every route follows

- Every query on user data filters by the signed-in user's id. Updates and deletes check ownership, and another user's record returns **404**, never 403.
- All input is validated with Zod. Helmet is on. CORS only allows `WEB_ORIGIN` (comma-separated list).
- `password_hash` is never selected into a response.

## Build phases

1. **DB + auth** (done): schema for every table, migration, signup seed, auth API, sign-in/sign-up UI, sidebar shell.
2. Moods + journal entries
3. Calendar: the **Calendar Notes** page (sidebar)
4. Letters to the future (stored and shown as "Scheduled"; **no email is sent**)
5. Settings, change password, export my data

Sidebar items for later phases open a clearly labeled "Coming soon" page.

## Not built yet

- **Email delivery for letters.** Letters get a `deliver_at` and a `status`, but no worker or scheduler sends them. TODO: a worker that picks `status = 'scheduled' AND deliver_at <= now()` (indexed by `letters_status_deliver_at_idx`), marks it `sending`, sends, then `sent` or `failed` with `attempts` and `last_error`.
