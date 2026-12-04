# Test plan — LingoCat 0.1.0

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

Last updated: 2026-12-02

> [!NOTE]
> **At a glance:** 9 test levels, from unit tests to a load test · 30 documented test cases · one exploratory session ·
> results in the [test report](TEST-REPORT.md).

```mermaid
flowchart LR
    A["📋 Plan<br/>scope, risks"] --> B["🧪 Design<br/>30 test cases"]
    B --> C["🤖 Automate<br/>unit · API · e2e · a11y · visual · load"]
    C --> D["▶️ Run<br/>locally and in CI"]
    D --> E["📊 Report<br/>results, bugs"]
    F["🔍 Explore<br/>40-min session"] --> E
```

## 1. Product summary

LingoCat is an English-vocabulary app for Polish-speaking children. A child adds flashcards (Polish → English, with dictionary
suggestions), reviews them with spaced repetition, plays four word games, walks a seasonal "autumn trail" of word packs, and
spends the coins earned on a virtual cat and its room. The UI is in Polish.

Two builds share one React + TypeScript front end:

- **Local build** (tested here): a Fastify server with SQLite serves the app, a REST API under `/api` and Swagger UI under `/docs`.
  The browser keeps a working copy in IndexedDB and Local Storage and syncs the whole profile state to the server.
- **Cloud build**: Firebase Authentication + Firestore, with a password gate. Covered by its own suites that need the Firebase emulator.

## 2. Scope

**In scope**

| Area                      | What is checked                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| Child profiles            | First-run "Kto dziś gra?", separate data per child, data survives an empty browser                 |
| Flashcards                | Add with suggestions, own translation, edit, duplicate block, delete with confirmation, study sets |
| Review and games          | Spaced-repetition review, listening, spelling, picture and matching games, reward chest            |
| Cat room and shop         | Feeding, mixer (costs coins), outfits, decor, wallpaper / floor / rug, naming the cat              |
| Autumn trail              | Packs, tests, prizes, friend codes                                                                 |
| Backup and recovery       | Backup file, restore, reminder, crash rescue screen                                                |
| REST API                  | Every endpoint: status codes, validation, boundaries, ownership between profiles, OpenAPI contract |
| ♿ Accessibility          | axe-core WCAG 2.1 A/AA scan of 8 screens on desktop and phone                                      |
| Visual layout             | Room layout snapshots on desktop and phone                                                         |
| Performance (smoke level) | Latency and throughput of 4 API endpoints under light load                                         |
| Responsive layout         | Desktop 1440 / 1280, tablet 768, phone 360–430 px (exploratory)                                    |

**Out of scope, and why**

- **Firestore security rules and the cloud build** (`tests/rules`, `tests/firebase`): the tests exist, but they need the Firebase
  emulator, which needs Java. Java is not installed on this machine, so they were not run.
- **Real speech output**: the Web Speech API is replaced by a recording stub in tests; voice quality is not judged.
- **Browsers other than Chromium**: the Playwright config has only Chromium projects. Firefox, Safari and real devices were not tested.
- **Security testing** beyond profile isolation and input validation (no penetration testing, no auth on the local server by design: it trusts the machine).
- **Capacity / stress testing**: the load test is a smoke check for a one-family app, not a capacity limit.

## 3. Test levels

| Level                | Tool                                      | Where                    | What it proves                                                   |
| -------------------- | ----------------------------------------- | ------------------------ | ---------------------------------------------------------------- |
| 🧩 Unit              | Vitest                                    | `tests/unit/`            | Pure logic in `src/domain/` and data files is correct            |
| 🔌 **API**           | Playwright `request` fixture (no browser) | `tests/api/`             | The REST API honours its contract: codes, validation, isolation  |
| 🌐 End-to-end (UI)   | Playwright, Chromium                      | `tests/e2e/`             | A child's path from a click to a stored record                   |
| ♿ Accessibility     | `@axe-core/playwright`                    | `tests/e2e/a11y.spec.ts` | No WCAG 2.1 A/AA violations that axe can detect                  |
| 🖼️ Visual regression | Playwright `toHaveScreenshot`             | `tests/visual/`          | The room layout does not shift (snapshots recorded on Windows)   |
| 🔒 Security rules    | Vitest + `@firebase/rules-unit-testing`   | `tests/rules/`           | One account reaches only its own documents (not run: needs Java) |
| ☁️ Cloud integration | Playwright + Firebase emulators           | `tests/firebase/`        | Login gate and sync in the cloud build (not run: needs Java)     |
| ⚡ Load (smoke)      | autocannon                                | `scripts/load-test.ts`   | No errors and p99 latency within budget under 10 connections     |
| 🔍 Exploratory       | Playwright-driven browser, manual notes   | `EXPLORATORY-TESTING.md` | Problems no scripted test was looking for                        |

