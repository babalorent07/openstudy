# OpenStudy

**OpenStudy** is a fast, privacy-first, open-source study and practice test app built for school Chromebooks (`1366×768`) and mobile devices. Paste notes, drop `.pdf` / `.docx` files, or attach textbook and whiteboard photos to study with grounded practice tests, spaced-repetition flashcards, and 1-page cram sheets—all running directly in your browser with zero backend.

Live site: `https://babalorent07.github.io/openstudy/`

---

## Navigation & Workspace Architecture

OpenStudy uses a **Dual-Mode Shell** so navigation never competes with active studying:

- **Dashboard Mode** (collapsible left rail + sticky mobile header `<= 860px`):
  - **Home:** Action-first Bento grid pairing a single adaptive **Next Best Action** card with **Today's Pulse** (streak, weekly goal, average score, exam countdown) and **Quick Continue** rows.
  - **Library:** Searchable, subject-filterable Study Sets with inline source note editing and 1-click *Test*, *Cards*, and *Cram* launches.
  - **Create:** Progressive-disclosure Creation Studio pairing the source material canvas with a 3-step inspector (*Practice Test*, *Flashcards*, *Cram Sheet*).
  - **Progress:** Unified *Analytics* (KPIs, SVG score trend, cross-test topic mastery) and searchable *Past Sessions* (`#history` and `#stats` hash links supported).
- **Focus Mode** (`48px` top Focus Bar):
  - Automatically collapses the sidebar during **Practice Tests**, **Flashcards**, and **Cram Sheets** to maximize reading width on Chromebooks.

---

## Features

- **Zero-Setup Interactive Demos (EN & SV):** Launch a complete English or Swedish demo study pack in 1 click—practice test, flashcards, and cram sheet—without connecting any AI service.
- **Practice Tests (Tutor & Exam Modes):**
  - **Tutor Mode:** Instant feedback after each question with source quotes from your notes.
  - **Exam Mode:** Timed exam simulation (auto-defaults to 15 minutes when switching to Exam Mode) with feedback withheld until final submission.
  - **Study Split-Pane & Review:** Side-by-side `50/50` source notes drawer (`Notes` toggle), clickable progress popover, question bookmarks, weak-topic (`< 70%`) re-drills, and *All / Missed / Bookmarked* review filters.
  - **Question Formats:** Multiple choice, true/false, fill-in-the-blank, and partial-credit short answer.
- **Smart Flashcards (SM-2 Spaced Repetition):** Zero-jump 3D card-flip stage with *Again / Hard / Good / Easy* confidence scheduling and a due-today count on Home.
- **1-Page Cram Sheet:** Grounded overview, key terms, formulas/rules, and common pitfalls with verifiable source excerpts and print-friendly layout.
- **Real Material Ingestion:**
  - Paste text or drag-and-drop `.txt`, `.md`, `.csv`, `.pdf`, and `.docx` files (client-side extraction, lazy-loaded on demand).
  - Attach textbook or whiteboard photos for AI services that support image reading.
- **Swedish E/C/A & Accessibility:** Difficulty calibration for *Recall (E-nivå)*, *Application (C-nivå)*, and *Analysis (A-nivå)*, safe inline math/chemistry formatting (`CO₂`, `H₂O`, exponents), bilingual English/Swedish UI, dark/light/auto themes, and browser Read-Aloud (`speechSynthesis`) automatically matched to the material's language (`sv-SE` / `en-US`).
- **Offline PWA & Print Support:** Installable static web app with service-worker caching and clean print stylesheets for cram sheets and graded reviews.

---

## Running & Verifying Locally

OpenStudy has zero build step and zero runtime package dependencies. Run a local static server from the repository root:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser (a local HTTP server is required for Sign in with OpenRouter and service-worker caching).

Run the automated unit and bilingual parity checks (no Node.js required):

```sh
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/run-tests.js
python3 tests/check-parity.py
```

---

## Connecting an AI Service

OpenStudy works completely offline for demos, saved sets, and previously generated flashcards/cram sheets. Click **Connect AI** to open the guided setup dialog:

1. **1-Click Sign in with OpenRouter (Default):** Connect with OpenRouter without manually copying a secret study key (free models available).
2. **Use Another AI Service:** Expand the secondary list for Gemini, Anthropic, OpenAI, DeepSeek, Groq, or a Custom / Local AI web address (`https://` required for remote addresses, `http://localhost` allowed for local models).

Your secret study key and notes go directly from your browser to your chosen AI service—never through an OpenStudy server.

---

## Keyboard Shortcuts

| Context | Shortcut | Action |
| --- | --- | --- |
| Practice Test (Multiple Choice) | `1`–`4` or `A`–`D` | Select an answer choice |
| Practice Test (True / False) | `1` / `T` / `S` or `2` / `F` | Select True (`Sant`) or False (`Falskt`) |
| Practice Test (Navigation) | `ArrowLeft` / `ArrowRight` | Previous or next question |
| Practice Test (Tutor Mode) | `Enter` or `Ctrl+Enter` / `Cmd+Enter` | Check current answer (or advance after grading) |
| Flashcards | `Space` or `Enter` | Flip current card |
| Flashcards (Navigation) | `ArrowLeft` / `ArrowRight` | Previous or skip card |
| Flashcards (Flipped) | `1` / `2` / `3` / `4` | Rate card (*Again* / *Hard* / *Good* / *Easy*) |
| Open Popover or Dialogs | `Escape` | Close the active question popover or modal dialog |

---

## Project Structure & Privacy

- `index.html`, `manifest.json`, `sw.js` — App shell, anti-flash theme bootstrap, and offline service worker.
- `styles/tokens.css`, `styles/shell.css`, `styles/views.css`, `styles/study.css` — Modular theme tokens, dual-mode shell, dashboard views, and focus/print stylesheets.
- `js/*.js` — Zero-build ES5-in-IIFE modules under `window.StudyApp` (`storage.js`, `i18n.js`, `ingest.js`, `prompts.js`, `ai-client.js`, `grader.js`, `motion.js`, `ui.js`, `app.js`).

OpenStudy has **no OpenStudy backend, no analytics, and no tracking**. All data stays inside your browser's `localStorage`:

- `openstudy_ai_config_v1` — chosen AI service, model selection, and secret study key
- `openstudy_session_v1` — active study session progress
- `openstudy_history_v1` — graded test history and topic breakdown
- `openstudy_sets_v1` — saved study sets, flashcard schedules, and cram sheets
- `openstudy_meta_v1` — language preference, theme, profile name, weekly goal, and notes draft

You can export or import your study library and history as `.json` or clear all local data at any time from the Profile & Backup menu.
