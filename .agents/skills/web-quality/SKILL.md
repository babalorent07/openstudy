---
name: web-quality
description: Best practices for web quality, accessibility auditing, and defensive DOM manipulation for vanilla JS apps.
---

# Web Quality & Accessibility Audit

Use this skill to audit UI components and scripts in OpenStudy.

## 1. Accessibility Audit
- Verify all interactive elements are reachable by keyboard.
- Check WCAG contrast compliance for all text and UI elements.
- Ensure screen-reader labels are descriptive and localized via `app.I18n.t(...)`.

## 2. Security & Integrity
- **DOM Safety**: Always use `document.createElement` and `.textContent`. NEVER use `innerHTML`.
- **URL Hygiene**: Scrub sensitive query parameters from the URL when an AI connection flow completes.
- **Data Protection**: Ensure no user data or keys are persisted beyond `localStorage` and never transmit them to non-student endpoints.

## 3. Validation
- Validate all JS syntax using `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`.
- Check all DOM element IDs for consistency across `index.html` and `js/*.js`.
- Run regex searches to ensure no banned technical terms (`OAuth`, `API key`, etc.) appear in the visible UI copy.
