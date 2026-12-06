(function (app) {
  'use strict';

  function StudyAIError(code, userMessage, recoverable) {
    this.name = 'StudyAIError';
    this.code = code;
    this.userMessage = userMessage;
    this.recoverable = recoverable !== false;
  }
  StudyAIError.prototype = Object.create(Error.prototype);
  StudyAIError.prototype.constructor = StudyAIError;

  function isNonEmptyString(val) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  function cleanStringArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(function (i) { return typeof i === 'string' && i.trim().length > 0; })
      .map(function (i) { return i.trim(); });
  }

  function isValidHttpUrl(value) {
    if (!isNonEmptyString(value)) return false;
    try {
      var parsed = new URL(value.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_err) {
      return false;
    }
  }

  function validateGeneratedExam(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, reason: 'Root must be an object.' };
    }
    if (!isNonEmptyString(raw.examTitle)) return { valid: false, reason: 'examTitle required.' };
    if (!isNonEmptyString(raw.detectedLanguage)) return { valid: false, reason: 'detectedLanguage required.' };

    var topTopics = cleanStringArray(raw.topics);
    if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
      return { valid: false, reason: 'Questions array required.' };
    }

    var normalizedQuestions = [];
    var seenTopics = Object.create(null);
    topTopics.forEach(function (t) { seenTopics[t] = true; });

    for (var i = 0; i < raw.questions.length; i++) {
      var q = raw.questions[i];
      if (!q || typeof q !== 'object') return { valid: false, reason: 'Invalid question ' + (i + 1) };
      var qType = q.type;
      if (qType !== 'multiple_choice' && qType !== 'short_answer') {
        return { valid: false, reason: 'Invalid type on Q' + (i + 1) };
      }
      if (!isNonEmptyString(q.prompt)) return { valid: false, reason: 'Missing prompt on Q' + (i + 1) };

      var topicTag = isNonEmptyString(q.topicTag) ? q.topicTag.trim() : (topTopics[0] || 'General');
      seenTopics[topicTag] = true;

      var explanation = isNonEmptyString(q.explanation)
        ? q.explanation.trim()
        : (isNonEmptyString(q.expectedAnswer) ? q.expectedAnswer.trim() : 'Review the cited section of your notes.');
      var sourceExcerpt = isNonEmptyString(q.sourceExcerpt) ? q.sourceExcerpt.trim() : '';

      if (qType === 'multiple_choice') {
        var opts = cleanStringArray(q.options);
        if (opts.length !== 4) return { valid: false, reason: 'MC needs 4 options on Q' + (i + 1) };
        var idx = typeof q.correctIndex === 'number' && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3
          ? q.correctIndex
          : 0;

        normalizedQuestions.push({
          id: isNonEmptyString(q.id) ? q.id.trim() : 'q' + (i + 1),
          type: 'multiple_choice',
          topicTag: topicTag,
          prompt: q.prompt.trim(),
          options: opts,
          correctIndex: idx,
          expectedAnswer: null,
          keyPoints: null,
          explanation: explanation,
          sourceExcerpt: sourceExcerpt
        });
      } else {
        var expected = isNonEmptyString(q.expectedAnswer) ? q.expectedAnswer.trim() : explanation;
        var keyPts = cleanStringArray(q.keyPoints);
        if (keyPts.length === 0 && expected) keyPts = [expected];

        normalizedQuestions.push({
          id: isNonEmptyString(q.id) ? q.id.trim() : 'q' + (i + 1),
          type: 'short_answer',
          topicTag: topicTag,
          prompt: q.prompt.trim(),
          options: null,
          correctIndex: null,
          expectedAnswer: expected,
          keyPoints: keyPts,
          explanation: explanation,
          sourceExcerpt: sourceExcerpt
        });
      }
    }

    var topicsList = Object.keys(seenTopics);
    if (topicsList.length === 0) topicsList = ['General'];

    return {
      valid: true,
      data: {
        examTitle: raw.examTitle.trim(),
        detectedLanguage: raw.detectedLanguage.trim(),
        topics: topicsList,
        questions: normalizedQuestions
      }
    };
  }

  function extractJSONObject(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) throw new Error('Empty text');
    var text = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try { return JSON.parse(text); }
    catch (_err) {
      var start = text.indexOf('{');
      var end = text.lastIndexOf('}');
      if (start !== -1 && end > start) return JSON.parse(text.slice(start, end + 1));
      throw new Error('Malformed JSON');
    }
  }

  function tr(key, fallback) {
    return app.I18n && typeof app.I18n.t === 'function' ? app.I18n.t(key) : fallback;
  }

  function mapHttpError(status, bodyText) {
    var lower = (bodyText || '').toLowerCase();
    if (status === 401 || status === 403 || lower.indexOf('api_key_invalid') !== -1 || lower.indexOf('invalid api key') !== -1) {
      return new StudyAIError('auth', tr('err.authRejected', "That secret study key wasn't accepted. Check for extra spaces or paste a fresh key."), true);
    }
    if (status === 429) {
      return new StudyAIError('rate_limit', tr('err.rateLimit', 'The AI service is busy right now. Wait 30 seconds and try again.'), true);
    }
    if (status === 404) {
      return new StudyAIError('config', tr('err.configNotFound', 'The selected AI model or web address was not found. Check Advanced options.'), true);
    }
    return new StudyAIError('network', tr('err.network', "Couldn't reach the AI service right now. Check your internet connection or settings."), true);
  }

  function extractTextFromProviderJson(provider, json) {
    if (!json || typeof json !== 'object') return '';
    if (provider === 'gemini') {
      var candidate = Array.isArray(json.candidates) ? json.candidates[0] : null;
      var parts = candidate && candidate.content && Array.isArray(candidate.content.parts)
        ? candidate.content.parts
        : null;
      if (!parts || parts.length === 0) return '';
      return parts
        .map(function (p) { return p && typeof p.text === 'string' ? p.text : ''; })
        .join('')
        .trim();
    }
    var choice = Array.isArray(json.choices) ? json.choices[0] : null;
    if (!choice || !choice.message || typeof choice.message.content !== 'string') return '';
    return choice.message.content.trim();
  }

  async function callProviderOnce(config, systemPrompt, userPrompt, signal, timeoutMs) {
    var controller = new AbortController();
    var timedOut = false;
    var timer = window.setTimeout(function () {
      timedOut = true;
      controller.abort();
    }, timeoutMs || 45000);

    var onExternalAbort = function () { controller.abort(); };
    if (signal) {
      if (signal.aborted) {
        window.clearTimeout(timer);
        throw new StudyAIError('aborted', tr('err.aborted', 'Request cancelled.'), true);
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      var req;
      if (config.provider === 'gemini') {
        var geminiBase = (config.baseUrl || app.Storage.PROVIDER_DEFAULTS.gemini.defaultBaseUrl).replace(/\/+$/, '');
        if (!isValidHttpUrl(geminiBase)) {
          throw new StudyAIError('config', tr('err.badUrl', 'Check the custom service web address in AI settings.'), true);
        }
        req = {
          url: geminiBase + '/' + encodeURIComponent(config.model || 'gemini-2.5-flash') + ':generateContent',
          init: {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
            })
          }
        };
      } else {
        var openAIBase = config.provider === 'openai'
          ? (config.baseUrl || app.Storage.PROVIDER_DEFAULTS.openai.defaultBaseUrl)
          : config.baseUrl;
        openAIBase = (openAIBase || '').replace(/\/+$/, '');
        if (!isValidHttpUrl(openAIBase)) {
          throw new StudyAIError('config', tr('err.needCompatUrl', 'Add a valid web address for your compatible AI service in Advanced options.'), true);
        }
        req = {
          url: openAIBase,
          init: {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + config.apiKey },
            body: JSON.stringify({
              model: config.model || app.Storage.PROVIDER_DEFAULTS[config.provider].defaultModel,
              temperature: 0.2,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
              ],
              response_format: { type: 'json_object' }
            })
          }
        };
      }

      req.init.signal = controller.signal;
      var res;
      try {
        res = await window.fetch(req.url, req.init);
      } catch (fetchErr) {
        if (signal && signal.aborted) throw new StudyAIError('aborted', tr('err.aborted', 'Request cancelled.'), true);
        if (timedOut) throw new StudyAIError('timeout', tr('err.timeout', 'The AI took too long to reply. Please try again.'), true);
        throw new StudyAIError('network', tr('err.network', "Couldn't reach the AI service right now. Check your internet connection or settings."), true);
      }

      if (!res.ok) {
        var errBody = await res.text().catch(function () { return ''; });
        throw mapHttpError(res.status, errBody);
      }

      var json = await res.json();
      var text = extractTextFromProviderJson(config.provider, json);
      if (!text) {
        throw new StudyAIError('format', tr('err.emptyAi', 'The AI returned an empty response. Click Try Again.'), true);
      }
      return text;
    } finally {
      window.clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  }

  async function requestStructuredJSON(options) {
    var config = options.config;
    if (!config || !config.apiKey) {
      throw new StudyAIError('auth', tr('err.needKey', 'Connect your secret study key before continuing.'), true);
    }

    for (var attempt = 0; attempt < 2; attempt++) {
      var prompt = attempt === 0
        ? options.userPrompt
        : options.userPrompt + '\n\nCORRECTION: Return valid JSON matching the exact schema with no extra text.';
      var text = await callProviderOnce(config, options.systemPrompt, prompt, options.signal, options.timeoutMs);
      try {
        var parsed = extractJSONObject(text);
        var val = options.validator(parsed);
        if (val && val.valid) return val.data;
      } catch (_err) {
        // Retry once with explicit JSON correction prompt
      }
    }
    throw new StudyAIError('format', tr('err.badFormat', 'The AI response got cut off or had an unexpected format. Click Try Again.'), true);
  }

  app.AIClient = {
    StudyAIError: StudyAIError,
    validateGeneratedExam: validateGeneratedExam,
    requestStructuredJSON: requestStructuredJSON
  };
})(window.StudyApp = window.StudyApp || {});
