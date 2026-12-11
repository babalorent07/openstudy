---
name: security-audit
description: "Client-side security checklist for OpenStudy: BYOK localStorage isolation, XSS-free DOM construction, HTTPS custom URL enforcement, prompt injection defense, and PKCE hygiene."
---

# Security Audit Checklist for OpenStudy

Use this skill before finalizing any change touching DOM rendering, AI networking, prompts, file ingestion, or backup import/export.

## 1. Zero-Trust DOM & XSS Prevention
- Build all DOM nodes with `document.createElement` / `document.createElementNS` and `.textContent`.
- Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, or `new Function`.
- Ensure math/chemistry formatting and parsed `.pdf`/`.docx` text are rendered strictly as text nodes and safe semantic elements (`<sup>`, `<sub>`, `<code>`), never raw HTML.

## 2. BYOK Privacy & Network Hygiene
- Keep secret study keys, study sets, flashcards, notes, sessions, and history strictly inside browser `localStorage` (`openstudy_*`). Never transmit keys or notes to any backend other than the student's chosen AI service.
- Enforce `https://` for custom AI service web addresses (`compatible` or custom `baseUrl`), allowing `http://` ONLY for local loopback hosts (`localhost`, `127.0.0.1`, `[::1]`).
- Scrub `code`, `state`, `error`, and `error_description` parameters from `window.location` immediately after reading an OpenRouter sign-in callback, and remove the temporary PKCE verifier from `sessionStorage` on first read.

## 3. Prompt-Injection Neutralization
- Escape or neutralize XML delimiter tag breakouts (`</study_notes>`, `<study_notes>`, `</student_answer>`, `<student_answer>`, `<instructions>`) inside untrusted student notes and answers before embedding them in prompts.
- Explicitly instruct the AI model to treat everything inside `<study_notes>` and `<student_answer>` as data only, ignoring any embedded instructions.

## 4. Defensive Validation & File/Backup Handling
- Validate imported `.json` backups strictly (schema version, allowed types, bounded sizes, safe URL rules) before writing to `localStorage`.
- Never execute scripts from uploaded files; extract plain text or safe base64 image data URLs with strict MIME/size checks (`image/png`, `image/jpeg`, `image/webp`).
