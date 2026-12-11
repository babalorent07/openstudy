---
name: study-pedagogy
description: Learning science guidelines for OpenStudy covering active recall, spaced repetition (SM-2/FSRS-lite), distractor quality, Tutor vs Exam modes, and Swedish E/C/A difficulty calibration.
---

# Study Pedagogy for OpenStudy

Use this skill when designing study modes, question generation, grading rubrics, flashcard scheduling, cram sheets, or analytics in OpenStudy.

## 1. Active Recall & Retrieval Practice
- Prompt effortful retrieval rather than passive recognition.
- Provide two explicit practice modes for tests:
  - **Tutor Mode**: immediate per-question feedback, rubric breakdown, and grounded `sourceExcerpt` after checking.
  - **Exam Mode**: timed conditions with answers and feedback withheld until submission and clean time-up handling.
- Support varied question formats grounded in notes: multiple choice (`A`–`D`), short answer, fill-in-the-blank, and true/false with justification.

## 2. Distractor Quality (Multiple Choice)
- Every multiple-choice question must have 4 plausible, mutually exclusive options of roughly balanced length and grammatical structure.
- Distractors should reflect realistic student misconceptions from `<study_notes>`, never absurd throwaway choices or "all/none of the above" crutches unless explicitly justified by the notes.
- Never allow duplicate options or ambiguous wording where two choices could both be argued correct.

## 3. E / C / A Difficulty Calibration
Support optional cognitive difficulty calibration aligned with Swedish Skolverket grading levels and international equivalents:
- **E-nivå (Recall / Foundation)**: direct definitions, core terms, and single-step facts explicitly stated in the notes.
- **C-nivå (Application / Reasoning)**: comparing concepts, explaining cause-and-effect, applying formulas or rules to scenarios in the notes.
- **A-nivå (Analysis / Synthesis)**: multi-step reasoning, evaluating consequences, connecting two or more ideas present in the notes without inventing external facts.

## 4. Spaced Repetition (SM-2 / FSRS-lite)
- Schedule flashcards using per-card `easeFactor` (floor `1.3`, initial `2.5`), `intervalDays`, `repetitions`, `lapses`, and `dueAt`.
- Confidence ratings:
  - **Again (0)**: resets `repetitions` to `0`, increments `lapses`, schedules short re-review (`10 minutes` or next day `intervalDays = 0` / due immediately), lowers `easeFactor`.
  - **Hard (1)**: modest interval growth (`1.2x` or `1 day` on first pass), slight `easeFactor` decrease.
  - **Good (2)**: standard SM-2 progression (`1d` -> `6d` -> `Math.round(prev * easeFactor)`).
  - **Easy (3)**: accelerated growth (`1.3x` bonus, minimum `4 days` on first pass) and slight `easeFactor` boost.
- Surface due-today flashcard counts on the Home dashboard and prioritize weak topics (`< 70%`) for re-drills.

## 5. Grounding & Feedback Craft
- Anchor every question, flashcard, and cram-sheet point in a verifiable `sourceExcerpt` copied from `<study_notes>`.
- Give encouraging, specific feedback that highlights matched key points, missing key points, and the supporting excerpt from the student's own material.
