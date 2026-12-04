# Bug reports

**📋 [Test plan](docs/testing/TEST-PLAN.md) · 🧪 [Test cases](docs/testing/TEST-CASES.md) · 📊 [Test report](docs/testing/TEST-REPORT.md) · 🔍 [Exploratory session](docs/testing/EXPLORATORY-TESTING.md) · 🐞 [Bug reports](BUG-REPORTS.md)**

> [!IMPORTANT]
> **12 open bugs:** 🔴 1 high · 🟠 4 medium · 🟡 7 low. Each was reproduced at least twice.

```mermaid
pie showData title Open bugs by severity
    "High" : 1
    "Medium" : 4
    "Low" : 7
```

Defects found on 2026-12-02 during the exploratory session ([docs/testing/EXPLORATORY-TESTING.md](docs/testing/EXPLORATORY-TESTING.md)),
while writing the new API and accessibility tests, and in the full Playwright run. Each one was reproduced at least twice.
None is fixed yet: this copy of the app is documented, not changed. Where a test exists, it is marked `test.fail()`, so it passes
while the bug is there and turns red the day it is fixed.

Environment for all entries unless stated otherwise: Windows 11, Node 26, Chromium from Playwright 1.62, the production build
served by the local Fastify server (`node server/index.ts`) with a throwaway SQLite file, app version 0.1.0.
"Phone" means a 390 × 844 viewport with touch and mobile emulation; "desktop" means 1280 × 800.
BUG-07 and BUG-08 were found by the automated axe-core tests, which run in the Playwright desktop project
(`chromium-desktop`, 1440 × 1000) and also in the phone project (Pixel 7).

