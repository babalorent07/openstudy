---
name: test-driven-development
description: Drives development with tests using the red-green-refactor loop in OpenStudy via jsc unit tests, Python parity/jargon checks, and local HTTP verification.
---

# Test-Driven Development for OpenStudy

## Overview

Write a failing test before writing the code that makes it pass. For bug fixes, reproduce the bug with a test before attempting a fix. Tests are proof — "seems right" is not done.

## OpenStudy Test Stack (Zero Node / Zero npm)

OpenStudy runs with zero build step on a machine without `node` or `npm`. Use the repository's native validation commands for every RED, GREEN, and VERIFY step:

- **Pure-logic & security unit suite (`jsc`)**:
  `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js`
- **Syntax, EN/SV i18n parity, HTML ID consistency, and zero-jargon check (`python3`)**:
  `python3 tests/check-parity.py`
- **Local browser runtime server**:
  `python3 -m http.server 8000`

All pure-logic tests in `tests/run-tests.js` use OpenStudy's **ES5-in-IIFE** style (`var` and `function`) and shim `window`/`document`/`navigator` cleanly for JavaScriptCore.

## The TDD Cycle (RED -> GREEN -> REFACTOR)

### Step 1: RED — Write a Failing Test First
Write the test in `tests/run-tests.js` before editing `js/*.js`. Run `jsc tests/run-tests.js` and confirm it fails for the expected reason.

```js
test('Storage rejects insecure http:// URLs for remote hosts', function () {
  assertEqual(app.Storage.isValidAIUrl('https://api.example.com/v1'), true);
  assertEqual(app.Storage.isValidAIUrl('http://api.example.com/v1'), false);
  assertEqual(app.Storage.isValidAIUrl('http://localhost:11434/v1'), true);
});
```

### Step 2: GREEN — Implement Minimal Root-Cause Fix
Write the minimal root-cause implementation in `js/*.js` using ES5-in-IIFE conventions (`window.StudyApp`, `var`/`function`). Run `jsc tests/run-tests.js` and confirm it passes.

### Step 3: REFACTOR & Full Gate
Clean up duplication while keeping all assertions green. Run both gates after edits:
```sh
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js && python3 tests/check-parity.py
```

## The Prove-It Pattern (Bug Fixes)
1. Reproduce the bug with a failing assertion in `tests/run-tests.js` (e.g. invalid `correctIndex`, duplicate IDs, tag-breakout injection, insecure URL, or non-blocking batch grading).
2. Confirm the test fails before changing production code.
3. Implement the root-cause fix.
4. Confirm `tests/run-tests.js` and `tests/check-parity.py` pass with zero failures.

## Good Test Principles
- **State over internals**: assert on returned values, normalized structures, and persisted state rather than internal helper calls.
- **DAMP over DRY**: keep each `test(...)` self-contained so failures pinpoint the exact broken invariant.
- **Real implementations first**: load real `js/*.js` modules into `jsc` and shim only browser I/O boundaries (`localStorage`, `sessionStorage`, `fetch`).
- **One behavior per assertion group**: give every `test(...)` a descriptive name specifying the contract under test.
