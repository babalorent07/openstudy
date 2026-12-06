# AGENTS.md — OpenStudy Project Rules

This file is the source of truth for **OpenStudy** (open-source Provplugg.se alternative), a lightweight, zero-backend study and practice test web app built for school Chromebooks and low-spec laptops.

## 1. Environment & Deployment
- **Hosting:** Static GitHub Pages site (`https://babalorent07.github.io/openstudy/`), repo `https://github.com/babalorent07/openstudy.git` (`main` branch).
- **Local runtime constraint:** `node` and `npm` are not installed on this machine. Test locally with `python3 -m http.server 8000` and validate JS syntax/logic with `jsc` (`/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`) and `python3`.
- **GitHub Pages workflow:** Every change must run directly from the repo root `index.html` with no build step. At the end of any response involving file changes, include plain terminal commands to test locally and push live:
  ```sh
  git add .
  git commit -m "<clear message>"
  git push origin main
  ```

## 2. Architecture & Code Rules
- **Stack:** Pure vanilla HTML5, CSS3, and ES2020+ JavaScript. Zero frameworks, zero build step, zero npm runtime dependencies.
- **Namespace:** Attach modules under `window.StudyApp` using IIFEs (`storage.js`, `i18n.js`, `prompts.js`, `ai-client.js`, `grader.js`, `motion.js`, `ui.js`, `app.js`).
- **Privacy / BYOK:** Keep AI keys, notes, sessions, history, and preferences strictly in browser `localStorage` (`openstudy_ai_config_v1`, `openstudy_session_v1`, `openstudy_history_v1`, `openstudy_meta_v1`). Never transmit keys or notes to any backend other than the student's chosen AI service.
- **XSS safety:** Build DOM nodes in `js/ui.js` with `document.createElement` / `document.createElementNS` and `.textContent` — never inject untrusted HTML via `innerHTML`.
- **Core study rules:** Strict grounding in `<study_notes>` with verifiable `sourceExcerpt` quotes, automatic note-language matching in AI prompts, local multiple-choice scoring, partial-credit short-answer grading, and weak-topic (`< 70%`) re-drills.

## 3. Design System & Motion Standards
- **Layout:** Collapsible left sidebar + rounded card-based dashboard (`Home`, `Create Test`, `History`, `Statistics`, plus `Study` and `Results` flows).
- **Mandatory Light-Mode Palette Constants (`styles/tokens.css`):**
  - Primary Deep Forest: `#2E5144` (buttons, active indicators, primary quick-action card)
  - Background Surface: `#F9FAFB`
  - Card Background: `#FFFFFF`
  - Border / Subtle Separator: `#E5E7EB`
- **Interactive Tactility:** Clickables gently elevate on hover (`translateY(-1.5px / -2px)`) with a soft shadow and compress slightly on press (`scale(0.985)`).
- **Motion Architecture (`js/motion.js`):** Follow the LottieFiles `motion-design` skill (**Corporate** archetype: `200–400ms`, `cubic-bezier(0.2, 0, 0, 1)`, `0–3%` overshoot; spring physics calibrated to `stiffness: 300, damping: 20`; Three Pillars + Three motion layers; 1/3 distance/simultaneous element rule; `< 500ms` total stagger; `prefers-reduced-motion` respected). Document complex animations with brief comments stating Emotional Intent and Easing Family.

## 4. Plain Language & Localization (`js/i18n.js`)
- **Zero Tech Jargon:** NEVER use `API key`, `endpoint`, `CORS`, `token`, `payload`, `OAuth`, or `PKCE` in visible UI text. Use plain language (`secret study key`, `AI service`, `web address`, `Sign in with OpenRouter`).
- **Full Bilingual Parity:** All visible UI copy, labels, errors, and screen-reader announcements must go through `app.I18n.t(...)` or `data-i18n*` attributes and exist in **both** `en` and `sv` inside `js/i18n.js`. Auto-detect via `navigator.languages` / `navigator.language` when preference is `'auto'`.
- **Root-Cause Fixes:** Before fixing any bug, identify and address the underlying root cause (state sync, CSS selector mismatch, defensive validation) rather than patching symptoms.
