---
name: git-workflow
description: "Git workflow rules for OpenStudy: atomic imperative commits on main, non-blocking git terminal flags, and explicit test/push handoff commands. Use when inspecting git state or preparing final delivery instructions."
---

# Git Workflow Standards for OpenStudy

Use this skill when inspecting git state or preparing final delivery instructions.

## 1. Safety & Terminal Commands
- Always use `git --no-optional-locks status` and `git --no-pager diff` / `git --no-pager log` so commands never block on interactive pagers or lock metadata unnecessarily.
- Prefix editor-capable git commands with `GIT_EDITOR=true`.
- Never commit or create branches unless explicitly requested by the user.

## 2. Atomic Commits & Handoff
- Keep commits scoped to logical, verified slices with imperative commit messages (e.g., `Add multi-mode flashcards, cram sheets, and offline PWA support`).
- At the end of any response involving file changes, include plain terminal commands to verify locally (`python3 -m http.server 8000` plus test commands) and push live to `origin main`.
