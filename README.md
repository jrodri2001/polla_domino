# Polla Domino

Tournament management system for Venezuelan-style dominoes. Generates fair
matchups, tracks scores, and computes live leaderboards.

## Features

- **Player registry** — players can create accounts with a name and email.
- **Tournament setup** — choose active players and the number of tables.
- **Fair matchmaking** — distribute games and byes evenly, while minimizing
  repeated partnerships and opponents.
- **Live scorekeeping** — admins enter scores and hand-by-hand results. On the
  tournament's admin page ("Anotadores"), an admin can let chosen players enter
  scores too, only in that tournament and until it is finished.
- **Live updates** — tournament and leaderboard pages receive updates over
  Server-Sent Events (SSE).

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Database | Local SQLite via `better-sqlite3` |
| Live updates | In-process event emitter and SSE |

## Local Development

Requirements: Node.js 22.18+ and npm.

```bash
npm install
cp .env.example .env.local   # then set AUTH_SECRET and DEFAULT_PLAYER_PASSWORD
npm run seed                 # optional: demo players
npm run dev
```

Open http://localhost:3000. The app creates `data/polla.db` and its tables
automatically on first run; no external database or SQL setup is needed. The
database is excluded from Git (`*.db` and `data/` are in `.gitignore`), so real
player data never ships with the source.

### Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `AUTH_SECRET` | yes | Signs session JWTs. Use a long random value. |
| `DEFAULT_PLAYER_PASSWORD` | only to seed | Password given to the demo players. The running app does not use it. |
| `DB_PATH` | no | SQLite file (default `data/polla.db`). Point dev/test environments at their own file. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables Google sign-in. |

There are no fallback values: signing in or verifying a session throws a
`Missing required environment variable ...` error if a required variable is
unset. For Google sign-in, configure the OAuth redirect URI as
`https://your-domain/auth/callback` (or `http://localhost:3000/auth/callback`
for local development).

### Demo data

`npm run seed` (`scripts/seed.ts`) creates the schema and inserts 12 made-up
players with `@example.com` emails. `ana.admin@example.com` has the `admin`
role; all seeded players sign in with `DEFAULT_PLAYER_PASSWORD`. The script refuses to run against a database that already
has players; set `DB_PATH` to seed a different file.

New accounts created through sign-up have the player role. To enable
tournament administration on a fresh installation without the seed, assign
the `admin` role to the desired account's row in the local `players` table.

### Separate dev environment

Keep a second checkout (for example a `git worktree` on a `dev` branch) with
its own `.env.development.local`, which `next dev` loads automatically:

```dotenv
AUTH_SECRET=<random, different from production>
DEFAULT_PLAYER_PASSWORD=<dev-only password>
DB_PATH=data/dev.db
```

Seed it once with `DB_PATH=data/dev.db npm run seed`. For quick local work, use
`npm run dev -- -p 3002`.

### From dev to live

1. Make changes in the `dev` checkout and commit them to `dev`.
2. `npm run deploy:dev` builds that checkout and restarts the dev site
   (pm2 app `polla-dev`, port 3001). Test there.
3. Push `dev` and merge it into `main` with a pull request. Use a merge commit,
   not a squash, so the two branches keep the same history.
4. `npm run deploy:live` pulls `main`, builds it and restarts the live site
   (pm2 app `polla-domino`, port 3005). Merging alone does not deploy.

Both commands back up the database to `data/backups/` first, and put the
previous build back if the new one fails to build or respond. The live site
needs `AUTH_SECRET` in its `.env.local`.

### Passwords

The app sends no email. An admin opens `/players`, presses "Enlace de
contraseña" and sends that player the link: it works once and expires in 24
hours. If no admin can sign in, run `npm run reset-link -- admin@example.com`
in the checkout. The old shared default password is refused everywhere.

## Running in Production

```bash
npm run build
npm start
```

Run the app from a directory with persistent, writable storage so
`data/polla.db` survives restarts and deployments. The database is local to the
server, so use a single Node.js process/instance: the in-process event emitter
used for live updates does not synchronize across multiple processes or hosts.
Back up the SQLite database before replacing or removing it.

## Data Model

SQLite tables are defined in `src/lib/schema.ts` and created by `src/lib/db.ts`
(and `scripts/seed.ts`):

```
players            -- registered players and account roles
tournaments        -- tournament sessions
tournament_players -- players assigned to each tournament
tournament_scorers -- players allowed to enter scores in a tournament
rounds             -- numbered rounds per tournament
games              -- games per table and round (teams + scores)
byes               -- players resting per round
hands              -- hand-by-hand scores
```

The `supabase/` directory contains legacy SQL migrations; the application does
not use them at runtime.

## Algorithm Overview

The matchmaking engine lives in `src/lib/algorithm.ts`.

1. **Games per round** = `min(tables, floor(N / 4))`
2. **Byes per round** = `N - (games_per_round * 4)`
3. **Number of rounds** is chosen so that `rounds * players_per_round` is
   divisible by `N`, guaranteeing equal games per player (capped at 21).
4. Each round, the players with the fewest accumulated games are selected first
   (greedy balancing).
5. Within a round, a **scored random search** (200 shuffles for 8 or fewer
   players, 80 for larger groups) picks the arrangement that minimises repeated
   partnerships and repeated opponents.
6. For exactly 4 players, the complete round-robin (3 rounds) is returned.

### Verified test cases

| Players | Tables | Rounds | Games/player |
|---------|--------|--------|-------------|
| 4       | 1      | 3      | 3           |
| 5       | 1      | 5      | 4           |
| 6       | 1      | 6      | 4           |
| 7       | 1      | 7      | 4           |
| 8       | 1      | 8      | 4           |
| 8       | 2      | 4      | 4           |
| 10      | 2      | 5      | 4           |
| 12      | 3      | 4      | 4           |
| 13      | 2      | 13     | 8           |

Run `npx tsx src/lib/algorithm.test.ts` to verify.

## Pages

| Route | Description |
|-------|-------------|
| `/` | Home — list of tournaments |
| `/players` | View and manage players |
| `/admin` | Create a tournament |
| `/admin/tournament/[id]` | Generate schedules and enter scores |
| `/leaderboard/[id]` | Tournament leaderboard |
| `/standings` | All-time standings |
