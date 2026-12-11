---
name: browser-testing
description: Local verification workflow for OpenStudy using jsc unit/syntax tests, python3 parity/jargon checks, and python3 -m http.server 8000 responsive/browser testing.
---

# Browser Testing Strategy for OpenStudy

Use this skill when verifying OpenStudy changes in an environment without Node or npm.

## 1. Automated `jsc` & `python3` Gate
Run after every logic, i18n, or UI change:
- Syntax and pure-logic tests via JavaScriptCore:
  `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js`
- `en`/`sv` key & placeholder parity, HTML ID consistency, and zero-jargon checks via `python3 tests/check-parity.py`.

## 2. Local Static Server & Runtime Checks
Serve directly from repo root with zero build step:
```sh
python3 -m http.server 8000
```
Verify in browser (Safari / Chrome / Firefox) across:
- **Chromebook Desktop (`1366x768`)** and **Mobile (`<= 860px`, `<= 520px`)**.
- **Light & Dark Themes**: instant switch via sidebar segmented control, collapsed cycle button, mobile button, and Profile modal, with zero flash on reload.
- **Zero Console Errors**: check DevTools console for errors, CSP/network warnings, or broken asset URLs.
- **Interactive Flows**:
  - 1-click Demo Test (`en` and `sv`) from Home without connecting an AI service.
  - Study workspace keyboard shortcuts (`1`–`4`/`A`–`D`, Left/Right arrows, submit shortcut) and `Escape` restoring focus from all dialogs.
  - Flashcards flip + SM-2 rating updates + Cram Sheet view + Results filters/print + JSON export/import + offline Service Worker registration.
