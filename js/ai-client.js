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

  function normalizeGeminiBaseUrl(rawUrl) {
    var trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) return app.Storage.PROVIDER_DEFAULTS.gemini.defaultBaseUrl;
    if (/\/v1(?:beta|alpha)?$/i.test(trimmed)) {
      return trimmed + '/models';
    }
    return trimmed;
  }

  function normalizeGeminiModel(rawModel) {
    var model = (rawModel || '').trim() || app.Storage.PROVIDER_DEFAULTS.gemini.defaultModel;
    model = model.replace(/^models\//i, '');
    model = model.replace(/:(?:generateContent|streamGenerateContent)$/i, '');
    return model || app.Storage.PROVIDER_DEFAULTS.gemini.defaultModel;
  }

  function normalizeOpenAIChatUrl(rawUrl) {
    var trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    try {
      var parsed = new URL(trimmed);
      var path = (parsed.pathname || '').replace(/\/+$/, '');
      if (path === '') {
        parsed.pathname = '/v1/chat/completions';
        return parsed.toString();
      }
      if (/\/(?:v1|openai\/v1|api\/v1|v1beta\/openai|compatible-mode\/v1|api\/paas\/v4)$/i.test(path)) {
        parsed.pathname = path + '/chat/completions';
        return parsed.toString();
      }
      return trimmed;
    } catch (_err) {
      return trimmed;
    }
  }

  function sanitizeConfig(rawConfig) {
    if (!rawConfig || typeof rawConfig !== 'object') return null;
    var provider = rawConfig.provider || 'gemini';
    var defaults = app.Storage.PROVIDER_DEFAULTS[provider] || app.Storage.PROVIDER_DEFAULTS.compatible;
    var key = app.Storage && typeof app.Storage.sanitizeApiKey === 'function'
      ? app.Storage.sanitizeApiKey(rawConfig.apiKey)
      : (typeof rawConfig.apiKey === 'string' ? rawConfig.apiKey.trim() : '');
    return {
      provider: provider,
      apiKey: key,
      model: isNonEmptyString(rawConfig.model) ? rawConfig.model.trim() : defaults.defaultModel,
      baseUrl: typeof rawConfig.baseUrl === 'string' ? rawConfig.baseUrl.trim() : ''
    };
  }

  function normalizeQuestionType(rawType) {
    if (typeof rawType !== 'string') return '';
    var norm = rawType.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (norm === 'multiple_choice' || norm === 'mcq' || norm === 'choice') return 'multiple_choice';
    if (norm === 'short_answer' || norm === 'written' || norm === 'written_answer' || norm === 'open' || norm === 'free_response') {
      return 'short_answer';
    }
    return '';
  }

  function coerceOptionStrings(arr) {
    if (!Array.isArray(arr)) return [];
    return arr
      .map(function (item) {
        if (typeof item === 'string') return item.trim();
        if (typeof item === 'number' || typeof item === 'boolean') return String(item);
        return '';
      })
      .filter(function (s) { return s.length > 0; });
  }

  function resolveCorrectIndex(rawIdx, rawAnswer, optionCount) {
    if (typeof rawIdx === 'number' && Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < optionCount) {
      return rawIdx;
    }
    if (typeof rawIdx === 'string' && /^\s*\d+\s*$/.test(rawIdx)) {
      var parsed = parseInt(rawIdx.trim(), 10);
      if (parsed >= 0 && parsed < optionCount) return parsed;
    }
    var letterSrc = typeof rawIdx === 'string' ? rawIdx : (typeof rawAnswer === 'string' ? rawAnswer : '');
    var letterMatch = letterSrc.trim().toUpperCase().match(/^([A-D])(?:\b|[.)])/);
    if (letterMatch) {
      var code = letterMatch[1].charCodeAt(0) - 65;
      if (code >= 0 && code < optionCount) return code;
    }
    return 0;
  }

  function validateGeneratedExam(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, reason: 'Root must be an object.' };
    }
    var examTitle = isNonEmptyString(raw.examTitle)
      ? raw.examTitle.trim()
      : (isNonEmptyString(raw.title) ? raw.title.trim() : '');
    if (!examTitle) return { valid: false, reason: 'examTitle required.' };

    var fallbackLang = app.I18n && typeof app.I18n.getLanguage === 'function' ? app.I18n.getLanguage() : 'en';
    var detectedLanguage = isNonEmptyString(raw.detectedLanguage) ? raw.detectedLanguage.trim() : fallbackLang;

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
      var qType = normalizeQuestionType(q.type);
      if (!qType) {
        qType = Array.isArray(q.options) && q.options.length >= 2 ? 'multiple_choice' : 'short_answer';
      }
      var promptText = isNonEmptyString(q.prompt)
        ? q.prompt.trim()
        : (isNonEmptyString(q.question) ? q.question.trim() : (isNonEmptyString(q.text) ? q.text.trim() : ''));
      if (!promptText) return { valid: false, reason: 'Missing prompt on Q' + (i + 1) };

      var topicTag = isNonEmptyString(q.topicTag) ? q.topicTag.trim() : (topTopics[0] || 'General');
      seenTopics[topicTag] = true;

      var explanation = isNonEmptyString(q.explanation)
        ? q.explanation.trim()
        : (isNonEmptyString(q.expectedAnswer) ? q.expectedAnswer.trim() : 'Review the cited section of your notes.');
      var sourceExcerpt = isNonEmptyString(q.sourceExcerpt) ? q.sourceExcerpt.trim() : '';

      if (qType === 'multiple_choice') {
        var opts = coerceOptionStrings(q.options);
        if (opts.length < 2) return { valid: false, reason: 'MC needs at least 2 options on Q' + (i + 1) };
        var idx = resolveCorrectIndex(q.correctIndex, q.correctAnswer, opts.length);
        if (opts.length > 4) {
          if (idx >= 4) idx = 0;
          opts = opts.slice(0, 4);
        }

        normalizedQuestions.push({
          id: isNonEmptyString(q.id) ? q.id.trim() : 'q' + (i + 1),
          type: 'multiple_choice',
          topicTag: topicTag,
          prompt: promptText,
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
          prompt: promptText,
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
        examTitle: examTitle,
        detectedLanguage: detectedLanguage,
        topics: topicsList,
        questions: normalizedQuestions
      }
    };
  }

  function extractJSONObject(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) throw new Error('Empty text');
    var stripped = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    var text = stripped.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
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

  function extractErrorText(bodyText) {
    if (!bodyText || typeof bodyText !== 'string') return '';
    try {
      var parsed = JSON.parse(bodyText);
      if (parsed && parsed.error && typeof parsed.error.message === 'string') return parsed.error.message;
      if (parsed && typeof parsed.message === 'string') return parsed.message;
    } catch (_err) {}
    return bodyText;
  }

  function isCreditError(status, lower) {
    return status === 402 ||
      lower.indexOf('insufficient_quota') !== -1 ||
      lower.indexOf('insufficient credits') !== -1 ||
      lower.indexOf('more credits') !== -1 ||
      lower.indexOf('exceeded your current quota') !== -1 ||
      lower.indexOf('payment required') !== -1 ||
      lower.indexOf('credit balance') !== -1;
  }

  function mapHttpError(status, bodyText) {
    var msg = extractErrorText(bodyText);
    var lower = (msg || '').toLowerCase();

    if (isCreditError(status, lower)) {
      return new StudyAIError('credits', tr('err.credits', "This AI account has no remaining credits or reached its free limit. Try OpenRouter's free model (openrouter/free) or check AI settings."), true);
    }
    if (status === 401 || status === 403 || lower.indexOf('api_key_invalid') !== -1 || lower.indexOf('invalid api key') !== -1 || lower.indexOf('invalid_api_key') !== -1 || lower.indexOf('incorrect api key') !== -1 || lower.indexOf('user not found') !== -1) {
      return new StudyAIError('auth', tr('err.authRejected', "That secret study key wasn't accepted. Check for extra spaces, make sure you chose the matching AI service, or paste a fresh key."), true);
    }
    if (status === 413 || lower.indexOf('context_length') !== -1 || lower.indexOf('maximum context') !== -1 || lower.indexOf('too many tokens') !== -1 || lower.indexOf('request entity too large') !== -1) {
      return new StudyAIError('length', tr('err.tooLong', 'Your study material is a bit too long for this AI model. Try shortening it or splitting it into smaller parts.'), true);
    }
    if (status === 429) {
      return new StudyAIError('rate_limit', tr('err.rateLimit', 'The AI service is busy right now. Wait a few seconds and try again.'), true);
    }
    if (status === 404 || lower.indexOf('model_not_found') !== -1 || lower.indexOf('model not found') !== -1 || lower.indexOf('does not exist') !== -1 || lower.indexOf('not found for api version') !== -1) {
      return new StudyAIError('config', tr('err.configNotFound', 'The selected AI model or web address was not found. Check Advanced options.'), true);
    }
    if (status === 400 || status === 422) {
      return new StudyAIError('config', tr('err.badRequest', 'The AI service rejected this request. Check the selected model name or AI settings.'), true);
    }
    if (status >= 500 && status <= 599) {
      return new StudyAIError('server', tr('err.server', 'The AI service is temporarily unavailable. Try again in a moment.'), true);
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
    if (!choice || !choice.message) return '';
    var content = choice.message.content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      return content
        .map(function (part) {
          if (typeof part === 'string') return part;
          if (part && typeof part.text === 'string') return part.text;
          return '';
        })
        .join('')
        .trim();
    }
    return '';
  }

  function buildProviderRequest(config, systemPrompt, userPrompt, opts) {
    var options = opts || {};
    var omitResponseFormat = Boolean(options.omitResponseFormat);
    var mergeSystemPrompt = Boolean(options.mergeSystemPrompt);
    var maxTokens = typeof options.maxTokens === 'number' && options.maxTokens > 0 ? options.maxTokens : null;

    if (config.provider === 'gemini') {
      var geminiBase = normalizeGeminiBaseUrl(config.baseUrl);
      if (!isValidHttpUrl(geminiBase)) {
        throw new StudyAIError('config', tr('err.badUrl', 'Check the custom service web address in AI settings.'), true);
      }
      var geminiModel = normalizeGeminiModel(config.model);
      var combinedUser = mergeSystemPrompt && systemPrompt ? systemPrompt + '\n\n' + userPrompt : userPrompt;
      var genConfig = { temperature: 0.2 };
      if (!omitResponseFormat) genConfig.responseMimeType = 'application/json';
      if (maxTokens) genConfig.maxOutputTokens = maxTokens;

      var geminiPayload = {
        contents: [{ role: 'user', parts: [{ text: combinedUser }] }],
        generationConfig: genConfig
      };
      if (!mergeSystemPrompt && systemPrompt) {
        geminiPayload.systemInstruction = { parts: [{ text: systemPrompt }] };
      }

      return {
        url: geminiBase + '/' + encodeURIComponent(geminiModel) + ':generateContent',
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
          body: JSON.stringify(geminiPayload)
        }
      };
    }

    var providerDefaults = app.Storage.PROVIDER_DEFAULTS[config.provider] || app.Storage.PROVIDER_DEFAULTS.compatible;
    var rawOpenAIBase = config.provider === 'compatible'
      ? config.baseUrl
      : (config.baseUrl || providerDefaults.defaultBaseUrl);
    var openAIBase = normalizeOpenAIChatUrl(rawOpenAIBase);
    if (!isValidHttpUrl(openAIBase)) {
      throw new StudyAIError('config', tr('err.needCompatUrl', 'Add a valid web address for your compatible AI service in Advanced options.'), true);
    }

    var headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + config.apiKey
    };
    if (config.provider === 'openrouter') {
      headers['X-Title'] = 'OpenStudy';
      if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
        headers['HTTP-Referer'] = window.location.origin;
      }
    }

    var messages = mergeSystemPrompt
      ? [{ role: 'user', content: (systemPrompt ? systemPrompt + '\n\n' : '') + userPrompt }]
      : [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ];

    var bodyObj = {
      model: config.model || providerDefaults.defaultModel,
      temperature: 0.2,
      messages: messages
    };
    if (!omitResponseFormat) {
      bodyObj.response_format = { type: 'json_object' };
    }
    if (maxTokens) {
      bodyObj.max_tokens = maxTokens;
    }

    return {
      url: openAIBase,
      init: {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(bodyObj)
      }
    };
  }

  function shouldRetryWithoutSystem(bodyText) {
    var lower = (bodyText || '').toLowerCase();
    return lower.indexOf('systeminstruction') !== -1 ||
      lower.indexOf('system_instruction') !== -1 ||
      lower.indexOf('developer instruction') !== -1 ||
      (lower.indexOf('system') !== -1 && (lower.indexOf('not supported') !== -1 || lower.indexOf('not enabled') !== -1 || lower.indexOf('invalid role') !== -1));
  }

  async function executeProviderFetch(config, systemPrompt, userPrompt, signal, timeoutMs, opts) {
    var controller = new AbortController();
    var timedOut = false;
    var timer = window.setTimeout(function () {
      timedOut = true;
      controller.abort();
    }, timeoutMs || 60000);

    var onExternalAbort = function () { controller.abort(); };
    if (signal) {
      if (signal.aborted) {
        window.clearTimeout(timer);
        throw new StudyAIError('aborted', tr('err.aborted', 'Request cancelled.'), true);
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      var req = buildProviderRequest(config, systemPrompt, userPrompt, opts);
      req.init.signal = controller.signal;
      var res;
      try {
        res = await window.fetch(req.url, req.init);
      } catch (_fetchErr) {
        if (signal && signal.aborted) throw new StudyAIError('aborted', tr('err.aborted', 'Request cancelled.'), true);
        if (timedOut) throw new StudyAIError('timeout', tr('err.timeout', 'The AI took too long to reply. Please try again.'), true);
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          throw new StudyAIError('network', tr('err.offline', 'You appear to be offline. Reconnect to the internet and try again.'), true);
        }
        throw new StudyAIError('network', tr('err.network', "Couldn't reach the AI service right now. Check your internet connection or settings."), true);
      }

      if (!res.ok) {
        var errBody = await res.text().catch(function () { return ''; });
        return { ok: false, status: res.status, bodyText: errBody };
      }

      var json = await res.json().catch(function () { return null; });
      if (!json) {
        throw new StudyAIError('format', tr('err.emptyAi', 'The AI returned an empty response. Click Try Again.'), true);
      }
      if (json.error) {
        var errCode = typeof json.error.code === 'number' ? json.error.code : 400;
        var errMsg = JSON.stringify(json.error);
        return { ok: false, status: errCode, bodyText: errMsg };
      }
      var text = extractTextFromProviderJson(config.provider, json);
      if (!text) {
        throw new StudyAIError('format', tr('err.emptyAi', 'The AI returned an empty response. Click Try Again.'), true);
      }
      return { ok: true, text: text };
    } finally {
      window.clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  }

  async function callProviderOnce(rawConfig, systemPrompt, userPrompt, signal, timeoutMs, callOpts) {
    var config = sanitizeConfig(rawConfig);
    var opts = callOpts ? Object.assign({}, callOpts) : {};
    var result = await executeProviderFetch(config, systemPrompt, userPrompt, signal, timeoutMs, opts);

    if (!result.ok && (result.status === 400 || result.status === 422) && !opts.omitResponseFormat) {
      var retryOpts = Object.assign({}, opts, {
        omitResponseFormat: true,
        mergeSystemPrompt: opts.mergeSystemPrompt || shouldRetryWithoutSystem(result.bodyText)
      });
      result = await executeProviderFetch(config, systemPrompt, userPrompt, signal, timeoutMs, retryOpts);
    }

    if (!result.ok && config.provider === 'openrouter' && config.model !== 'openrouter/free') {
      var lower = (result.bodyText || '').toLowerCase();
      if (isCreditError(result.status, lower) || result.status === 404) {
        var freeConfig = Object.assign({}, config, { model: 'openrouter/free' });
        var freeText = await callProviderOnce(freeConfig, systemPrompt, userPrompt, signal, timeoutMs, opts);
        if (config.model === 'google/gemini-2.5-flash' && app.Storage && typeof app.Storage.saveAIConfig === 'function') {
          app.Storage.saveAIConfig(freeConfig);
        }
        return freeText;
      }
    }

    if (!result.ok) {
      throw mapHttpError(result.status, result.bodyText);
    }
    return result.text;
  }

  async function testConnection(rawConfig, signal) {
    var config = sanitizeConfig(rawConfig);
    if (!config || !config.apiKey) {
      throw new StudyAIError('auth', tr('err.needKey', 'Connect your secret study key before continuing.'), true);
    }
    await callProviderOnce(
      config,
      'Return only valid JSON.',
      'Reply with {"ok":true}',
      signal,
      18000,
      { maxTokens: 32 }
    );
    return { ok: true, config: config };
  }

  async function requestStructuredJSON(options) {
    var config = sanitizeConfig(options.config);
    if (!config || !config.apiKey) {
      throw new StudyAIError('auth', tr('err.needKey', 'Connect your secret study key before continuing.'), true);
    }

    var lastText = '';
    for (var attempt = 0; attempt < 2; attempt++) {
      var prompt = attempt === 0
        ? options.userPrompt
        : options.userPrompt + '\n\nCORRECTION: Return valid JSON matching the exact schema with no extra text.';
      lastText = await callProviderOnce(
        config,
        options.systemPrompt,
        prompt,
        options.signal,
        options.timeoutMs || 60000
      );
      try {
        var parsed = extractJSONObject(lastText);
        var val = options.validator(parsed);
        if (val && val.valid) return val.data;
      } catch (_err) {
        // Retry once with explicit JSON correction prompt
      }
    }
    throw new StudyAIError('format', tr('err.badFormat', 'The AI response got cut off or had an unexpected format. Click Try Again.'), true);
  }

  var OR_AUTH_SESSION_KEY = 'openstudy_or_auth_v1';
  var OR_AUTH_URL = 'https://openrouter.ai/auth';
  var OR_KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys';

  function bytesToBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return window.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function isOneClickAuthSupported() {
    if (typeof window === 'undefined' || !window.location) return false;
    var proto = window.location.protocol;
    var isWebOrigin = proto === 'https:' || proto === 'http:';
    var hasCrypto = Boolean(window.crypto && window.crypto.getRandomValues && window.crypto.subtle && typeof TextEncoder !== 'undefined');
    return isWebOrigin && hasCrypto;
  }

  async function startOpenRouterSignIn(options) {
    if (!isOneClickAuthSupported()) {
      throw new StudyAIError('config', tr('modal.ai.fileNotice', 'One-click sign-in requires opening OpenStudy via a web link. You can still paste a secret study key manually below.'), true);
    }

    var randomBytes = new Uint8Array(32);
    window.crypto.getRandomValues(randomBytes);
    var verifier = bytesToBase64Url(randomBytes);

    var encoded = new TextEncoder().encode(verifier);
    var digest = await window.crypto.subtle.digest('SHA-256', encoded);
    var challenge = bytesToBase64Url(new Uint8Array(digest));

    try {
      window.sessionStorage.setItem(OR_AUTH_SESSION_KEY, JSON.stringify({
        verifier: verifier,
        returnView: options && options.returnView ? String(options.returnView) : 'home',
        createConfig: options && options.createConfig ? options.createConfig : null,
        createdAt: Date.now()
      }));
    } catch (_err) {
      throw new StudyAIError('config', tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.'), true);
    }

    var callbackUrl = window.location.origin + window.location.pathname;
    var authUrl = OR_AUTH_URL +
      '?callback_url=' + encodeURIComponent(callbackUrl) +
      '&code_challenge=' + encodeURIComponent(challenge) +
      '&code_challenge_method=S256';

    window.location.assign(authUrl);
  }

  function readAndScrubCallbackParams() {
    if (typeof window === 'undefined' || !window.location) return null;
    var search = window.location.search || '';
    if (!search || search.length <= 1) return null;

    var params = new URLSearchParams(search);
    var code = params.get('code');
    var errParam = params.get('error');
    var errDesc = params.get('error_description');

    if (!code && !errParam && !errDesc) return null;

    params.delete('code');
    params.delete('state');
    params.delete('error');
    params.delete('error_description');

    var remaining = params.toString();
    var cleanUrl = window.location.pathname + (remaining ? '?' + remaining : '') + (window.location.hash || '');
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState({}, document.title, cleanUrl);
    }

    return {
      code: code ? code.trim() : '',
      error: errParam ? errParam.trim() : '',
      errorDescription: errDesc ? errDesc.trim() : ''
    };
  }

  async function completeOpenRouterSignInIfPresent() {
    var callback = readAndScrubCallbackParams();
    if (!callback) return { status: 'none' };

    var storedRaw = null;
    try {
      storedRaw = window.sessionStorage.getItem(OR_AUTH_SESSION_KEY);
      window.sessionStorage.removeItem(OR_AUTH_SESSION_KEY);
    } catch (_err) {
      storedRaw = null;
    }

    var stored = null;
    if (storedRaw) {
      try { stored = JSON.parse(storedRaw); }
      catch (_err) { stored = null; }
    }

    var returnView = stored && typeof stored.returnView === 'string' ? stored.returnView : 'home';
    var createConfig = stored && stored.createConfig && typeof stored.createConfig === 'object' ? stored.createConfig : null;

    if (callback.error || !callback.code) {
      return {
        status: 'cancelled',
        returnView: returnView,
        createConfig: createConfig,
        message: tr('modal.ai.errOpenRouterCancelled', 'OpenRouter sign-in was cancelled. You can try again or enter a secret study key manually.')
      };
    }

    if (!stored || !isNonEmptyString(stored.verifier)) {
      return {
        status: 'error',
        returnView: returnView,
        createConfig: createConfig,
        message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
      };
    }

    var controller = new AbortController();
    var timer = window.setTimeout(function () { controller.abort(); }, 20000);

    try {
      var res = await window.fetch(OR_KEYS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: callback.code,
          code_verifier: stored.verifier,
          code_challenge_method: 'S256'
        }),
        signal: controller.signal
      });

      if (!res.ok) {
        return {
          status: 'error',
          returnView: returnView,
          message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
        };
      }

      var data = await res.json();
      var key = data && typeof data.key === 'string' ? data.key.trim() : '';
      if (!key) {
        return {
          status: 'error',
          returnView: returnView,
          message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
        };
      }

      var saved = app.Storage.saveAIConfig({
        provider: 'openrouter',
        apiKey: key,
        model: app.Storage.PROVIDER_DEFAULTS.openrouter.defaultModel,
        baseUrl: ''
      });

      return {
        status: 'connected',
        config: saved,
        returnView: returnView,
        createConfig: createConfig
      };
    } catch (_err) {
      return {
        status: 'error',
        returnView: returnView,
        createConfig: createConfig,
        message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  app.AIClient = {
    StudyAIError: StudyAIError,
    validateGeneratedExam: validateGeneratedExam,
    requestStructuredJSON: requestStructuredJSON,
    testConnection: testConnection,
    normalizeOpenAIChatUrl: normalizeOpenAIChatUrl,
    isOneClickAuthSupported: isOneClickAuthSupported,
    startOpenRouterSignIn: startOpenRouterSignIn,
    hasPendingOpenRouterCallback: function () {
      if (typeof window === 'undefined' || !window.location || !window.location.search) return false;
      var p = new URLSearchParams(window.location.search);
      return p.has('code') || p.has('error');
    },
    completeOpenRouterSignInIfPresent: completeOpenRouterSignInIfPresent
  };
})(window.StudyApp = window.StudyApp || {});
