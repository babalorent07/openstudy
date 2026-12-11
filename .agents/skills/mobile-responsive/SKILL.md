---
name: mobile-responsive
description: Mobile-first and Chromebook-ergonomic responsive design standards for OpenStudy, covering 1366x768 desktop, sticky mobile header, 44x44px touch targets, and print stylesheets.
---

# Responsive Design Strategy for OpenStudy

Use this skill when building or adjusting CSS layouts in `styles/app.css` and `styles/tokens.css`.

## 1. Breakpoints & Viewport Budgets
- **Chromebook / Laptop (`>= 1025px`, e.g., `1366x768`)**:
  - Home dashboard keeps Greeting, adaptive Hero Card, KPI grid, Quick Actions, and Recent Activity comfortably scannable without crowding.
  - Create Test pairs study material input (left) and configuration controls (right) side-by-side without unnecessary scrolling.
- **Tablet (`<= 1024px`)**: `kpi-grid-4` collapses cleanly to 2 columns; Create Test stacks cleanly if width narrows.
- **Mobile (`<= 860px`)**:
  - Sidebar transitions into an off-canvas drawer with `#sidebar-backdrop`.
  - `.mobile-header` stays pinned at the top on scroll (`position: sticky; top: 0; z-index`) with subtle surface backdrop blur/border.
  - Single-column KPIs, Quick Actions, and stacked form grids.
- **Compact Phone (`<= 520px`)**: Single-column `kpi-grid-4`, full-width action buttons where appropriate, zero horizontal overflow.

## 2. Touch Targets & Input Ergonomics
- Enforce minimum `44x44px` interactive hit targets on mobile/tablet (`@media (max-width: 860px)`) for `.q-dot`, `.icon-btn`, `.btn-compact`, `.pill-label`, `.theme-cycle-btn--mobile`, and `.mc-option-label`.
- Gate hover elevation transforms (`translateY`) behind `@media (hover: hover) and (pointer: fine)` so touch devices never experience sticky hover states.
- Use `min-height: 100svh` and `viewport-fit=cover` safe-area padding where appropriate.

## 3. Print Mode (`@media print`)
- Hide sidebar, mobile header, interactive action bars, and dialogs when printing Results.
- Format Results and Review cards into a clean printable paper practice test + answer key layout with high-contrast black-on-white ink.
