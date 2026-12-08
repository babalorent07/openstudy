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

  function validateShortAnswerGrade(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { valid: false };
    var score = NaN;
    if (typeof raw.score === 'number') score = raw.score;
    else if (typeof raw.score === 'string' && raw.score.trim()) score = Number(raw.score.trim());

    if (!Number.isFinite(score)) {
      var v = typeof raw.verdict === 'string' ? raw.verdict.trim().toLowerCase() : '';
      score = v === 'correct' ? 1 : v === 'partial' ? 0.5 : 0;
    } else if (score > 1 && score <= 100) {
      score = score / 100;
    }
    score = Math.max(0, Math.min(1, score));
    var verdict = score >= 0.85 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
    return {
      valid: true,
      data: {
        verdict: verdict,
        score: Math.round(score * 100) / 100,
        matchedPoints: Array.isArray(raw.matchedPoints) ? raw.matchedPoints.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [],
        missingPoints: Array.isArray(raw.missingPoints) ? raw.missingPoints.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [],
        feedback: typeof raw.feedback === 'string' && raw.feedback.trim()
          ? raw.feedback.trim()
          : (app.I18n ? app.I18n.t('grader.fallbackFeedback') : 'Review the model answer and note excerpt below.'),
        correctedAnswer: typeof raw.correctedAnswer === 'string' ? raw.correctedAnswer.trim() : ''
      }
    };
  }

  async function gradeShortAnswer(options) {
    var q = options.question;
    var ans = (options.studentAnswer || '').trim();
    if (!ans) {
      return {
        questionId: q.id,
        type: 'short_answer',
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
      type: 'short_answer',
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
        if (q.type === 'multiple_choice') { mcC++; mcE += score; }
        else { saC++; saE += score; }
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
    validateShortAnswerGrade: validateShortAnswerGrade,
    gradeShortAnswer: gradeShortAnswer,
    formatPoints: formatPoints,
    gradeToLetter: gradeToLetter,
    summarizeResults: summarizeResults
  };
})(window.StudyApp = window.StudyApp || {});
