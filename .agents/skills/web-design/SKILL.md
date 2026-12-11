---
name: web-design
description: Guidelines for high-quality, accessible, and theme-aware web UI design in OpenStudy, covering color-scheme, contrast, standard font weights, tabular-nums, and tactile interaction.
---

# Web Design Guidelines for OpenStudy

When working on UI for OpenStudy, follow these rules:

## 1. Theme Cohesion & Palette Constants
- Use `color-scheme: light dark` on the `<html>` element with instant, flash-free pre-render resolution (`<head>` inline script).
- Preserve mandatory light-mode palette constants in `styles/tokens.css`:
  - Primary Deep Forest: `#2E5144`
  - Background Surface: `#F9FAFB`
  - Card Background: `#FFFFFF`
  - Border / Subtle Separator: `#E5E7EB`

## 2. Typography & Numeric Clarity
- Use reliable standard font weights (`500`, `600`, `700`) across ChromeOS, Windows, and macOS system fallback stacks (`"Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`) — avoid fractional intermediate weights like `550`, `650`, or `750`.
- Apply `font-variant-numeric: tabular-nums` to timers, scores, percentages, KPI counters, and question indicators so numbers never jitter as values change.

## 3. Accessibility, Contrast & Tactile Interaction
- Maintain WCAG AA/AAA contrast ratios in both light and dark modes.
- Keep action hierarchy unambiguous: one primary action per workspace footer or hero card; secondary actions use `.btn-secondary` or `.btn-ghost`.
- Use Corporate motion architecture (`200–400ms`, `cubic-bezier(0.2, 0, 0, 1)`), subtle elevation on hover (`translateY(-1.5px / -2px)`), slight press compression (`scale(0.985)`), clearly visible `:focus-visible` rings, and `prefers-reduced-motion` support.
