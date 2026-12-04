# Exploratory testing session

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

| Item      | Value                                                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date      | 2026-12-02                                                                                                                                                 |
| Tester    | Portfolio author                                                                                                                                           |
| Build     | LingoCat 0.1.0, local build, `node server/index.ts` on port 5431 with a throwaway SQLite file                                                              |
| Browser   | Chromium (Playwright 1.62), driven by short Playwright scripts; screenshots and DOM measurements taken at each step                                        |
| Viewports | Desktop 1280 × 800; tablet 768 × 1024; phone 390 × 844 (touch + mobile emulation), plus 360, 430 and 600 px wide                                           |
| Test data | Profile "Ola" with 24 cards from six dictionary categories (some due for review), 248 coins, 23 owned items, wallpaper, floor and rug set, trail at stop 3 |
| Time box  | 45 minutes planned, about 40 minutes used                                                                                                                  |

## Charter

> [!NOTE]
> Explore **layout on phone screens** and **input boundaries of the card form and the API** to discover problems a child (or a
> direct API client) could hit that the scripted tests do not look for.

## Areas and heuristics

- **Responsive layout** — every main tab at 390 px, then the worst page at 360 / 430 / 600 / 768 px. Measured
  `document.documentElement.scrollWidth` and listed elements whose box crosses the screen edge.
- **Overlap** — fixed elements (bottom menu, cat mascot, count badge) against content under them.
- **Boundaries (BVA)** — card text of 0, 60, 61, 70 characters; spaces only; review level -1, 0, 5, 2.5; meters 100 / 100.5;
  dictionary `limit` 0, 1, 50, 51; profile name 30 / 31 characters.
- **Consistency (FEW HICCUPPS: "comparable products / claims")** — rules that hold for `POST` checked again for `PUT` and the
  whole-state sync; ASCII vs. Polish letters in the duplicate check.
- **Follow the data** — after each UI action, compared IndexedDB with `GET /api/profiles/{id}/cards` on the server.
- **Interrupt / error guessing** — malformed JSON, wrong types, duplicate ids in one request, unknown ids, cross-profile ids.
- **Keyboard** — Escape on the delete confirmation dialog.

## Session notes

1. Phone home (390 px): page fits (390 px). The bottom menu holds 7 items: "Moje słówka" wraps to two lines; the red "11" badge
   overlaps the "Powtórka" book icon by about 7 px. The cat mascot (82 px, bottom right) covers the right edge of the
   "dobrze opanowane" stat card.
2. Phone "Nagrody": `scrollWidth` 525 px. Overflowing elements: the achievement cards `article.unlocked` (right edge 525 px)
   and, because the menu stretches to the page width, the menu itself; "Ustawienia" (x 386–453) and "Odśwież" (x 461–515) are off screen.
   At the top of the page the menu is below the visible area altogether. Same 525 px at 360 and 430 px; 600 px and wider are fine.
3. Phone cat room: the lamp is inside the room (x 330–364 inside 18–372), so the earlier note that it sticks out was **not confirmed**.
   The "Szafa" panel shows "Tapety" and "Podłogi", but the "Dywaniki" row lies below the panel edge, and the swatches' left border
   is cut by the panel edge.
4. Phone spelling game: typed `xyz` + Enter. The "SPRÓBUJ JESZCZE RAZ" box is at y 744–852 on an 844 px screen, under the fixed menu;
   only its top edge shows. The mascot covers the end of the "Sprawdź" button.
5. Desktop card form: three spaces in "Po polsku" + `blank` in English → the save button is enabled and the card is saved with an
   empty Polish word; it shows in "Moje słówka" with the default picture. A `PUT /state` follows and gets `400`
   (`cards/0/polish must NOT have fewer than 1 characters`). The sidebar switches to "📴 tryb bez serwera".
6. Same with a 70-character Polish word: saved in IndexedDB, never on the server (`400` on `PUT /state`).
7. Followed up on 5–6: added an ordinary card `ryba` afterwards, waited, reloaded. Server card count stayed at 24, `ryba` not there.
   **Every later change stays in the browser only.**
