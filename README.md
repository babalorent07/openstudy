# OpenStudy

**OpenStudy** is a fast, privacy-first, open-source study and practice test app built for school Chromebooks and low-spec laptops. Paste notes, drop `.pdf` / `.docx` files, or attach textbook and whiteboard photos to study with grounded practice tests, spaced-repetition flashcards, and 1-page cram sheets—all running directly in your browser with zero backend.

Live site: `https://babalorent07.github.io/openstudy/`

---

## Features

- **Zero-Setup Interactive Demos (EN & SV):** Launch a complete English or Swedish demo study pack in 1 click—practice test, flashcards, and cram sheet—without connecting any AI service.
- **Practice Tests (Tutor & Exam Modes):**
  - **Tutor Mode:** Instant feedback after each question with source quotes from your notes.
  - **Exam Mode:** Timed exam simulation (auto-defaults to 15 minutes when switching to Exam Mode) with feedback withheld until final submission.
  - **Question Formats:** Multiple choice, true/false, fill-in-the-blank, and partial-credit short answer.
- **Smart Flashcards (SM-2 Spaced Repetition):** 3D card-flip deck with *Again / Hard / Good / Easy* confidence scheduling and a due-today count on Home.
- **1-Page Cram Sheet:** Grounded overview, key terms, formulas/rules, and common pitfalls with verifiable source excerpts and print-friendly layout.
- **Real Material Ingestion:**
  - Paste text or drag-and-drop `.txt`, `.md`, `.csv`, `.pdf`, and `.docx` files (client-side extraction).
  - Attach textbook or whiteboard photos for AI services that support image reading.
- **Saved Study Sets Library & Backup:** Organize notes, flashcards, and cram sheets by subject in named local sets, with `.json` export/import backup.
- **Swedish E/C/A & Accessibility:** Difficulty calibration for *Recall (E-nivå)*, *Application (C-nivå)*, and *Analysis (A-nivå)*, safe inline math/chemistry formatting (`CO₂`, `H₂O`, exponents), bilingual English/Swedish UI, dark/light/auto themes, and browser Read-Aloud (`speechSynthesis`) automatically matched to the material's language (`sv-SE` / `en-US`).
- **Offline PWA & Print Support:** Installable static web app with service-worker caching and clean print stylesheets for cram sheets and graded reviews.

---

## Running Locally

OpenStudy has zero build step and zero runtime package dependencies. Run a local static server from the repository root:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser (or open `index.html` directly for offline file viewing; a local HTTP server is required for Sign in with OpenRouter and service-worker caching).

---

## Connecting an AI Service

OpenStudy works completely offline for demos, saved sets, and previously generated flashcards/cram sheets. To generate new tests, flashcards, or cram sheets from your own notes:

1. **1-Click Sign in with OpenRouter:** Click **Connect AI** and choose **Sign in with OpenRouter** to connect without manually copying a secret study key.
2. **Or Paste a Secret Study Key:** Choose Gemini, Anthropic, OpenAI, OpenRouter, DeepSeek, Groq, or a Custom / Local AI web address (`https://` required for remote addresses, `http://localhost` allowed for local models).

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
| Flashcards (Flipped) | `1` / `2` / `3` / `4` | Rate card (*Again* / *Hard* / *Good* / *Easy*) |
| Open Dialogs | `Escape` | Close the active dialog |

---

## Privacy & Local Storage

OpenStudy has **no OpenStudy backend, no analytics, and no tracking**. All data stays inside your browser's `localStorage`:

- `openstudy_ai_config_v1` — chosen AI service, model selection, and secret study key
- `openstudy_session_v1` — active study session progress
- `openstudy_history_v1` — graded test history and topic breakdown
- `openstudy_sets_v1` — saved study sets, flashcard schedules, and cram sheets
- `openstudy_meta_v1` — language preference, theme, profile name, weekly goal, and notes draft

You can export or import your study library and history as `.json` or clear all local data at any time from the Profile & Backup menu.
