---
name: web-quality
description: Best practices for web quality, modal & keyboard accessibility, defensive DOM manipulation, and validation gates for OpenStudy.
---

# Web Quality & Accessibility Audit

Use this skill to audit UI components, dialogs, and scripts in OpenStudy.

## 1. Keyboard, Modal & Accessibility Audit
- **Keyboard Reachability**: Verify every interactive control (sidebar nav, theme toggle, question nav dots, answer options, flashcards, modal buttons) is reachable and operable via keyboard (`Tab`, `Enter`/`Space`, study shortcuts `1`–`4`/`A`–`D` and arrows).
- **Modal Dialog Invariants**: All modals (`#ai-connect-dialog`, `#plan-exam-dialog`, `#profile-dialog`, `#notes-ref-dialog`) MUST support:
  - `Escape`-key closure (native `cancel` event plus `Escape` keydown guard),
  - backdrop click closure, and
  - guaranteed focus restoration to the triggering element (or a visible fallback landmark/control if the trigger was detached by a re-render).
- **Live Announcements & Labels**: Screen-reader announcements (`#sr-status` polite, `#sr-alert` assertive) and `aria-label` attributes must be localized via `app.I18n.t(...)`.
- **Contrast & Touch Targets**: Check WCAG contrast in both `light` and `dark` themes and enforce `44x44px` minimum touch targets on mobile/tablet (`<= 860px`).

## 2. Security & Integrity
- **DOM Safety**: Always use `document.createElement`, `document.createElementNS`, `.textContent`, and `replaceChildren`. NEVER use `innerHTML`.
- **URL Hygiene**: Scrub `code`, `state`, `error`, and `error_description` parameters from `window.location` after an OpenRouter sign-in callback.
- **Data Protection**: Keep keys, notes, study sets, and history strictly in `localStorage`, and enforce HTTPS on custom AI service URLs outside localhost.

## 3. Validation
- Validate JS syntax and pure logic via `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js`.
- Check EN/SV translation parity, DOM element ID consistency across `index.html` and `js/*.js`, and zero banned jargon (`API key`, `endpoint`, `CORS`, `token`, `payload`, `OAuth`, `PKCE`) via `python3 tests/check-parity.py`.
