# Test summary report — LingoCat 0.1.0

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

> [!WARNING]
> **Recommendation: fix [BUG-02](../../BUG-REPORTS.md#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) and [BUG-01](../../BUG-REPORTS.md#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen) before the next release.**
> All automated suites are green; 12 bugs are open. Details in [Conclusion and recommendation](#conclusion-and-recommendation).

| Suite                                                 | Result                                              |
| ----------------------------------------------------- | --------------------------------------------------- |
| 🧩 Unit (Vitest)                                      | ✅ 115 / 115                                        |
| 🌐 End-to-end + API + visual (Playwright, 2 projects) | ✅ 151 passed · ⚠️ 1 flaky · ⏭️ 8 skipped by design |
| 🔌 API (after new tests)                              | ✅ 84 / 84 runs                                     |
| ♿ Accessibility (axe)                                | ✅ 22 / 22 runs                                     |
| ⚡ Load (autocannon)                                  | ✅ PASS · worst p99 276 ms (budget 500 ms)          |
| 🔒 Firestore rules                                    | ⏸️ not run (needs Java)                             |

```mermaid
pie showData title Open bugs by severity
    "High" : 1
    "Medium" : 4
    "Low" : 7
```

| Item         | Value                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| Date         | 2026-12-02                                                                                               |
| App version  | 0.1.0 (`package.json`)                                                                                   |
| Build        | Local build (`npm run build`), served by `node server/index.ts` with a throwaway SQLite file             |
| OS           | Windows 11 Home                                                                                          |
| Node.js      | 26                                                                                                       |
| Browser      | Chromium from Playwright 1.62; projects `chromium-desktop` (1440 × 1000) and `chromium-mobile` (Pixel 7) |
| Machine load | High: other test runs were going on at the same time. Timings below are pessimistic.                     |
| Previous run | 2026-11-15: unit 115/115; Playwright 152 passed, 8 skipped; lint 0 errors / 9 warnings                   |

## Commands run

```powershell
npx vitest run                                   # unit
npx playwright test                              # full Playwright run: API + e2e + visual (before the new tests were added)
npx playwright test tests/api                    # API suite again, after adding tests/api/validation.spec.ts
npx playwright test tests/e2e/a11y.spec.ts       # new accessibility suite
npm run test:load                                # new load test (scripts/load-test.ts)
npx eslint .        ;  npx prettier --check .  ;  npx tsc --noEmit
```

The full Playwright suite was run once on 2026-12-02, before the new API and accessibility tests existed. After adding them, only the two
touched suites were run, not the whole suite again.

## Results

| Suite                                    | Tests       | Runs (× 2 projects) | Passed                                                                       | Failed | Flaky | Skipped | Expected failures (`test.fail`) | Time    |
| ---------------------------------------- | ----------- | ------------------- | ---------------------------------------------------------------------------- | ------ | ----- | ------- | ------------------------------- | ------- |
| Unit (Vitest)                            | 115         | —                   | 115                                                                          | 0      | 0     | 0       | 0                               | 3.0 s   |
| Full Playwright run (API + e2e + visual) | 80          | 160                 | 151                                                                          | 0      | 1     | 8       | 0                               | 6.5 min |
| API suite after additions (`tests/api`)  | 42          | 84                  | 84                                                                           | 0      | 0     | 0       | 8 (4 tests × 2)                 | 21 s    |
| Accessibility (`tests/e2e/a11y.spec.ts`) | 11          | 22                  | 22                                                                           | 0      | 0     | 0       | 6 (3 tests × 2)                 | 46 s    |
| Load test (`npm run test:load`)          | 4 endpoints | —                   | 4                                                                            | 0      | —     | —       | —                               | 20 s    |
| Firestore rules (`tests/rules`)          | 7           | —                   | —                                                                            | —      | —     | —       | —                               | Not run |
| Cloud build (`tests/firebase`)           | 8           | —                   | —                                                                            | —      | —     | —       | —                               | Not run |
| ESLint                                   | —           | —                   | 0 errors, 9 warnings (all `react-hooks` / `react-refresh` rules set to warn) |        |       |         |                                 |         |
| Prettier `--check`                       | —           | —                   | clean                                                                        |        |       |         |                                 |         |
| TypeScript `tsc --noEmit`                | —           | —                   | 0 errors                                                                     |        |       |         |                                 |         |

Playwright counts an expected failure as "passed": the test asserts the correct behaviour, fails because the bug is still there,
and the run stays green. When a bug is fixed, that test turns red until its `test.fail()` mark is removed.

**Skipped (8, by design):** 6 tests that do not apply to the phone layout (each skip carries its reason in the test) and the two
visual snapshots, each of which runs only in its own project.

**Flaky (1):** `tests/e2e/flashcards.spec.ts` › "a study set narrows the material in review and games" failed on desktop with
`strict mode violation: getByRole('button', { name: 'Gry' }) resolved to 2 elements` and passed on the automatic retry. The random
profile name was `Testerka-jgry0g`, which contains "gry". This is a defect in the test, not in the app: [BUG-12](../../BUG-REPORTS.md#bug-12-test-defect-a-random-profile-name-can-break-a-test).

### Load test

10 concurrent connections, 5 seconds per endpoint, one profile with 50 cards, local server on port 5480. Budget: no errors, only
2xx, p99 ≤ 500 ms. Result: **PASS**.

| Endpoint                                  | Requests | Req/s | p50 ms | p90 ms | p99 ms | Max ms | Errors | Non-2xx |
| ----------------------------------------- | -------- | ----- | ------ | ------ | ------ | ------ | ------ | ------- |
| `GET /api/health`                         | 5 835    | 1 167 | 6      | 16     | 45     | 136    | 0      | 0       |
| `GET /api/profiles/{id}/cards` (50 cards) | 941      | 188   | 39     | 100    | 276    | 453    | 0      | 0       |
| `GET /api/words?q=s`                      | 1 924    | 385   | 15     | 58     | 132    | 295    | 0      | 0       |
| `PUT /api/profiles/{id}/progress`         | 1 256    | 251   | 25     | 91     | 189    | 309    | 0      | 0       |

The app is used by one family on one machine, so these numbers are far above real use. They were measured on a busy machine and
are a baseline for spotting regressions, not a capacity figure.

## New tests added on 2026-12-02

- `tests/api/validation.spec.ts` — 25 API tests: response contract against `docs/openapi.json`, boundary values, wrong types,
  malformed JSON, idempotent delete, ownership between profiles, transaction rollback, dictionary limits. 4 are `test.fail()` for BUG-03 – BUG-06.
- `tests/e2e/a11y.spec.ts` — 11 axe-core tests on 8 screens; 3 are `test.fail()` for BUG-07 and BUG-08.
- `scripts/load-test.ts` + `npm run test:load` — the load test above.
- Dev dependencies added: `@axe-core/playwright`, `autocannon`.

## Defects

| ID                                                                                               | Title                                                              | Severity | Found by            |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | -------- | ------------------- |
| [BUG-01](../../BUG-REPORTS.md#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen)       | Phone: "Nagrody" page wider than the screen, menu items off screen | Medium   | Exploratory         |
| [BUG-02](../../BUG-REPORTS.md#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) | Blank or too long word stops all syncing to the database           | **High** | Exploratory         |
| [BUG-03](../../BUG-REPORTS.md#bug-03-the-api-accepts-a-profile-name-made-only-of-spaces)         | API accepts a profile name of spaces only                          | Low      | API test            |
| [BUG-04](../../BUG-REPORTS.md#bug-04-editing-a-card-through-the-api-can-create-a-duplicate)      | Editing a card through the API can create a duplicate              | Low      | API test            |
| [BUG-05](../../BUG-REPORTS.md#bug-05-duplicate-card-ids-in-put-state-answer-500)                 | Duplicate card ids in `PUT /state` answer 500                      | Medium   | API test            |
| [BUG-06](../../BUG-REPORTS.md#bug-06-the-duplicate-check-ignores-case-only-for-latin-letters)    | Duplicate check ignores case only for A–Z                          | Low      | API test            |
| [BUG-07](../../BUG-REPORTS.md#bug-07-secondary-text-fails-wcag-aa-colour-contrast)               | Secondary text fails WCAG AA colour contrast                       | Medium   | Accessibility test  |
| [BUG-08](../../BUG-REPORTS.md#bug-08-two-controls-have-no-accessible-name)                       | Two controls have no accessible name                               | Medium   | Accessibility test  |
| [BUG-09](../../BUG-REPORTS.md#bug-09-phone-bottom-menu-is-cramped-and-the-badge-covers-an-icon)  | Phone bottom menu cramped, badge covers an icon                    | Low      | Exploratory         |
| [BUG-10](../../BUG-REPORTS.md#bug-10-phone-spelling-game-feedback-is-hidden-under-the-menu)      | Phone: spelling feedback hidden under the menu                     | Low      | Exploratory         |
| [BUG-11](../../BUG-REPORTS.md#bug-11-phone-the-wardrobe-panel-clips-its-colour-swatches)         | Phone: wardrobe panel clips its swatches                           | Low      | Exploratory         |
| [BUG-12](../../BUG-REPORTS.md#bug-12-test-defect-a-random-profile-name-can-break-a-test)         | Test defect: random profile name breaks a locator                  | Low      | Full Playwright run |

## Not tested, and why

- **Firestore security rules and the cloud build** — need the Firebase emulator, which needs Java; Java is not installed here.
- **CI pipeline** — not triggered: this copy has no git remote, and nothing was pushed.
- **`npm audit --audit-level=high`** (a step of the CI "unit" job) — run on 2026-12-02: it reports 26 vulnerabilities (10 high, 2 critical),
  all in packages that were already installed (`firebase`, `vite`, `eslint-plugin-react-hooks` → `zod`, and others). The two new dev
  dependencies add none at high level. As things stand, that CI step would fail.
  _Update 2026-12-03:_ `npm audit fix` (no breaking changes) cleared 19 of the 26; 7 remain: 5 high in the Firebase 12 dependency chain, which need the Firebase 13 upgrade, and 2 moderate (`glob`, `minimatch`). The CI audit step was made report-only until then.
- **Visual snapshots after the 2026-12-02 additions** — the new tests do not touch the room; visual tests passed in the full run.
- **Firefox, WebKit, real phones and tablets** — no such projects in the Playwright config; phone checks are Chromium emulation.
- **Screen readers and keyboard-only use** — axe checks markup only.

## Risks

- **BUG-02 can silently stop all saving to the database.** The child keeps playing, the progress lives only in the browser, and the
  "tryb bez serwera" note points at the wrong cause. A cleared browser loses that progress.
- **Phone layout of "Nagrody"** (BUG-01) hides two menu items, including "Ustawienia", where backups are made.
- **The cloud build was not tested on 2026-12-02.** Account separation rests on `firestore.rules`, whose tests did not run.
- **Timing-based UI tests** are sensitive to machine load; one retry is configured locally, two in CI.

## Conclusion and recommendation

The local build is functionally solid: all 115 unit tests pass, all 80 original Playwright tests pass (one only on retry, caused by
the test itself), and the API behaves as documented for valid input, for most invalid input, and keeps profiles apart.

**Recommendation: fix BUG-02 before the next release** (validate the card form against the server limits and do not let one bad
record block the whole sync), and fix BUG-01 so the phone layout shows the whole menu. The API (BUG-03 – BUG-06) and
accessibility defects (BUG-07, BUG-08) are low-risk for a single family and can follow. Run the rules and cloud suites on a machine
with Java before releasing the cloud build.
