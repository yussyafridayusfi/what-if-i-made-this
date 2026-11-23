# Insightly

**Insightly** is a conversational research tool for public opinion. Ask a question in plain English or
Indonesian, for example:

- "What do people think about the Gojek app?"
- "Is Dune: Part Two worth watching?"
- "Compare opinions about the Pixel 9 and iPhone 16"
- "Apa pendapat orang tentang aplikasi Tokopedia?"

Insightly works out what you are asking about and picks relevant public sources. It collects reviews and
discussions through **official APIs and public feeds only**, then analyzes their sentiment and topics. You get:

- a **research summary**: a direct answer, positive and negative findings with linked example quotes, recurring topics and observations;
- an **interactive dashboard**: an overview, sentiment over time, topics, ratings, a source table, a review explorer and the research methodology.

Every number is computed from the records actually collected for that question. Each record keeps its
original text, source, link, content type, language and dates. When too little public data is found,
Insightly says so instead of showing statistics.

---

## What works today

| Area | Status |
|---|---|
| Conversational UI (`/`, `/chat/:id`) | ✅ Questions and follow-ups saved in PostgreSQL, with live per-source progress |
| Automatic source discovery | ✅ Ranks connectors by relevance to the question. Skips unconfigured ones and says why. Lists well-known platforms that cannot be used |
| Real data: **Hacker News** | ✅ Tested live (no key) |
| Real data: **Mastodon** | ✅ Tested live (no key). Reads public hashtag timelines; skips bots, news/feed accounts, link-only posts and posts in other languages |
| Real data: **Stack Exchange** | ✅ Tested live (no key, ~300 requests/day per IP). Used for software and tech questions only |
| Real data: **Apple App Store** | ⚠️ Implemented and tested live, but Apple's legacy review feed is **unreliable**: in testing it returned reviews on some runs and nothing on others. Empty runs are reported as "No matches" with an explanation |
| Real data: **YouTube**, **TMDB**, **Reddit** | 🧪 Implemented and covered by fixture tests. **Not yet tested against the live APIs**, because no keys were configured during development (see [Enabling sources](#enabling-sources)) |
| Sentiment (EN + ID) | ✅ Rule-based lexicon with negation, intensifiers, contrast words, emoji and informal Indonesian |
| Topics | ✅ Keyword dictionaries per category (EN + ID) |
| De-duplication | ✅ By normalized text and by source record id, across sources |
| Research results (`/analysis/:id`) | ✅ Summary with evidence, overview, trend, topics, ratings, source table, review explorer, methodology, insufficient-data state |
| AI summaries (`AI_PROVIDER=anthropic`) | 🧪 Implemented (Claude, with automatic fallback to the template). **Not tested**: no API key was available |
| Sample mode (`DATA_MODE=sample`) | ✅ Synthetic data for UI work, always labeled "Sample data" |

---

## How it works

```
question ──► understand ──► discover sources ──► collect (parallel, timeouts, caps)
             (category,      (rank connectors,     │  Hacker News   ─┐
              subjects,       skip unconfigured,   │  App Store      │  normalized records:
              language,       list unsupported)    │  YouTube        ├─ text, title, URL, type,
              app? URL?)                           │  TMDB           │  rating, language, dates,
                                                   │  Reddit        ─┘  external id
                                                   ▼
                     de-duplicate ──► sentiment + topics ──► aggregate ──► evidence ──► summary
                     (text hash,      (lexicon EN/ID,        (counts, %,    (quotes     (template, or
                      external id)     aspect keywords)       trend, …)      per topic)   Claude if set)
                                                   ▼
                     PostgreSQL: analyses (result JSON, progress), sources (status, reason, URL,
                     access method, counts), reviews (original record + classification)
```

- **Async processing.** A question creates an analysis row with status `queued`. An in-process worker claims
  it (`FOR UPDATE SKIP LOCKED`), runs the pipeline, and writes per-step and per-source progress, which the UI polls.
  There is no Redis and no separate service.
- **Understanding the question** (`server/src/research/categoryDetector.ts`):
  - Keyword rules give the category: movies/TV, music, products, places, YouTube, podcasts or general.
  - It extracts the subject or subjects, so "A vs B" and "bandingkan A dan B" become comparisons.
  - It detects whether the question is English or Indonesian, whether it mentions an app, and any YouTube link.
- **Source discovery** (`server/src/research/discovery.ts`):
  - Each connector reports a relevance score from 0 to 1. Connectors scoring below 0.15 are dropped, and the rest run in parallel.
  - Each connector gets a timeout (`SOURCE_TIMEOUT_MS`) and a record cap (`MAX_RECORDS_PER_SOURCE`).
  - Every candidate gets a status (`collected`, `empty`, `skipped`, `failed`, `unsupported`) with a reason. Users see these in the source table.
- **Ratings and sentiment are separate.** Ratings come only from sources that provide them, normalized to a
  5-point scale. Sentiment is classified from the text. The methodology section explains the difference.
- **Insufficient data.** Below `MIN_RECORDS` (default 10), the answer says there is not enough public data and lists
  why each source returned little or nothing. No percentages are shown.

## Data sources

| Source | Access | Key needed | Collects | Used for |
|---|---|---|---|---|
| Hacker News | Official Algolia API | — | Comments | Tech, products, general |
| Mastodon | Mastodon API: public hashtag timeline (`#subjectname`) on `MASTODON_INSTANCES` (default `mastodon.social`) | — | Public posts | Movies/TV, music, products, general |
| Stack Exchange | Stack Exchange API (`search/excerpts`) on Stack Overflow, Super User, Ask Different or Android Enthusiasts | — (optional `STACKEXCHANGE_KEY` for more quota) | Questions and answers (CC BY-SA, linked) | Software and tech questions |
| Apple App Store | iTunes Search API + public customer-review feed (US and Indonesian storefronts) | — | Reviews with 1–5 ratings | Apps and app-based services |
| YouTube | YouTube Data API v3 | `YOUTUBE_API_KEY` | Top-level comments on the most relevant videos | Products, music, movies, YouTube, places, general |
| TMDB | TMDB API | `TMDB_API_KEY` | User reviews with /10 ratings | Movies, TV, anime |
| Reddit | Reddit Data API (app-only OAuth) | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USER_AGENT` | Posts and top comments from the past year | Most categories |

**Not collected (by design).** These are listed with their reason when relevant to a question:

- Tokopedia, Shopee and Amazon: no public review API, and their terms or protections forbid scraping.
- Google Maps: needs a billing-enabled Places API key; planned.
- Tripadvisor: needs partner approval.
- IMDb and Rotten Tomatoes: no public review API.
- Spotify: its API has no user reviews.

Multi-word subjects must appear as a phrase in a record ("Pixel 9", not "9 pixels") for it to count.

Insightly never scrapes HTML pages and never bypasses authentication, CAPTCHAs or anti-bot protections. It sends an
identifying `User-Agent`, spaces out requests to each host, and stores only public content plus its URL.

### Enabling sources

| Source | How to get access |
|---|---|
| YouTube | In [Google Cloud Console](https://console.cloud.google.com/apis/library/youtube.googleapis.com), enable **YouTube Data API v3** and create an API key. Default quota is 10,000 units a day; one Insightly question uses roughly 100–105. |
| TMDB | [themoviedb.org](https://www.themoviedb.org/settings/api): use either the v3 API key or the v4 read access token. |
| Reddit | At [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps), create a **script** app. Copy the client id (under the app name) and the secret. Set `REDDIT_USER_AGENT` to something like `windows:insightly:0.2 (by /u/yourname)`. Follow Reddit's Data API terms. |

Put the values in `.env` and restart the server. **Settings → Data sources** shows which sources are enabled.
To check a source live without the database, run:

```powershell
npm run smoke -- "Is Dune: Part Two worth watching?"
```

---

## Setup

### Prerequisites

- Node.js 20+
- PostgreSQL 13+ (developed on PostgreSQL 16, running as a local Windows service; Docker is not needed)

### 1. Install dependencies

```powershell
cd summary-of-something
npm install
```

### 2. Configure

```powershell
Copy-Item .env.example .env
```

At minimum, set `DATABASE_URL` (URL-encode special characters in the password). The other variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | — | PostgreSQL connection string. The database is created if it is missing |
| `API_PORT` | `4100` | API port; the Vite dev proxy reads it too |
| `DATA_MODE` | `real` | `real` collects public data; `sample` uses labeled synthetic data |
| `MAX_RECORDS_PER_SOURCE` | `100` | Record cap per source per question |
| `SOURCE_TIMEOUT_MS` | `20000` | Time limit per source |
| `MIN_RECORDS` | `10` | Below this count, show "not enough public data" |
| `HTTP_USER_AGENT` | `Insightly/0.2 (local research tool)` | Sent to public APIs |
| `YOUTUBE_API_KEY`, `TMDB_API_KEY`, `REDDIT_*` | empty | Optional sources |
| `MASTODON_INSTANCES` | `mastodon.social` | Comma-separated Mastodon servers to read hashtag timelines from |
| `STACKEXCHANGE_KEY` | empty | Optional; raises the Stack Exchange quota |
| `AI_PROVIDER` | `none` | Set to `anthropic` for Claude-written summaries (needs `ANTHROPIC_API_KEY`). `ANTHROPIC_MODEL` defaults to `claude-opus-5-5` |

### 3. Database

```powershell
npm run db:setup
```

This creates the database if needed and applies `server/src/db/migrations/*.sql`. Optional commands:

```powershell
npm run db:seed:sample
```

adds three demo conversations built from **sample** data, labeled as such.

```powershell
npm run db:reset
```

drops all Insightly tables and recreates them.

### 4. Run (development)

```powershell
npm run dev
```

The web app runs at **http://localhost:5174** and the API at http://localhost:4100/api (`/api/health`, `/api/sources`).
The API applies pending migrations on start and runs the background worker in the same process.

### 5. Build and run (production)

```powershell
npm run build
```

```powershell
npm start
```

`build` typechecks the server and builds the client. `start` serves the API and the built client at http://localhost:4100.

### Tests

```powershell
npm test
```

```powershell
npm run typecheck
```

The tests cover:

- the EN/ID lexicon, including negation;
- language and subject detection;
- topic extraction;
- each connector, parsed from JSON fixtures with a mocked `fetch` (no network);
- discovery statuses;
- de-duplication, evidence and trend;
- the insufficient-data answer.

---

## Project structure

```
summary-of-something/
├─ shared/src/types.ts                 API contracts (client + server)
├─ server/src/
│  ├─ index.ts, config.ts              Express app, env config
│  ├─ db/                              pool, SQL migrations, setup, sample seed
│  ├─ routes/api.ts                    REST API
│  ├─ services/                        persistence, settings
│  ├─ worker/analysisWorker.ts         queue worker
│  ├─ scripts/smoke.ts                 live check without DB
│  └─ research/
│     ├─ pipeline.ts                   steps, dedupe, evidence, methodology
│     ├─ discovery.ts                  source ranking + parallel collection + statuses
│     ├─ connectors/                   hackernews, appstore, mastodon, stackexchange, youtube, tmdb, reddit, registry, http helpers
│     ├─ analysis/                     lexicon sentiment (EN/ID), aspect topics
│     ├─ report/templateReport.ts      EN/ID summary from statistics
│     ├─ ai/                           AI provider selection, Claude summary (optional)
│     ├─ aggregate.ts                  pure statistics (percentages, topics, ratings, trend)
│     └─ mock/                         sample-mode data generator
└─ client/src/                         React pages and dashboard components
```

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | API and database status |
| `GET` | `/api/sources` | Connectors (enabled or not), unavailable platforms, AI provider |
| `POST` | `/api/conversations` | `{ message }`: create a conversation and queue an analysis |
| `GET` | `/api/conversations/:id` | Messages and analyses (with live `progressDetail`) |
| `POST` | `/api/conversations/:id/messages` | Follow-up question ("…about it?" reuses the previous subject) |
| `DELETE` | `/api/conversations/:id` | Delete a conversation |
| `GET` | `/api/analyses/:id` | Status, progress and the full result |
| `POST` | `/api/analyses/:id/retry` | Retry a failed analysis |
| `GET` | `/api/analyses/:id/reviews` | Filters: `sentiment`, `language`, `contentType`, `source`, `subject`, `q`, `sort`, `page`, `pageSize` |
| `GET` | `/api/history?q=` | Conversations with their latest analysis |
| `GET` / `PUT` | `/api/settings` | Answer language and theme |
| `POST` | `/api/demo/reset` | Delete all conversations and load the sample demos |

## Adding a source connector

1. Create `server/src/research/connectors/<name>.ts` that exports a `SourceConnector` (see `connectors/types.ts`):
   - `id`, `name`, `homepage`, `kind`, `accessMethod` (`official_api` / `public_feed`), `contentTypes`, `hasRatings`, `description`;
   - `requiredEnv` and `isConfigured()`: read credentials from `config.ts`;
   - `relevance(request)`: return 0 when the source can't help with this category or question;
   - `collect(request, subject, ctx)`: call the API with `requestJson` from `connectors/http.ts`, passing `ctx.fetch` and `ctx.signal`. Map results to `ConnectorRecord` (original text, title, URL, content type, rating and scale, author, date, external id). Return the user-facing `queryUrl` and a `note` explaining an empty result.
2. Add it to `CONNECTORS` in `connectors/registry.ts`, and add any env vars to `config.ts` and `.env.example`.
3. Add a fixture test in `server/test/realdata.test.ts` using the `fakeFetch` helper.
4. Run `npm run smoke -- "<question>"` to check it live, then document its tested status here.

Only add sources whose terms allow automated access. Prefer official APIs, respect rate limits and robots.txt, and never
bypass authentication or bot protection.

## Current limitations

- Seven connectors are implemented. Four work without keys (Hacker News, App Store, Mastodon, Stack Exchange).
  Three (YouTube, TMDB, Reddit) need keys and have not been tested against the live APIs yet. Apple's review
  feed often returns nothing.
- The no-key sources lean English and tech. Mastodon only finds posts that use the exact hashtag
  (`#queenoftears`, `#pixel9`), and many posts are news-like rather than opinions. Without the keyed sources,
  consumer and Indonesian topics rest on few records, and the methodology says so.
- Only English and Indonesian are analyzed. Records in other scripts are skipped (counted in the source status),
  but other Latin-script languages from sources that don't tag language could occasionally slip through.
- Sentiment and topics use rules, not a trained model. Sarcasm, slang and mixed opinions can be misclassified.
  The AI summary option rewrites the summary only; it does not reclassify records.
- Subject extraction is keyword-based. Very unusual phrasing can produce a poor subject. Use a specific name
  ("Pixel 9", "Gojek app", "Queen of Tears").
- Collected records are not a representative sample of all customers or viewers.
- Analyses created by the previous version (sample-only) still open, but lack the newer transparency fields.
