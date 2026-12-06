---
name: web-design
description: Guidelines for high-quality, accessible, and theme-aware web UI design in OpenStudy, covering color-scheme, contrast, and tactile interaction.
---

# Web Design Guidelines for OpenStudy

When working on UI for OpenStudy, follow these rules:

## 1. Theme Cohesion
- Use `color-scheme: light dark` on the `<html>` element.
- Ensure the app is system-aware by default.
- Use the defined palette constants from `styles/tokens.css`.
- Transition between light and dark mode should be instant and flash-free (handle via CSS or a pre-render script).

## 2. Accessibility & Contrast
- Maintain WCAG AA/AAA contrast ratios.
- Ensure `#2E5144` remains a readable accent color in both light and dark modes.
- Avoid low-contrast text or borders.

## 3. Interaction
- Use "Corporate" motion architecture (200–400ms, cubic-bezier(0.2, 0, 0, 1)).
- Implement gentle elevations for clickables (translateY, box-shadow).
- Ensure focus rings are clearly visible.

## 4. Constraint
- Respect `prefers-reduced-motion`.
- Always verify against the OpenStudy design system.
