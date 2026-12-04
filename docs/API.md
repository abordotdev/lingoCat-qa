# API and database

LingoCat runs a local server (Fastify + SQLite) that serves three things from one address,
`http://127.0.0.1:5173`:

| Path       | What it is                                           |
| ---------- | ---------------------------------------------------- |
| `/`        | the built app (`dist/`)                              |
| `/api/...` | the API for profiles, cards, progress and backups    |
| `/docs`    | interactive Swagger docs, generated from the schemas |

Start the server first (`npm run start`), then open
**[Swagger → http://127.0.0.1:5173/docs](http://127.0.0.1:5173/docs)**. With no server running the
browser says the site cannot be reached — that is a missing server, not a broken link.

The server runs locally; it is not deployed. It has no login: it listens on `127.0.0.1` only.

The finished specification sits in [openapi.json](openapi.json), so the contract can be read without
starting anything. `npm run openapi` writes it — the last step of `npm run build` — straight from the
schemas in `server/schemas.ts`, the same ones that validate incoming requests.

## Running it

```powershell
npm run server     # the server alone, assuming dist/ already exists
npm run start      # build + server
```

The database is a single `lingocat.db` file in the project directory. `LINGOCAT_DB` points at a
different file; the tests use it so they can never touch real data.

## Database schema

```
profiles   id (PK) · name (unique) · createdAt · updatedAt
cards      (profileId, id) PK · polish · english · emoji · category · image · studySet · level · dueAt
progress   profileId (PK) · data (JSON: coins, rewards and the state of the pet) · updatedAt
snapshots  id (PK) · profileId · takenAt · data (JSON: progress + cards)
```

`cards`, `progress` and `snapshots` are `ON DELETE CASCADE` — deleting a profile takes its data with
it. The primary key of a card includes `profileId`, so two children can own the same card separately.

## Endpoints

### System

- `GET /api/health` — whether the server and the database answer (it also returns the profile count)

### Profiles

- `GET /api/profiles` — the list of children
- `POST /api/profiles` — a new profile · **409** on a repeated name
- `GET /api/profiles/:id` — a single profile · **404**
- `PATCH /api/profiles/:id` — rename · **404**, **409**
- `DELETE /api/profiles/:id` — delete together with the data · **204**, **404**

### Progress and cards

- `GET|PUT /api/profiles/:id/progress` — coins, rewards, the state of the pet
- `GET /api/profiles/:id/cards` — the cards of one child
- `POST /api/profiles/:id/cards` — a new card · **201**, **409** on a duplicate word
- `GET|PUT|DELETE /api/profiles/:id/cards/:cardId` — a single card · **204** on delete

### Sync and backups

- `GET|PUT /api/profiles/:id/state` — the whole state at once (this is what the app uses)
- `GET|POST /api/profiles/:id/backups` — the list of backups, and a new backup
- `POST /api/profiles/:id/backups/:backupId/restore` — restore the state from a backup

### Dictionary

- `GET /api/words?q=schod&limit=10` — suggested translations and icons

## Validation

Every endpoint carries a JSON schema, so a malformed request is rejected before it reaches the
database:

| Situation                                                         | Response |
| ----------------------------------------------------------------- | -------- |
| a required field is missing, or a key is misspelled               | 400      |
| an empty name, or one longer than 30 characters                   | 400      |
| a card level outside 0–5, negative coins, fullness above 100      | 400      |
| a profile, card or backup that does not exist                     | 404      |
| a profile name already taken, or a card with the same Polish word | 409      |

## How the app uses the API

The app is **local first**: it works on browser storage and pushes state to the database one and a
half seconds after the last change (`PUT /state`).

- the server does not answer → the game keeps running, the bar shows "📴 tryb bez serwera", and the
  changes arrive later,
- a child is chosen → `GET /state` overwrites the local copy with what the database holds,
- a new child → `POST /profiles`; for the very first profile, data from before profiles existed can
  be carried over.

## API tests

[tests/api/](../tests/api/) holds 42 tests covering response codes, validation, duplicates, the
isolation of two children's data, backups and the OpenAPI document itself. They run on port 5174
against a separate database file.

```powershell
npx playwright test tests/api --project=chromium-desktop
```
