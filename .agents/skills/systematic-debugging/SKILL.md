---
name: systematic-debugging
description: Scientific method for debugging software issues. Root cause isolation, minimal reproduction, hypothesis testing, and regression prevention.
---

# Systematic Debugging

Use this skill whenever investigating bugs, test failures, or unexpected runtime behavior. Never apply speculative or surface-level patches.

## The 5-Phase Scientific Debugging Loop

### 1. Reproduce & Characterize
- Establish a consistent, minimal reproduction path before touching code.
- Observe exact inputs, outputs, error messages, and state transitions.
- Eliminate variables: isolate whether the bug is deterministic or environmental.

### 2. Trace & Isolate
- Work backwards from the failure site to the origin of corrupt state or logic divergence.
- Use targeted inspection (e.g., specific logs, assertions, or diagnostic runs) rather than scattershot edits.
- Isolate the single boundary where expected behavior and actual behavior diverge.

### 3. Form & Test Hypotheses
- State a clear hypothesis: *"The bug occurs because condition X causes state Y at point Z."*
- Design a minimal test or probe to falsify or confirm the hypothesis.
- If the probe disproves the hypothesis, discard it completely; do not keep speculative code.

### 4. Implement Root-Cause Fix
- Address the underlying architectural or logical flaw, not its surface symptoms.
- Ensure the fix preserves invariants and does not introduce side effects.
- Keep changes surgical, minimal, and aligned with surrounding conventions.

### 5. Verify & Prevent Regression
- Verify that the reproduction case now passes.
- Test related adjacent workflows to ensure zero regressions.
- Add an automated test or defensive assertion locking in the fix permanently.
