(function (app) {
  'use strict';

  var SAMPLE_NOTES_BY_LANG = {
    en: [
      'Cellular Energy & Photosynthesis',
      '1. Photosynthesis Light-Dependent Reactions: Converts light energy into chemical energy inside chloroplast thylakoid membranes. Chlorophyll absorbs photons and splits water (photolysis), releasing O2 and generating ATP and NADPH.',
      '2. The Calvin Cycle (Light-Independent Reactions): Occurs in the chloroplast stroma. The enzyme RuBisCO fixes CO2 to RuBP, and ATP plus NADPH convert 3-PGA into G3P to build glucose.',
      '3. Cellular Respiration: Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP and NADH. In mitochondria, the citric acid cycle and oxidative phosphorylation generate most cellular ATP using oxygen as the final electron acceptor.'
    ].join('\n'),
    sv: [
      'Cellandning & Fotosyntes',
      '1. Fotosyntesens ljusreaktion: Omvandlar ljusenergi till kemisk energi i kloroplasternas tylakoidmembran. Klorofyll fångar upp fotoner och spjälkar vatten (fotolys), vilket frigör syrgas (O2) och bildar ATP och NADPH.',
      '2. Calvincykeln (mörkerreaktionen): Sker i kloroplastens stroma. Enzymet RuBisCO binder koldioxid (CO2) till RuBP, och ATP samt NADPH omvandlar 3-PGA till G3P för att bygga glukos.',
      '3. Cellandning: Glykolysen spjälkar glukos till pyruvat i cytoplasman och ger 2 netto-ATP samt NADH. I mitokondrierna bildar citronsyracykeln och andningskedjan största delen av cellens ATP med syrgas som slutlig elektronmottagare.'
    ].join('\n')
  };

  var state = {
    view: 'home',
    notes: '',
    config: {
      questionCount: 10,
      questionMix: 'mixed',
      subject: '',
      schoolLevel: '',
      gradeLevel: '',
      timerMinutes: null
    },
    exam: null,
    answers: {},
    grades: {},
    currentIndex: 0,
    pastPrompts: [],
    isReDrill: false,
    reDrillTopics: [],
    recordedInHistory: false,
    viewingHistoryId: null,
    justGradedQuestionId: null,
    timerEndsAt: null,
    busyMessage: '',
    authBanner: null,
    errorBanner: null,
    pendingAction: null
  };

  var activeController = null;
  var timerIntervalId = null;

  function t(key, vars) {
    return app.I18n.t(key, vars);
  }

  function abortActiveRequest() {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  }

  function stopStudyTimer() {
    if (timerIntervalId !== null) {
      window.clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
  }

  function startStudyTimerIfActive() {
    stopStudyTimer();
    if (state.view !== 'study' || typeof state.timerEndsAt !== 'number') return;
    var tick = function () {
      var rem = state.timerEndsAt - Date.now();
      app.UI.updateStudyTimerDisplay(rem);
      if (rem <= 0) {
        stopStudyTimer();
        app.UI.announce(t('msg.timerDone'), false);
      }
    };
    tick();
    timerIntervalId = window.setInterval(tick, 1000);
  }

  function persistActiveSession() {
    if (!state.exam || state.viewingHistoryId) return;
    if (state.view !== 'study' && state.view !== 'results') return;
    app.Storage.saveSession({
      notes: state.notes,
      config: state.config,
      exam: state.exam,
      answers: state.answers,
      grades: state.grades,
      currentIndex: state.currentIndex,
      view: state.view,
      pastPrompts: state.pastPrompts,
      isReDrill: state.isReDrill,
      reDrillTopics: state.reDrillTopics,
      recordedInHistory: state.recordedInHistory,
      timerEndsAt: state.timerEndsAt
    });
  }

  function buildDashboardViewModel() {
    var aiConfig = app.Storage.getAIConfig();
    var history = app.Storage.getHistory();
    var meta = app.Storage.getMeta();
    var savedSession = app.Storage.getSession();
    return {
      aiConnected: app.Storage.isAIConnected(aiConfig),
      authBanner: state.authBanner,
      userName: meta.userName || '',
      history: history,
      stats: app.Storage.computeStudyStats(history, meta.weeklyGoalTarget),
      plannedExam: meta.plannedExam,
      savedSession: savedSession
    };
  }

  function render() {
    var vm = buildDashboardViewModel();

    if (state.view === 'study' && state.exam) {
      app.UI.renderStudyView(state, viewHandlers);
      startStudyTimerIfActive();
    } else {
      stopStudyTimer();
      if (state.view === 'results' && state.exam) {
        var summary = app.Grader.summarizeResults(state.exam, state.grades);
        app.UI.renderResultsView(state, summary, viewHandlers);
      } else if (state.view === 'create') {
        app.UI.renderCreateView({
          aiConnected: vm.aiConnected,
          notes: state.notes,
          config: state.config,
          savedSession: vm.savedSession,
          authBanner: state.authBanner,
          busyMessage: state.busyMessage,
          errorBanner: state.errorBanner
        }, viewHandlers);
      } else if (state.view === 'history') {
        app.UI.renderHistoryView(vm, viewHandlers);
      } else if (state.view === 'stats') {
        app.UI.renderStatsView(vm, viewHandlers);
      } else {
        app.UI.renderHomeView(vm, viewHandlers);
      }
    }
  }

  function requireAIConfig(actionType, params, triggerEl) {
    var cfg = app.Storage.getAIConfig();
    if (app.Storage.isAIConnected(cfg)) return cfg;
    state.pendingAction = { type: actionType, params: params };
    app.UI.openAIConnectModal({ aiState: app.Storage.getAIState(), focusTrigger: triggerEl });
    return null;
  }

  async function runGenerateExam(params) {
    var notesText = (params && typeof params.notes === 'string' ? params.notes : state.notes).trim();
    if (!notesText || notesText.length < 30) {
      state.view = 'create';
      state.errorBanner = { message: t('msg.needNotes') };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return;
    }

    var mergedConfig = app.Storage.normalizeConfig({
      questionCount: params && params.questionCount ? params.questionCount : state.config.questionCount,
      questionMix: params && params.questionMix ? params.questionMix : state.config.questionMix,
      subject: params && params.subject !== undefined ? params.subject : state.config.subject,
      schoolLevel: params && params.schoolLevel !== undefined ? params.schoolLevel : state.config.schoolLevel,
      gradeLevel: params && params.gradeLevel !== undefined ? params.gradeLevel : state.config.gradeLevel,
      timerMinutes: params && params.timerMinutes !== undefined ? params.timerMinutes : state.config.timerMinutes
    });

    var cfg = requireAIConfig('generateExam', {
      notes: notesText,
      questionCount: mergedConfig.questionCount,
      questionMix: mergedConfig.questionMix,
      subject: mergedConfig.subject,
      schoolLevel: mergedConfig.schoolLevel,
      gradeLevel: mergedConfig.gradeLevel,
      timerMinutes: mergedConfig.timerMinutes,
      weakTopics: params && params.weakTopics ? params.weakTopics : [],
      pastPrompts: params && params.pastPrompts ? params.pastPrompts : []
    });
    if (!cfg) return;

    abortActiveRequest();
    activeController = new AbortController();

    var weakTopics = params && Array.isArray(params.weakTopics) ? params.weakTopics : [];
    var pastPrompts = params && Array.isArray(params.pastPrompts) ? params.pastPrompts : [];

    state.view = 'create';
    state.notes = notesText;
    state.config = mergedConfig;
    state.busyMessage = weakTopics.length > 0
      ? t('msg.busyReDrill', { topics: weakTopics.join(', ') })
      : t('msg.busyCreate');
    state.errorBanner = null;
    render();
    app.UI.announce(state.busyMessage, false);

    try {
      var prompts = app.Prompts.buildExamPrompts({
        notes: notesText,
        questionCount: mergedConfig.questionCount,
        questionMix: mergedConfig.questionMix,
        subject: mergedConfig.subject,
        schoolLevel: mergedConfig.schoolLevel,
        gradeLevel: mergedConfig.gradeLevel,
        weakTopics: weakTopics,
        pastPrompts: pastPrompts
      });

      var exam = await app.AIClient.requestStructuredJSON({
        config: cfg,
        systemPrompt: prompts.systemPrompt,
        userPrompt: prompts.userPrompt,
        validator: app.AIClient.validateGeneratedExam,
        signal: activeController.signal,
        timeoutMs: 45000
      });

      activeController = null;
      var newPrompts = exam.questions.map(function (q) { return q.prompt; });

      state.exam = exam;
      state.answers = {};
      state.grades = {};
      state.currentIndex = 0;
      state.pastPrompts = pastPrompts.concat(newPrompts).slice(-40);
      state.isReDrill = weakTopics.length > 0;
      state.reDrillTopics = weakTopics;
      state.recordedInHistory = false;
      state.viewingHistoryId = null;
      state.justGradedQuestionId = null;
      state.timerEndsAt = mergedConfig.timerMinutes ? Date.now() + mergedConfig.timerMinutes * 60000 : null;
      state.view = 'study';
      state.busyMessage = '';
      state.errorBanner = null;

      persistActiveSession();
      render();
      app.UI.announce(t('msg.readyExam', { count: exam.questions.length }), false);
    } catch (err) {
      activeController = null;
      state.busyMessage = '';
      if (err && err.code === 'aborted') {
        state.errorBanner = null;
        render();
        return;
      }
      state.errorBanner = {
        message: (err && err.userMessage) || t('msg.failCreate'),
        openSettings: err && (err.code === 'auth' || err.code === 'config'),
        retryAction: function () { runGenerateExam(params); }
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
    }
  }

  async function runGradeShortAnswer(question, finishAfter) {
    var ans = state.answers[question.id] || {};
    var text = typeof ans.text === 'string' ? ans.text.trim() : '';

    if (!text) {
      state.grades[question.id] = await app.Grader.gradeShortAnswer({
        question: question,
        studentAnswer: '',
        detectedLanguage: state.exam.detectedLanguage
      });
      state.justGradedQuestionId = question.id;
      persistActiveSession();
      if (!finishAfter) render();
      return true;
    }

    var cfg = requireAIConfig('gradeShortAnswer', { questionId: question.id, finishAfter: Boolean(finishAfter) });
    if (!cfg) return false;

    abortActiveRequest();
    activeController = new AbortController();
    state.busyMessage = t('msg.busyGrade');
    state.errorBanner = null;
    render();

    try {
      var grade = await app.Grader.gradeShortAnswer({
        question: question,
        studentAnswer: text,
        detectedLanguage: state.exam.detectedLanguage,
        aiConfig: cfg,
        signal: activeController.signal
      });
      activeController = null;
      state.grades[question.id] = grade;
      state.justGradedQuestionId = question.id;
      state.busyMessage = '';
      persistActiveSession();
      if (!finishAfter) {
        render();
        app.UI.announce(t('msg.checkedAnswer', { verdict: grade.verdict }), false);
      }
      return true;
    } catch (err) {
      activeController = null;
      state.busyMessage = '';
      if (err && err.code === 'aborted') {
        render();
        return false;
      }
      state.errorBanner = {
        message: (err && err.userMessage) || t('msg.failGrade'),
        openSettings: err && (err.code === 'auth' || err.code === 'config'),
        retryAction: function () { runGradeShortAnswer(question, finishAfter); }
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return false;
    }
  }

  async function finalizeTestAndShowResults() {
    if (!state.exam) return;

    state.exam.questions.forEach(function (q) {
      if (q.type === 'multiple_choice' && !state.grades[q.id]) {
        var ans = state.answers[q.id] || {};
        state.grades[q.id] = app.Grader.scoreMultipleChoice(q, ans.selectedIndex);
      }
    });

    var ungradedWritten = state.exam.questions.filter(function (q) {
      return q.type === 'short_answer' && !state.grades[q.id];
    });

    for (var i = 0; i < ungradedWritten.length; i++) {
      var q = ungradedWritten[i];
      var ans = state.answers[q.id] || {};
      var hasText = typeof ans.text === 'string' && ans.text.trim().length > 0;
      if (hasText) {
        var ok = await runGradeShortAnswer(q, true);
        if (!ok) return;
      } else {
        state.grades[q.id] = await app.Grader.gradeShortAnswer({
          question: q,
          studentAnswer: '',
          detectedLanguage: state.exam.detectedLanguage
        });
      }
    }

    stopStudyTimer();
    state.timerEndsAt = null;
    state.busyMessage = '';
    state.errorBanner = null;
    state.view = 'results';

    if (!state.recordedInHistory && !state.viewingHistoryId) {
      var summary = app.Grader.summarizeResults(state.exam, state.grades);
      app.Storage.addHistoryEntry({
        notes: state.notes,
        config: state.config,
        exam: state.exam,
        answers: state.answers,
        grades: state.grades,
        summary: summary,
        pastPrompts: state.pastPrompts,
        isReDrill: state.isReDrill
      });
      state.recordedInHistory = true;
    }

    app.Storage.clearSession();
    render();
    app.UI.announce(t('msg.testDone'), false);
  }

  var viewHandlers = {
    onNavigate: function (target) {
      abortActiveRequest();
      state.busyMessage = '';
      state.authBanner = null;
      state.errorBanner = null;
      state.justGradedQuestionId = null;
      if (target !== 'results') state.viewingHistoryId = null;
      state.view = target;
      render();
    },

    onOpenConnectAI: function (triggerEl) {
      app.UI.openAIConnectModal({ aiState: app.Storage.getAIState(), focusTrigger: triggerEl });
    },

    onOpenPlanExam: function (triggerEl) {
      app.UI.openPlanExamModal({ plannedExam: app.Storage.getMeta().plannedExam, focusTrigger: triggerEl });
    },

    onLoadSample: function () {
      var lang = app.I18n.getLanguage();
      var sample = SAMPLE_NOTES_BY_LANG[lang] || SAMPLE_NOTES_BY_LANG.en;
      state.notes = sample;
      if (!state.config.subject) state.config.subject = lang === 'sv' ? 'Biologi' : 'Biology';
      state.errorBanner = null;
      app.Storage.saveMeta({ notesDraft: sample });
      render();
    },

    onClearNotes: function () {
      state.notes = '';
      state.errorBanner = null;
      app.Storage.saveMeta({ notesDraft: '' });
      render();
    },

    onNotesInput: function (txt) {
      state.notes = txt;
      app.Storage.saveMeta({ notesDraft: txt });
    },

    onConfigChange: function (patch) {
      if (patch.questionCount) state.config.questionCount = patch.questionCount;
      if (patch.questionMix) state.config.questionMix = patch.questionMix;
      if (patch.hasOwnProperty('subject')) state.config.subject = patch.subject;
      if (patch.hasOwnProperty('schoolLevel')) state.config.schoolLevel = patch.schoolLevel;
      if (patch.hasOwnProperty('gradeLevel')) state.config.gradeLevel = patch.gradeLevel;
      if (patch.hasOwnProperty('timerMinutes')) state.config.timerMinutes = patch.timerMinutes;
    },

    onCreateTest: function () {
      runGenerateExam({
        notes: state.notes,
        questionCount: state.config.questionCount,
        questionMix: state.config.questionMix,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        timerMinutes: state.config.timerMinutes
      });
    },

    onCancelBusy: function () {
      abortActiveRequest();
      state.busyMessage = '';
      render();
    },

    onResumeSession: function () {
      var saved = app.Storage.getSession();
      if (!saved) return;
      state.notes = saved.notes || state.notes;
      state.config = saved.config || state.config;
      state.exam = saved.exam;
      state.answers = saved.answers || {};
      state.grades = saved.grades || {};
      state.currentIndex = saved.currentIndex || 0;
      state.pastPrompts = saved.pastPrompts || [];
      state.isReDrill = Boolean(saved.isReDrill);
      state.reDrillTopics = saved.reDrillTopics || [];
      state.recordedInHistory = Boolean(saved.recordedInHistory);
      state.timerEndsAt = typeof saved.timerEndsAt === 'number' ? saved.timerEndsAt : null;
      state.viewingHistoryId = null;
      state.justGradedQuestionId = null;
      state.errorBanner = null;
      state.view = saved.view === 'results' ? 'results' : 'study';
      render();
    },

    onDiscardSession: function () {
      app.Storage.clearSession();
      render();
    },

    onBackToNotes: function () {
      abortActiveRequest();
      persistActiveSession();
      state.busyMessage = '';
      state.errorBanner = null;
      state.view = 'create';
      render();
    },

    onSelectQuestion: function (idx) {
      if (!state.exam || idx < 0 || idx >= state.exam.questions.length) return;
      state.currentIndex = idx;
      state.justGradedQuestionId = null;
      state.errorBanner = null;
      persistActiveSession();
      render();
    },

    onSelectMCOption: function (qid, idx) {
      state.answers[qid] = { selectedIndex: idx };
      persistActiveSession();
    },

    onShortAnswerInput: function (qid, txt) {
      state.answers[qid] = { text: txt };
      persistActiveSession();
    },

    onCheckAnswer: function (qid) {
      if (!state.exam) return;
      var q = state.exam.questions.find(function (x) { return x.id === qid; });
      if (!q) return;
      if (q.type === 'multiple_choice') {
        var ans = state.answers[qid] || {};
        state.grades[qid] = app.Grader.scoreMultipleChoice(q, ans.selectedIndex);
        state.justGradedQuestionId = q.id;
        persistActiveSession();
        render();
        app.UI.announce(t('msg.checkedAnswer', { verdict: state.grades[qid].verdict }), false);
      } else {
        runGradeShortAnswer(q, false);
      }
    },

    onFinishTest: function () {
      finalizeTestAndShowResults();
    },

    onStartReDrill: function (weakTopics) {
      if (!weakTopics || weakTopics.length === 0) return;
      runGenerateExam({
        notes: state.notes,
        questionCount: Math.min(state.config.questionCount, 8),
        questionMix: state.config.questionMix,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        timerMinutes: null,
        weakTopics: weakTopics,
        pastPrompts: state.pastPrompts
      });
    },

    onOpenHistoryEntry: function (entryId) {
      var list = app.Storage.getHistory();
      var found = list.find(function (item) { return item.id === entryId; });
      if (!found) return;
      state.notes = found.notes || state.notes;
      state.config = found.config || state.config;
      state.exam = found.exam;
      state.answers = found.answers || {};
      state.grades = found.grades || {};
      state.pastPrompts = found.pastPrompts || [];
      state.isReDrill = Boolean(found.isReDrill);
      state.viewingHistoryId = found.id;
      state.timerEndsAt = null;
      state.errorBanner = null;
      state.view = 'results';
      render();
    },

    onReDrillFromHistory: function (entryId) {
      var list = app.Storage.getHistory();
      var found = list.find(function (item) { return item.id === entryId; });
      if (!found || !found.notes) return;
      var weakTopics = found.summary && Array.isArray(found.summary.weakTopics)
        ? found.summary.weakTopics.map(function (w) { return w.topicTag; })
        : [];
      if (weakTopics.length === 0) return;
      runGenerateExam({
        notes: found.notes,
        questionCount: 5,
        questionMix: found.config ? found.config.questionMix : 'mixed',
        subject: found.config ? found.config.subject : '',
        schoolLevel: found.config ? found.config.schoolLevel : '',
        gradeLevel: found.config ? found.config.gradeLevel : '',
        timerMinutes: null,
        weakTopics: weakTopics,
        pastPrompts: found.pastPrompts || []
      });
    },

    onDeleteHistoryEntry: function (entryId) {
      app.Storage.deleteHistoryEntry(entryId);
      render();
    },

    onClearHistory: function () {
      app.Storage.clearHistory();
      render();
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var meta = app.Storage.getMeta();
    state.notes = meta.notesDraft || '';

    app.I18n.setLanguage(meta.language);

    app.UI.init({
      onNavigate: viewHandlers.onNavigate,
      onToggleSidebar: function () {
        var current = app.Storage.getMeta().sidebarCollapsed;
        var next = !current;
        app.Storage.saveMeta({ sidebarCollapsed: next });
        app.UI.setSidebarCollapsed(next);
      },
      onOpenConnectAI: function (triggerEl) {
        app.UI.openAIConnectModal({ aiState: app.Storage.getAIState(), focusTrigger: triggerEl });
      },
      onOpenProfile: function (triggerEl) {
        app.UI.openProfileModal({ meta: app.Storage.getMeta(), focusTrigger: triggerEl });
      },
      onChangeTheme: function (themePref) {
        var nextMeta = app.Storage.saveMeta({ theme: themePref });
        app.UI.applyTheme(nextMeta.theme);
        app.UI.announce(t('theme.announced', { mode: t('theme.' + nextMeta.theme) }), false);
      },
      onSaveProfile: function (patch) {
        var nextMeta = app.Storage.saveMeta({
          userName: patch.userName || '',
          theme: patch.theme || 'auto',
          language: patch.language || 'auto'
        });
        app.I18n.setLanguage(nextMeta.language);
        app.UI.applyTheme(nextMeta.theme);
        app.UI.updateProfileDisplay(nextMeta);
        app.UI.updateAIStatus(app.Storage.getAIConfig());
        app.UI.closeProfileModal();
        render();
      },
      onStartOpenRouterSignIn: function () {
        return app.AIClient.startOpenRouterSignIn({
          returnView: state.view,
          createConfig: state.config
        });
      },
      onSaveAIConfig: function (cfg) {
        var saved = app.Storage.saveAIConfig(cfg);
        state.authBanner = null;
        state.errorBanner = null;
        app.UI.updateAIStatus(saved);

        if (state.pendingAction && app.Storage.isAIConnected(saved)) {
          var act = state.pendingAction;
          state.pendingAction = null;
          app.UI.closeAIConnectModal();
          if (act.type === 'generateExam') {
            runGenerateExam(act.params);
            return;
          }
          if (act.type === 'gradeShortAnswer' && state.exam) {
            var q = state.exam.questions.find(function (x) { return x.id === act.params.questionId; });
            if (q) {
              if (act.params.finishAfter) finalizeTestAndShowResults();
              else runGradeShortAnswer(q, false);
              return;
            }
          }
        }

        app.UI.refreshAIConnectModal({
          aiState: app.Storage.getAIState(),
          focusProvider: cfg && cfg.provider
        });
        render();
      },
      onSelectAIProvider: function (provider) {
        var saved = app.Storage.setActiveAIProvider(provider);
        state.authBanner = null;
        state.errorBanner = null;
        app.UI.updateAIStatus(saved);

        if (state.pendingAction && app.Storage.isAIConnected(saved)) {
          var act = state.pendingAction;
          state.pendingAction = null;
          app.UI.closeAIConnectModal();
          if (act.type === 'generateExam') {
            runGenerateExam(act.params);
            return;
          }
          if (act.type === 'gradeShortAnswer' && state.exam) {
            var q = state.exam.questions.find(function (x) { return x.id === act.params.questionId; });
            if (q) {
              if (act.params.finishAfter) finalizeTestAndShowResults();
              else runGradeShortAnswer(q, false);
              return;
            }
          }
        }

        app.UI.refreshAIConnectModal({
          aiState: app.Storage.getAIState(),
          focusProvider: provider
        });
        render();
      },
      onRemoveAIProvider: function (provider) {
        var nextActive = app.Storage.removeAIProvider(provider);
        state.authBanner = null;
        app.UI.updateAIStatus(nextActive);
        app.UI.refreshAIConnectModal({
          aiState: app.Storage.getAIState(),
          focusProvider: provider
        });
        render();
      },
      onCancelConnectAI: function () {
        state.pendingAction = null;
        app.UI.closeAIConnectModal();
      },
      onRemoveAIConfig: function () {
        app.Storage.clearAIConfig();
        state.pendingAction = null;
        state.authBanner = null;
        app.UI.updateAIStatus(null);
        app.UI.refreshAIConnectModal({
          aiState: app.Storage.getAIState()
        });
        render();
      },
      onSavePlannedExam: function (planned) {
        app.Storage.saveMeta({ plannedExam: planned });
        app.UI.closePlanExamModal();
        render();
      },
      onRemovePlannedExam: function () {
        app.Storage.saveMeta({ plannedExam: null });
        app.UI.closePlanExamModal();
        render();
      }
    });

    app.UI.setSidebarCollapsed(meta.sidebarCollapsed);
    app.UI.applyTheme(meta.theme);
    app.UI.updateProfileDisplay(meta);
    app.UI.updateAIStatus(app.Storage.getAIConfig());

    var hasPendingCallback = app.AIClient && typeof app.AIClient.hasPendingOpenRouterCallback === 'function' &&
      app.AIClient.hasPendingOpenRouterCallback();

    if (hasPendingCallback) {
      state.authBanner = { type: 'busy', message: t('ai.authExchanging') };
    }

    render();

    if (hasPendingCallback) {
      app.AIClient.completeOpenRouterSignInIfPresent().then(function (result) {
        if (!result || result.status === 'none') return;
        if (result.createConfig) {
          state.config = app.Storage.normalizeConfig(result.createConfig);
        }
        if (result.returnView === 'create' || result.returnView === 'home') {
          state.view = result.returnView;
        }
        if (result.status === 'connected') {
          state.authBanner = { type: 'success', message: t('ai.authSuccess') };
          app.UI.updateAIStatus(result.config);
          render();
          app.UI.announce(t('ai.authSuccess'), false);
        } else {
          state.authBanner = null;
          render();
          app.UI.openAIConnectModal({
            aiState: app.Storage.getAIState(),
            errorMessage: result.message
          });
          app.UI.announce(result.message, true);
        }
      });
    }
  });
})(window.StudyApp = window.StudyApp || {});
