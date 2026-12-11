---
name: code-review
description: Adversarial, high-rigor code review process checking for security regressions, edge cases, contracts, and ES5-in-IIFE architecture integrity before committing.
---

# Code Review & Pre-Commit Audit

Use this skill before finalizing non-trivial changes, opening pull requests, or committing modifications to the codebase.

## Review Dimensions

### 1. Correctness & Invariants
- Does the change solve the problem at the root cause, or is it a surface patch?
- Are edge cases handled (empty states, null/undefined inputs, invalid indices, duplicate IDs, network failures, timeouts)?
- Are state transitions atomic and synchronized between model and UI (including in-place progress counters and dots)?

### 2. Security & Zero-Trust Safety
- Are there any XSS vectors? Verify strict use of `document.createElement` / `.textContent` without `innerHTML`.
- Are sensitive keys or user data leaking into URLs, logs, or unapproved endpoints? Verify HTTPS enforcement outside localhost (`localhost`, `127.0.0.1`, `[::1]`) and XML tag-breakout neutralization (`sanitizePromptTagInput`).
- Are user inputs and AI responses defensively validated (`correctIndex`, unique IDs, `sourceExcerpt` matching)?

### 3. Architecture & Style Adherence
- Does `js/*.js` conform to OpenStudy's vanilla **ES5-in-IIFE** pattern (`window.StudyApp`, `var`/`function`, zero `const`/`let`/`class`/arrow functions/build step/external dependencies)?
- Are visible strings localized through `app.I18n.t(...)` in both `en` and `sv` with identical placeholders?
- Are forbidden technical jargon terms (`API key`, `endpoint`, `CORS`, `token`, `payload`, `OAuth`, `PKCE`) absent from visible UI copy?

### 4. Performance & Accessibility
- Are high-frequency `localStorage` writes (`notesDraft`, short-answer session saves) debounced and flushed cleanly on page hide / navigation?
- Do modals (AI connect, plan exam, profile, notes reference) close on `Escape` and backdrop clicks with guaranteed focus restoration?
- Are layout thrashing and redundant full-DOM rebuilds avoided on hot paths?

### 5. Review Gate
1. Inspect `git --no-pager diff` to verify only intentional, scoped changes are touched.
2. Check for leftover debugging code (`console.log`, dead code).
3. Run `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js` and `python3 tests/check-parity.py`.
