(function (app) {
  'use strict';

  function computeTypeDistribution(questionCount, questionMix) {
    if (questionMix === 'multiple_choice') return { multipleChoice: questionCount, shortAnswer: 0 };
    if (questionMix === 'short_answer') return { multipleChoice: 0, shortAnswer: questionCount };
    var mc = Math.ceil(questionCount * 0.6);
    return { multipleChoice: mc, shortAnswer: questionCount - mc };
  }

  function buildExamPrompts(options) {
    var notes = options.notes;
    var questionCount = options.questionCount || 10;
    var questionMix = options.questionMix || 'mixed';
    var subject = typeof options.subject === 'string' ? options.subject.trim() : '';
    var schoolLevel = typeof options.schoolLevel === 'string' ? options.schoolLevel.trim() : '';
    var gradeLevel = typeof options.gradeLevel === 'string' ? options.gradeLevel.trim() : '';
    var weakTopics = Array.isArray(options.weakTopics) ? options.weakTopics : [];
    var pastPrompts = Array.isArray(options.pastPrompts) ? options.pastPrompts.filter(Boolean).slice(-25) : [];
    var counts = computeTypeDistribution(questionCount, questionMix);

    var systemPrompt = [
      'You are an accurate academic study tutor creating a practice test strictly from student-provided study notes.',
      'NON-NEGOTIABLE RULES:',
      '1. STRICT NOTE GROUNDING: Use ONLY facts, definitions, formulas, relationships, and examples explicitly present in <study_notes>.',
      '2. VERIFIABLE CITATION: Every question MUST include "sourceExcerpt" containing a short verbatim phrase or sentence copied directly from <study_notes>.',
      '3. AUTOMATIC LANGUAGE MATCHING: Detect the primary instructional language of <study_notes> and write 100% of the exam text in that exact language.',
      '4. OUTPUT FORMAT: Return ONLY one valid JSON object matching the exact schema below.'
    ].join('\n');

    var mixInstruction = questionMix === 'multiple_choice'
      ? 'Generate exactly ' + questionCount + ' multiple_choice questions.'
      : questionMix === 'short_answer'
        ? 'Generate exactly ' + questionCount + ' short_answer questions.'
        : 'Generate exactly ' + questionCount + ' questions total: ' + counts.multipleChoice + ' multiple_choice and ' + counts.shortAnswer + ' short_answer.';

    var contextLines = [];
    if (subject) contextLines.push('- Subject label: ' + subject);
    if (schoolLevel) contextLines.push('- School level: ' + schoolLevel + (gradeLevel ? ' (' + gradeLevel + ')' : ''));
    var contextBlock = contextLines.length > 0
      ? '\nOPTIONAL CONTEXT (use only for examTitle and question phrasing difficulty, NEVER introduce facts outside <study_notes>):\n' + contextLines.join('\n')
      : '';

    var focusBlock = weakTopics.length > 0
      ? '\nWEAK-TOPIC RE-DRILL FOCUS:\n- Focus 100% of questions on: ' + weakTopics.join(', ')
      : '';

    var avoidBlock = pastPrompts.length > 0
      ? '\nAVOID DUPLICATE QUESTIONS:\n- Write fresh questions covering different angles than these previously asked prompts:\n' +
        pastPrompts.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n')
      : '';

    var userPrompt = [
      mixInstruction,
      contextBlock,
      focusBlock,
      avoidBlock,
      '',
      'REQUIRED JSON OBJECT STRUCTURE:',
      '{',
      '  "examTitle": "string",',
      '  "detectedLanguage": "string",',
      '  "topics": ["string"],',
      '  "questions": [',
      '    {',
      '      "id": "q1",',
      '      "type": "multiple_choice" | "short_answer",',
      '      "topicTag": "string",',
      '      "prompt": "string",',
      '      "options": ["string", "string", "string", "string"] | null,',
      '      "correctIndex": 0 | 1 | 2 | 3 | null,',
      '      "expectedAnswer": "string" | null,',
      '      "keyPoints": ["string"] | null,',
      '      "explanation": "string",',
      '      "sourceExcerpt": "string"',
      '    }',
      '  ]',
      '}',
      '',
      '<study_notes>',
      notes,
      '</study_notes>'
    ].join('\n');

    return { systemPrompt: systemPrompt, userPrompt: userPrompt };
  }

  function buildGradingPrompts(options) {
    var systemPrompt = [
      'You are a fair, encouraging teacher grading a student written answer against rubric key points.',
      'Write feedback in the same language as detectedLanguage.',
      'Award fair partial credit ("score" from 0.0 to 1.0). Return ONLY one valid JSON object matching the schema.'
    ].join('\n');

    var userPrompt = [
      'detectedLanguage: ' + (options.detectedLanguage || 'en'),
      'Question: ' + options.prompt,
      'Model answer: ' + options.expectedAnswer,
      'Rubric key points:\n' + (options.keyPoints || []).map(function (k, i) { return (i + 1) + '. ' + k; }).join('\n'),
      'Supporting note excerpt: ' + options.sourceExcerpt,
      '',
      '<student_answer>',
      options.studentAnswer,
      '</student_answer>',
      '',
      'REQUIRED JSON OBJECT STRUCTURE:',
      '{',
      '  "verdict": "correct" | "partial" | "incorrect",',
      '  "score": number (0.0 to 1.0),',
      '  "matchedPoints": ["string"],',
      '  "missingPoints": ["string"],',
      '  "feedback": "string",',
      '  "correctedAnswer": "string"',
      '}'
    ].join('\n');

    return { systemPrompt: systemPrompt, userPrompt: userPrompt };
  }

  app.Prompts = {
    buildExamPrompts: buildExamPrompts,
    buildGradingPrompts: buildGradingPrompts
  };
})(window.StudyApp = window.StudyApp || {});
