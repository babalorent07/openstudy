(function (app) {
  'use strict';

  function scoreMultipleChoice(question, selectedIndex) {
    var validSelection = typeof selectedIndex === 'number' && Number.isInteger(selectedIndex) && selectedIndex >= 0
      ? selectedIndex
      : null;
    var isCorrect = validSelection !== null && validSelection === question.correctIndex;
    return {
      questionId: question.id,
      type: 'multiple_choice',
      selectedIndex: validSelection,
      verdict: isCorrect ? 'correct' : 'incorrect',
      score: isCorrect ? 1 : 0,
      feedback: question.explanation,
      sourceExcerpt: question.sourceExcerpt,
      gradedLocally: true
    };
  }

  function scoreTrueFalse(question, selectedBool) {
    var validSelection = typeof selectedBool === 'boolean' ? selectedBool : null;
    var isCorrect = validSelection !== null && validSelection === question.correctBool;
    return {
      questionId: question.id,
      type: 'true_false',
      selectedBool: validSelection,
      verdict: isCorrect ? 'correct' : 'incorrect',
      score: isCorrect ? 1 : 0,
      feedback: question.explanation,
      sourceExcerpt: question.sourceExcerpt,
      gradedLocally: true
    };
  }

  function normalizeGradePayload(raw) {
    var score = typeof raw.score === 'number' && !Number.isNaN(raw.score)
      ? Math.max(0, Math.min(1, raw.score))
      : 0;
    var verdict = score >= 0.85 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
    return {
      verdict: verdict,
      score: Math.round(score * 100) / 100,
      matchedPoints: Array.isArray(raw.matchedPoints) ? raw.matchedPoints.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [],
      missingPoints: Array.isArray(raw.missingPoints) ? raw.missingPoints.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [],
      feedback: typeof raw.feedback === 'string' && raw.feedback.trim()
        ? raw.feedback.trim()
        : (app.I18n ? app.I18n.t('grader.fallbackFeedback') : 'Review the model answer and note excerpt below.'),
      correctedAnswer: typeof raw.correctedAnswer === 'string' ? raw.correctedAnswer.trim() : ''
    };
  }

  function validateShortAnswerGrade(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { valid: false };
    return { valid: true, data: normalizeGradePayload(raw) };
  }

  function validateBatchGrades(raw, expectedIds) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.grades)) return { valid: false };
    var map = Object.create(null);
    raw.grades.forEach(function (item) {
      if (!item || typeof item !== 'object' || typeof item.questionId !== 'string') return;
      map[item.questionId.trim()] = normalizeGradePayload(item);
    });
    var ids = Array.isArray(expectedIds) ? expectedIds : [];
    var allPresent = ids.every(function (id) { return Boolean(map[id]); });
    if (!allPresent) return { valid: false };
    return { valid: true, data: map };
  }

  function buildBlankWrittenGrade(q) {
    return {
      questionId: q.id,
      type: q.type,
      studentAnswer: '',
      verdict: 'incorrect',
      score: 0,
      matchedPoints: [],
      missingPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
      feedback: q.explanation,
      correctedAnswer: q.expectedAnswer || '',
      sourceExcerpt: q.sourceExcerpt,
      gradedLocally: true
    };
  }

  function normalizeFillToken(val) {
    return String(val || '')
      .trim()
      .toLowerCase()
      .replace(/^[\s.,;:!?'"()]+|[\s.,;:!?'"()]+$/g, '')
      .replace(/\s+/g, ' ');
  }

  function checkExactShortMatch(q, ans) {
    if (q.type !== 'fill_blank' || !q.expectedAnswer) return null;
    var normAns = normalizeFillToken(ans);
    var normExp = normalizeFillToken(q.expectedAnswer);
    if (!normAns || !normExp) return null;
    if (normAns === normExp) {
      return {
        questionId: q.id,
        type: q.type,
        studentAnswer: ans,
        verdict: 'correct',
        score: 1,
        matchedPoints: [q.expectedAnswer],
        missingPoints: [],
        feedback: q.explanation,
        correctedAnswer: q.expectedAnswer,
        sourceExcerpt: q.sourceExcerpt,
        gradedLocally: true
      };
    }
    return null;
  }

  function scoreFillBlankLocally(q, ans) {
    var trimmed = (ans || '').trim();
    if (!trimmed) return buildBlankWrittenGrade(q);
    var exact = checkExactShortMatch(q, trimmed);
    if (exact) return exact;
    return {
      questionId: q.id,
      type: q.type,
      studentAnswer: trimmed,
      verdict: 'incorrect',
      score: 0,
      matchedPoints: [],
      missingPoints: Array.isArray(q.keyPoints) ? q.keyPoints : (q.expectedAnswer ? [q.expectedAnswer] : []),
      feedback: q.explanation,
      correctedAnswer: q.expectedAnswer || '',
      sourceExcerpt: q.sourceExcerpt,
      gradedLocally: true
    };
  }

  async function gradeShortAnswer(options) {
    var q = options.question;
    var ans = (options.studentAnswer || '').trim();
    if (!ans) return buildBlankWrittenGrade(q);

    var exactFill = checkExactShortMatch(q, ans);
    if (exactFill) return exactFill;

    var prompts = app.Prompts.buildGradingPrompts({
      prompt: q.prompt,
      expectedAnswer: q.expectedAnswer,
      keyPoints: q.keyPoints,
      sourceExcerpt: q.sourceExcerpt,
      detectedLanguage: options.detectedLanguage,
      studentAnswer: ans
    });

    var graded = await app.AIClient.requestStructuredJSON({
      config: options.aiConfig,
      systemPrompt: prompts.systemPrompt,
      userPrompt: prompts.userPrompt,
      validator: validateShortAnswerGrade,
      signal: options.signal,
      timeoutMs: 35000
    });

    return {
      questionId: q.id,
      type: q.type,
      studentAnswer: ans,
      verdict: graded.verdict,
      score: graded.score,
      matchedPoints: graded.matchedPoints,
      missingPoints: graded.missingPoints,
      feedback: graded.feedback,
      correctedAnswer: graded.correctedAnswer || q.expectedAnswer || '',
      sourceExcerpt: q.sourceExcerpt,
      gradedLocally: false
    };
  }

  // Batched short-answer grading with bounded parallel fallback & per-question error recovery
  async function gradeShortAnswersBatch(options) {
    var questions = Array.isArray(options.questions) ? options.questions : [];
    var answersById = options.answersById || {};
    var gradesOut = Object.create(null);
    var errorsOut = Object.create(null);
    var pendingAi = [];

    questions.forEach(function (q) {
      var ansObj = answersById[q.id] || {};
      var text = typeof ansObj.text === 'string' ? ansObj.text.trim() : '';
      if (!text) {
        gradesOut[q.id] = buildBlankWrittenGrade(q);
        return;
      }
      var exact = checkExactShortMatch(q, text);
      if (exact) {
        gradesOut[q.id] = exact;
        return;
      }
      pendingAi.push({ question: q, text: text });
    });

    if (pendingAi.length === 0) {
      return { gradesById: gradesOut, errorsById: errorsOut };
    }

    if (pendingAi.length === 1) {
      var single = pendingAi[0];
      try {
        gradesOut[single.question.id] = await gradeShortAnswer({
          question: single.question,
          studentAnswer: single.text,
          detectedLanguage: options.detectedLanguage,
          aiConfig: options.aiConfig,
          signal: options.signal
        });
      } catch (err) {
        if (err && err.code === 'aborted') throw err;
        errorsOut[single.question.id] = (err && err.userMessage) || 'Could not grade this answer yet.';
      }
      return { gradesById: gradesOut, errorsById: errorsOut };
    }

    try {
      var batchPrompts = app.Prompts.buildBatchGradingPrompts({
        detectedLanguage: options.detectedLanguage,
        items: pendingAi.map(function (item) {
          return {
            questionId: item.question.id,
            prompt: item.question.prompt,
            expectedAnswer: item.question.expectedAnswer,
            keyPoints: item.question.keyPoints,
            sourceExcerpt: item.question.sourceExcerpt,
            studentAnswer: item.text
          };
        })
      });

      var expectedIds = pendingAi.map(function (item) { return item.question.id; });
      var batchResult = await app.AIClient.requestStructuredJSON({
        config: options.aiConfig,
        systemPrompt: batchPrompts.systemPrompt,
        userPrompt: batchPrompts.userPrompt,
        validator: function (raw) { return validateBatchGrades(raw, expectedIds); },
        signal: options.signal,
        timeoutMs: 45000
      });

      pendingAi.forEach(function (item) {
        var g = batchResult[item.question.id];
        gradesOut[item.question.id] = {
          questionId: item.question.id,
          type: item.question.type,
          studentAnswer: item.text,
          verdict: g.verdict,
          score: g.score,
          matchedPoints: g.matchedPoints,
          missingPoints: g.missingPoints,
          feedback: g.feedback,
          correctedAnswer: g.correctedAnswer || item.question.expectedAnswer || '',
          sourceExcerpt: item.question.sourceExcerpt,
          gradedLocally: false
        };
      });
      return { gradesById: gradesOut, errorsById: errorsOut };
    } catch (batchErr) {
      if (batchErr && batchErr.code === 'aborted') throw batchErr;
      // Bounded parallel fallback (concurrency 2) so one failure doesn't block other questions
      for (var i = 0; i < pendingAi.length; i += 2) {
        var chunk = pendingAi.slice(i, i + 2);
        var settled = await Promise.allSettled(chunk.map(function (item) {
          return gradeShortAnswer({
            question: item.question,
            studentAnswer: item.text,
            detectedLanguage: options.detectedLanguage,
            aiConfig: options.aiConfig,
            signal: options.signal
          });
        }));
        settled.forEach(function (res, idx) {
          var q = chunk[idx].question;
          if (res.status === 'fulfilled') {
            gradesOut[q.id] = res.value;
          } else {
            if (res.reason && res.reason.code === 'aborted') throw res.reason;
            errorsOut[q.id] = (res.reason && res.reason.userMessage) || 'Could not grade this answer yet.';
          }
        });
      }
      return { gradesById: gradesOut, errorsById: errorsOut };
    }
  }

  function formatPoints(v) {
    return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  }

  function gradeToLetter(percentage) {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  }

  function summarizeResults(exam, gradesById) {
    var totalPoints = 0;
    var maxPoints = exam && Array.isArray(exam.questions) ? exam.questions.length : 0;
    var mcC = 0, mcE = 0, saC = 0, saE = 0;
    var buckets = Object.create(null);

    if (maxPoints > 0) {
      exam.questions.forEach(function (q) {
        var g = gradesById && gradesById[q.id];
        var score = g && typeof g.score === 'number' ? g.score : 0;
        totalPoints += score;
        if (q.type === 'multiple_choice' || q.type === 'true_false') {
          mcC++;
          mcE += score;
        } else {
          saC++;
          saE += score;
        }
        var tag = q.topicTag || 'General';
        if (!buckets[tag]) buckets[tag] = { tag: tag, count: 0, earned: 0 };
        buckets[tag].count++;
        buckets[tag].earned += score;
      });
    }

    var topicMastery = Object.keys(buckets).map(function (k) {
      var b = buckets[k];
      var pct = b.count > 0 ? Math.round((b.earned / b.count) * 100) : 0;
      return {
        topicTag: b.tag,
        questionCount: b.count,
        earnedPoints: Math.round(b.earned * 100) / 100,
        percentage: pct,
        needsPractice: pct < 70
      };
    });

    topicMastery.sort(function (a, b) { return a.percentage - b.percentage; });

    var percentage = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;

    return {
      totalPoints: Math.round(totalPoints * 100) / 100,
      maxPoints: maxPoints,
      percentage: percentage,
      letterGrade: gradeToLetter(percentage),
      mcStats: { count: mcC, earned: Math.round(mcE * 100) / 100 },
      saStats: { count: saC, earned: Math.round(saE * 100) / 100 },
      topicMastery: topicMastery,
      weakTopics: topicMastery.filter(function (t) { return t.needsPractice; })
    };
  }

  app.Grader = {
    scoreMultipleChoice: scoreMultipleChoice,
    scoreTrueFalse: scoreTrueFalse,
    scoreFillBlankLocally: scoreFillBlankLocally,
    validateShortAnswerGrade: validateShortAnswerGrade,
    validateBatchGrades: validateBatchGrades,
    gradeShortAnswer: gradeShortAnswer,
    gradeShortAnswersBatch: gradeShortAnswersBatch,
    formatPoints: formatPoints,
    gradeToLetter: gradeToLetter,
    summarizeResults: summarizeResults
  };
})(window.StudyApp = window.StudyApp || {});