The API level is separate from the UI tests: API tests talk to the server over HTTP only. UI tests also use `request`, but only to
seed data, so they are not counted as API tests.

## 4. Test design techniques

| Technique                | Where it is used                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Equivalence partitioning | Valid vs. empty vs. wrong-type bodies for profiles, cards and progress (`tests/api/`)                                                 |
| Boundary value analysis  | Profile name 30 / 31 characters; Polish word 60 / 61; review level 0, 5, -1, 2.5; meters 0, 100, 100.5; dictionary limit 0, 1, 50, 51 |
| State transitions        | Trail stops open one at a time; a test left halfway restarts; mess appears on the third meal and clears; backup → change → restore    |
| Error guessing           | Duplicate words with Polish capitals, duplicate ids in one sync, malformed JSON, blank names, a broken friend code                    |
| Decision table (light)   | Delete card: confirm vs. "Zostaw"; spelling: 1st, 2nd, 3rd wrong attempt                                                              |
| Contract testing         | Live `/docs/json` compared with the committed `docs/openapi.json`; response bodies checked against its schemas                        |
| Exploratory testing      | One 40-minute session, desktop + phone, heuristics in `EXPLORATORY-TESTING.md`                                                        |
| Accessibility checks     | axe-core scan of each main screen; known violations pinned with `test.fail()`                                                         |

## 5. Environments actually used (2026-12-02)

| Item                  | Value                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| OS                    | Windows 11 Home                                                                                               |
| Node.js               | 26 (the server runs TypeScript directly and uses `node:sqlite`)                                               |
| Browser               | Chromium bundled with Playwright 1.62                                                                         |
| Playwright projects   | `chromium-desktop` 1440 × 1000; `chromium-mobile` Pixel 7 (412 × 839 viewport, touch, mobile)                 |
| Exploratory viewports | Desktop 1280 × 800; tablet 768 × 1024; phone 360, 390 × 844, 430, 600 px                                      |
| Server under test     | Production build served by `node server/index.ts`; tests on port 5174, exploration on 5431, load test on 5480 |
| Data                  | Throwaway SQLite file per run in the temp folder; each test creates its own profile                           |

## 6. Entry and exit criteria

**Entry:** the app builds (`npm run build`); `npm run lint` has 0 errors; the server answers `GET /api/health` with 200.

**Exit:**

- [x] All unit tests pass.
- [x] All API, e2e, accessibility and visual tests pass, or fail only as a documented `test.fail()` linked to an open bug.
- [x] A test that passes only on retry is reported as flaky and has a bug entry.
- [ ] No open defect of severity High without a decision from the product owner. _Not met: BUG-02 is waiting for a decision._
- [x] The test report lists what was not run and why.

## 7. Risks and mitigations

| Risk                                                          | Mitigation                                                                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Real timers in the room scenes make tests race the clock      | 10 s expect timeout, 1 local retry (2 in CI), 4 workers; flaky runs reported, not hidden            |
| Sync sends the whole state; one bad record blocks all syncing | API tests for validation; BUG-02 reported as High                                                   |
| Tests touching the family's real data                         | Separate port and a throwaway SQLite file for every run (`playwright.config.ts`)                    |
| Visual snapshots differ between operating systems             | Snapshots are Windows-only; CI runs `test:e2e:fast` without `@visual`                               |
| Cloud build untested here (no Java)                           | Rules and cloud suites exist and are documented as not run; run them where Java is installed        |
| Only Chromium is automated                                    | Phone emulation (Pixel 7) plus exploratory checks at several widths; other browsers listed as a gap |
| Random test data colliding with UI text                       | BUG-12 reported with a suggested fix                                                                |

## 8. Tools

Vitest 4, Playwright 1.62 (`@playwright/test`), `@axe-core/playwright`, autocannon, `@firebase/rules-unit-testing`, ESLint 10,
Prettier 3, TypeScript 5.9, Swagger UI (`@fastify/swagger-ui`), GitHub Actions.
