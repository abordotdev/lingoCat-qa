# LingoCat

[![CI](https://github.com/abordotdev/lingoCat-qa/actions/workflows/ci.yml/badge.svg)](https://github.com/abordotdev/lingoCat-qa/actions/workflows/ci.yml)

An English-vocabulary app for children: flashcards with spaced repetition, four word games, a German mode and a virtual cat whose room is paid for with correct answers.

**Live app:** [lingocat-app.web.app](https://lingocat-app.web.app) (the tablet build; no account needed: click "Wejdź jako gość", Enter as guest).
The UI is in Polish — it is built for Polish-speaking children learning English.

<img src="docs/screenshots/demo.gif" width="800" alt="Demo: the home screen, then a review flashcard: 'samochód' is flipped to 'car' and marked as known; then the cat's room in the rewards album with the wardrobe panel">

This repository is a QA and test-automation portfolio piece: it has unit, **API**, end-to-end, accessibility, visual and load tests,
a test plan, test cases, a test report, an exploratory testing session and twelve bug reports.

<img src="docs/screenshots/desktop-home.png" width="410" alt="Home screen on desktop: greeting for Ola, today's mission with 11 words due, and word statistics"> <img src="docs/screenshots/desktop-cat-room-shop.png" width="410" alt="The cat's room on desktop: need meters, the cat in a flower wreath and scarf, and the wardrobe panel with outfits">

_Left: home screen with today's mission and progress. Right: the cat's room, paid for with coins earned in games._

<img src="docs/screenshots/desktop-flashcard-library.png" width="410" alt="Flashcard library on desktop: cards grouped by category, each with an icon, the English word and a listen button"> <img src="docs/screenshots/desktop-review-flashcard.png" width="410" alt="Review on desktop: a flipped flashcard showing the English word with buttons to mark it known or not yet">

_Left: the child's flashcard library ("Moje słówka"). Right: spaced-repetition review with a card turned over._

<img src="docs/screenshots/desktop-autumn-trail.png" width="410" alt="Autumn trail on desktop: two stops passed, stop 3 open with ten words and buttons for the test, review and games"> <img src="docs/screenshots/phone-home-screen.png" width="200" alt="Home screen on a 390 px phone with the bottom menu">

_Left: the autumn trail — word packs, a spelling test per stop and a clothing prize. Right: the home screen on a phone._

## Contents

- [Tech stack](#tech-stack) · [Quick start](#quick-start)
- [Testing at a glance](#testing-at-a-glance) · [Test documentation](#test-documentation) · [What is tested](#what-is-tested)
- [API testing](#api-testing) · [Accessibility, visual and device coverage](#accessibility-visual-and-device-coverage) · [Performance](#performance-load-test)
- [Test automation architecture](#test-automation-architecture) · [Running the tests](#running-the-tests) · [CI pipeline and quality gates](#ci-pipeline-and-quality-gates) · [Known limitations](#known-limitations) · [Roadmap](#roadmap)
- For developers: [Architecture](#architecture) · [Code quality and conventions](#code-quality-and-conventions) · [Good practices](#good-practices) · [License](#license)

## Tech stack

- **Frontend:** React 19 + TypeScript, built with Vite; installable PWA (service worker in the production build).
- **Local backend:** Fastify with SQLite (`node:sqlite`), REST API under `/api`, Swagger UI under `/docs`.
- **Cloud backend:** Firebase Authentication + Firestore on Firebase Hosting; access enforced by [firestore.rules](firestore.rules).
- **Speech:** Web Speech API.
- **Testing:** Vitest, Playwright, `@axe-core/playwright`, autocannon, `@firebase/rules-unit-testing`.
- **Tooling:** ESLint, Prettier, TypeScript, Husky + lint-staged, GitHub Actions.

## Quick start

**Prerequisites**

- Node.js 26 (the version CI uses): the server runs TypeScript directly and uses `node:sqlite`.
- npm (comes with Node.js).
- Java — only for the Firestore rules and cloud build suites (`npm run test:rules`, `npm run test:firebase`), which run on the Firebase emulator.

**Install and run the app**

```powershell
npm install
npm run start        # build + local server: app, API and Swagger UI at http://127.0.0.1:5173
npm run dev          # UI only, with hot reload
```

**Firebase config:** the Firebase web config values (`apiKey`, `appId`, `messagingSenderId`) were removed from this public copy. The
local build, unit, API and e2e tests do not use Firebase at all; the rules and cloud tests run against the Firebase emulators. To run
the cloud build (`npm run build:web`) against a real Firebase project, put your own web config in `src/backend/firebase-config.ts`.

## Testing at a glance

Results from 2026-12-02, on Windows 11, Node 26, Chromium (Playwright 1.62). Full details: [TEST-REPORT.md](docs/testing/TEST-REPORT.md).

**Re-run on 2026-12-04** before publishing, with the same commands as CI: unit 135 / 135; end-to-end, API and accessibility (without visual) 238 passed and 6 skipped by design. One settings test was updated for the second voice picker that came with the German mode.

| Level                    | Tool                                         | What it covers                                                                                             | Result (2026-12-02)                                                       |
| ------------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Unit                     | Vitest                                       | Pure logic: answer checking, drawing words, pet needs, backups, the trail, friend codes, dictionary health | 115 / 115 passed                                                          |
| **API**                  | Playwright `request` (HTTP only, no browser) | All 19 REST operations: status codes, validation, boundaries, profile isolation, OpenAPI contract          | 42 tests × 2 projects: all passed, incl. 4 expected failures (known bugs) |
| End-to-end               | Playwright, Chromium desktop + Pixel 7       | The child's paths through the app, from a click to a stored record                                         | 151 passed, 1 flaky (passed on retry), 8 skipped by design                |
| Accessibility            | `@axe-core/playwright`, WCAG 2.1 A/AA        | 8 screens on desktop and phone                                                                             | 11 tests × 2 projects: all passed, incl. 3 expected failures (known bugs) |
| Visual regression        | Playwright `toHaveScreenshot` (`@visual`)    | Room layout on desktop and on a phone, with a frozen clock                                                 | passed (part of the e2e run; Windows only)                                |
| Load (smoke)             | autocannon (`npm run test:load`)             | 4 API endpoints, 10 connections, 5 s each                                                                  | 0 errors, worst p99 276 ms (budget 500 ms)                                |
| Firestore security rules | Vitest + `@firebase/rules-unit-testing`      | One account can reach only its own documents                                                               | **not run** — needs the Firebase emulator + Java                          |
| Cloud build integration  | Playwright + Firebase emulators              | Login gate, syncing between two browsers, account separation                                               | **not run** — needs the Firebase emulator + Java                          |
| Static checks            | ESLint, Prettier, TypeScript                 | Lint, formatting and types across the repo                                                                 | 0 errors (9 warnings), formatting clean, `tsc` clean                      |

The e2e row is the full Playwright run (80 tests in two projects, 160 runs) made before the new API and accessibility tests were
added; those two suites were then run on their own. "Expected failures" are tests marked `test.fail()`: they assert the correct
behaviour, fail because a reported bug is still open, and will turn red when the bug is fixed.

**Added after the report (2026-12-04):** a German mode (quiz, sentence building, spoken words, a white cat as the prize) and
squishy toys for the cat. Checked on their own: unit tests 135 / 135 (20 new in `german.test.ts`); e2e `german.spec.ts`, 8 tests ×
2 projects, all passed.

## Test documentation

| Document                                                   | What is in it                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [Test plan](docs/testing/TEST-PLAN.md)                     | Scope, test levels, design techniques, environments, entry/exit criteria, risks                   |
| [Test cases](docs/testing/TEST-CASES.md)                   | 30 test cases in 9 scenarios, with steps, expected results, linked tests and status on 2026-12-02 |
| [Test report](docs/testing/TEST-REPORT.md)                 | The 2026-12-02 run: commands, numbers per suite, flaky test, load test figures, defects, risks    |
| [Exploratory testing](docs/testing/EXPLORATORY-TESTING.md) | One 40-minute session on desktop and phone: charter, heuristics, notes, findings                  |
| [Bug reports](BUG-REPORTS.md)                              | 12 defects with steps, expected vs. actual, severity, priority and screenshots                    |
| [Changelog](CHANGELOG.md)                                  | What changed in each release, including the QA work                                               |

## What is tested

Tests are grouped by feature. Each group lists what must work (positive checks) and what must fail safely (negative and edge
cases). The level is shown in brackets: unit, api (HTTP calls to the server, no browser), e2e (browser), a11y, visual, load or rules.

### 1. Child profiles

- **Positive:** the first run asks "Kto dziś gra?" and creates a profile that exists in the database (e2e); a second child gets
  their own cards and the first keeps theirs (e2e); profiles are created, listed, renamed and deleted (api); a name of exactly
  30 characters is accepted (api).
- **Negative and edge cases:** an empty browser does not wipe progress stored in the database (e2e); a duplicate name, an empty
  name, a wrong key and a 31-character name are refused (api); renaming to another profile's name is refused, keeping its own name is
  not (api); malformed JSON answers `400` (api); an unknown profile answers `404` (api); a deleted profile takes its cards, progress and
  backups with it (api); a name made only of spaces is accepted — **known bug BUG-03** (api, `test.fail`).

### 2. Flashcards

- **Positive:** adding a card fills in the translation, category and icon from the dictionary (e2e); the child can overwrite the
  suggestion (e2e); editing a card keeps its review level (e2e); every study set in use can be picked for the next card (e2e);
  a study set narrows review and games (e2e); school vocabulary and icons are recognised (unit, e2e); cards are created, updated and
  deleted (api).
- **Negative and edge cases:** a duplicate word is blocked in the form (e2e) and refused with `409` by the API, letter case ignored
  for A–Z (api); a card is deleted only after confirmation (e2e); a word without a translation, a level of 9, -1 or 2.5 and a
  61-character word are refused (api); levels 0 and 5 and a 60-character word are accepted (api); deleting twice answers `204` then
  `404` (api); no icon belongs to two words (unit). **Known bugs:** `Żaba` / `żaba` both accepted — BUG-06; `PUT` can rename a card
  into a duplicate — BUG-04 (api, `test.fail`); the form accepts a blank or over-long word that then blocks syncing — BUG-02
  (found manually).

### 3. Review and games

- **Positive:** the listening game plays a word and checks the Polish answer (e2e); turning a card over starts the English voice
  (e2e); a finished review can be restarted (e2e); finishing any game shows the reward chest (e2e); matching pairs works (e2e);
  answers are compared without case and spaces (unit); words are drawn without repeats and every card gets a chance (unit).
- **Negative and edge cases:** three wrong spellings reveal the word with no point scored, and the first two do not give it away (e2e);
  a wrong pair in the matching game costs a point (e2e); duplicate flower cards produce a single correct answer (e2e, unit);
  fewer cards than rounds still works (unit).

### 4. The cat's room

- **Positive:** feeding by drag, by click and with a finger on a touch screen (e2e); the mixer makes a shake from three ingredients and
  costs two coins (e2e); outfits go on and off (e2e); naming the cat (e2e); decorations, the lamp, the aquarium and the clock react
  (e2e); wallpaper, floor and rug change independently (e2e); bought furniture appears (e2e); room layout snapshots on desktop and
  phone (visual); the clock reads the time in English (unit).
- **Negative and edge cases:** an empty bowl says so (e2e); the third meal leaves a mess that one tap clears (e2e); the mess freezes the
  counters and costs cleanliness only once (unit); outfits that cannot be worn together are grouped (unit); progress values out of
  range (`coins` -5, `fed` 300 or 100.5, `coins` as text) are refused (api).

### 5. Autumn trail

- **Positive:** a stop hands over its pack, runs a spelling test and pays its prize (e2e); the last stop pays its prize and the bonus
  (e2e); a correct word is read aloud (e2e); friend codes put a friend on the trail wearing her outfit (e2e, unit).
- **Negative and edge cases:** stops open only in order (unit); a missed word goes to the back of the queue (unit, e2e); a test left
  halfway restarts (e2e); the prize cannot be bought in the shop (e2e); a code with a character knocked out is refused (unit, e2e);
  a newer code moves the friend instead of adding a second one (e2e); an ordinary six-letter word is not taken for a code (unit).

### 6. Backup and recovery

- **Positive:** a backup file holds cards, coins and rewards (e2e); loading it restores them (e2e); a server backup restores the
  state (api); the whole state can be overwritten in one request (api); backup files are named per child and date and the two newest
  are kept (unit); a reminder appears after a month without a backup (e2e, unit).
- **Negative and edge cases:** an empty, foreign, newer-version or damaged backup file is rejected (unit); a missing backup answers
  `404` (api); a backup cannot be restored into another child's profile (api); a state without its card list is refused and stored
  cards stay (api); a sync rejected halfway is rolled back (api); a UI crash shows a rescue screen instead of a blank page (e2e);
  duplicate card ids in one sync answer `500` instead of `4xx` — **known bug BUG-05** (api, `test.fail`).

### 7. Accessibility

- **Positive:** home, "Moje słówka", "Powtórka", "Gry", "Nagrody", the autumn trail, "Ustawienia" and the "Dodaj fiszkę" form have no
  axe-detectable WCAG 2.1 A/AA violations apart from the known ones (a11y, desktop and phone).
- **Negative and edge cases (known bugs, `test.fail`):** colour contrast of secondary text — BUG-07; the voice picker and the form's
  close button have no accessible name — BUG-08 (a11y).

### 8. Security rules and the cloud build (not run on this machine)

- **Positive:** a child reads and writes their own profile (rules); a card and an outfit written in one browser appear in another
  (cloud e2e).
- **Negative and edge cases:** another account cannot read a profile, its cards or snapshots, including subcollections nobody has
  written yet; a signed-out browser gets nothing; paths the rules never mention are refused (rules); a wrong password is refused and
  a guest's cards stay off the account (cloud e2e).

## API testing

The local server is a Fastify REST API with SQLite. Every route declares a JSON schema (`server/schemas.ts`); the same schemas
validate requests and generate the OpenAPI 3.0 document. API tests live in [`tests/api/`](tests/api) and use Playwright's `request`
fixture — plain HTTP, no browser.

<img src="docs/screenshots/swagger-ui.png" width="640" alt="Swagger UI of the LingoCat API listing the system and profiles endpoints">

_Swagger UI at `/docs`, generated from the same schemas the server validates against._

**Browse the API online:** [API reference (Swagger UI)](https://abordotdev.github.io/lingoCat-qa/) — read-only, generated from
[docs/openapi.json](docs/openapi.json) and published to GitHub Pages by [api-docs.yml](.github/workflows/api-docs.yml).

**Try the API locally:** `npm run start`, then go to [http://127.0.0.1:5173/docs](http://127.0.0.1:5173/docs). The raw spec is at `/docs/json`;
the committed copy is [docs/openapi.json](docs/openapi.json) (19 operations across 10 paths). More in [docs/API.md](docs/API.md).

| Endpoint                                             | Positive checks                                      | Negative and edge checks                                                                                                              |
| ---------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                                    | `200`, `status: ok`                                  | —                                                                                                                                     |
| `GET/POST /api/profiles`                             | create `201`, listed, 30-char name                   | duplicate `409`, empty / 31 chars / wrong key `400`, malformed JSON `400`, spaces-only name (BUG-03)                                  |
| `GET/PATCH/DELETE /api/profiles/{id}`                | rename `200`, delete `204`, same name kept `200`     | unknown id `404`, name taken `409`, subresources `404` after delete                                                                   |
| `GET/PUT /api/profiles/{id}/progress`                | saved and read back, range edges 0 / 100             | negative coins, `fed` 300 / 100.5, text as number `400`, unknown profile `404`                                                        |
| `GET/POST /api/profiles/{id}/cards`                  | create `201`, level 0 / 5, 60-char word              | duplicate `409`, no translation / level 9, -1, 2.5 / 61 chars / empty `400`, unknown profile `404`, Polish-capital duplicate (BUG-06) |
| `GET/PUT/DELETE /api/profiles/{id}/cards/{cardId}`   | update `200`, delete `204`                           | delete twice → `404`, another profile's card `404` for all three, rename into duplicate (BUG-04)                                      |
| `GET/PUT /api/profiles/{id}/state`                   | whole state written and read back                    | missing `cards` `400`, rollback on failure, duplicate ids → `500` (BUG-05)                                                            |
| `GET/POST /api/profiles/{id}/backups`, `.../restore` | backup `201`, listed, restore `200`                  | missing backup `404`, restore into another profile `404`, unknown profile `404`                                                       |
| `GET /api/words`                                     | suggestion with icon, case-insensitive, limit 1 / 50 | no query, limit 0 / 51 / 999, 61-char query `400`; unknown word → empty list                                                          |
| `GET /docs`, `/docs/json`                            | Swagger served, ≥ 15 operations                      | —                                                                                                                                     |

**Contract checks**

- The live `/docs/json` must list exactly the operations in the committed `docs/openapi.json` (api).
- Response bodies of `POST /api/profiles` (201), `POST .../cards` (201) and a `404` are checked against the schemas in `docs/openapi.json` (api).
- CI rebuilds `docs/openapi.json` from the schemas and fails if the committed file differs (`git diff --exit-code`).

Example (from `tests/api/validation.spec.ts`):

```http
POST /api/profiles/{id}/cards
Content-Type: application/json

{"polish": "ułamek", "english": "x", "level": 2.5}
```

```json
HTTP/1.1 400 Bad Request
{"statusCode": 400, "code": "FST_ERR_VALIDATION", "error": "Bad Request", "message": "body/level must be integer"}
```

## Accessibility, visual and device coverage

| Kind          | How                                                                                                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accessibility | `tests/e2e/a11y.spec.ts`: axe-core with WCAG 2.1 A/AA tags on 8 screens, both projects. Known violations are pinned with `test.fail()` and linked to BUG-07 / BUG-08, not hidden. |
| Visual        | `tests/visual/room-layout.spec.ts` (`@visual`): room layout snapshots, desktop and phone, clock frozen, `maxDiffPixelRatio: 0.001`. Snapshots are recorded on Windows.            |
| Devices       | Playwright projects `chromium-desktop` (1440 × 1000) and `chromium-mobile` (Pixel 7: 412 × 839, touch). Exploratory checks also at 360, 390, 430, 600 and 768 px.                 |
| Browsers      | Chromium only. Firefox, WebKit and real devices are not covered.                                                                                                                  |

## Performance (load test)

`npm run test:load` ([scripts/load-test.ts](scripts/load-test.ts)) starts its own server on port 5480 with a throwaway database,
seeds one profile with 50 cards and runs autocannon against four endpoints (10 connections, 5 s each). It fails on any error,
any non-2xx answer, or a p99 latency over 500 ms. Settings can be changed with `LOAD_PORT`, `LOAD_SECONDS`, `LOAD_CONNECTIONS`
and `LOAD_P99_BUDGET_MS`.

| Endpoint (2026-12-02, busy machine)       | Req/s | p50 ms | p99 ms | Errors / non-2xx |
| ----------------------------------------- | ----- | ------ | ------ | ---------------- |
| `GET /api/health`                         | 1 167 | 6      | 45     | 0 / 0            |
| `GET /api/profiles/{id}/cards` (50 cards) | 188   | 39     | 276    | 0 / 0            |
| `GET /api/words?q=s`                      | 385   | 15     | 132    | 0 / 0            |
| `PUT /api/profiles/{id}/progress`         | 251   | 25     | 189    | 0 / 0            |

This is a smoke-level baseline for a one-family app, not a capacity test.

## Test automation architecture

```
tests/
  unit/      Vitest: pure logic from src/domain/ and the dictionary data
  api/       Playwright request fixture: REST contract, validation, boundaries, ownership (no browser)
  e2e/       Playwright: user flows in the browser, plus a11y.spec.ts (axe-core)
  visual/    Playwright toHaveScreenshot: room layout, with committed Windows snapshots
  rules/     Vitest + Firebase emulator: Firestore security rules
  firebase/  Playwright + Firebase emulators: the cloud build (own config: playwright.firebase.config.ts)
  support/   fixtures.ts (profile + speech fixtures), helpers.ts (seeding, room helpers), api.ts (API helpers)
scripts/load-test.ts   autocannon load test
```

- **Fixtures instead of page objects.** The app is one screen with tabs, so the suite uses Playwright fixtures and small helper
  functions rather than a Page Object Model. `tests/support/fixtures.ts` gives every test its **own child profile**, created through the
  API, and a `speech` fixture that replaces the Web Speech API with a recorder, so tests can assert which word was spoken.
  `tests/support/helpers.ts` wraps repeated steps (`openCardForm`, `saveCardForm`, `openRewards`, `dragOntoCat`) and seeds state.
- **Test data strategy.** State is seeded straight into Local Storage and IndexedDB (`seedProgress`, `seedCards`) or through the API,
  not by clicking; profile names get a random suffix so parallel tests never share data.
- **Isolation from real data.** Playwright builds the app and starts the real server on port 5174 with a new SQLite file in the
  temp folder for each run (`webServer` in `playwright.config.ts`). The load test does the same on port 5480. The cloud suites run
  against the Firebase Auth and Firestore **emulators**, not a real project.
- **Determinism.** Quiz options are ordered by a hash of the card id instead of `Math.random()`; visual tests freeze the clock (the room
  switches to night mode after 19:00) and disable animations.
- **Known bugs stay visible.** Tests for open bugs assert the correct behaviour and are marked `test.fail('BUG-xx: …')`.

## Running the tests

```powershell
npm test                        # unit tests (Vitest)
npm run test:e2e                # all Playwright tests: API, e2e, a11y and visual (builds and starts its own server on port 5174)
npm run test:e2e:fast           # the same without @visual tests (what CI runs)
npx playwright test tests/api   # API tests only
npx playwright test tests/e2e/a11y.spec.ts   # accessibility tests only
npm run test:load               # load test (own server on port 5480)
npm run test:visual:update      # deliberately refresh the visual snapshots
npm run test:rules              # Firestore rules tests (needs Java for the Firebase emulator)
npm run test:firebase           # cloud build against the Auth + Firestore emulators (needs Java)
npm run lint
npm run format:check
```

**Reports:** Playwright writes an HTML report to `playwright-report/` (`npx playwright show-report`). On failure it keeps a
screenshot and a video in `test-results/`; a trace is recorded on the first retry (`npx playwright show-trace <file>`).
The visual snapshots were recorded on Windows, so they will not match on Linux or macOS without `test:visual:update`.

## CI pipeline and quality gates

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push to `main` and every pull request:

| Job                      | Steps                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Lint, format, unit tests | `npm run lint`, `npm run format:check`, `npm test`, `npm audit --audit-level=high` (report only, see [Roadmap](#roadmap)) |
| Build and API contract   | `npm run build` (regenerates `docs/openapi.json`), then `git diff --exit-code docs/openapi.json`                          |
| API and E2E tests        | `npm run test:e2e:fast` on Chromium; uploads `playwright-report/` and `test-results/`                                     |

- **Flaky-test policy:** 2 retries and 1 worker in CI, 1 retry and 4 workers locally (`playwright.config.ts`, with the reasons in
  comments). A test that passes only on retry is reported as flaky, not counted as a clean pass (see BUG-12).
- `forbidOnly` is on in CI, so a stray `test.only` fails the build.
- **Before a commit** (Husky + lint-staged): ESLint with `--fix --max-warnings 10` and Prettier on staged files.
- Not part of CI: the visual tests (Windows snapshots), the rules and cloud suites (need the emulator), the load test.
- The dependency audit is report-only until the Firebase 13 upgrade (see [Roadmap](#roadmap)). Coverage is not measured.

## Known limitations

- **Browsers and devices:** Chromium only. Firefox, WebKit and real phones and tablets are not covered; phone checks are Chromium emulation.
- **Security rules and the cloud build were not run** — they need the Firebase emulator, which needs Java.
- **Visual snapshots are Windows-only:** they were recorded on Windows, will not match on Linux or macOS, and are not part of CI.
- **Accessibility is checked by axe only** — no screen-reader or keyboard-only testing.
- **Dependency audit:** `npm audit fix` on 2026-12-03 cleared 19 of 26 findings. 7 remain: 5 high, all in the Firebase 12 dependency chain (`@grpc/grpc-js`), and 2 moderate (`glob`, `minimatch`); the fix needs the Firebase 13 upgrade, so the CI audit step is report-only for now.
- **Coverage is not measured.**

Details: [Test report — Not tested, and why](docs/testing/TEST-REPORT.md#not-tested-and-why).

## Roadmap

Proposed scope for the next release (0.2.0), based on the [test report recommendation](docs/testing/TEST-REPORT.md#conclusion-and-recommendation):

- [ ] **Fix [BUG-02](BUG-REPORTS.md#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) (High):** validate the card form against the server limits, so one bad record cannot block syncing.
- [ ] **Fix [BUG-01](BUG-REPORTS.md#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen):** the phone layout of the rewards page, plus an automated `scrollWidth` check on every tab.
- [ ] **Upgrade Firebase 12 → 13** to clear the remaining dependency-audit findings, then make the CI audit step blocking again.
- [ ] **Run the security-rules and cloud suites** on a machine with Java and add them to CI.
- [ ] **Fix the API validation and accessibility bugs** (BUG-03 – BUG-08).

## Architecture

```mermaid
flowchart LR
  UI["React UI<br/>src/App.tsx"] --> Domain["src/domain/<br/>pure logic"]
  UI --> Storage["src/storage.ts<br/>IndexedDB + Local Storage"]
  UI --> Contract["@backend alias<br/>src/backend/contract.ts"]
  Contract -->|vite build| Local["src/backend/local.ts"]
  Contract -->|vite build --mode web| Cloud["src/backend/firebase.ts"]
  Local -->|REST /api| Server["Fastify server/<br/>routes + JSON schemas"]
  Server --> DB[("SQLite")]
  Server --> Files["JSON file backups"]
  Cloud --> Firestore[("Firestore<br/>firestore.rules")]
```

- **UI → state → storage → backend.** The React UI keeps progress and cards in state, writes them to IndexedDB and Local Storage
  first (so the app keeps working when the server is down), then pushes the **whole profile state** to the backend.
- **One contract, two backends.** `src/backend/contract.ts` defines the `Backend` type; both implementations declare
  `const _contract: Backend`, so a missing function is a compile error. A Vite alias (`@backend`, `@auth`) picks the implementation at
  build time, which keeps the Firebase SDK out of the local bundle.
- **Pure domain logic.** `src/domain/` (game, pet, trail, backup, clock, friend code, update) has no UI or storage code and is unit tested.
- **Schema-first API.** Fastify routes declare JSON schemas for params, bodies and responses; invalid input gets `400` without
  hand-written checks, and the same schemas produce Swagger and `docs/openapi.json`.
- **Resilience.** An error boundary shows a rescue screen instead of a blank page; the server also writes readable JSON backups per child next to the database.
- **Honest note:** most of the UI lives in one large component file, `src/App.tsx` (about 1 800 lines).

```
src/domain/     pure logic (unit tested)
src/backend/    the two backends and the contract they share
src/storage.ts  browser storage: IndexedDB for cards, Local Storage for progress
server/         Fastify: routes, JSON schemas, SQLite, file backups, OpenAPI
scripts/        OpenAPI export, test runners for the emulator suites, load test
tests/          see "Test automation architecture"
```

## Code quality and conventions

| Tool / rule                                            | Where                                                                | Result 2026-12-02                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| TypeScript `strict`                                    | `tsconfig.json` (covers `src/` and `tests/`)                         | `npx tsc --noEmit`: 0 errors                                                  |
| ESLint (typescript-eslint, react-hooks, react-refresh) | `eslint.config.js`: unused vars, `eqeqeq`, `prefer-const` are errors | 0 errors, 9 warnings (React Compiler style rules kept as warnings on purpose) |
| Prettier                                               | `.prettierrc.json`                                                   | `npm run format:check`: clean                                                 |
| Line endings                                           | `.gitattributes`: `eol=lf`, PNGs binary                              | —                                                                             |
| Pre-commit hook                                        | `.husky/pre-commit` → lint-staged                                    | —                                                                             |
| Editor settings                                        | `.editorconfig`                                                      | —                                                                             |

## Good practices

- Pull requests: In the original, private repository, changes were made on separate branches and merged into `main` through pull requests. This public copy starts with a fresh history, so those pull requests are not visible here.
- Separation of concerns: domain logic, storage, backend adapters and server routes live in separate folders.
- Input validation at the API boundary through JSON schemas; the OpenAPI contract is generated, not hand-written.
- Tests never touch real data: throwaway database and separate port for every run.
- Each test creates its own profile; no shared state between tests.
- No secrets in the repo: the Firebase web config values were removed from this public copy.
- Known bugs are tracked in tests with `test.fail()` instead of being skipped.

## License

© 2026 abordotdev. All rights reserved. The code is shared for portfolio review.
