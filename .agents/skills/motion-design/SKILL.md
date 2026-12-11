---
name: motion-design
description: Guidelines for high-quality, tactile web UI animation and spring physics based on LottieFiles motion design archetypes (specifically Corporate/Clean).
---

# Motion Design Guidelines

Use this skill when designing transitions, micro-interactions, view transitions, or spring animations in OpenStudy.

## Archetype: Corporate / Clean

- **Timing**: Micro-interactions `150–250ms`, transitions `200–400ms`. Never exceed `500ms` total duration.
- **Easing Curve**: `cubic-bezier(0.2, 0, 0, 1)` with subtle `0–3%` overshoot for natural settling.
- **Spring Physics**: Calibrated to `stiffness: 300, damping: 20` for crisp, non-sluggish physical feel.
- **Tactile Feedback**:
  - Hover: subtle elevation `translateY(-1.5px / -2px)` with expanded shadow.
  - Active/Press: slight compression `scale(0.985)` with reduced shadow.

## The Three Motion Layers

1. **Structural Layer (Page/View Transitions)**:
   - Coordinated cross-fades and vertical slides (`12–16px`).
   - Old view exits quickly (`150ms`), new view enters promptly (`250ms`).
2. **Contextual Layer (Cards, Lists, Modals)**:
   - Staggered entrances: each child delayed by `30–50ms`.
   - Maximum stagger budget across all items: `< 500ms`.
   - Follow the 1/3 distance rule: movement distance is 1/3 of the element dimension.
3. **Detail Layer (Buttons, Badges, Icons)**:
   - Immediate feedback on pointerdown/pointerup.
   - Micro-state changes (checkmarks, badges, spinners) animate in place without layout shifts.

## Accessibility & Performance

- **Reduced Motion**: Always wrap motion in `@media (prefers-reduced-motion: reduce)` or check `window.matchMedia('(prefers-reduced-motion: reduce)').matches`. In reduced mode, reduce motion to instantaneous opacity changes or disable transitions.
- **Hardware Acceleration**: Only animate `transform` and `opacity`. Never animate `width`, `height`, `top`, `left`, or `margin`.
- **Will-Change**: Use sparingly and remove after animation completes.
