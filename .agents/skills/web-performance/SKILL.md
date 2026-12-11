---
name: web-performance
description: "Client-side performance guidelines for OpenStudy on 4GB school Chromebooks without build steps: critical path speed, debounced storage, lazy parsers, batched AI calls, and offline caching."
---

# Web Performance Guidelines for OpenStudy

Target low-spec school Chromebooks (4GB RAM, eMMC storage, slow Wi-Fi) with zero build step.

## 1. Instant Initial Load
- Keep `index.html` lean: inline only the tiny anti-flash theme bootstrap script, load `styles/tokens.css` and `styles/app.css`, and load all `js/*.js` with `defer`.
- Use system-first font stacks (`"Inter", system-ui, -apple-system, ...`) without blocking external font requests.
- Lazy-load heavy optional parsers (such as `.pdf` or `.docx` client-side extractors) only when the user drops or selects a `.pdf` or `.docx` file. Never include heavy parsing libraries on initial page load.

## 2. Zero Keystroke Lag & Responsive Storage
- Debounce `localStorage` draft persistence (`250–350ms`) on note and answer textareas so typing or pasting 15,000+ character notes never blocks the main thread.
- Flush pending debounced drafts on `visibilitychange` / `pagehide` / navigation so no work is lost.
- Cap stored history (`MAX_HISTORY_ITEMS`) and normalize payloads before `JSON.stringify`.

## 3. Fast AI Workflows & Rendering
- Batch ungraded short answers on test submission into a single structured AI grading request (with bounded parallel fallback if needed) so finishing a test resolves in seconds instead of sequential serial waits.
- Update lightweight UI elements (like question progress dots, answered counters, and timer pills) in place rather than rebuilding the entire view tree on every radio click or keystroke.
- Animate only GPU-composited `transform` and `opacity` properties (`js/motion.js`); avoid layout thrashing in loops.

## 4. Offline Readiness
- Cache core static assets (`index.html`, `styles/*.css`, `js/*.js`, `manifest.json`) via a lightweight Service Worker so saved study sets, flashcards, cram sheets, and history load instantaneously offline.
