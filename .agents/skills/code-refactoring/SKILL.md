---
name: code-refactoring
description: Techniques for safely refactoring OpenStudy vanilla JS modules, extracting pure testable logic for jsc, and synchronizing state without breaking IIFE contracts.
---

# Refactoring Principles for OpenStudy

Use this skill when decomposing large renderers, deduplicating logic, or extracting testable helpers across `js/*.js`.

## 1. Preserve `window.StudyApp` Contracts
- Keep public module exports (`app.Storage`, `app.I18n`, `app.Prompts`, `app.AIClient`, `app.Grader`, `app.Motion`, `app.UI`) backward-compatible unless all call sites and tests are updated in the same slice.
- Never introduce ES module `import`/`export` syntax without a build step; `index.html` loads `<script defer>` files in dependency order.

## 2. Separate Pure Logic from DOM Rendering
- Keep scoring, validation, spaced repetition scheduling, text formatting parsers, and statistics aggregation in pure functions outside `js/ui.js` so they can be unit-tested directly in `jsc`.
- Break large view renderers in `js/ui.js` into focused component builders (e.g., hero card, study set picker, flashcard stage, score ring, SVG trend chart) using `DocumentFragment`.

## 3. Atomic State & Single Source of Truth
- Update model state and persist to `localStorage` atomically before re-rendering.
- Avoid duplicating derived state (such as answered counts or weak topics) across multiple places; compute from canonical state or update targeted DOM nodes in sync.
