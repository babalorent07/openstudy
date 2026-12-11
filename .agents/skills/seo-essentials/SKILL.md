---
name: seo-essentials
description: SEO, Open Graph, PWA manifest, favicon, and semantic HTML standards for OpenStudy hosted on static GitHub Pages.
---

# SEO & Metadata Standards for OpenStudy

Use this skill when updating `index.html`, `manifest.json`, or landmark structure.

## 1. Static GitHub Pages Metadata
- Target canonical URL: `https://babalorent07.github.io/openstudy/`.
- Include `<meta name="description">`, `<meta name="theme-color">` (`#2E5144` / dark surface), `<link rel="canonical">`, Open Graph (`og:title`, `og:description`, `og:type`, `og:url`), Twitter summary card, `<link rel="icon" type="image/svg+xml" href="...">` (inline data URI or local SVG icon), and `<link rel="manifest" href="manifest.json">`.

## 2. Semantic HTML & Dynamic Titles
- Preserve clean semantic landmarks: `<aside>` navigation, `<header>` mobile bar, `<main id="main-content">`, `<section>`, `<article>`, `<dialog>`.
- Keep a single `<h1>` per active view and update `document.title` per route (`<View> — OpenStudy`).
- Sync `<html lang="...">` whenever active language resolves to `en` or `sv`.
