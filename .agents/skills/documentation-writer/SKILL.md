---
name: documentation-writer
description: Documentation standards for OpenStudy README and inline architectural comments covering local setup, OpenRouter sign-in, keyboard shortcuts, and privacy.
---

# Documentation Guidelines for OpenStudy

Use this skill when updating `README.md` or architectural comments.

## 1. `README.md` Coverage
Keep `README.md` accurate, scannable, and free of setup drift:
- What OpenStudy is (privacy-first, zero-build, Chromebook-fast open-source study platform).
- Running locally (`python3 -m http.server 8000` or opening `index.html`).
- Connecting an AI service: 1-click Sign in with OpenRouter vs pasting a secret study key (Gemini, Anthropic, OpenAI, DeepSeek, Groq, Custom/Local AI), plus zero-setup interactive Demo Tests.
- Study features: Practice Tests (Tutor & Exam modes), Flashcards (spaced repetition), 1-Page Cram Sheet, Saved Study Sets, PDF/DOCX/Photo ingestion, Printable Exam & Answer Key, Offline PWA + `.json` library export/import.
- Keyboard shortcuts table (`1`–`4` / `A`–`D`, Left/Right arrows, `Enter`/`Ctrl+Enter`, `Escape`).
- Privacy guarantees (`localStorage` keys, zero tracking, zero OpenStudy backend).

## 2. Inline Comments
- Explain non-obvious intent, security boundaries, or motion choreography (`Emotional Intent` + `Easing Family` in `js/motion.js`).
- Do not add comments that merely restate code.
