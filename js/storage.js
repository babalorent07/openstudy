(function (app) {
  'use strict';

  var AI_CONFIG_KEY = 'openstudy_ai_config_v1';
  var SESSION_KEY = 'openstudy_session_v1';
  var HISTORY_KEY = 'openstudy_history_v1';
  var META_KEY = 'openstudy_meta_v1';
  var MAX_HISTORY_ITEMS = 30;
  var DEFAULT_WEEKLY_GOAL = 5;

  var PROVIDER_DEFAULTS = {
    openrouter: {
      label: 'OpenRouter',
      defaultModel: 'openrouter/free',
      defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions'
    },
    gemini: {
      label: 'Google Gemini',
      defaultModel: 'gemini-2.5-flash',
      defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/models'
    },
    groq: {
      label: 'Groq',
      defaultModel: 'llama-3.3-70b-versatile',
      defaultBaseUrl: 'https://api.groq.com/openai/v1/chat/completions'
    },
    openai: {
      label: 'OpenAI',
      defaultModel: 'gpt-4o-mini',
      defaultBaseUrl: 'https://api.openai.com/v1/chat/completions'
    },
    compatible: {
      label: 'Other compatible AI service',
      defaultModel: 'llama-3.3-70b-versatile',
      defaultBaseUrl: ''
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
    return provider === 'openrouter' || provider === 'gemini' || provider === 'groq' || provider === 'openai' || provider === 'compatible';
  }

  function sanitizeApiKey(rawKey) {
    if (typeof rawKey !== 'string') return '';
    var cleaned = rawKey.trim();
    if ((cleaned.charAt(0) === '"' && cleaned.charAt(cleaned.length - 1) === '"') ||
        (cleaned.charAt(0) === "'" && cleaned.charAt(cleaned.length - 1) === "'")) {
      cleaned = cleaned.slice(1, -1).trim();
    }
    cleaned = cleaned.replace(/^bearer\s+/i, '').trim();
    if ((cleaned.charAt(0) === '"' && cleaned.charAt(cleaned.length - 1) === '"') ||
        (cleaned.charAt(0) === "'" && cleaned.charAt(cleaned.length - 1) === "'")) {
      cleaned = cleaned.slice(1, -1).trim();
    }
    return cleaned.replace(/\s+/g, '');
  }

  function detectProviderFromKey(rawKey) {
    var key = sanitizeApiKey(rawKey);
    if (!key) return null;
    if (key.indexOf('AIza') === 0) return 'gemini';
    if (key.indexOf('sk-or-') === 0) return 'openrouter';
    if (key.indexOf('gsk_') === 0) return 'groq';
    if (key.indexOf('sk-proj-') === 0 || key.indexOf('sk-svcacct-') === 0) return 'openai';
    return null;
  }

  function getAIConfig() {
    var raw = safeRead(AI_CONFIG_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') { safeRemove(AI_CONFIG_KEY); return null; }
      var provider = isValidProvider(parsed.provider) ? parsed.provider : 'gemini';
      var apiKey = sanitizeApiKey(parsed.apiKey);
      if (!apiKey) { safeRemove(AI_CONFIG_KEY); return null; }
      var defaults = PROVIDER_DEFAULTS[provider];
      return {
        provider: provider,
        apiKey: apiKey,
        model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : defaults.defaultModel,
        baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl.trim() : ''
      };
    } catch (_err) { safeRemove(AI_CONFIG_KEY); return null; }
  }

  function saveAIConfig(input) {
    var provider = isValidProvider(input && input.provider) ? input.provider : 'gemini';
    var defaults = PROVIDER_DEFAULTS[provider];
    var normalized = {
      provider: provider,
      apiKey: sanitizeApiKey(input && input.apiKey),
      model: input && typeof input.model === 'string' && input.model.trim() ? input.model.trim() : defaults.defaultModel,
      baseUrl: input && typeof input.baseUrl === 'string' ? input.baseUrl.trim() : ''
    };
    safeWrite(AI_CONFIG_KEY, JSON.stringify(normalized));
    return normalized;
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
    PROVIDER_DEFAULTS: PROVIDER_DEFAULTS,
    DEFAULT_WEEKLY_GOAL: DEFAULT_WEEKLY_GOAL,
    sanitizeApiKey: sanitizeApiKey,
    detectProviderFromKey: detectProviderFromKey,
    getAIConfig: getAIConfig,
    saveAIConfig: saveAIConfig,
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