| ID                                                                           | Title                                                      | Severity  | Priority | Status  |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------- | --------- | -------- | ------- |
| [BUG-01](#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen)       | On a phone the "Nagrody" page is wider than the screen     | 🟠 Medium | High     | 🆕 Open |
| [BUG-02](#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) | A blank or too long word stops all syncing to the database | 🔴 High   | High     | 🆕 Open |
| [BUG-03](#bug-03-the-api-accepts-a-profile-name-made-only-of-spaces)         | The API accepts a profile name made only of spaces         | 🟡 Low    | Low      | 🆕 Open |
| [BUG-04](#bug-04-editing-a-card-through-the-api-can-create-a-duplicate)      | Editing a card through the API can create a duplicate      | 🟡 Low    | Medium   | 🆕 Open |
| [BUG-05](#bug-05-duplicate-card-ids-in-put-state-answer-500)                 | Duplicate card ids in `PUT /state` answer 500              | 🟠 Medium | Medium   | 🆕 Open |
| [BUG-06](#bug-06-the-duplicate-check-ignores-case-only-for-latin-letters)    | The duplicate check ignores case only for A–Z              | 🟡 Low    | Low      | 🆕 Open |
| [BUG-07](#bug-07-secondary-text-fails-wcag-aa-colour-contrast)               | Secondary text fails WCAG AA colour contrast               | 🟠 Medium | Medium   | 🆕 Open |
| [BUG-08](#bug-08-two-controls-have-no-accessible-name)                       | Two controls have no accessible name                       | 🟠 Medium | Medium   | 🆕 Open |
| [BUG-09](#bug-09-phone-bottom-menu-is-cramped-and-the-badge-covers-an-icon)  | Phone bottom menu is cramped and the badge covers an icon  | 🟡 Low    | Low      | 🆕 Open |
| [BUG-10](#bug-10-phone-spelling-game-feedback-is-hidden-under-the-menu)      | Phone: spelling game feedback is hidden under the menu     | 🟡 Low    | Medium   | 🆕 Open |
| [BUG-11](#bug-11-phone-the-wardrobe-panel-clips-its-colour-swatches)         | Phone: the wardrobe panel clips its colour swatches        | 🟡 Low    | Low      | 🆕 Open |
| [BUG-12](#bug-12-test-defect-a-random-profile-name-can-break-a-test)         | Test defect: a random profile name can break a test        | 🟡 Low    | Medium   | 🆕 Open |

---

## BUG-01: On a phone the "Nagrody" page is wider than the screen

|                 |                                                                         |
| --------------- | ----------------------------------------------------------------------- |
| **Severity**    | 🟠 Medium                                                               |
| **Priority**    | High                                                                    |
| **Status**      | Open                                                                    |
| **Found by**    | Exploratory session, phone viewport                                     |
| **Area**        | Rewards page ("Nagrody"): achievement album, bottom menu                |
| **Environment** | Phone 390 × 844 (also 360 and 430 px wide); desktop and 768 px are fine |

**Steps to reproduce**

1. Open the app on a phone-sized screen (390 px wide) with a child profile that has a few rewards.
2. Tap "Nagrody" in the bottom menu.
3. Scroll down to "Album osiągnięć".

**Expected:** The page fits the screen width; the bottom menu shows all seven items.
**Actual:** The page is 525 px wide on a 390 px screen. The third column of achievement cards (`article.unlocked`, 158 px wide, ends at 525 px)
is cut off on the right, and the bottom menu is stretched to the page width, so "Ustawienia" and "Odśwież" are off screen.
Measured with `document.documentElement.scrollWidth`: 525 at 360, 390 and 430 px; 600 at 600 px (correct).
**Evidence:** [phone-rewards-achievements-cut.png](docs/testing/evidence/phone-rewards-achievements-cut.png) (menu shows only five items, cards cut on the right),
[phone-rewards-overflow.png](docs/testing/evidence/phone-rewards-overflow.png) (top of the page).
**Notes:** Every other page measured at 390 px is exactly 390 px wide. The existing visual test of the phone room covers only the room, not the album below it.

---

## BUG-02: A blank or too long word stops all syncing to the database

|                 |                                                                  |
| --------------- | ---------------------------------------------------------------- |
| **Severity**    | 🔴 High                                                          |
| **Priority**    | High                                                             |
| **Status**      | Open                                                             |
| **Found by**    | Exploratory session (boundary values in the "Dodaj fiszkę" form) |
| **Area**        | Add-card form, sync between the browser and the local server     |
| **Environment** | Desktop 1280 × 800                                               |

**Steps to reproduce**

1. Click "Dodaj fiszkę".
2. In "Po polsku" type three spaces; in "Po angielsku" type `blank`. Click "Dodaj fiszkę" in the form.
   (Same result with a 70-character Polish word, e.g. `dłu` followed by 67 × `g`, and English `long`.)
3. Add one more ordinary card, e.g. `ryba`.
4. Check the server: `GET /api/profiles/{id}/cards`. Reload the page and check again.

**Expected:** The form refuses an empty Polish word and a word longer than the server accepts (60 characters), or trims and shortens it,
so every saved card can reach the database.
**Actual:** The form saves the card in the browser (a card with an empty Polish word appears in "Moje słówka"). The app then sends the whole state
with `PUT /api/profiles/{id}/state`, and the server answers `400` (`body/cards/0/polish must NOT have fewer than 1 characters`).
Because the sync sends the whole state at once, **nothing else reaches the database while that card exists**: the `ryba` card was not on the
server, not even after a reload. The sidebar shows "📴 tryb bez serwera" (no server), although the server is running and answering.
**Evidence:** [desktop-blank-card.png](docs/testing/evidence/desktop-blank-card.png) (card with no Polish word in the library),
[desktop-long-card-not-synced.png](docs/testing/evidence/desktop-long-card-not-synced.png) (the "tryb bez serwera" note after reload).
**Risk:** Progress made after this point exists only in browser storage. Clearing the browser or switching device loses it.

---

## BUG-03: The API accepts a profile name made only of spaces

|              |                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| **Severity** | 🟡 Low                                                                                                 |
| **Priority** | Low                                                                                                    |
| **Status**   | Open                                                                                                   |
| **Found by** | API test `tests/api/validation.spec.ts` › "a name made only of spaces is refused" (marked `test.fail`) |
| **Area**     | `POST /api/profiles`                                                                                   |

**Steps to reproduce**

1. `POST /api/profiles` with body `{"name": "   "}`.

**Expected:** `400`, like an empty name.
**Actual:** `201`, a profile named `"   "` is created. The app's own form trims the name, so only direct API calls are affected.

---

## BUG-04: Editing a card through the API can create a duplicate

|              |                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **Severity** | 🟡 Low                                                                                                                   |
| **Priority** | Medium                                                                                                                   |
| **Status**   | Open                                                                                                                     |
| **Found by** | API test `tests/api/validation.spec.ts` › "changing a card into a word the profile already has is refused" (`test.fail`) |
| **Area**     | `PUT /api/profiles/{id}/cards/{cardId}`                                                                                  |

**Steps to reproduce**

1. Create a profile, then `POST` two cards: `pies`/`dog` and `kot`/`cat`.
2. `PUT /api/profiles/{id}/cards/{kot card id}` with `{"polish": "pies", "english": "dog"}`.
3. `GET /api/profiles/{id}/cards`.

**Expected:** `409`, the same rule as `POST` ("That card already exists").
**Actual:** `200`; the profile now has two `pies` cards. `PUT /state` has no duplicate check either.

---

## BUG-05: Duplicate card ids in `PUT /state` answer 500

|              |                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟠 Medium                                                                                                                             |
| **Priority** | Medium                                                                                                                                |
| **Status**   | Open                                                                                                                                  |
| **Found by** | API test `tests/api/validation.spec.ts` › "a state with two cards under one id is refused with 4xx, not a server error" (`test.fail`) |
| **Area**     | `PUT /api/profiles/{id}/state`                                                                                                        |

**Steps to reproduce**

1. `PUT /api/profiles/{id}/state` with
   `{"progress": {}, "cards": [{"id": "same", "polish": "kot", "english": "cat"}, {"id": "same", "polish": "pies", "english": "dog"}]}`.

**Expected:** A `4xx` answer that names the problem.
**Actual:** `500 Internal Server Error` with the raw database message `UNIQUE constraint failed: cards.profileId, cards.id`.
The transaction is rolled back, so stored data is not damaged (checked by the test "a state rejected half way leaves the earlier cards in place").

---

## BUG-06: The duplicate check ignores case only for Latin letters

|              |                                                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟡 Low                                                                                                                |
| **Priority** | Low                                                                                                                   |
| **Status**   | Open                                                                                                                  |
| **Found by** | API test `tests/api/validation.spec.ts` › "the duplicate check also ignores the case of Polish letters" (`test.fail`) |
| **Area**     | `POST /api/profiles/{id}/cards`                                                                                       |

**Steps to reproduce**

1. `POST` a card `{"polish": "Żaba", "english": "frog"}`.
2. `POST` a card `{"polish": "żaba", "english": "frog"}` to the same profile.

**Expected:** `409`, as for `Schody` / `schody`.
**Actual:** `201`. The server compares with SQLite `lower()`, which changes only A–Z, so words starting with Ą, Ć, Ę, Ł, Ń, Ó, Ś, Ź, Ż get past the check.

---

## BUG-07: Secondary text fails WCAG AA colour contrast

|              |                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟠 Medium                                                                                                   |
| **Priority** | Medium                                                                                                      |
| **Status**   | Open                                                                                                        |
| **Found by** | axe-core test `tests/e2e/a11y.spec.ts` › "text on the home screen has enough colour contrast" (`test.fail`) |
| **Area**     | All screens                                                                                                 |

**Steps to reproduce**

1. Run `npx playwright test tests/e2e/a11y.spec.ts`, or open any screen and run axe (WCAG 2.1 AA).

**Expected:** Text has at least 4.5:1 contrast (WCAG 1.4.3).
**Actual:** axe reports `color-contrast (serious)` on every screen scanned: menu labels, the "ANGIELSKI BEZ NUDY" eyebrow, grey hints under
the stats, the meters' percentages, the trail descriptions and more.

---

## BUG-08: Two controls have no accessible name

|              |                                                                             |
| ------------ | --------------------------------------------------------------------------- |
| **Severity** | 🟠 Medium                                                                   |
| **Priority** | Medium                                                                      |
| **Status**   | Open                                                                        |
| **Found by** | axe-core tests in `tests/e2e/a11y.spec.ts` › "known problems" (`test.fail`) |
| **Area**     | Settings (voice picker), "Dodaj fiszkę" form (close button)                 |

**Steps to reproduce**

1. Open "Ustawienia" and inspect the voice `<select>` ("Wybierz angielski głos").
2. Open "Dodaj fiszkę" and inspect the close button in the corner of the form.

**Expected:** Each control has a name a screen reader can read (a `<label>` or `aria-label`).
**Actual:** axe reports `select-name (critical)` for the voice picker and `button-name (critical)` for the close button, which contains only an X icon.

---

## BUG-09: Phone bottom menu is cramped and the badge covers an icon

|                 |                       |
| --------------- | --------------------- |
| **Severity**    | 🟡 Low                |
| **Priority**    | Low                   |
| **Status**      | Open                  |
| **Found by**    | Exploratory session   |
| **Area**        | Bottom menu on phones |
| **Environment** | Phone 390 × 844       |

**Steps to reproduce**

1. Open the home screen on a 390 px wide phone with some cards due for review.

**Expected:** Seven menu items fit on one line each; the red count badge sits beside the "Powtórka" icon.
**Actual:** Seven items share 390 px: "Moje słówka" wraps onto two lines, and the count badge (e.g. "11") overlaps the right part of the
"Powtórka" book icon (badge from x 130 to 152, icon from x 117 to 137).
**Evidence:** [phone-home-bottom-menu.png](docs/testing/evidence/phone-home-bottom-menu.png).

---

## BUG-10: Phone: spelling game feedback is hidden under the menu

|                 |                                   |
| --------------- | --------------------------------- |
| **Severity**    | 🟡 Low                            |
| **Priority**    | Medium                            |
| **Status**      | Open                              |
| **Found by**    | Exploratory session               |
| **Area**        | "Gry" › "Napisz słówko" on phones |
| **Environment** | Phone 390 × 844                   |

**Steps to reproduce**

1. Open "Gry" › "Napisz słówko".
2. Type a wrong answer, e.g. `xyz`, and press Enter.

**Expected:** The child sees the "Spróbuj jeszcze raz" message without scrolling.
**Actual:** The message box starts at y = 744 and ends at y = 852 on an 844 px screen, under the fixed bottom menu: only the top edge of
"SPRÓBUJ JESZCZE RAZ" is visible. The cat mascot (82 × 82 px, bottom right) also covers the right end of the "Sprawdź" button.
**Evidence:** [phone-spelling-feedback.png](docs/testing/evidence/phone-spelling-feedback.png).

---

## BUG-11: Phone: the wardrobe panel clips its colour swatches

|                 |                                      |
| --------------- | ------------------------------------ |
| **Severity**    | 🟡 Low                               |
| **Priority**    | Low                                  |
| **Status**      | Open                                 |
| **Found by**    | Exploratory session                  |
| **Area**        | "Nagrody" › cat room › "Szafa" panel |
| **Environment** | Phone 390 × 844                      |

**Steps to reproduce**

1. Open "Nagrody" on a phone with a wallpaper, a floor and a rug owned.
2. Look at the "Szafa" panel under the cat.

**Expected:** The three rows "Tapety", "Podłogi", "Dywaniki" are fully visible.
**Actual:** The swatches touch the left edge of the panel and their border is cut; the third row ("Dywaniki") is below the panel's
bottom edge (panel ends at y 1341, the row at y 1341–1367) and is not visible. Not checked: whether the panel can be scrolled.
The lamp, reported earlier as sticking out of the room, stays inside the room at 390 px (x 330–364 inside 18–372).
**Evidence:** [phone-room-lamp-and-wardrobe.png](docs/testing/evidence/phone-room-lamp-and-wardrobe.png).

---

## BUG-12: Test defect: a random profile name can break a test

|              |                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟡 Low (test code, not the app)                                                                                                                                      |
| **Priority** | Medium                                                                                                                                                               |
| **Status**   | Open                                                                                                                                                                 |
| **Found by** | Full Playwright run on 2026-12-02: `tests/e2e/flashcards.spec.ts` › "a study set narrows the material in review and games" failed once (desktop) and passed on retry |
| **Area**     | `tests/support/fixtures.ts` (profile fixture), `tests/e2e/flashcards.spec.ts:177`                                                                                    |

**Steps to reproduce**

1. The `profile` fixture names each profile `Testerka-` plus 6 random characters; in this run it was `Testerka-jgry0g`.
2. The test clicks `getByRole('button', { name: 'Gry' })`. Without `exact: true` the name matches as a case-insensitive substring.

**Expected:** The locator finds only the "Gry" menu button.
**Actual:** `strict mode violation: ... resolved to 2 elements` — the profile button "👤 Testerka-jgry0g" also contains "gry".
The test fails whenever the random suffix contains "gry" (rare, so it looks like flakiness).
**Suggested fix:** use `{ name: 'Gry', exact: true }` or scope the click to `.sidebar nav`, and avoid letters in the random suffix that
can form menu words.
