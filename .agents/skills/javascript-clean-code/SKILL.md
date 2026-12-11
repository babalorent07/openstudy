---
name: javascript-clean-code
description: OpenStudy vanilla ES5-in-IIFE JavaScript patterns using window.StudyApp (var/function), zero build step, safe DOM construction, and Chromebook-fast execution.
---

# OpenStudy JavaScript Clean Code Patterns

Use this skill whenever writing or modifying JavaScript in `js/*.js`.

## 1. Module Architecture & ES5-in-IIFE Constraints
- Pure vanilla **ES5-in-IIFE** JavaScript (`var` and `function`, plus native `async function` / `Promise` where async network or file I/O is required). Zero frameworks, zero bundlers, zero npm runtime dependencies, and zero ES modules (`import`/`export`), `class`, `const`/`let`, or arrow functions in `js/*.js`.
- Every module attaches cleanly to `window.StudyApp`:
  ```js
  (function (app) {
    'use strict';
    var INTERNAL_CONSTANT = 1;
    function helper() {}
    app.ModuleName = {
      helper: helper
    };
  })(window.StudyApp = window.StudyApp || {});
  ```
- Keep modules pure and testable in `jsc` (JavaScriptCore) where DOM globals (`window`, `document`, `localStorage`) may be absent or shimmed. Guard browser globals cleanly when exporting pure logic (`storage.js`, `prompts.js`, `grader.js`, `ai-client.js`, `ingest.js`).

## 2. State, Asynchrony & Zero-Latency Persistence
- Use single-responsibility `function` declarations and `var` bindings scoped inside each IIFE without polluting global scope.
- Cancel superseded network requests with `AbortController` and bounded timeouts; clean up timers and listeners on view changes.
- Throw `StudyAIError` with localized, jargon-free `userMessage` strings; never expose raw stack traces or technical HTTP/OAuth jargon in UI.
- Debounce high-frequency `localStorage` persistence (`notesDraft` and active `session` text inputs at `250–350ms`) and flush pending writes on navigation, submit, `visibilitychange`, and `pagehide` so typing/pasting large notes causes zero keystroke lag on Chromebooks.

## 3. Safe DOM Construction
- Build all dynamic UI in `js/ui.js` with `document.createElement`, `document.createElementNS`, `.textContent`, and `replaceChildren`.
- NEVER use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function`.
- Render math exponents, chemical subscripts, and inline code via safe DOM nodes (`<sup>`, `<sub>`, `<code>` in `app.Ingest.renderFormattedText`), never HTML string injection.
