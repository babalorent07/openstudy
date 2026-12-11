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
    if (app.Storage && typeof app.Storage.isValidAIUrl === 'function') {
      return app.Storage.isValidAIUrl(value);
    }
    if (!isNonEmptyString(value)) return false;
    var trimmed = value.trim();
    if (typeof URL === 'function') {
      try {
        var parsed = new URL(trimmed);
        if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
        if (parsed.protocol === 'http:') {
          var h = parsed.hostname.toLowerCase();
          return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
        }
        return false;
      } catch (_err) {
        return false;
      }
    }
    return /^https:\/\/[^\s/$.?#][^\s]*$/i.test(trimmed) ||
      /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/[^\s]*)?$/i.test(trimmed);
  }

  function normalizeForMatch(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function excerptMatchesNotes(excerpt, notes) {
    var normExcerpt = normalizeForMatch(excerpt);
    var normNotes = normalizeForMatch(notes);
    if (!normExcerpt || !normNotes) return false;
    if (normNotes.indexOf(normExcerpt) !== -1) return true;
    var words = normExcerpt.split(' ').filter(function (w) { return w.length >= 3; });
    if (words.length === 0) {
      words = normExcerpt.split(' ').filter(Boolean);
    }
    if (words.length === 0) return false;
    var noteWords = Object.create(null);
    normNotes.split(' ').forEach(function (w) { if (w) noteWords[w] = true; });
    var matched = 0;
    words.forEach(function (w) {
      if (noteWords[w] || normNotes.indexOf(w) !== -1) matched++;
    });
    return (matched / words.length) >= 0.5;
  }

  function ensureUniqueId(rawId, seenIds, fallbackIndex) {
    var base = isNonEmptyString(rawId) ? rawId.trim() : ('q' + fallbackIndex);
    var candidate = base;
    var suffix = 2;
    while (seenIds[candidate]) {
      candidate = base + '_' + suffix;
      suffix++;
    }
    seenIds[candidate] = true;
    return candidate;
  }

  function validateGeneratedExam(raw, options) {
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
    var seenIds = Object.create(null);
    topTopics.forEach(function (t) { seenTopics[t] = true; });

    var notesText = options && typeof options.notes === 'string' ? options.notes.trim() : '';
    var hasImages = Boolean(options && options.hasImages);
    var shouldCheckExcerpts = notesText.length >= 40 && !hasImages;
    var excerptMatchesCount = 0;

    for (var i = 0; i < raw.questions.length; i++) {
      var q = raw.questions[i];
      if (!q || typeof q !== 'object') return { valid: false, reason: 'Invalid question ' + (i + 1) };
      var qType = q.type;
      if (qType !== 'multiple_choice' && qType !== 'short_answer' && qType !== 'fill_blank' && qType !== 'true_false') {
        return { valid: false, reason: 'Invalid type on Q' + (i + 1) };
      }
      if (!isNonEmptyString(q.prompt)) return { valid: false, reason: 'Missing prompt on Q' + (i + 1) };

      var topicTag = isNonEmptyString(q.topicTag) ? q.topicTag.trim() : (topTopics[0] || 'General');
      seenTopics[topicTag] = true;

      var explanation = isNonEmptyString(q.explanation)
        ? q.explanation.trim()
        : (isNonEmptyString(q.expectedAnswer) ? q.expectedAnswer.trim() : 'Review the cited section of your notes.');
      var sourceExcerpt = isNonEmptyString(q.sourceExcerpt) ? q.sourceExcerpt.trim() : '';

      if (shouldCheckExcerpts) {
        if (!sourceExcerpt) {
          return { valid: false, reason: 'Missing sourceExcerpt on Q' + (i + 1) };
        }
        if (excerptMatchesNotes(sourceExcerpt, notesText)) {
          excerptMatchesCount++;
        }
      }

      var qId = ensureUniqueId(q.id, seenIds, i + 1);

      if (qType === 'multiple_choice') {
        var opts = cleanStringArray(q.options);
        if (opts.length !== 4) return { valid: false, reason: 'MC needs 4 options on Q' + (i + 1) };
        if (typeof q.correctIndex !== 'number' || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
          return { valid: false, reason: 'Invalid correctIndex on Q' + (i + 1) };
        }

        normalizedQuestions.push({
          id: qId,
          type: 'multiple_choice',
          topicTag: topicTag,
          prompt: q.prompt.trim(),
          options: opts,
          correctIndex: q.correctIndex,
          correctBool: null,
          expectedAnswer: null,
          keyPoints: null,
          explanation: explanation,
          sourceExcerpt: sourceExcerpt
        });
      } else if (qType === 'true_false') {
        if (typeof q.correctBool !== 'boolean') {
          return { valid: false, reason: 'Invalid correctBool on Q' + (i + 1) };
        }
        normalizedQuestions.push({
          id: qId,
          type: 'true_false',
          topicTag: topicTag,
          prompt: q.prompt.trim(),
          options: null,
          correctIndex: null,
          correctBool: q.correctBool,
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
          id: qId,
          type: qType,
          topicTag: topicTag,
          prompt: q.prompt.trim(),
          options: null,
          correctIndex: null,
          correctBool: null,
          expectedAnswer: expected,
          keyPoints: keyPts,
          explanation: explanation,
          sourceExcerpt: sourceExcerpt
        });
      }
    }

    if (shouldCheckExcerpts) {
      var minMatched = Math.ceil(normalizedQuestions.length * 0.6);
      if (excerptMatchesCount < minMatched) {
        return { valid: false, reason: 'sourceExcerpt quotes do not match the provided study notes.' };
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

  function validateGeneratedFlashcards(raw, options) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, reason: 'Root must be an object.' };
    }
    if (!Array.isArray(raw.cards) || raw.cards.length === 0) {
      return { valid: false, reason: 'Cards array required.' };
    }
    var seenIds = Object.create(null);
    var notesText = options && typeof options.notes === 'string' ? options.notes.trim() : '';
    var shouldCheck = notesText.length >= 40;
    var matchCount = 0;
    var cards = [];

    for (var i = 0; i < raw.cards.length; i++) {
      var c = raw.cards[i];
      if (!c || typeof c !== 'object') continue;
      if (!isNonEmptyString(c.front) || !isNonEmptyString(c.back)) continue;
      var excerpt = isNonEmptyString(c.sourceExcerpt) ? c.sourceExcerpt.trim() : '';
      if (shouldCheck && excerpt && excerptMatchesNotes(excerpt, notesText)) matchCount++;
      cards.push({
        id: ensureUniqueId(c.id, seenIds, i + 1),
        topicTag: isNonEmptyString(c.topicTag) ? c.topicTag.trim() : 'General',
        front: c.front.trim(),
        back: c.back.trim(),
        sourceExcerpt: excerpt
      });
    }

    if (cards.length === 0) return { valid: false, reason: 'No valid flashcards generated.' };
    if (shouldCheck && matchCount < Math.ceil(cards.length * 0.5)) {
      return { valid: false, reason: 'Flashcard excerpts do not match notes.' };
    }
    return {
      valid: true,
      data: {
        detectedLanguage: isNonEmptyString(raw.detectedLanguage) ? raw.detectedLanguage.trim() : 'en',
        cards: cards
      }
    };
  }

  function validateGeneratedCramSheet(raw, options) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, reason: 'Root must be an object.' };
    }
    if (!isNonEmptyString(raw.title) || !isNonEmptyString(raw.overview)) {
      return { valid: false, reason: 'title and overview required.' };
    }
    var cleanTerms = Array.isArray(raw.keyTerms)
      ? raw.keyTerms.filter(function (x) { return x && isNonEmptyString(x.term) && isNonEmptyString(x.definition); }).map(function (x) {
          return {
            term: x.term.trim(),
            definition: x.definition.trim(),
            sourceExcerpt: isNonEmptyString(x.sourceExcerpt) ? x.sourceExcerpt.trim() : ''
          };
        })
      : [];
    var cleanFormulas = Array.isArray(raw.formulasAndRules)
      ? raw.formulasAndRules.filter(function (x) { return x && isNonEmptyString(x.label) && (isNonEmptyString(x.expression) || isNonEmptyString(x.explanation)); }).map(function (x) {
          return {
            label: x.label.trim(),
            expression: isNonEmptyString(x.expression) ? x.expression.trim() : '',
            explanation: isNonEmptyString(x.explanation) ? x.explanation.trim() : '',
            sourceExcerpt: isNonEmptyString(x.sourceExcerpt) ? x.sourceExcerpt.trim() : ''
          };
        })
      : [];
    var cleanPitfalls = Array.isArray(raw.commonPitfalls)
      ? raw.commonPitfalls.filter(function (x) { return x && isNonEmptyString(x.pitfall) && isNonEmptyString(x.tip); }).map(function (x) {
          return {
            pitfall: x.pitfall.trim(),
            tip: x.tip.trim(),
            sourceExcerpt: isNonEmptyString(x.sourceExcerpt) ? x.sourceExcerpt.trim() : ''
          };
        })
      : [];

    if (cleanTerms.length === 0 && cleanFormulas.length === 0 && cleanPitfalls.length === 0) {
      return { valid: false, reason: 'Cram sheet requires at least one section.' };
    }

    var notesText = options && typeof options.notes === 'string' ? options.notes.trim() : '';
    var hasImages = Boolean(options && options.hasImages);
    if (notesText.length >= 40 && !hasImages) {
      var allItems = cleanTerms.concat(cleanFormulas).concat(cleanPitfalls);
      var matchedCount = 0;
      allItems.forEach(function (it) {
        if (it.sourceExcerpt && excerptMatchesNotes(it.sourceExcerpt, notesText)) matchedCount++;
      });
      if (matchedCount < Math.ceil(allItems.length * 0.5)) {
        return { valid: false, reason: 'Cram sheet excerpts do not match the provided study notes.' };
      }
    }

    return {
      valid: true,
      data: {
        detectedLanguage: isNonEmptyString(raw.detectedLanguage) ? raw.detectedLanguage.trim() : 'en',
        title: raw.title.trim(),
        overview: raw.overview.trim(),
        keyTerms: cleanTerms,
        formulasAndRules: cleanFormulas,
        commonPitfalls: cleanPitfalls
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
    if (provider === 'anthropic') {
      var blocks = Array.isArray(json.content) ? json.content : null;
      if (!blocks || blocks.length === 0) return '';
      return blocks
        .map(function (b) { return b && b.type === 'text' && typeof b.text === 'string' ? b.text : ''; })
        .join('')
        .trim();
    }
    var choice = Array.isArray(json.choices) ? json.choices[0] : null;
    if (!choice || !choice.message || typeof choice.message.content !== 'string') return '';
    return choice.message.content.trim();
  }

  async function callProviderOnce(config, systemPrompt, userPrompt, signal, timeoutMs, images) {
    var controller = typeof AbortController === 'function'
      ? new AbortController()
      : { signal: undefined, abort: function () {} };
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

    var safeImages = Array.isArray(images)
      ? images.filter(function (img) { return img && isNonEmptyString(img.mimeType) && isNonEmptyString(img.base64Data); })
      : [];

    try {
      var req;
      if (config.provider === 'gemini') {
        var geminiBase = (config.baseUrl || app.Storage.PROVIDER_DEFAULTS.gemini.defaultBaseUrl).replace(/\/+$/, '');
        if (!isValidHttpUrl(geminiBase)) {
          throw new StudyAIError('config', tr('err.badUrl', 'Check the custom service web address in AI settings.'), true);
        }
        var geminiParts = [{ text: userPrompt }];
        safeImages.forEach(function (img) {
          geminiParts.push({ inlineData: { mimeType: img.mimeType, data: img.base64Data } });
        });
        req = {
          url: geminiBase + '/' + encodeURIComponent(config.model || 'gemini-2.5-flash') + ':generateContent',
          init: {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: geminiParts }],
              generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
            })
          }
        };
      } else if (config.provider === 'anthropic') {
        var anthropicBase = (config.baseUrl || app.Storage.PROVIDER_DEFAULTS.anthropic.defaultBaseUrl).replace(/\/+$/, '');
        if (!isValidHttpUrl(anthropicBase)) {
          throw new StudyAIError('config', tr('err.badUrl', 'Check the custom service web address in AI settings.'), true);
        }
        var anthropicContent = [{ type: 'text', text: userPrompt }];
        safeImages.forEach(function (img) {
          anthropicContent.push({
            type: 'image',
            source: { type: 'base64', media_type: img.mimeType, data: img.base64Data }
          });
        });
        req = {
          url: anthropicBase,
          init: {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': config.apiKey,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
              model: config.model || app.Storage.PROVIDER_DEFAULTS.anthropic.defaultModel,
              max_tokens: 4096,
              temperature: 0.2,
              system: systemPrompt,
              messages: [{ role: 'user', content: anthropicContent }]
            })
          }
        };
      } else {
        var providerDefaults = app.Storage.PROVIDER_DEFAULTS[config.provider] || app.Storage.PROVIDER_DEFAULTS.compatible;
        var openAIBase = config.provider === 'compatible'
          ? config.baseUrl
          : (config.baseUrl || providerDefaults.defaultBaseUrl);
        openAIBase = (openAIBase || '').replace(/\/+$/, '');
        if (!isValidHttpUrl(openAIBase)) {
          throw new StudyAIError('config', tr('err.needCompatUrl', 'Add a valid web address for your compatible AI service in AI settings.'), true);
        }
        var headers = { 'Content-Type': 'application/json' };
        if (config.apiKey && config.apiKey.trim()) {
          headers['Authorization'] = 'Bearer ' + config.apiKey.trim();
        }
        if (config.provider === 'openrouter') {
          headers['X-Title'] = 'OpenStudy';
        }
        var userContent = safeImages.length > 0
          ? [{ type: 'text', text: userPrompt }].concat(safeImages.map(function (img) {
              return { type: 'image_url', image_url: { url: 'data:' + img.mimeType + ';base64,' + img.base64Data } };
            }))
          : userPrompt;
        var bodyPayload = {
          model: config.model || providerDefaults.defaultModel,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
          ]
        };
        if (config.provider !== 'compatible') {
          bodyPayload.response_format = { type: 'json_object' };
        }
        req = {
          url: openAIBase,
          init: {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(bodyPayload)
          }
        };
      }

      req.init.signal = controller.signal;
      var res;
      try {
        res = await window.fetch(req.url, req.init);
      } catch (_fetchErr) {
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
    var connected = app.Storage && typeof app.Storage.isAIConnected === 'function'
      ? app.Storage.isAIConnected(config)
      : Boolean(config && config.apiKey);
    if (!connected) {
      throw new StudyAIError('auth', tr('err.needKey', 'Connect your secret study key before continuing.'), true);
    }

    var lastValidationReason = '';
    for (var attempt = 0; attempt < 2; attempt++) {
      var prompt = attempt === 0
        ? options.userPrompt
        : options.userPrompt + '\n\nCORRECTION: Return valid JSON matching the exact schema with verbatim sourceExcerpts and no extra text.' +
          (lastValidationReason ? ' Fix: ' + lastValidationReason : '');
      var text = await callProviderOnce(config, options.systemPrompt, prompt, options.signal, options.timeoutMs, options.images);
      try {
        var parsed = extractJSONObject(text);
        var val = options.validator(parsed);
        if (val && val.valid) return val.data;
        lastValidationReason = val && val.reason ? String(val.reason) : '';
      } catch (_err) {
        lastValidationReason = 'Invalid JSON syntax';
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
          createConfig: createConfig,
          message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
        };
      }

      var data = await res.json();
      var key = data && typeof data.key === 'string' ? data.key.trim() : '';
      if (!key) {
        return {
          status: 'error',
          returnView: returnView,
          createConfig: createConfig,
          message: tr('modal.ai.errOpenRouterFailed', 'Could not complete sign-in with OpenRouter. Please try again or enter a secret study key manually.')
        };
      }

      var saved = app.Storage.saveAIConfig({
        provider: 'openrouter',
        apiKey: key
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
    excerptMatchesNotes: excerptMatchesNotes,
    validateGeneratedExam: validateGeneratedExam,
    validateGeneratedFlashcards: validateGeneratedFlashcards,
    validateGeneratedCramSheet: validateGeneratedCramSheet,
    requestStructuredJSON: requestStructuredJSON,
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
