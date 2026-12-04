# Changelog

All notable changes to this project are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project has no release tags and
`package.json` has stayed at 0.1.0, so older entries are grouped by date. Earlier history comes from
the private development repository.

## [0.1.0] - 2026-12-04

### Added

- German mode: a quiz, sentence building and spoken words, with a white cat to win as the prize.
- Squishy toys for the cat.
- Test documentation: test plan, 30 test cases in 9 scenarios, test summary report, an exploratory
  session and 12 bug reports.
- New API validation tests; the API suite now has 42 tests covering all 19 REST operations.
- Accessibility tests with axe-core (WCAG 2.1 A/AA) on 8 screens, desktop and phone.
- Load smoke test with autocannon on 4 API endpoints (`npm run test:load`).

### Changed

- The dependency audit in CI now reports findings without failing the build.

### Fixed

- The striped cat stays selected after a reload.

## 2026-09-12

### Added

- Logout in the web build, so another child can use the same device.
- Progress is reloaded from the cloud on refresh, and the app says when a new version is out.

## 2026-09-08

### Added

- Autumn update: an autumn trail with eight stops and ten words each, autumn clothes won on the
  trail, seasonal decorations, wallpapers, floors and rugs, and a fitting room for the tablet.
- Firestore security rules tests and cloud build tests on the Firebase emulators.

### Fixed

- A study set chosen by the child is kept when starting a game; several spelling-test and trail
  fixes.

## 2026-08-27

### Added

- Cloud build with Firebase: sign-in or guest mode, Firestore storage behind the same backend
  interface, and hosting of the web build.
- Card editing, a matching game, a milkshake mini-game, room decorations and 109 more words.

### Changed

- Code, tests and documentation moved to English names.

## 2026-08-15

### Added

- First version: flashcards with spaced repetition, word games, a Polish-English dictionary and the
  cat's reward room; installable and usable offline.
- Local Fastify API with SQLite storage, per-child profiles and automatic backups.
- Unit tests (Vitest), API tests, end-to-end and visual tests (Playwright), and a CI pipeline,
  moved to GitHub Actions on 2026-08-17.
