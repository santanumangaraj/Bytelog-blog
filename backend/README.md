# ByteLog Backend

**Tech**: Node.js, Express 5, MySQL (Sequelize), Redis, BullMQ, AWS S3, JWT auth.

The API server is one process; two more processes (BullMQ workers) handle
background work - blog cover-image processing and like/unlike toggles - so
slow work never blocks a request.

## Local setup

1. Install dependencies:
   ```
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in real values (DB credentials, two
   distinct JWT secrets, AWS credentials, Redis URL - see the comments in the
   file for what each one does).
3. Create the database, then run migrations:
   ```
   npx sequelize-cli db:migrate
   ```
   (`.sequelizerc` already points the CLI at the env-driven `config/config.js` - no separate config file needed.)
4. Start the API server:
   ```
   npm run dev
   ```
5. In separate terminals, start the two background workers (the API alone
   won't process image uploads or likes):
   ```
   npm run dev:worker:blog
   npm run dev:worker:like
   ```

Alternatively, `docker compose up` from the repo root starts the API, both
workers, and Redis together (MySQL is not included - point `DB_HOST` etc. at
your own MySQL instance).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API server with nodemon |
| `npm start` | API server (production) |
| `npm run worker:blog` / `worker:like` | Background workers (production) |
| `npm run dev:worker:blog` / `dev:worker:like` | Background workers with nodemon |

## Deployment checklist

- **Required env vars**: everything listed in `.env.example` - `NODE_ENV`,
  `DB_*`, `CORS_ORIGIN` (set to your real frontend domain, not `*`),
  `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` (two different long random
  strings), AWS S3 credentials, `REDIS_URL`, `LOGIN_LOCK_DURATION_MS`.
  Session length and max login attempts are admin settings (Settings >
  Security); `LOGIN_MAX_FAILED_ATTEMPTS` only sets the starting value. The app fails fast at boot with a clear error if
  a required var is missing (`config/validateEnv.js`).
- **Run migrations before first boot**, and again after pulling any new
  migration: `npx sequelize-cli db:migrate`. The production Docker image
  runs `npm ci --omit=dev`, so `sequelize-cli` (a devDependency) isn't
  available inside the running container - run migrations from a dev
  machine or CI runner against the target database instead.
- **Start all three processes**: the API server plus both workers
  (`blog-worker`, `like-worker`) must all be running - `docker-compose.yml`
  already does this correctly if you deploy via Docker Compose.
- **HTTPS is mandatory, not optional.** Auth cookies are set with
  `secure: true` whenever `NODE_ENV=production` (see
  `utils/cookieOptions.js`) - browsers silently drop them over plain HTTP,
  which breaks login entirely. Terminate TLS at your hosting platform or put
  a reverse proxy (nginx/Caddy) in front before going live.
- If you do put a reverse proxy in front, set `TRUST_PROXY=true` so
  rate-limiter IP detection and secure-cookie logic see the real client IP.
- `GET /health` checks DB + Redis connectivity - point your
  orchestrator/load-balancer's liveness/readiness probe at it.
