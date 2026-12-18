# Rate Your Court

Find sports courts, see how people who play there rate them, and keep the details accurate together.

Tennis, pickleball, basketball, volleyball, badminton and padel. React client, Express API, PostgreSQL.

## What it does

**Find courts**
- Search by name or state, filter by sport, or use **Near me**.
- Switch between a list and a **map** (OpenStreetMap, no API key).
- Top rated and most reviewed lists on the home page.

**Court pages**
- Details sheet: surface, number of courts, lights, hours with **Open now**, phone and website.
- Directions, copy address and share.
- Rating breakdown, reviews with photos, **helpful** votes, and sorting by newest, rating or most helpful.
- **Live conditions**: players post "busy", "nets down", "wet" or "lights on". Reports expire after 6 hours.

**For players**
- Accounts with email and password or Google sign-in.
- Saved courts with personal notes.
- Public player profiles that respect each player's privacy setting.
- Suggest a missing court, or correct details on an existing one.
- Download your data, and log out of every device at once.

**For moderators and admins**
- Review court suggestions, corrections and reported photos.
- Discover new courts through Google Places, using background jobs when Redis is available.

It also installs as an app (PWA), works offline for pages you've visited, and follows your system's light or dark setting.

## Run locally

You need:
- **Node.js** 20 or newer.
- **PostgreSQL** 14 or newer on `localhost:5432`, reachable by your OS user without a password. That's the default for Homebrew and Postgres.app.

Optional:
- **Redis**, for the discovery job queue.
- **Google keys**, for sign-in with Google, discovery and address lookup.

Without them those features are off and everything else works.

```bash
cp server/.env.example server/.env     # then set JWT_SECRET, e.g. openssl rand -hex 32
cp client/.env.example client/.env
npm run setup                          # installs everything, creates courtguardian_dev, migrates, seeds
```

Start the API and the client in two terminals:

```bash
npm run dev:server   # http://localhost:5001
npm run dev:client   # http://localhost:3000, proxies /api to the server
```

### Seed logins

| Email | Password | Role |
|---|---|---|
| admin@courtguardian.dev | AdminPass123 | admin |
| moderator@courtguardian.dev | ModPass123 | moderator |
| player@courtguardian.dev | PlayerPass123 | player |

### Database

Run these in `server/`:

| Command | What it does |
|---|---|
| `npm run db:migrate` | Applies new files from `db/migrations/`. Safe to re-run. |
| `npm run db:seed` | Loads the seed data. Skipped if the database holds real users. |
| `npm run db:reset` | Drops `courtguardian_dev` and sets it up again. |
| `npm run db:import-local` | Replaces `courtguardian_dev` with an upgraded copy of a local `courtguardian` database. The source is only read. |

The schema and how to add a migration are in [server/db/SCHEMA.md](./server/db/SCHEMA.md). A database in the old pre-migration shape is detected and upgraded in one transaction that keeps every row.

## Tests

| Command | Where | What it runs |
|---|---|---|
| `npm test` | `server/` | Unit tests, no database needed. |
| `npm run test:integration` | `server/` | Every API endpoint over HTTP against throwaway local databases. |
| `CI=true npm test` | `client/` | Component and utility tests. |
| `npm run test:e2e` | repo root | Playwright clicks through every user flow in your installed Chrome, at desktop and phone widths, against a real local API and database. |

## Project layout

```
client/            React app (Create React App, react-bootstrap)
  src/api.js       one fetch helper for every API call
  src/context/     auth, toasts, theme
  src/components/  screens, grouped by area
server/            Express API
  app.js           routes and middleware; index.js only starts it
  db/              migrations, seed, migrator, shared court queries
  routes/          one router per area
  test/            unit and integration tests
e2e/               Playwright browser tests
```

## Deploy

The API runs on Railway with `railway.json`: Node 22, `npm run db:migrate` before each deploy, and a health check at `/api/health`. The client builds as a static site, on Vercel today.

**API environment**

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. SSL is used automatically for non-local hosts. |
| `JWT_SECRET` | yes | Long random string. The server refuses to start without it. |
| `CLIENT_ORIGIN` | yes | Frontend origin(s), comma-separated. Other origins are blocked by CORS. |
| `GOOGLE_CLIENT_ID` | no | Enables Google sign-in. |
| `GOOGLE_PLACES_API_KEY` | no | Enables discovery and address lookup. Set a daily quota in Google Cloud. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | no | Photo storage in Supabase. Without them photos go to local disk. |
| `REDIS_URL` | no | Enables the discovery job queue. |
| `ENABLE_SCHEDULER` | no | `true` on exactly one instance to run scheduled discovery. |

**Client environment:** `REACT_APP_API_URL` (the API's `/api` URL) and `REACT_APP_GOOGLE_CLIENT_ID`.

**Before going live**

- **Photos:** Railway's disk is wiped on every deploy. Configure Supabase Storage, or mount a Railway volume at `server/uploads`, or uploaded photos will disappear.
- **One API instance:** rate limits and the job worker live in process memory, so run a single API instance. Scaling out needs a shared store, such as Redis-backed rate limits.
- **First deploy:** point `DATABASE_URL` at an empty database. The pre-deploy migration creates the schema.

## License

MIT
