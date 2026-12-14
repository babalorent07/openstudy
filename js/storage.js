(function (app) {
  'use strict';

  var AI_CONFIG_KEY = 'openstudy_ai_config_v1';
  var SESSION_KEY = 'openstudy_session_v1';
  var HISTORY_KEY = 'openstudy_history_v1';
  var META_KEY = 'openstudy_meta_v1';
  var STUDY_SETS_KEY = 'openstudy_sets_v1';
  var MAX_HISTORY_ITEMS = 30;
  var MAX_STUDY_SETS = 40;
  var DEFAULT_WEEKLY_GOAL = 5;
  var DAY_MS = 86400000;

  var PROVIDER_ORDER = ['openrouter', 'gemini', 'anthropic', 'openai', 'deepseek', 'groq', 'compatible'];

  var PROVIDER_DEFAULTS = {
    openrouter: {
      label: 'OpenRouter',
      defaultModel: 'google/gemini-2.5-flash',
      defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
      requiresKey: true,
      keyPlaceholder: 'sk-or-v1-...',
      dashboardUrl: 'https://openrouter.ai/keys'
    },
    gemini: {
      label: 'Google Gemini',
      defaultModel: 'gemini-2.5-flash',
      defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      requiresKey: true,
      keyPlaceholder: 'AIza...',
      dashboardUrl: 'https://aistudio.google.com/apikey'
    },
    anthropic: {
      label: 'Anthropic',
      defaultModel: 'claude-3-5-haiku-latest',
      defaultBaseUrl: 'https://api.anthropic.com/v1/messages',
      requiresKey: true,
      keyPlaceholder: 'sk-ant-...',
      dashboardUrl: 'https://console.anthropic.com/settings/keys'
    },
    openai: {
      label: 'OpenAI',
      defaultModel: 'gpt-4o-mini',
      defaultBaseUrl: 'https://api.openai.com/v1/chat/completions',
      requiresKey: true,
      keyPlaceholder: 'sk-...',
      dashboardUrl: 'https://platform.openai.com/api-keys'
    },
    deepseek: {
      label: 'DeepSeek',
      defaultModel: 'deepseek-chat',
      defaultBaseUrl: 'https://api.deepseek.com/chat/completions',
      requiresKey: true,
      keyPlaceholder: 'sk-...',
      dashboardUrl: 'https://platform.deepseek.com/api_keys'
    },
    groq: {
      label: 'Groq',
      defaultModel: 'llama-3.3-70b-versatile',
      defaultBaseUrl: 'https://api.groq.com/openai/v1/chat/completions',
      requiresKey: true,
      keyPlaceholder: 'gsk_...',
      dashboardUrl: 'https://console.groq.com/keys'
    },
    compatible: {
      label: 'Custom / Local AI',
      defaultModel: 'llama-3.3-70b-versatile',
      defaultBaseUrl: '',
      requiresKey: false,
      keyPlaceholder: 'Optional for local models',
      dashboardUrl: ''
    }
  };

  var memoryFallback = {};

  function safeRead(key) {
    try { return window.localStorage.getItem(key); }
    catch (_err) { return Object.prototype.hasOwnProperty.call(memoryFallback, key) ? memoryFallback[key] : null; }
  }

  function safeWrite(key, value) {
    try { window.localStorage.setItem(key, value); }
    catch (_err) { memoryFallback[key] = value; }
  }

  function safeRemove(key) {
    try { window.localStorage.removeItem(key); }
    catch (_err) { delete memoryFallback[key]; }
  }

  function isValidProvider(provider) {
    return Object.prototype.hasOwnProperty.call(PROVIDER_DEFAULTS, provider);
  }

  function isLoopbackHost(hostname) {
    var h = String(hostname || '').toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  }

  // Enforce HTTPS for remote AI services; allow plain HTTP only on local loopback
  function isValidAIUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    var trimmed = value.trim();
    if (typeof URL === 'function') {
      try {
        var parsed = new URL(trimmed);
        if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
        if (parsed.protocol === 'http:') return isLoopbackHost(parsed.hostname);
        return false;
      } catch (_err) {
        return false;
      }
    }
    if (/^https:\/\/[^\s/$.?#][^\s]*$/i.test(trimmed)) return true;
    return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/[^\s]*)?$/i.test(trimmed);
  }

  function isProviderConfigured(provider, entry) {
    if (!isValidProvider(provider) || !entry || typeof entry !== 'object') return false;
    var key = typeof entry.apiKey === 'string' ? entry.apiKey.trim() : '';
    var baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl.trim() : '';
    if (baseUrl && !isValidAIUrl(baseUrl)) return false;
    if (provider === 'compatible') {
      return isValidAIUrl(baseUrl);
    }
    return key.length > 0;
  }

  function isAIConnected(config) {
    return Boolean(config && isProviderConfigured(config.provider, config));
  }

  function normalizeProviderEntry(entry) {
    if (!entry || typeof entry !== 'object') {
      return { apiKey: '', model: '', baseUrl: '' };
    }
    return {
      apiKey: typeof entry.apiKey === 'string' ? entry.apiKey.trim() : '',
      model: typeof entry.model === 'string' ? entry.model.trim() : '',
      baseUrl: typeof entry.baseUrl === 'string' ? entry.baseUrl.trim() : ''
    };
  }

  function createEmptyAIState() {
    var providers = {};
    PROVIDER_ORDER.forEach(function (p) {
      providers[p] = { apiKey: '', model: '', baseUrl: '' };
    });
    return {
      version: 2,
      activeProvider: null,
      providers: providers
    };
  }

  function buildActiveConfigFromState(state) {
    if (!state || !state.activeProvider || !isValidProvider(state.activeProvider)) return null;
    var provider = state.activeProvider;
    var entry = state.providers[provider];
    if (!isProviderConfigured(provider, entry)) return null;
    var defaults = PROVIDER_DEFAULTS[provider];
    return {
      provider: provider,
      apiKey: entry.apiKey,
      model: entry.model || defaults.defaultModel,
      baseUrl: entry.baseUrl || ''
    };
  }

  function getAIState() {
    var empty = createEmptyAIState();
    var raw = safeRead(AI_CONFIG_KEY);
    if (!raw) return empty;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') { safeRemove(AI_CONFIG_KEY); return empty; }

      if (parsed.providers && typeof parsed.providers === 'object') {
        PROVIDER_ORDER.forEach(function (p) {
          if (parsed.providers[p]) {
            empty.providers[p] = normalizeProviderEntry(parsed.providers[p]);
          }
        });
        var candidate = isValidProvider(parsed.activeProvider) ? parsed.activeProvider : null;
        if (candidate && isProviderConfigured(candidate, empty.providers[candidate])) {
          empty.activeProvider = candidate;
        } else {
          var firstReady = PROVIDER_ORDER.find(function (p) {
            return isProviderConfigured(p, empty.providers[p]);
          });
          empty.activeProvider = firstReady || null;
        }
        return empty;
      }

      var legacyProvider = isValidProvider(parsed.provider) ? parsed.provider : 'gemini';
      var legacyEntry = normalizeProviderEntry(parsed);
      empty.providers[legacyProvider] = legacyEntry;
      if (isProviderConfigured(legacyProvider, legacyEntry)) {
        empty.activeProvider = legacyProvider;
      }
      return empty;
    } catch (_err) {
      safeRemove(AI_CONFIG_KEY);
      return empty;
    }
  }

  function writeAIState(state) {
    var hasAnyData = PROVIDER_ORDER.some(function (p) {
      var e = state.providers[p];
      return Boolean(e && (e.apiKey || e.model || e.baseUrl));
    });
    if (!hasAnyData) {
      safeRemove(AI_CONFIG_KEY);
      return;
    }
    safeWrite(AI_CONFIG_KEY, JSON.stringify({
      version: 2,
      activeProvider: state.activeProvider,
      providers: state.providers
    }));
  }

  function getAIConfig() {
    return buildActiveConfigFromState(getAIState());
  }

  function saveAIConfig(input) {
    var provider = isValidProvider(input && input.provider) ? input.provider : 'gemini';
    var state = getAIState();
    var current = state.providers[provider] || { apiKey: '', model: '', baseUrl: '' };
    var nextUrl = input && Object.prototype.hasOwnProperty.call(input, 'baseUrl')
      ? String(input.baseUrl || '').trim()
      : current.baseUrl;
    var nextEntry = {
      apiKey: input && Object.prototype.hasOwnProperty.call(input, 'apiKey')
        ? String(input.apiKey || '').trim()
        : current.apiKey,
      model: input && Object.prototype.hasOwnProperty.call(input, 'model')
        ? String(input.model || '').trim()
        : current.model,
      baseUrl: nextUrl && isValidAIUrl(nextUrl) ? nextUrl : (nextUrl ? '' : '')
    };
    state.providers[provider] = nextEntry;

    var shouldActivate = !(input && input.activate === false);
    if (shouldActivate && isProviderConfigured(provider, nextEntry)) {
      state.activeProvider = provider;
    } else if (state.activeProvider === provider && !isProviderConfigured(provider, nextEntry)) {
      var fallbackReady = PROVIDER_ORDER.find(function (p) {
        return isProviderConfigured(p, state.providers[p]);
      });
      state.activeProvider = fallbackReady || null;
    }

    writeAIState(state);
    return buildActiveConfigFromState(state);
  }

  function setActiveAIProvider(provider) {
    if (!isValidProvider(provider)) return getAIConfig();
    var state = getAIState();
    if (!isProviderConfigured(provider, state.providers[provider])) {
      return buildActiveConfigFromState(state);
    }
    state.activeProvider = provider;
    writeAIState(state);
    return buildActiveConfigFromState(state);
  }

  function removeAIProvider(provider) {
    if (!isValidProvider(provider)) return getAIConfig();
    var state = getAIState();
    state.providers[provider] = { apiKey: '', model: '', baseUrl: '' };
    if (state.activeProvider === provider) {
      var nextReady = PROVIDER_ORDER.find(function (p) {
        return isProviderConfigured(p, state.providers[p]);
      });
      state.activeProvider = nextReady || null;
    }
    writeAIState(state);
    return buildActiveConfigFromState(state);
  }

  function clearAIConfig() { safeRemove(AI_CONFIG_KEY); }

  function normalizeConfig(cfg) {
    var allowedCounts = [5, 8, 10, 12, 15, 20];
    var count = cfg && allowedCounts.indexOf(Number(cfg.questionCount)) !== -1
      ? Number(cfg.questionCount)
      : 10;
    var mix = cfg && (cfg.questionMix === 'mixed' || cfg.questionMix === 'multiple_choice' || cfg.questionMix === 'short_answer' || cfg.questionMix === 'varied')
      ? cfg.questionMix
      : 'mixed';
    var studyMode = cfg && cfg.studyMode === 'exam' ? 'exam' : 'tutor';
    var difficultyLevel = cfg && (cfg.difficultyLevel === 'E' || cfg.difficultyLevel === 'C' || cfg.difficultyLevel === 'A' || cfg.difficultyLevel === 'balanced')
      ? cfg.difficultyLevel
      : 'balanced';
    var timerRaw = cfg && cfg.timerMinutes ? Number(cfg.timerMinutes) : 0;
    var timerMinutes = Number.isFinite(timerRaw) && timerRaw >= 1 && timerRaw <= 240 ? Math.round(timerRaw) : null;
    return {
      questionCount: count,
      questionMix: mix,
      studyMode: studyMode,
      difficultyLevel: difficultyLevel,
      subject: cfg && typeof cfg.subject === 'string' ? cfg.subject.trim().slice(0, 80) : '',
      schoolLevel: cfg && typeof cfg.schoolLevel === 'string' ? cfg.schoolLevel.trim() : '',
      gradeLevel: cfg && typeof cfg.gradeLevel === 'string' ? cfg.gradeLevel.trim() : '',
      timerMinutes: timerMinutes
    };
  }

  function getSession() {
    var raw = safeRead(SESSION_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== 1 || !parsed.exam || !Array.isArray(parsed.exam.questions)) {
        safeRemove(SESSION_KEY); return null;
      }
      var maxIdx = Math.max(0, parsed.exam.questions.length - 1);
      var idx = typeof parsed.currentIndex === 'number' ? Math.max(0, Math.min(maxIdx, parsed.currentIndex)) : 0;
      return {
        version: 1,
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        config: normalizeConfig(parsed.config),
        exam: parsed.exam,
        answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
        grades: parsed.grades && typeof parsed.grades === 'object' ? parsed.grades : {},
        bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' && !Array.isArray(parsed.bookmarks) ? parsed.bookmarks : {},
        currentIndex: idx,
        view: parsed.view === 'results' ? 'results' : 'study',
        pastPrompts: Array.isArray(parsed.pastPrompts) ? parsed.pastPrompts : [],
        isReDrill: Boolean(parsed.isReDrill),
        reDrillTopics: Array.isArray(parsed.reDrillTopics) ? parsed.reDrillTopics : [],
        recordedInHistory: Boolean(parsed.recordedInHistory),
        timerEndsAt: typeof parsed.timerEndsAt === 'number' ? parsed.timerEndsAt : null,
        isDemo: Boolean(parsed.isDemo),
        activeSetId: typeof parsed.activeSetId === 'string' ? parsed.activeSetId : null
      };
    } catch (_err) { safeRemove(SESSION_KEY); return null; }
  }

  function saveSession(session) {
    if (!session || !session.exam || !Array.isArray(session.exam.questions)) return;
    safeWrite(SESSION_KEY, JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      notes: session.notes || '',
      config: normalizeConfig(session.config),
      exam: session.exam,
      answers: session.answers || {},
      grades: session.grades || {},
      bookmarks: session.bookmarks && typeof session.bookmarks === 'object' && !Array.isArray(session.bookmarks) ? session.bookmarks : {},
      currentIndex: session.currentIndex || 0,
      view: session.view === 'results' ? 'results' : 'study',
      pastPrompts: Array.isArray(session.pastPrompts) ? session.pastPrompts.slice(-40) : [],
      isReDrill: Boolean(session.isReDrill),
      reDrillTopics: Array.isArray(session.reDrillTopics) ? session.reDrillTopics : [],
      recordedInHistory: Boolean(session.recordedInHistory),
      timerEndsAt: typeof session.timerEndsAt === 'number' ? session.timerEndsAt : null,
      isDemo: Boolean(session.isDemo),
      activeSetId: typeof session.activeSetId === 'string' ? session.activeSetId : null
    }));
  }

  function clearSession() { safeRemove(SESSION_KEY); }

  function getHistory() {
    var raw = safeRead(HISTORY_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) { safeRemove(HISTORY_KEY); return []; }
      return parsed.filter(function (item) {
        return item && typeof item === 'object' && item.exam && Array.isArray(item.exam.questions) && item.summary;
      });
    } catch (_err) { safeRemove(HISTORY_KEY); return []; }
  }

  function addHistoryEntry(entry) {
    if (!entry || !entry.exam || !entry.summary) return getHistory();
    var list = getHistory();
    var item = {
      id: entry.id || ('hist_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
      completedAt: typeof entry.completedAt === 'number' ? entry.completedAt : Date.now(),
      notes: typeof entry.notes === 'string' ? entry.notes : '',
      config: normalizeConfig(entry.config),
      exam: entry.exam,
      answers: entry.answers || {},
      grades: entry.grades || {},
      bookmarks: entry.bookmarks && typeof entry.bookmarks === 'object' && !Array.isArray(entry.bookmarks) ? entry.bookmarks : {},
      summary: entry.summary,
      pastPrompts: Array.isArray(entry.pastPrompts) ? entry.pastPrompts.slice(-40) : [],
      isReDrill: Boolean(entry.isReDrill)
    };
    var updated = [item].concat(list).slice(0, MAX_HISTORY_ITEMS);
    safeWrite(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  }

  function deleteHistoryEntry(id) {
    var updated = getHistory().filter(function (item) { return item.id !== id; });
    safeWrite(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  }

  function updateHistoryEntry(id, patch) {
    if (!id || !patch || typeof patch !== 'object') return getHistory();
    var list = getHistory();
    var updated = list.map(function (item) {
      if (item.id !== id) return item;
      return {
        id: item.id,
        completedAt: item.completedAt,
        notes: item.notes,
        config: item.config,
        exam: item.exam,
        answers: patch.answers || item.answers,
        grades: patch.grades || item.grades,
        summary: patch.summary || item.summary,
        pastPrompts: item.pastPrompts,
        isReDrill: item.isReDrill
      };
    });
    safeWrite(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  }

  function clearHistory() { safeRemove(HISTORY_KEY); return []; }

  function normalizeFlashcard(card, index, nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (!card || typeof card !== 'object') return null;
    var front = typeof card.front === 'string' ? card.front.trim() : '';
    var back = typeof card.back === 'string' ? card.back.trim() : '';
    if (!front || !back) return null;
    var ef = typeof card.easeFactor === 'number' && Number.isFinite(card.easeFactor)
      ? Math.max(1.3, Math.min(3.2, card.easeFactor))
      : 2.5;
    var reps = typeof card.repetitions === 'number' && Number.isFinite(card.repetitions) && card.repetitions >= 0
      ? Math.floor(card.repetitions)
      : 0;
    var interval = typeof card.intervalDays === 'number' && Number.isFinite(card.intervalDays) && card.intervalDays >= 0
      ? card.intervalDays
      : 0;
    var lapses = typeof card.lapses === 'number' && Number.isFinite(card.lapses) && card.lapses >= 0
      ? Math.floor(card.lapses)
      : 0;
    var dueAt = typeof card.dueAt === 'number' && Number.isFinite(card.dueAt) ? card.dueAt : now;
    return {
      id: typeof card.id === 'string' && card.id.trim() ? card.id.trim() : 'fc_' + (index + 1),
      topicTag: typeof card.topicTag === 'string' && card.topicTag.trim() ? card.topicTag.trim() : 'General',
      front: front,
      back: back,
      sourceExcerpt: typeof card.sourceExcerpt === 'string' ? card.sourceExcerpt.trim() : '',
      easeFactor: Math.round(ef * 100) / 100,
      repetitions: reps,
      intervalDays: interval,
      lapses: lapses,
      dueAt: dueAt,
      lastReviewedAt: typeof card.lastReviewedAt === 'number' ? card.lastReviewedAt : null
    };
  }

  // SM-2 / FSRS-lite spaced repetition scheduler: 0=Again, 1=Hard, 2=Good, 3=Easy
  function scheduleFlashcard(card, rating, nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var normalized = normalizeFlashcard(card, 0, now) || {
      id: 'fc_1',
      topicTag: 'General',
      front: '',
      back: '',
      sourceExcerpt: '',
      easeFactor: 2.5,
      repetitions: 0,
      intervalDays: 0,
      lapses: 0,
      dueAt: now,
      lastReviewedAt: null
    };

    var ef = normalized.easeFactor;
    var reps = normalized.repetitions;
    var interval = normalized.intervalDays;
    var lapses = normalized.lapses;
    var dueAt = now;

    if (rating === 0) {
      reps = 0;
      lapses += 1;
      interval = 0;
      ef = Math.max(1.3, Math.round((ef - 0.2) * 100) / 100);
      dueAt = now + 10 * 60 * 1000;
    } else if (rating === 1) {
      reps = Math.max(1, reps);
      interval = interval <= 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      ef = Math.max(1.3, Math.round((ef - 0.15) * 100) / 100);
      dueAt = now + interval * DAY_MS;
    } else if (rating === 3) {
      reps += 1;
      interval = reps === 1 ? 4 : Math.max(4, Math.round(interval * ef * 1.3));
      ef = Math.min(3.2, Math.round((ef + 0.15) * 100) / 100);
      dueAt = now + interval * DAY_MS;
    } else {
      reps += 1;
      if (reps === 1) interval = 1;
      else if (reps === 2) interval = 6;
      else interval = Math.max(1, Math.round(interval * ef));
      dueAt = now + interval * DAY_MS;
    }

    return {
      id: normalized.id,
      topicTag: normalized.topicTag,
      front: normalized.front,
      back: normalized.back,
      sourceExcerpt: normalized.sourceExcerpt,
      easeFactor: ef,
      repetitions: reps,
      intervalDays: interval,
      lapses: lapses,
      dueAt: dueAt,
      lastReviewedAt: now
    };
  }

  function normalizeStudySet(raw, nowMs) {
    if (!raw || typeof raw !== 'object') return null;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : '';
    var notes = typeof raw.notes === 'string' ? raw.notes : '';
    if (!title && !notes.trim()) return null;
    var cards = Array.isArray(raw.flashcards)
      ? raw.flashcards.map(function (c, i) { return normalizeFlashcard(c, i, now); }).filter(Boolean)
      : [];
    var lang = typeof raw.language === 'string' ? raw.language.trim().toLowerCase() : '';
    var normLang = (lang === 'sv' || lang === 'en') ? lang : '';
    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : 'set_' + now + '_' + Math.random().toString(36).slice(2, 7),
      title: title || 'Untitled Study Set',
      subject: typeof raw.subject === 'string' ? raw.subject.trim().slice(0, 80) : '',
      schoolLevel: typeof raw.schoolLevel === 'string' ? raw.schoolLevel.trim() : '',
      gradeLevel: typeof raw.gradeLevel === 'string' ? raw.gradeLevel.trim() : '',
      language: normLang,
      notes: notes,
      flashcards: cards,
      cramSheet: raw.cramSheet && typeof raw.cramSheet === 'object' ? raw.cramSheet : null,
      createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now
    };
  }

  function getStudySets() {
    var raw = safeRead(STUDY_SETS_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) { safeRemove(STUDY_SETS_KEY); return []; }
      return parsed.map(function (s) { return normalizeStudySet(s); }).filter(Boolean);
    } catch (_err) {
      safeRemove(STUDY_SETS_KEY);
      return [];
    }
  }

  function getStudySetById(id) {
    if (!id) return null;
    return getStudySets().find(function (s) { return s.id === id; }) || null;
  }

  function saveStudySet(input) {
    var now = Date.now();
    var sets = getStudySets();
    var existingIdx = input && input.id ? sets.findIndex(function (s) { return s.id === input.id; }) : -1;
    var existing = existingIdx >= 0 ? sets[existingIdx] : null;
    var merged = normalizeStudySet({
      id: existing ? existing.id : (input && input.id),
      title: input && input.hasOwnProperty('title') ? input.title : (existing ? existing.title : ''),
      subject: input && input.hasOwnProperty('subject') ? input.subject : (existing ? existing.subject : ''),
      schoolLevel: input && input.hasOwnProperty('schoolLevel') ? input.schoolLevel : (existing ? existing.schoolLevel : ''),
      gradeLevel: input && input.hasOwnProperty('gradeLevel') ? input.gradeLevel : (existing ? existing.gradeLevel : ''),
      language: input && input.hasOwnProperty('language') ? input.language : (existing ? existing.language : ''),
      notes: input && input.hasOwnProperty('notes') ? input.notes : (existing ? existing.notes : ''),
      flashcards: input && input.hasOwnProperty('flashcards') ? input.flashcards : (existing ? existing.flashcards : []),
      cramSheet: input && input.hasOwnProperty('cramSheet') ? input.cramSheet : (existing ? existing.cramSheet : null),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    }, now);
    if (!merged) return null;
    var nextSets = existingIdx >= 0
      ? [merged].concat(sets.filter(function (_s, idx) { return idx !== existingIdx; }))
      : [merged].concat(sets);
    nextSets = nextSets.slice(0, MAX_STUDY_SETS);
    safeWrite(STUDY_SETS_KEY, JSON.stringify(nextSets));
    return merged;
  }

  function deleteStudySet(id) {
    var updated = getStudySets().filter(function (s) { return s.id !== id; });
    safeWrite(STUDY_SETS_KEY, JSON.stringify(updated));
    return updated;
  }

  function updateFlashcardProgress(setId, cardId, rating, nowMs) {
    var sets = getStudySets();
    var idx = sets.findIndex(function (s) { return s.id === setId; });
    if (idx < 0) return null;
    var setObj = sets[idx];
    var changed = false;
    var updatedCard = null;
    setObj.flashcards = setObj.flashcards.map(function (c) {
      if (c.id !== cardId) return c;
      changed = true;
      updatedCard = scheduleFlashcard(c, rating, nowMs);
      return updatedCard;
    });
    if (!changed) return null;
    setObj.updatedAt = typeof nowMs === 'number' ? nowMs : Date.now();
    sets[idx] = setObj;
    safeWrite(STUDY_SETS_KEY, JSON.stringify(sets));
    return { set: setObj, card: updatedCard };
  }

  function getDueFlashcardCount(studySets, nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var list = Array.isArray(studySets) ? studySets : getStudySets();
    var count = 0;
    list.forEach(function (s) {
      if (!s || !Array.isArray(s.flashcards)) return;
      s.flashcards.forEach(function (c) {
        if (c && (typeof c.dueAt !== 'number' || c.dueAt <= now)) count++;
      });
    });
    return count;
  }

  function normalizeLanguagePref(val) {
    return val === 'sv' || val === 'en' ? val : 'auto';
  }

  function normalizeThemePref(val) {
    return val === 'light' || val === 'dark' ? val : 'auto';
  }

  function getMeta() {
    var raw = safeRead(META_KEY);
    var fallback = {
      plannedExam: null,
      sidebarCollapsed: false,
      notesDraft: '',
      userName: '',
      language: 'auto',
      theme: 'auto',
      weeklyGoalTarget: DEFAULT_WEEKLY_GOAL
    };
    if (!raw) return fallback;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      var planned = parsed.plannedExam && typeof parsed.plannedExam === 'object' &&
        typeof parsed.plannedExam.title === 'string' && parsed.plannedExam.title.trim() &&
        typeof parsed.plannedExam.date === 'string' && parsed.plannedExam.date.trim()
        ? { title: parsed.plannedExam.title.trim(), date: parsed.plannedExam.date.trim() }
        : null;
      var goalNum = Number(parsed.weeklyGoalTarget);
      var goal = Number.isFinite(goalNum) && goalNum >= 1 && goalNum <= 20 ? Math.round(goalNum) : DEFAULT_WEEKLY_GOAL;
      return {
        plannedExam: planned,
        sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
        notesDraft: typeof parsed.notesDraft === 'string' ? parsed.notesDraft : '',
        userName: typeof parsed.userName === 'string' ? parsed.userName.trim().slice(0, 40) : '',
        language: normalizeLanguagePref(parsed.language),
        theme: normalizeThemePref(parsed.theme),
        weeklyGoalTarget: goal
      };
    } catch (_err) { return fallback; }
  }

  function saveMeta(patch) {
    var current = getMeta();
    var goalNum = patch.hasOwnProperty('weeklyGoalTarget') ? Number(patch.weeklyGoalTarget) : current.weeklyGoalTarget;
    var goal = Number.isFinite(goalNum) && goalNum >= 1 && goalNum <= 20 ? Math.round(goalNum) : current.weeklyGoalTarget;
    var next = {
      plannedExam: patch.hasOwnProperty('plannedExam') ? patch.plannedExam : current.plannedExam,
      sidebarCollapsed: patch.hasOwnProperty('sidebarCollapsed') ? Boolean(patch.sidebarCollapsed) : current.sidebarCollapsed,
      notesDraft: patch.hasOwnProperty('notesDraft') ? String(patch.notesDraft || '') : current.notesDraft,
      userName: patch.hasOwnProperty('userName') ? String(patch.userName || '').trim().slice(0, 40) : current.userName,
      language: patch.hasOwnProperty('language') ? normalizeLanguagePref(patch.language) : current.language,
      theme: patch.hasOwnProperty('theme') ? normalizeThemePref(patch.theme) : current.theme,
      weeklyGoalTarget: goal
    };
    safeWrite(META_KEY, JSON.stringify(next));
    return next;
  }

  function toLocalDayKey(ts) {
    var d = new Date(ts);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getStartOfCurrentWeekMs() {
    var now = new Date();
    var dayOfWeek = now.getDay();
    var diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    var monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
    return monday.getTime();
  }

  function computeStudyStats(historyList, weeklyGoalTarget, studySets) {
    var list = Array.isArray(historyList) ? historyList : [];
    var target = Number.isFinite(Number(weeklyGoalTarget)) && Number(weeklyGoalTarget) >= 1
      ? Math.round(Number(weeklyGoalTarget))
      : DEFAULT_WEEKLY_GOAL;
    var totalTests = list.length;
    var totalPct = 0;
    var weekStart = getStartOfCurrentWeekMs();
    var weeklyCount = 0;
    var daySet = Object.create(null);
    var topicCounts = Object.create(null);
    var weakTopicSet = Object.create(null);
    var topicAgg = Object.create(null);

    list.forEach(function (item) {
      var pct = item.summary && typeof item.summary.percentage === 'number' ? item.summary.percentage : 0;
      totalPct += pct;
      if (item.completedAt >= weekStart) weeklyCount++;
      daySet[toLocalDayKey(item.completedAt)] = true;

      if (item.exam && Array.isArray(item.exam.topics)) {
        item.exam.topics.forEach(function (topic) {
          topicCounts[topic] = (topicCounts[topic] || 0) + 1;
        });
      }

      if (item.summary && Array.isArray(item.summary.topicMastery)) {
        item.summary.topicMastery.forEach(function (tm) {
          if (!tm || !tm.topicTag) return;
          var key = tm.topicTag;
          if (!topicAgg[key]) {
            topicAgg[key] = {
              topicTag: key,
              totalQuestions: 0,
              earnedPoints: 0,
              appearances: 0,
              latestHistoryId: null
            };
          }
          var qCount = Number(tm.questionCount) || 0;
          var earned = Number(tm.earnedPoints) || 0;
          topicAgg[key].totalQuestions += qCount;
          topicAgg[key].earnedPoints += earned;
          topicAgg[key].appearances += 1;
          if (!topicAgg[key].latestHistoryId && item.notes && item.notes.trim()) {
            topicAgg[key].latestHistoryId = item.id;
          }
        });
      }
    });

    if (list.length > 0 && list[0].summary && Array.isArray(list[0].summary.weakTopics)) {
      list[0].summary.weakTopics.forEach(function (w) {
        if (w && w.topicTag) weakTopicSet[w.topicTag] = true;
      });
    }

    var aggregatedTopicMastery = Object.keys(topicAgg).map(function (key) {
      var b = topicAgg[key];
      var pct = b.totalQuestions > 0 ? Math.round((b.earnedPoints / b.totalQuestions) * 100) : 0;
      return {
        topicTag: b.topicTag,
        totalQuestions: b.totalQuestions,
        earnedPoints: Math.round(b.earnedPoints * 100) / 100,
        appearances: b.appearances,
        percentage: pct,
        needsPractice: pct < 70,
        latestHistoryId: b.latestHistoryId
      };
    });
    aggregatedTopicMastery.sort(function (a, b) { return a.percentage - b.percentage; });

    var persistentWeakTopics = aggregatedTopicMastery.filter(function (t) { return t.needsPractice; });

    var scoreTrend = list.slice(0, 12).reverse().map(function (item) {
      return {
        id: item.id,
        title: item.exam ? item.exam.examTitle : '',
        percentage: item.summary && typeof item.summary.percentage === 'number' ? item.summary.percentage : 0,
        completedAt: item.completedAt
      };
    });

    var streakDays = 0;
    var today = new Date();
    var todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var cursor = new Date(todayMidnight.getTime());
    if (!daySet[toLocalDayKey(cursor.getTime())]) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (daySet[toLocalDayKey(cursor.getTime())]) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    }

    var daysSinceLastPractice = null;
    if (list.length > 0 && typeof list[0].completedAt === 'number') {
      var lastDate = new Date(list[0].completedAt);
      var lastMidnight = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate());
      daysSinceLastPractice = Math.max(0, Math.round((todayMidnight.getTime() - lastMidnight.getTime()) / DAY_MS));
    }

    var topSubject = null;
    var topSubjectCount = 0;
    Object.keys(topicCounts).forEach(function (topic) {
      if (topicCounts[topic] > topSubjectCount) {
        topSubjectCount = topicCounts[topic];
        topSubject = topic;
      }
    });

    var averageScore = totalTests > 0 ? Math.round(totalPct / totalTests) : 0;
    var weeklyGoalPct = Math.min(100, Math.round((weeklyCount / target) * 100));
    var dueFlashcardsCount = getDueFlashcardCount(studySets);

    var dayLabelKeys = [
      'home.dayMon',
      'home.dayTue',
      'home.dayWed',
      'home.dayThu',
      'home.dayFri',
      'home.daySat',
      'home.daySun'
    ];
    var todayKey = toLocalDayKey(todayMidnight.getTime());
    var weekStartDate = new Date(weekStart);
    var weeklyDays = [];
    for (var wd = 0; wd < 7; wd++) {
      var dayDate = new Date(weekStartDate.getFullYear(), weekStartDate.getMonth(), weekStartDate.getDate() + wd);
      var dayKey = toLocalDayKey(dayDate.getTime());
      weeklyDays.push({
        index: wd,
        labelKey: dayLabelKeys[wd],
        completed: Boolean(daySet[dayKey]),
        isToday: dayKey === todayKey
      });
    }

    return {
      totalTests: totalTests,
      averageScore: averageScore,
      streakDays: streakDays,
      daysSinceLastPractice: daysSinceLastPractice,
      weeklyCount: weeklyCount,
      weeklyTarget: target,
      weeklyGoalPct: weeklyGoalPct,
      weeklyDays: weeklyDays,
      topSubject: topSubject,
      latestWeakTopics: Object.keys(weakTopicSet),
      scoreTrend: scoreTrend,
      aggregatedTopicMastery: aggregatedTopicMastery,
      persistentWeakTopics: persistentWeakTopics,
      dueFlashcardsCount: dueFlashcardsCount
    };
  }

  // Export local study backup (excludes secret study keys unless explicitly opted in)
  function exportData(optionsOrBool) {
    var includeSecrets = optionsOrBool === true ||
      Boolean(optionsOrBool && typeof optionsOrBool === 'object' && optionsOrBool.includeSecrets === true);
    var payload = {
      app: 'OpenStudy',
      version: 1,
      exportedAt: Date.now(),
      meta: getMeta(),
      history: getHistory(),
      studySets: getStudySets(),
      session: getSession()
    };
    if (includeSecrets) {
      payload.aiState = getAIState();
    }
    return JSON.stringify(payload, null, 2);
  }

  function importData(rawJson) {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
      return { ok: false, reason: 'empty' };
    }
    try {
      var parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'OpenStudy' || parsed.version !== 1) {
        return { ok: false, reason: 'invalid_schema' };
      }
      if (!Array.isArray(parsed.history)) {
        return { ok: false, reason: 'invalid_arrays' };
      }
      if (parsed.studySets !== undefined && !Array.isArray(parsed.studySets)) {
        return { ok: false, reason: 'invalid_arrays' };
      }
      if (parsed.meta !== undefined && (parsed.meta === null || typeof parsed.meta !== 'object')) {
        return { ok: false, reason: 'invalid_meta' };
      }
      var hasSessionProp = Object.prototype.hasOwnProperty.call(parsed, 'session');
      if (hasSessionProp && parsed.session !== null) {
        if (typeof parsed.session !== 'object' || !parsed.session.exam || !Array.isArray(parsed.session.exam.questions)) {
          return { ok: false, reason: 'invalid_session' };
        }
      }
      var hasAiProp = Object.prototype.hasOwnProperty.call(parsed, 'aiState');
      if (hasAiProp && parsed.aiState !== null) {
        if (typeof parsed.aiState !== 'object' || !parsed.aiState.providers || typeof parsed.aiState.providers !== 'object') {
          return { ok: false, reason: 'invalid_ai_state' };
        }
      }

      if (parsed.meta && typeof parsed.meta === 'object') {
        saveMeta({
          plannedExam: parsed.meta.plannedExam || null,
          sidebarCollapsed: Boolean(parsed.meta.sidebarCollapsed),
          notesDraft: typeof parsed.meta.notesDraft === 'string' ? parsed.meta.notesDraft : '',
          userName: typeof parsed.meta.userName === 'string' ? parsed.meta.userName : '',
          language: parsed.meta.language,
          theme: parsed.meta.theme,
          weeklyGoalTarget: parsed.meta.weeklyGoalTarget
        });
      }

      var validHistory = parsed.history.filter(function (item) {
        return item && typeof item === 'object' && item.exam && Array.isArray(item.exam.questions) && item.summary;
      }).slice(0, MAX_HISTORY_ITEMS);
      safeWrite(HISTORY_KEY, JSON.stringify(validHistory));

      var validSets = Array.isArray(parsed.studySets)
        ? parsed.studySets.map(function (s) { return normalizeStudySet(s); }).filter(Boolean).slice(0, MAX_STUDY_SETS)
        : [];
      if (Array.isArray(parsed.studySets)) {
        safeWrite(STUDY_SETS_KEY, JSON.stringify(validSets));
      }

      if (hasSessionProp) {
        if (parsed.session === null) clearSession();
        else saveSession(parsed.session);
      }

      var importedSecrets = false;
      if (hasAiProp && parsed.aiState && typeof parsed.aiState === 'object') {
        var nextAIState = createEmptyAIState();
        PROVIDER_ORDER.forEach(function (p) {
          if (parsed.aiState.providers[p]) {
            var entry = normalizeProviderEntry(parsed.aiState.providers[p]);
            if (entry.baseUrl && !isValidAIUrl(entry.baseUrl)) {
              entry.baseUrl = '';
            }
            nextAIState.providers[p] = entry;
          }
        });
        var candidate = isValidProvider(parsed.aiState.activeProvider) ? parsed.aiState.activeProvider : null;
        if (candidate && isProviderConfigured(candidate, nextAIState.providers[candidate])) {
          nextAIState.activeProvider = candidate;
        } else {
          var firstReady = PROVIDER_ORDER.find(function (p) {
            return isProviderConfigured(p, nextAIState.providers[p]);
          });
          nextAIState.activeProvider = firstReady || null;
        }
        writeAIState(nextAIState);
        importedSecrets = Boolean(nextAIState.activeProvider || PROVIDER_ORDER.some(function (p) {
          return Boolean(nextAIState.providers[p].apiKey);
        }));
      }

      return {
        ok: true,
        counts: {
          history: validHistory.length,
          studySets: Array.isArray(parsed.studySets) ? validSets.length : getStudySets().length,
          hasSession: Boolean(getSession()),
          includesSecrets: importedSecrets
        }
      };
    } catch (_err) {
      return { ok: false, reason: 'parse_error' };
    }
  }

  var VALID_ROUTES = ['home', 'library', 'create', 'progress', 'study', 'flashcards', 'cram', 'results'];

  function normalizeRoute(route) {
    var r = typeof route === 'string' ? route.trim().toLowerCase() : '';
    if (r === 'history' || r === 'stats') return 'progress';
    return VALID_ROUTES.indexOf(r) !== -1 ? r : 'home';
  }

  function resolveRouteFromHash(hash) {
    var cleaned = typeof hash === 'string' ? hash.replace(/^#/, '').trim().toLowerCase() : '';
    if (cleaned === 'history') return { view: 'progress', progressTab: 'history' };
    if (cleaned === 'stats') return { view: 'progress', progressTab: 'analytics' };
    return { view: normalizeRoute(cleaned), progressTab: null };
  }

  function isFocusView(view) {
    return view === 'study' || view === 'flashcards' || view === 'cram';
  }

  function resolveHomeNextAction(vm, nowMs) {
    var data = vm && typeof vm === 'object' ? vm : {};
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var saved = data.savedSession;
    if (saved && saved.exam && Array.isArray(saved.exam.questions) && saved.exam.questions.length > 0 && saved.view !== 'results') {
      return {
        kind: 'resume',
        title: saved.exam.examTitle || '',
        session: saved
      };
    }

    var sets = Array.isArray(data.studySets) ? data.studySets : [];
    var dueSet = null;
    var totalDueInSets = 0;
    sets.forEach(function (s) {
      if (!s || !Array.isArray(s.flashcards) || s.flashcards.length === 0) return;
      var dueInSet = 0;
      s.flashcards.forEach(function (c) {
        if (c && (typeof c.dueAt !== 'number' || c.dueAt <= now)) dueInSet++;
      });
      if (dueInSet > 0) {
        totalDueInSets += dueInSet;
        if (!dueSet) dueSet = { id: s.id, title: s.title, count: dueInSet };
      }
    });
    var statsDue = data.stats && typeof data.stats.dueFlashcardsCount === 'number' ? data.stats.dueFlashcardsCount : 0;
    if (dueSet || statsDue > 0) {
      return {
        kind: 'due_cards',
        setId: dueSet ? dueSet.id : null,
        title: dueSet ? dueSet.title : '',
        count: totalDueInSets > 0 ? totalDueInSets : statsDue
      };
    }

    var stats = data.stats || {};
    if (Array.isArray(stats.persistentWeakTopics) && stats.persistentWeakTopics.length > 0) {
      var firstWeak = stats.persistentWeakTopics[0];
      return {
        kind: 'weak_topics',
        topicTag: firstWeak.topicTag || '',
        percentage: typeof firstWeak.percentage === 'number' ? firstWeak.percentage : null,
        historyId: firstWeak.latestHistoryId || null
      };
    }
    if (Array.isArray(stats.latestWeakTopics) && stats.latestWeakTopics.length > 0) {
      return {
        kind: 'weak_topics',
        topicTag: stats.latestWeakTopics[0],
        percentage: null,
        historyId: null
      };
    }

    return { kind: 'demo' };
  }

  function getUniqueSubjects(studySets, history) {
    var seen = Object.create(null);
    var out = [];
    function addSubject(raw) {
      var trimmed = typeof raw === 'string' ? raw.trim() : '';
      if (!trimmed) return;
      var key = trimmed.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        out.push(trimmed);
      }
    }
    if (Array.isArray(studySets)) {
      studySets.forEach(function (s) { if (s) addSubject(s.subject); });
    }
    if (Array.isArray(history)) {
      history.forEach(function (h) { if (h && h.config) addSubject(h.config.subject); });
    }
    return out;
  }

  function filterStudySets(studySets, query, subjectFilter) {
    var list = Array.isArray(studySets) ? studySets : [];
    var q = typeof query === 'string' ? query.trim().toLowerCase() : '';
    var subj = typeof subjectFilter === 'string' ? subjectFilter.trim().toLowerCase() : '';
    return list.filter(function (s) {
      if (!s) return false;
      if (subj && subj !== 'all') {
        var setSubj = typeof s.subject === 'string' ? s.subject.trim().toLowerCase() : '';
        if (setSubj !== subj) return false;
      }
      if (!q) return true;
      var hay = [s.title || '', s.subject || '', s.notes || ''].join('\n').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function filterHistoryEntries(history, query) {
    var list = Array.isArray(history) ? history : [];
    var q = typeof query === 'string' ? query.trim().toLowerCase() : '';
    if (!q) return list.slice();
    return list.filter(function (item) {
      if (!item) return false;
      var title = item.exam && item.exam.examTitle ? item.exam.examTitle : '';
      var subject = item.config && item.config.subject ? item.config.subject : '';
      var topics = item.exam && Array.isArray(item.exam.topics) ? item.exam.topics.join(' ') : '';
      var hay = [title, subject, topics].join('\n').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function filterResultsQuestions(questions, grades, bookmarks, filter) {
    var qs = Array.isArray(questions) ? questions : [];
    var f = filter || 'all';
    if (f === 'missed') {
      return qs.filter(function (q) {
        var g = q && grades ? grades[q.id] : null;
        return !g || g.verdict !== 'correct';
      });
    }
    if (f === 'bookmarked') {
      return qs.filter(function (q) {
        return Boolean(q && bookmarks && bookmarks[q.id]);
      });
    }
    return qs.slice();
  }

  function rotateFlashcardQueue(queue, step) {
    var arr = Array.isArray(queue) ? queue.slice() : [];
    var n = arr.length;
    if (n <= 1) return arr;
    var s = Math.round(Number(step) || 0);
    var shift = ((s % n) + n) % n;
    if (shift === 0) return arr;
    return arr.slice(shift).concat(arr.slice(0, shift));
  }

  app.Storage = {
    PROVIDER_ORDER: PROVIDER_ORDER,
    PROVIDER_DEFAULTS: PROVIDER_DEFAULTS,
    DEFAULT_WEEKLY_GOAL: DEFAULT_WEEKLY_GOAL,
    normalizeRoute: normalizeRoute,
    resolveRouteFromHash: resolveRouteFromHash,
    isFocusView: isFocusView,
    resolveHomeNextAction: resolveHomeNextAction,
    getUniqueSubjects: getUniqueSubjects,
    filterStudySets: filterStudySets,
    filterHistoryEntries: filterHistoryEntries,
    filterResultsQuestions: filterResultsQuestions,
    rotateFlashcardQueue: rotateFlashcardQueue,
    isValidAIUrl: isValidAIUrl,
    isProviderConfigured: isProviderConfigured,
    isAIConnected: isAIConnected,
    getAIState: getAIState,
    getAIConfig: getAIConfig,
    saveAIConfig: saveAIConfig,
    setActiveAIProvider: setActiveAIProvider,
    removeAIProvider: removeAIProvider,
    clearAIConfig: clearAIConfig,
    normalizeConfig: normalizeConfig,
    getSession: getSession,
    saveSession: saveSession,
    clearSession: clearSession,
    getHistory: getHistory,
    addHistoryEntry: addHistoryEntry,
    updateHistoryEntry: updateHistoryEntry,
    deleteHistoryEntry: deleteHistoryEntry,
    clearHistory: clearHistory,
    getStudySets: getStudySets,
    getStudySetById: getStudySetById,
    saveStudySet: saveStudySet,
    deleteStudySet: deleteStudySet,
    scheduleFlashcard: scheduleFlashcard,
    updateFlashcardProgress: updateFlashcardProgress,
    getDueFlashcardCount: getDueFlashcardCount,
    getMeta: getMeta,
    saveMeta: saveMeta,
    computeStudyStats: computeStudyStats,
    exportData: exportData,
    importData: importData,
    exportLibraryBackup: exportData,
    importLibraryBackup: importData
  };
})(window.StudyApp = window.StudyApp || {});