8. Delete confirmation: Escape does not close the dialog; "Zostaw" does.
9. API probing (curl-style requests from a script):
   - name of 30 characters → 201; spaces only → 201 (the UI trims, the API does not);
   - `{"name": 123}` → 201 with name `"123"` (Fastify coerces types); `{"name": "X", "extra": 1}` → 201, the extra field silently dropped;
   - card renamed by `PUT` to an existing word → 200, two `pies` cards;
   - `Żaba` then `żaba` → both 201; `Schody` / `schody` → 409;
   - two cards with the same id in `PUT /state` → 500 with `UNIQUE constraint failed`; the earlier cards were still there afterwards;
   - cross-profile `GET` / `PUT` / `DELETE` of a card and cross-profile restore → 404 (good);
   - deleting a profile → its cards, progress and backups answer 404 (good).
10. Tablet 768 px and desktop "Nagrody" fit their width.

## Findings

**Bugs** (details in [BUG-REPORTS.md](../../BUG-REPORTS.md)):

- 🟠 Medium · [BUG-01](../../BUG-REPORTS.md#bug-01-on-a-phone-the-nagrody-page-is-wider-than-the-screen) Phone: "Nagrody" page 525 px wide, two menu items off screen
- 🔴 High · [BUG-02](../../BUG-REPORTS.md#bug-02-a-blank-or-too-long-word-stops-all-syncing-to-the-database) Blank / too long word stops all syncing
- [BUG-03](../../BUG-REPORTS.md#bug-03-the-api-accepts-a-profile-name-made-only-of-spaces) – [BUG-06](../../BUG-REPORTS.md#bug-06-the-duplicate-check-ignores-case-only-for-latin-letters) API validation gaps (spaces-only name, duplicate via `PUT`, 500 on duplicate ids, Polish capitals) — Low / Medium
- 🟡 Low · [BUG-09](../../BUG-REPORTS.md#bug-09-phone-bottom-menu-is-cramped-and-the-badge-covers-an-icon) Phone menu cramped, badge over icon
- 🟡 Low · [BUG-10](../../BUG-REPORTS.md#bug-10-phone-spelling-game-feedback-is-hidden-under-the-menu) Phone spelling feedback under the menu
- 🟡 Low · [BUG-11](../../BUG-REPORTS.md#bug-11-phone-the-wardrobe-panel-clips-its-colour-swatches) Phone wardrobe panel clips swatches

**Questions for the product owner**

- Should the API reject unknown fields with `400` instead of dropping them? The schemas say `additionalProperties: false`,
  but the server's default validator removes extra fields silently.
- Should `"123"` be accepted when a number is sent as a name (type coercion), or should wrong types be refused?
- The dictionary endpoint finds no entry for `pies` or `kot`; the form still suggests `dog` / `cat`, so suggestions also come from
  another source. Is that intended?

**UX observations (not filed as bugs)**

- Escape does not close the delete confirmation dialog.
- "tryb bez serwera" is shown for any failed sync, including a `400` from a running server, so it can point at the wrong cause.

## Follow-ups

- Turned the API findings into automated tests (`tests/api/validation.spec.ts`, four marked `test.fail()`).
- Add an automated layout check: `scrollWidth <= clientWidth` on every tab in the `chromium-mobile` project (would catch BUG-01).
- Add an e2e test for the form's limits once BUG-02 has a decided behaviour.
- Retest BUG-01, BUG-09 – BUG-11 on a real phone; this session used Chromium emulation only.

## Evidence

Screenshots in [evidence/](evidence/): `phone-rewards-achievements-cut.png`, `phone-rewards-overflow.png`, `phone-home-bottom-menu.png`,
`phone-spelling-feedback.png`, `phone-room-lamp-and-wardrobe.png`, `desktop-blank-card.png`, `desktop-long-card-not-synced.png`.
