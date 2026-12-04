# Test cases — LingoCat 0.1.0

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

Status dates: **2026-12-02** unless stated. "Pass (auto)" means the automated test named in "Automated by" passed in the 2026-12-02 run
(full Playwright run, or the API / accessibility suite run after those tests were added — see [TEST-REPORT.md](TEST-REPORT.md)).
"Pass (manual)" / "Fail (manual)" means I checked it on 2026-12-02 in a Playwright-driven Chromium during the exploratory session.
Tests marked `test.fail()` assert the correct behaviour and are expected to fail while the linked bug is open.

Each automated case runs in both Playwright projects (desktop 1440 × 1000 and Pixel 7) unless it says otherwise.
UI labels are quoted in Polish, as they appear on screen.

## At a glance

**30 test cases** · ✅ 23 pass · ⚠️ 1 flaky · ❌ 5 fail (open bugs) · ⏸️ 1 not run

```mermaid
pie showData title Test case status
    "Pass" : 23
    "Pass, flaky" : 1
    "Fail (open bug)" : 5
    "Not run" : 1
```

| ID                                                                             | Test case                                                      | Type                            | Priority | Status          |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------- | -------- | --------------- |
| [TC-01](#tc-01-first-run-asks-who-is-playing-and-creates-a-profile)            | First run asks who is playing and creates a profile            | Positive                        | High     | ✅ Pass         |
| [TC-02](#tc-02-a-second-child-gets-their-own-cards)                            | A second child gets their own cards                            | Positive                        | High     | ✅ Pass         |
| [TC-03](#tc-03-an-empty-browser-does-not-wipe-progress-stored-in-the-database) | An empty browser does not wipe progress stored in the database | Edge                            | High     | ✅ Pass         |
| [TC-04](#tc-04-add-a-card-with-dictionary-suggestions)                         | Add a card with dictionary suggestions                         | Positive                        | High     | ✅ Pass         |
| [TC-05](#tc-05-save-an-own-translation-instead-of-the-suggestion)              | Save an own translation instead of the suggestion              | Positive                        | Medium   | ✅ Pass         |
| [TC-06](#tc-06-a-duplicate-word-is-blocked)                                    | A duplicate word is blocked                                    | Negative                        | High     | ✅ Pass         |
| [TC-07](#tc-07-a-card-is-deleted-only-after-confirmation)                      | A card is deleted only after confirmation                      | Negative                        | High     | ✅ Pass         |
| [TC-08](#tc-08-editing-a-card-keeps-its-review-progress)                       | Editing a card keeps its review progress                       | Positive                        | Medium   | ✅ Pass         |
| [TC-09](#tc-09-a-blank-or-over-long-polish-word-is-refused)                    | A blank or over-long Polish word is refused                    | Negative / Edge                 | High     | ❌ Fail         |
| [TC-10](#tc-10-spelling-game-the-word-is-shown-after-the-third-wrong-attempt)  | Spelling game: the word is shown after the third wrong attempt | Negative                        | High     | ✅ Pass         |
| [TC-11](#tc-11-matching-pairs-a-wrong-pair-is-rejected-and-costs-a-point)      | Matching pairs: a wrong pair is rejected and costs a point     | Negative                        | Medium   | ✅ Pass         |
| [TC-12](#tc-12-every-finished-game-ends-with-the-reward-chest)                 | Every finished game ends with the reward chest                 | Positive                        | Medium   | ✅ Pass         |
| [TC-13](#tc-13-a-study-set-narrows-review-and-games)                           | A study set narrows review and games                           | Positive                        | Medium   | ⚠️ Pass (flaky) |
| [TC-14](#tc-14-blending-a-shake-costs-two-coins)                               | Blending a shake costs two coins                               | Positive                        | Medium   | ✅ Pass         |
| [TC-15](#tc-15-an-outfit-goes-onto-the-cat-and-back)                           | An outfit goes onto the cat and back                           | Positive                        | Low      | ✅ Pass         |
| [TC-16](#tc-16-the-nagrody-page-fits-a-phone-screen)                           | The "Nagrody" page fits a phone screen                         | Edge                            | High     | ❌ Fail         |
| [TC-17](#tc-17-a-stop-hands-over-its-pack-runs-a-test-and-pays-the-prize)      | A stop hands over its pack, runs a test and pays the prize     | Positive (state transitions)    | High     | ✅ Pass         |
| [TC-18](#tc-18-a-damaged-friend-code-is-refused)                               | A damaged friend code is refused                               | Negative                        | Medium   | ✅ Pass         |
| [TC-19](#tc-19-a-backup-file-contains-cards-coins-and-rewards)                 | A backup file contains cards, coins and rewards                | Positive                        | High     | ✅ Pass         |
| [TC-20](#tc-20-a-crash-shows-the-rescue-screen-not-a-blank-page)               | A crash shows the rescue screen, not a blank page              | Negative (error guessing)       | Medium   | ✅ Pass         |
| [TC-21](#tc-21-card-create-update-delete)                                      | Card create, update, delete                                    | API · Positive                  | High     | ✅ Pass         |
| [TC-22](#tc-22-boundary-values-are-enforced)                                   | Boundary values are enforced                                   | API · Edge                      | High     | ✅ Pass         |
| [TC-23](#tc-23-one-profile-cannot-touch-another-profiles-data)                 | One profile cannot touch another profile's data                | API · Negative                  | High     | ✅ Pass         |
| [TC-24](#tc-24-the-openapi-contract-matches-the-server)                        | The OpenAPI contract matches the server                        | API · Contract                  | Medium   | ✅ Pass         |
| [TC-25](#tc-25-a-sync-with-duplicate-card-ids-is-refused-cleanly)              | A sync with duplicate card ids is refused cleanly              | API · Negative (error guessing) | Medium   | ❌ Fail         |
| [TC-26](#tc-26-duplicate-checks-hold-for-every-way-in)                         | Duplicate checks hold for every way in                         | API · Negative                  | Medium   | ❌ Fail         |
| [TC-27](#tc-27-main-screens-have-no-axe-detectable-wcag-21-aaa-violations)     | Main screens have no axe-detectable WCAG 2.1 A/AA violations   | Accessibility                   | Medium   | ✅ Pass         |
| [TC-28](#tc-28-known-accessibility-problems)                                   | Known accessibility problems                                   | Accessibility · Negative        | Medium   | ❌ Fail         |
| [TC-29](#tc-29-the-api-stays-fast-and-error-free-under-light-load)             | The API stays fast and error-free under light load             | Performance (smoke)             | Low      | ✅ Pass         |
| [TC-30](#tc-30-another-account-cannot-read-a-profile-in-firestore)             | Another account cannot read a profile in Firestore             | Security rules · Negative       | High     | ⏸️ Not run      |

## Traceability

| Scenario | Feature                        | Cases         |
| -------- | ------------------------------ | ------------- |
| TS-01    | Child profiles                 | TC-01 – TC-03 |
| TS-02    | Flashcards                     | TC-04 – TC-09 |
| TS-03    | Review and games               | TC-10 – TC-13 |
| TS-04    | Cat room and phone layout      | TC-14 – TC-16 |
| TS-05    | Autumn trail                   | TC-17 – TC-18 |
| TS-06    | Backup and recovery            | TC-19 – TC-20 |
| TS-07    | REST API (API tests)           | TC-21 – TC-26 |
| TS-08    | Accessibility                  | TC-27 – TC-28 |
| TS-09    | Performance and security rules | TC-29 – TC-30 |

---

## TS-01 Child profiles

### TC-01 First run asks who is playing and creates a profile

|                   |                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** High                                                                |
| **Preconditions** | No profile chosen in this browser                                                           |
| **Steps**         | 1. Open the app. 2. On "Kto dziś gra?" type `Ola` in the name field. 3. Click "Zaczynamy!". |
| **Expected**      | The home screen greets "Cześć, Ola!"; `GET /api/profiles` lists `Ola`.                      |
| **Automated by**  | `tests/e2e/profiles.spec.ts` › "asks who is playing and creates a child profile"            |
| **Status**        | ✅ Pass (auto)                                                                              |

### TC-02 A second child gets their own cards

|                   |                                                                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** High                                                                                                                   |
| **Preconditions** | Profile A open                                                                                                                                 |
| **Steps**         | 1. Add card `latawiec` (suggested `kite`). 2. Click the profile button, create profile B. 3. Open "Moje słówka". 4. Switch back to A.          |
| **Expected**      | B has its own deck without `kite`; back in A, `kite` is still there.                                                                           |
| **Automated by**  | `tests/e2e/profiles.spec.ts` › "a second child gets their own cards and the first one keeps theirs" (desktop only; skipped on phone by design) |
| **Status**        | ✅ Pass (auto, desktop)                                                                                                                        |

### TC-03 An empty browser does not wipe progress stored in the database

|                   |                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Type**          | Edge · **Priority** High                                                                                           |
| **Preconditions** | Profile with coins and cards saved on the server                                                                   |
| **Steps**         | 1. Clear Local Storage and IndexedDB. 2. Open the app and pick the same profile.                                   |
| **Expected**      | Coins and cards come back from the server; the empty browser state does not overwrite them.                        |
| **Automated by**  | `tests/e2e/profiles.spec.ts` › "an empty browser does not wipe the progress stored in the database" (desktop only) |
| **Status**        | ✅ Pass (auto, desktop)                                                                                            |

## TS-02 Flashcards

### TC-04 Add a card with dictionary suggestions

|                   |                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| **Type**          | Positive · **Priority** High                                                                     |
| **Preconditions** | Profile open                                                                                     |
| **Steps**         | 1. Click "Dodaj fiszkę". 2. Type `ciasto` in "Po polsku". 3. Click "Dodaj fiszkę" in the form.   |
| **Expected**      | "Po angielsku" fills in `cake`, the category `Jedzenie`; after saving, `cake` is in the library. |
| **Automated by**  | `tests/e2e/flashcards.spec.ts` › "adds a card and lands in the library"                          |
| **Status**        | ✅ Pass (auto)                                                                                   |

### TC-05 Save an own translation instead of the suggestion

|                  |                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| **Type**         | Positive · **Priority** Medium                                                                             |
| **Steps**        | 1. "Dodaj fiszkę". 2. Type `pisak` (suggestion `felt-tip pen`). 3. Replace English with `marker`. 4. Save. |
| **Expected**     | The library shows `marker`.                                                                                |
| **Automated by** | `tests/e2e/flashcards.spec.ts` › "lets the child save their own translation instead of the suggestion"     |
| **Status**       | ✅ Pass (auto)                                                                                             |

### TC-06 A duplicate word is blocked

|                   |                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| **Type**          | Negative · **Priority** High                                                                                 |
| **Preconditions** | The starter deck contains `pies`                                                                             |
| **Steps**         | 1. "Dodaj fiszkę". 2. Type `pies`.                                                                           |
| **Expected**      | Alert "Ta fiszka już jest w bazie: pies — dog"; the save button reads "Fiszka już istnieje" and is disabled. |
| **Automated by**  | `tests/e2e/flashcards.spec.ts` › "blocks adding a card that already exists"                                  |
| **Status**        | ✅ Pass (auto)                                                                                               |

### TC-07 A card is deleted only after confirmation

|                  |                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Type**         | Negative · **Priority** High                                                                                     |
| **Steps**        | 1. "Moje słówka". 2. Click the bin on `pies`. 3. Click "Zostaw". 4. Click the bin again. 5. Click "Usuń fiszkę". |
| **Expected**     | After step 3 the dialog closes and the card stays; after step 5 the card is gone.                                |
| **Automated by** | `tests/e2e/flashcards.spec.ts` › "a card is not deleted until the question is answered"                          |
| **Status**       | ✅ Pass (auto)                                                                                                   |

### TC-08 Editing a card keeps its review progress

|                   |                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** Medium                                                                 |
| **Preconditions** | Card `pisak` / `felt-tip pen` at review level 3                                                |
| **Steps**         | 1. "Moje słówka" › edit `pisak`. 2. Change English to `marker`. 3. "Zapisz zmiany".            |
| **Expected**      | The library shows `marker`; the stored card still has level 3.                                 |
| **Automated by**  | `tests/e2e/flashcards.spec.ts` › "edits an existing card without losing the learning progress" |
| **Status**        | ✅ Pass (auto)                                                                                 |

### TC-09 A blank or over-long Polish word is refused

|                  |                                                                                                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Negative / Edge · **Priority** High                                                                                                                                                                                    |
| **Steps**        | 1. "Dodaj fiszkę". 2. Polish: three spaces; English: `blank`. 3. Save. 4. Repeat with a 70-character Polish word. 5. Add `ryba`. 6. Check `GET /api/profiles/{id}/cards`.                                              |
| **Expected**     | The form refuses both words (server limit: 1–60 characters); later cards keep syncing.                                                                                                                                 |
| **Automated by** | Manual                                                                                                                                                                                                                 |
| **Status**       | ❌ **Fail (manual)** — both cards are saved in the browser, the sync answers 400 and `ryba` never reaches the server. [BUG-02](../../BUG-REPORTS.md#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) |

## TS-03 Review and games

### TC-10 Spelling game: the word is shown after the third wrong attempt

|                  |                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Negative · **Priority** High                                                                                                                            |
| **Steps**        | 1. "Gry" › "Napisz słówko". 2. Type `zle1`, Enter. 3. `zle2`, Enter. 4. `zle3`, Enter.                                                                  |
| **Expected**     | After attempts 1–2: "Jeszcze nie", no answer shown. After attempt 3: "Poprawnie jest: „dog"" (or the asked word), read aloud, no point (counter `1/6`). |
| **Automated by** | `tests/e2e/games.spec.ts` › "three wrong spellings and the game shows the word"                                                                         |
| **Status**       | ✅ Pass (auto)                                                                                                                                          |

### TC-11 Matching pairs: a wrong pair is rejected and costs a point

|                   |                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| **Type**          | Negative · **Priority** Medium                                                                  |
| **Preconditions** | Cards `lalka`/`doll`, `schody`/`stairs`, `mydło`/`soap`                                         |
| **Steps**         | 1. "Gry" › "Dopasuj pary". 2. Click `lalka`, then `stairs`. 3. Match all three pairs correctly. |
| **Expected**      | The wrong pair flashes red, counter stays `0/3`; final result "Wynik: 2/3".                     |
| **Automated by**  | `tests/e2e/games.spec.ts` › "the matching game pairs Polish words with English ones"            |
| **Status**        | ✅ Pass (auto)                                                                                  |

### TC-12 Every finished game ends with the reward chest

|                  |                                                                              |
| ---------------- | ---------------------------------------------------------------------------- |
| **Type**         | Positive · **Priority** Medium                                               |
| **Steps**        | 1. "Gry" › "Co widzisz?". 2. Answer every round (retrying wrong options).    |
| **Expected**     | The reward chest appears with its image.                                     |
| **Automated by** | `tests/e2e/games.spec.ts` › "finishing a game always shows the reward chest" |
| **Status**       | ✅ Pass (auto)                                                               |

### TC-13 A study set narrows review and games

|                  |                                                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Positive · **Priority** Medium                                                                                                                                                                                 |
| **Steps**        | 1. Add `kuchnia` with study set `Sprawdzian – dom`. 2. "Powtórka" › "Zakres materiału" = `Sprawdzian – dom`. 3. Open "Gry" › "Napisz słówko".                                                                  |
| **Expected**     | Review shows "1 fiszka" and `kuchnia`; games keep the set; the game counter is `1/1`.                                                                                                                          |
| **Automated by** | `tests/e2e/flashcards.spec.ts` › "a study set narrows the material in review and games"                                                                                                                        |
| **Status**       | ⚠️ Pass (auto) — **flaky** on 2026-12-02 on desktop: failed once, passed on retry. Cause is in the test, not the app: [BUG-12](../../BUG-REPORTS.md#bug-12-test-defect-a-random-profile-name-can-break-a-test) |

## TS-04 Cat room and phone layout

### TC-14 Blending a shake costs two coins

|                   |                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** Medium                                                                 |
| **Preconditions** | 30 coins, mixer owned                                                                          |
| **Steps**         | 1. "Nagrody". 2. Click the mixer. 3. Pick strawberry, watermelon, raspberry. 4. "Miksuj za 2". |
| **Expected**      | The coin purse shows `⭐ 28`.                                                                  |
| **Automated by**  | `tests/e2e/room-care.spec.ts` › "blending a shake costs two coins"                             |
| **Status**        | ✅ Pass (auto)                                                                                 |

### TC-15 An outfit goes onto the cat and back

|                   |                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** Low                                                            |
| **Preconditions** | Crown owned, not worn                                                                  |
| **Steps**         | 1. "Nagrody" › "Szafa". 2. Click the crown. 3. Click it again.                         |
| **Expected**      | The crown appears on the cat, then disappears.                                         |
| **Automated by**  | `tests/e2e/room-care.spec.ts` › "an outfit goes from the closet onto the cat and back" |
| **Status**        | ✅ Pass (auto)                                                                         |

### TC-16 The "Nagrody" page fits a phone screen

|                   |                                                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**          | Edge · **Priority** High                                                                                                                                                      |
| **Preconditions** | Phone viewport 390 × 844; profile with rewards                                                                                                                                |
| **Steps**         | 1. Tap "Nagrody". 2. Scroll to "Album osiągnięć". 3. Look at the bottom menu.                                                                                                 |
| **Expected**      | Page width = screen width; all 7 menu items visible.                                                                                                                          |
| **Automated by**  | Manual (the visual test `tests/visual/room-layout.spec.ts` › "the mobile room fits the cupboard" covers only the room)                                                        |
| **Status**        | ❌ **Fail (manual)** — page is 525 px wide; "Ustawienia" and "Odśwież" off screen. [BUG-01](../../BUG-REPORTS.md#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen) |

## TS-05 Autumn trail

### TC-17 A stop hands over its pack, runs a test and pays the prize

|                  |                                                                                                                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Positive (state transitions) · **Priority** High                                                                                                                                                                |
| **Steps**        | 1. Home › "Jesienna trasa czeka". 2. Start stop 1. 3. Write the test, including one wrong answer. 4. Finish the test.                                                                                           |
| **Expected**     | Only stop 1 is open; 10 cards in set `Jesień 1`; a miss leaves the counter at "0 z 10" and moves to another word; ten right answers pass the stop, open stop 2 and put the prize (leaf wreath) in the wardrobe. |
| **Automated by** | `tests/e2e/trail.spec.ts` › "a stop hands over its pack, takes the test and pays the prize"                                                                                                                     |
| **Status**       | ✅ Pass (auto)                                                                                                                                                                                                  |

### TC-18 A damaged friend code is refused

|                  |                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Negative · **Priority** Medium                                                                                                                                                  |
| **Steps**        | 1. Open the trail. 2. Copy "my code" and change its first character. 3. Paste it and click "show friend".                                                                       |
| **Expected**     | Toast says the code is damaged ("uszkodzony"); no friend appears on the trail.                                                                                                  |
| **Automated by** | `tests/e2e/trail.spec.ts` › "a code with a character knocked out of it is refused"; unit `tests/unit/friend-code.test.ts` › "refuses a code with a character knocked out of it" |
| **Status**       | ✅ Pass (auto)                                                                                                                                                                  |

## TS-06 Backup and recovery

### TC-19 A backup file contains cards, coins and rewards

|                   |                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| **Type**          | Positive · **Priority** High                                                                            |
| **Preconditions** | 321 coins, 7 lessons, crown owned                                                                       |
| **Steps**         | 1. "Ustawienia". 2. "Zapisz kopię". 3. Open the downloaded file.                                        |
| **Expected**      | File `lingocat-kopia-YYYY-MM-DD.json` with `app: lingocat`, cards, `coins: 321`, `lessons: 7`, `crown`. |
| **Automated by**  | `tests/e2e/backup.spec.ts` › "a backup writes cards, coins and rewards to a file"                       |
| **Status**        | ✅ Pass (auto)                                                                                          |

### TC-20 A crash shows the rescue screen, not a blank page

|                  |                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Negative (error guessing) · **Priority** Medium                                                                                 |
| **Steps**        | 1. Force a render error (test flag `lingocat-crash-test`). 2. Reload. 3. Click "Odśwież i wróć do gry" after clearing the flag. |
| **Expected**     | Alert "Mruczek się potknął", note that cards and rewards are safe; the app comes back.                                          |
| **Automated by** | `tests/e2e/backup.spec.ts` › "a crash shows the rescue screen instead of a blank page"                                          |
| **Status**       | ✅ Pass (auto)                                                                                                                  |

## TS-07 REST API (API tests, no browser)

### TC-21 Card create, update, delete

|                  |                                                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | API · Positive · **Priority** High                                                                                                                        |
| **Steps**        | 1. `POST /api/profiles/{id}/cards` `{"polish":"lalka","english":"doll"}`. 2. `PUT` it with `level: 3`. 3. `DELETE` it. 4. `GET` it. 5. `DELETE` it again. |
| **Expected**     | `201` with `level: 0` → `200` with `level: 3` → `204` → `404` → `404`.                                                                                    |
| **Automated by** | `tests/api/cards.spec.ts` › "adds, updates and deletes a card"; `tests/api/validation.spec.ts` › "deleting the same card twice answers 204 and then 404"  |
| **Status**       | ✅ Pass (auto)                                                                                                                                            |

### TC-22 Boundary values are enforced

|                  |                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | API · Edge · **Priority** High                                                                                                                                                                                                                                                                                                                                                                                               |
| **Steps**        | Send: profile name of 30 and 31 characters; Polish word of 60, 61 and 0 characters; `level` 0, 5, -1, 2.5; `fed` 100 and 100.5; `coins` `"dużo"`; dictionary `limit` 0, 1, 50, 51.                                                                                                                                                                                                                                           |
| **Expected**     | On-limit values → `2xx`; off-limit and wrong types → `400 FST_ERR_VALIDATION` naming the field.                                                                                                                                                                                                                                                                                                                              |
| **Automated by** | `tests/api/validation.spec.ts` › "a name of exactly 30 characters is accepted", "the review level accepts 0 and 5 and refuses -1 and 2.5", "a Polish word of 60 characters is accepted and one of 61 is refused", "progress accepts the edges of each range and refuses wrong types", "the dictionary limit accepts 1 and 50 and refuses 0 and 51"; `tests/api/profiles.spec.ts` › "rejects a duplicate name and empty data" |
| **Status**       | ✅ Pass (auto)                                                                                                                                                                                                                                                                                                                                                                                                               |

### TC-23 One profile cannot touch another profile's data

|                  |                                                                                                                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | API · Negative · **Priority** High                                                                                                                                                                                                |
| **Steps**        | 1. Profile A adds card `kot`. 2. Using profile B's id, `GET`, `PUT` and `DELETE` that card. 3. Restore A's backup into B.                                                                                                         |
| **Expected**     | Every call from B answers `404`; A's card is unchanged.                                                                                                                                                                           |
| **Automated by** | `tests/api/validation.spec.ts` › "one profile cannot read, change or delete another profile's card", "a backup cannot be restored into another child's profile"; `tests/api/cards.spec.ts` › "data from two profiles never mixes" |
| **Status**       | ✅ Pass (auto)                                                                                                                                                                                                                    |

### TC-24 The OpenAPI contract matches the server

|                  |                                                                                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | API · Contract · **Priority** Medium                                                                                                                                                          |
| **Steps**        | 1. `GET /docs/json`. 2. Compare its operations with `docs/openapi.json`. 3. Create a profile and a card; check the bodies against the 201 schemas; check a 404 body against the error schema. |
| **Expected**     | Same 19 operations; required fields present with the declared types.                                                                                                                          |
| **Automated by** | `tests/api/validation.spec.ts` › "response contract" (3 tests); CI job "Build and API contract" (`git diff --exit-code docs/openapi.json`)                                                    |
| **Status**       | ✅ Pass (auto). CI job not run here (no git history / no push).                                                                                                                               |

### TC-25 A sync with duplicate card ids is refused cleanly

|                  |                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | API · Negative (error guessing) · **Priority** Medium                                                                                                                                       |
| **Steps**        | `PUT /api/profiles/{id}/state` with two cards both `"id": "same"`.                                                                                                                          |
| **Expected**     | `4xx` with a readable message; stored cards untouched.                                                                                                                                      |
| **Automated by** | `tests/api/validation.spec.ts` › "a state with two cards under one id is refused with 4xx, not a server error" (`test.fail`); "a state rejected half way leaves the earlier cards in place" |
| **Status**       | ❌ **Fail** — answers `500` with the SQLite message ([BUG-05](../../BUG-REPORTS.md#bug-05-duplicate-card-ids-in-put-state-answer-500)). Data stays intact: Pass.                            |

### TC-26 Duplicate checks hold for every way in

|                  |                                                                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Type**         | API · Negative · **Priority** Medium                                                                                                                                                                                                                                                                                     |
| **Steps**        | 1. `POST` `Schody` then `schody`. 2. `POST` `Żaba` then `żaba`. 3. Rename card `kot` to `pies` with `PUT` when `pies` exists. 4. `POST /api/profiles` with `{"name":"   "}`.                                                                                                                                             |
| **Expected**     | `409`, `409`, `409`, `400`.                                                                                                                                                                                                                                                                                              |
| **Automated by** | `tests/api/cards.spec.ts` › "refuses to add the same word twice"; `tests/api/validation.spec.ts` › "the duplicate check also ignores the case of Polish letters", "changing a card into a word the profile already has is refused", "a name made only of spaces is refused" (last three `test.fail`)                     |
| **Status**       | ❌ Step 1 Pass. Steps 2–4 **Fail**: [BUG-06](../../BUG-REPORTS.md#bug-06-the-duplicate-check-ignores-case-only-for-latin-letters), [BUG-04](../../BUG-REPORTS.md#bug-04-editing-a-card-through-the-api-can-create-a-duplicate), [BUG-03](../../BUG-REPORTS.md#bug-03-the-api-accepts-a-profile-name-made-only-of-spaces) |

## TS-08 Accessibility

### TC-27 Main screens have no axe-detectable WCAG 2.1 A/AA violations

|                  |                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Accessibility · **Priority** Medium                                                                                                                                           |
| **Steps**        | Open home, "Moje słówka", "Powtórka", "Gry", "Nagrody", the trail, "Ustawienia", the "Dodaj fiszkę" form; run axe with WCAG 2.1 A/AA tags (colour contrast checked in TC-28). |
| **Expected**     | No violations.                                                                                                                                                                |
| **Automated by** | `tests/e2e/a11y.spec.ts` (8 tests)                                                                                                                                            |
| **Status**       | ✅ Pass (auto), with two known rules excluded on two screens — see TC-28                                                                                                      |

### TC-28 Known accessibility problems

|                  |                                                                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Type**         | Accessibility · Negative · **Priority** Medium                                                                                                                                                         |
| **Steps**        | Run axe rules `color-contrast` on home, `select-name` on "Ustawienia", `button-name` on the "Dodaj fiszkę" form.                                                                                       |
| **Expected**     | No violations.                                                                                                                                                                                         |
| **Automated by** | `tests/e2e/a11y.spec.ts` › "known problems" (3 tests, `test.fail`)                                                                                                                                     |
| **Status**       | ❌ **Fail** — [BUG-07](../../BUG-REPORTS.md#bug-07-secondary-text-fails-wcag-aa-colour-contrast) contrast, [BUG-08](../../BUG-REPORTS.md#bug-08-two-controls-have-no-accessible-name) unnamed controls |

## TS-09 Performance and security rules

### TC-29 The API stays fast and error-free under light load

|                  |                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Type**         | Performance (smoke) · **Priority** Low                                                                                              |
| **Steps**        | `npm run test:load`: 10 connections, 5 s each on `GET /api/health`, `GET /cards` (50 cards), `GET /api/words?q=s`, `PUT /progress`. |
| **Expected**     | 0 errors, only 2xx, p99 ≤ 500 ms.                                                                                                   |
| **Automated by** | `scripts/load-test.ts`                                                                                                              |
| **Status**       | ✅ Pass — worst p99 276 ms (`GET /cards`); figures in [TEST-REPORT.md](TEST-REPORT.md#load-test)                                    |

### TC-30 Another account cannot read a profile in Firestore

|                  |                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| **Type**         | Security rules · Negative · **Priority** High                                                         |
| **Steps**        | In the emulator, as user B, read user A's profile, cards and snapshots.                               |
| **Expected**     | Every read is denied.                                                                                 |
| **Automated by** | `tests/rules/firestore-rules.test.ts` › "refuses another child the profile" (and 6 more)              |
| **Status**       | ⏸️ **Not run** — needs the Firebase emulator, which needs Java; Java is not installed on this machine |
