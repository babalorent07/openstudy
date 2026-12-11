---
name: i18n-localization
description: Bilingual English (en) and Swedish (sv) localization standards for OpenStudy, including strict key parity, zero technical jargon, and language-matched AI and speech output.
---

# Localization (i18n) for OpenStudy

Use this skill whenever adding or editing user-facing copy in `index.html` or `js/*.js`.

## 1. Centralize All Copy in `js/i18n.js`
- Every visible label, button, placeholder, badge, error message, dialog title, and screen-reader announcement must come from `app.I18n.t(key, vars)` or `data-i18n*` attributes in `index.html`.
- Never hardcode English or Swedish UI strings in `js/ui.js`, `js/app.js`, `js/grader.js`, or `js/ai-client.js`.
- Maintain 100% key parity between `en` and `sv` in `js/i18n.js`, including identical `{placeholder}` variable names. Verify parity with the automated `jsc`/`python3` test suite.

## 2. Zero Technical Jargon Policy
- NEVER use technical terms in visible UI copy (`en` or `sv`):
  - Forbidden in English: `API key`, `endpoint`, `CORS`, `token`, `payload`, `OAuth`, `PKCE`.
  - Forbidden in Swedish: `API-nyckel`, `endpoint`, `CORS`, `token`, `payload`, `OAuth`, `PKCE`.
- Use student-friendly plain language:
  - `secret study key` / `hemlig studienyckel`
  - `AI service` / `AI-tjänst`
  - `web address` / `webbadress`
  - `Sign in with OpenRouter` / `Logga in med OpenRouter`

## 3. Language Detection & Speech Matching
- When preference is `'auto'`, detect language from `navigator.languages` / `navigator.language` (`sv*` resolves to `'sv'`, otherwise `'en'`).
- Sync `document.documentElement.lang` with the resolved language on initialization and language changes.
- Instruct AI prompts to match the language of `<study_notes>` automatically, and match browser `speechSynthesis` voice locale (`sv-SE` / `en-US`) to the content's `detectedLanguage` (falling back to the active UI locale).
