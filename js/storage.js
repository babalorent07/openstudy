(function (app) {
  'use strict';

  var AI_CONFIG_KEY = 'openstudy_ai_config_v1';
  var SESSION_KEY = 'openstudy_session_v1';
  var HISTORY_KEY = 'openstudy_history_v1';
  var META_KEY = 'openstudy_meta_v1';
  var MAX_HISTORY_ITEMS = 30;
  var DEFAULT_WEEKLY_GOAL = 5;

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

  function isValidHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    var trimmed = value.trim();
    if (typeof URL !== 'function') {
      return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed);
    }
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_err) {
      return false;
    }
  }

  function isProviderConfigured(provider, entry) {
    if (!isValidProvider(provider) || !entry || typeof entry !== 'object') return false;
    var key = typeof entry.apiKey === 'string' ? entry.apiKey.trim() : '';
    var baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl.trim() : '';
    if (provider === 'compatible') {
      return isValidHttpUrl(baseUrl);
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

      // Migrate v1 single-provider config cleanly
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
    var nextEntry = {
      apiKey: input && Object.prototype.hasOwnProperty.call(input, 'apiKey')
        ? String(input.apiKey || '').trim()
        : current.apiKey,
      model: input && Object.prototype.hasOwnProperty.call(input, 'model')
        ? String(input.model || '').trim()
        : current.model,
      baseUrl: input && Object.prototype.hasOwnProperty.call(input, 'baseUrl')
        ? String(input.baseUrl || '').trim()
        : current.baseUrl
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
    var allowedCounts = [5, 8, 10, 12, 15];
    var count = cfg && allowedCounts.indexOf(Number(cfg.questionCount)) !== -1
      ? Number(cfg.questionCount)
      : 10;
    var mix = cfg && (cfg.questionMix === 'mixed' || cfg.questionMix === 'multiple_choice' || cfg.questionMix === 'short_answer')
      ? cfg.questionMix
      : 'mixed';
    var timerRaw = cfg && cfg.timerMinutes ? Number(cfg.timerMinutes) : 0;
    var timerMinutes = Number.isFinite(timerRaw) && timerRaw >= 1 && timerRaw <= 240 ? Math.round(timerRaw) : null;
    return {
      questionCount: count,
      questionMix: mix,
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
        currentIndex: idx,
        view: parsed.view === 'results' ? 'results' : 'study',
        pastPrompts: Array.isArray(parsed.pastPrompts) ? parsed.pastPrompts : [],
        isReDrill: Boolean(parsed.isReDrill),
        reDrillTopics: Array.isArray(parsed.reDrillTopics) ? parsed.reDrillTopics : [],
        recordedInHistory: Boolean(parsed.recordedInHistory),
        timerEndsAt: typeof parsed.timerEndsAt === 'number' ? parsed.timerEndsAt : null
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
      currentIndex: session.currentIndex || 0,
      view: session.view === 'results' ? 'results' : 'study',
      pastPrompts: Array.isArray(session.pastPrompts) ? session.pastPrompts.slice(-40) : [],
      isReDrill: Boolean(session.isReDrill),
      reDrillTopics: Array.isArray(session.reDrillTopics) ? session.reDrillTopics : [],
      recordedInHistory: Boolean(session.recordedInHistory),
      timerEndsAt: typeof session.timerEndsAt === 'number' ? session.timerEndsAt : null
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

  function clearHistory() { safeRemove(HISTORY_KEY); return []; }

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

  function computeStudyStats(historyList, weeklyGoalTarget) {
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
    });

    if (list.length > 0 && list[0].summary && Array.isArray(list[0].summary.weakTopics)) {
      list[0].summary.weakTopics.forEach(function (w) {
        if (w && w.topicTag) weakTopicSet[w.topicTag] = true;
      });
    }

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
      daysSinceLastPractice = Math.max(0, Math.round((todayMidnight.getTime() - lastMidnight.getTime()) / 86400000));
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

    return {
      totalTests: totalTests,
      averageScore: averageScore,
      streakDays: streakDays,
      daysSinceLastPractice: daysSinceLastPractice,
      weeklyCount: weeklyCount,
      weeklyTarget: target,
      weeklyGoalPct: weeklyGoalPct,
      topSubject: topSubject,
      latestWeakTopics: Object.keys(weakTopicSet)
    };
  }

  app.Storage = {
    PROVIDER_ORDER: PROVIDER_ORDER,
    PROVIDER_DEFAULTS: PROVIDER_DEFAULTS,
    DEFAULT_WEEKLY_GOAL: DEFAULT_WEEKLY_GOAL,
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
    deleteHistoryEntry: deleteHistoryEntry,
    clearHistory: clearHistory,
    getMeta: getMeta,
    saveMeta: saveMeta,
    computeStudyStats: computeStudyStats
  };
})(window.StudyApp = window.StudyApp || {});
