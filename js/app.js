(function (app) {
  'use strict';

  var SAMPLE_NOTES_BY_LANG = {
    en: [
      'Cellular Energy & Photosynthesis',
      '1. Photosynthesis Light-Dependent Reactions: Converts light energy into chemical energy inside chloroplast thylakoid membranes. Chlorophyll absorbs photons and splits water (H_2O) via photolysis, releasing O_2 and generating ATP and NADPH.',
      '2. The Calvin Cycle (Light-Independent Reactions): Occurs in the chloroplast stroma. The enzyme RuBisCO fixes CO_2 to RuBP, and ATP plus NADPH convert 3-PGA into G3P to build glucose (C_6H_12O_6).',
      '3. Cellular Respiration: Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP and NADH. In mitochondria, the citric acid cycle and oxidative phosphorylation generate most cellular ATP using O_2 as the final electron acceptor.'
    ].join('\n'),
    sv: [
      'Cellandning & Fotosyntes',
      '1. Fotosyntesens ljusreaktion: Omvandlar ljusenergi till kemisk energi i kloroplasternas tylakoidmembran. Klorofyll fångar upp fotoner och spjälkar vatten (H_2O) via fotolys, vilket frigör syrgas (O_2) och bildar ATP samt NADPH.',
      '2. Calvincykeln (mörkerreaktionen): Sker i kloroplastens stroma. Enzymet RuBisCO binder koldioxid (CO_2) till RuBP, och ATP samt NADPH omvandlar 3-PGA till G3P för att bygga glukos (C_6H_12O_6).',
      '3. Cellandning: Glykolysen spjälkar glukos till pyruvat i cytoplasman och ger 2 netto-ATP samt NADH. I mitokondrierna bildar citronsyracykeln och andningskedjan största delen av cellens ATP med O_2 som slutlig elektronmottagare.'
    ].join('\n')
  };

  var state = {
    view: 'home',
    notes: '',
    attachedImages: [],
    activeSetId: null,
    config: {
      questionCount: 10,
      questionMix: 'mixed',
      studyMode: 'tutor',
      difficultyLevel: 'balanced',
      subject: '',
      schoolLevel: '',
      gradeLevel: '',
      timerMinutes: null
    },
    exam: null,
    answers: {},
    grades: {},
    gradingErrors: {},
    currentIndex: 0,
    pastPrompts: [],
    isReDrill: false,
    reDrillTopics: [],
    isDemo: false,
    isSpeaking: false,
    notesDrawerOpen: false,
    recordedInHistory: false,
    lastSavedHistoryId: null,
    viewingHistoryId: null,
    justGradedQuestionId: null,
    timerEndsAt: null,
    busyMessage: '',
    authBanner: null,
    errorBanner: null,
    pendingAction: null,
    libraryQuery: '',
    librarySubject: 'all',
    librarySelectedSetId: null,
    progressTab: 'analytics',
    historyQuery: '',
    studioOutputFormat: 'test',
    bookmarks: {},
    resultsFilter: 'all',
    studyPopoverOpen: false,
    focusReturnView: 'home',
    flashcards: {
      setId: null,
      title: '',
      detectedLanguage: 'en',
      allCards: [],
      queue: [],
      flipped: false,
      isSpeaking: false
    },
    cram: {
      setId: null,
      cramSheet: null,
      isSpeaking: false
    }
  };

  var activeController = null;
  var timerIntervalId = null;
  var notesSaveTimerId = null;
  var notesDraftDirty = false;
  var sessionSaveTimerId = null;
  var sessionDraftDirty = false;

  function t(key, vars) {
    return app.I18n.t(key, vars);
  }

  function abortActiveRequest() {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  }

  function stopSpeakingNow() {
    if (app.Ingest && typeof app.Ingest.stopSpeaking === 'function') {
      app.Ingest.stopSpeaking();
    }
    state.isSpeaking = false;
    state.flashcards.isSpeaking = false;
    state.cram.isSpeaking = false;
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

  function flushNotesDraftSave() {
    if (notesSaveTimerId !== null) {
      window.clearTimeout(notesSaveTimerId);
      notesSaveTimerId = null;
    }
    if (notesDraftDirty) {
      notesDraftDirty = false;
      app.Storage.saveMeta({ notesDraft: state.notes });
    }
  }

  function scheduleNotesDraftSave() {
    notesDraftDirty = true;
    if (notesSaveTimerId !== null) {
      window.clearTimeout(notesSaveTimerId);
    }
    notesSaveTimerId = window.setTimeout(function () {
      notesSaveTimerId = null;
      if (notesDraftDirty) {
        notesDraftDirty = false;
        app.Storage.saveMeta({ notesDraft: state.notes });
      }
    }, 300);
  }

  function writeActiveSessionNow() {
    if (!state.exam || state.viewingHistoryId) return;
    if (state.view !== 'study' && state.view !== 'results') return;
    app.Storage.saveSession({
      notes: state.notes,
      config: state.config,
      exam: state.exam,
      answers: state.answers,
      grades: state.grades,
      bookmarks: state.bookmarks,
      currentIndex: state.currentIndex,
      view: state.view,
      pastPrompts: state.pastPrompts,
      isReDrill: state.isReDrill,
      reDrillTopics: state.reDrillTopics,
      recordedInHistory: state.recordedInHistory,
      timerEndsAt: state.timerEndsAt,
      isDemo: state.isDemo,
      activeSetId: state.activeSetId
    });
  }

  function flushSessionSave() {
    if (sessionSaveTimerId !== null) {
      window.clearTimeout(sessionSaveTimerId);
      sessionSaveTimerId = null;
    }
    if (sessionDraftDirty) {
      sessionDraftDirty = false;
      writeActiveSessionNow();
    }
  }

  function persistActiveSession() {
    if (sessionSaveTimerId !== null) {
      window.clearTimeout(sessionSaveTimerId);
      sessionSaveTimerId = null;
    }
    sessionDraftDirty = false;
    writeActiveSessionNow();
  }

  function scheduleSessionSave() {
    sessionDraftDirty = true;
    if (sessionSaveTimerId !== null) {
      window.clearTimeout(sessionSaveTimerId);
    }
    sessionSaveTimerId = window.setTimeout(function () {
      sessionSaveTimerId = null;
      if (sessionDraftDirty) {
        sessionDraftDirty = false;
        writeActiveSessionNow();
      }
    }, 300);
  }

  function flushAllDrafts() {
    flushNotesDraftSave();
    flushSessionSave();
  }

  function buildDashboardViewModel() {
    var aiConfig = app.Storage.getAIConfig();
    var history = app.Storage.getHistory();
    var meta = app.Storage.getMeta();
    var studySets = app.Storage.getStudySets();
    var savedSession = app.Storage.getSession();
    return {
      aiConnected: app.Storage.isAIConnected(aiConfig),
      authBanner: state.authBanner,
      userName: meta.userName || '',
      history: history,
      studySets: studySets,
      stats: app.Storage.computeStudyStats(history, meta.weeklyGoalTarget, studySets),
      plannedExam: meta.plannedExam,
      savedSession: savedSession
    };
  }

  function render() {
    var vm = buildDashboardViewModel();
    app.UI.setFocusMode(app.Storage.isFocusView(state.view));

    if (state.view === 'study' && state.exam) {
      app.UI.renderStudyView(state, viewHandlers);
      startStudyTimerIfActive();
    } else {
      stopStudyTimer();
      if (state.view === 'results' && state.exam) {
        var summary = app.Grader.summarizeResults(state.exam, state.grades);
        app.UI.renderResultsView(state, summary, viewHandlers);
      } else if (state.view === 'library') {
        app.UI.renderLibraryView(vm, state, viewHandlers);
      } else if (state.view === 'create') {
        app.UI.renderCreateView({
          aiConnected: vm.aiConnected,
          notes: state.notes,
          attachedImages: state.attachedImages,
          activeSetId: state.activeSetId,
          studySets: vm.studySets,
          config: state.config,
          studioOutputFormat: state.studioOutputFormat,
          savedSession: vm.savedSession,
          authBanner: state.authBanner,
          busyMessage: state.busyMessage,
          errorBanner: state.errorBanner
        }, viewHandlers);
      } else if (state.view === 'flashcards') {
        app.UI.renderFlashcardsView(state.flashcards, viewHandlers);
      } else if (state.view === 'cram') {
        app.UI.renderCramView(state.cram, viewHandlers);
      } else if (state.view === 'progress' || state.view === 'history' || state.view === 'stats') {
        if (state.view === 'history') state.progressTab = 'history';
        else if (state.view === 'stats') state.progressTab = 'analytics';
        app.UI.renderProgressView(vm, state, viewHandlers);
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

  function hasSufficientMaterial(notesText, images) {
    var hasText = typeof notesText === 'string' && notesText.trim().length >= 30;
    var hasImgs = Array.isArray(images) && images.length > 0;
    return hasText || hasImgs;
  }

  async function runGenerateExam(params) {
    flushAllDrafts();
    stopSpeakingNow();

    var notesText = (params && typeof params.notes === 'string' ? params.notes : state.notes).trim();
    var images = params && Array.isArray(params.images) ? params.images : state.attachedImages;
    if (!hasSufficientMaterial(notesText, images)) {
      state.view = 'create';
      state.errorBanner = { message: t('msg.needNotes') };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return;
    }

    var mergedConfig = app.Storage.normalizeConfig({
      questionCount: params && params.questionCount ? params.questionCount : state.config.questionCount,
      questionMix: params && params.questionMix ? params.questionMix : state.config.questionMix,
      studyMode: params && params.studyMode ? params.studyMode : state.config.studyMode,
      difficultyLevel: params && params.difficultyLevel ? params.difficultyLevel : state.config.difficultyLevel,
      subject: params && params.subject !== undefined ? params.subject : state.config.subject,
      schoolLevel: params && params.schoolLevel !== undefined ? params.schoolLevel : state.config.schoolLevel,
      gradeLevel: params && params.gradeLevel !== undefined ? params.gradeLevel : state.config.gradeLevel,
      timerMinutes: params && params.timerMinutes !== undefined ? params.timerMinutes : state.config.timerMinutes
    });

    var cfg = requireAIConfig('generateExam', {
      notes: notesText,
      images: images,
      questionCount: mergedConfig.questionCount,
      questionMix: mergedConfig.questionMix,
      studyMode: mergedConfig.studyMode,
      difficultyLevel: mergedConfig.difficultyLevel,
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
    var hasImages = Array.isArray(images) && images.length > 0;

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
        hasImages: hasImages,
        questionCount: mergedConfig.questionCount,
        questionMix: mergedConfig.questionMix,
        difficultyLevel: mergedConfig.difficultyLevel,
        studyMode: mergedConfig.studyMode,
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
        images: images,
        validator: function (raw) {
          return app.AIClient.validateGeneratedExam(raw, {
            notes: notesText,
            hasImages: hasImages
          });
        },
        signal: activeController.signal,
        timeoutMs: 45000
      });

      activeController = null;
      var newPrompts = exam.questions.map(function (q) { return q.prompt; });

      state.exam = exam;
      state.answers = {};
      state.grades = {};
      state.gradingErrors = {};
      state.bookmarks = {};
      state.resultsFilter = 'all';
      state.studyPopoverOpen = false;
      state.currentIndex = 0;
      state.pastPrompts = pastPrompts.concat(newPrompts).slice(-40);
      state.isReDrill = weakTopics.length > 0;
      state.reDrillTopics = weakTopics;
      state.isDemo = false;
      state.notesDrawerOpen = false;
      state.recordedInHistory = false;
      state.lastSavedHistoryId = null;
      state.viewingHistoryId = null;
      state.justGradedQuestionId = null;
      state.timerEndsAt = mergedConfig.timerMinutes ? Date.now() + mergedConfig.timerMinutes * 60000 : null;
      if (!app.Storage.isFocusView(state.view)) {
        state.focusReturnView = app.Storage.normalizeRoute(state.view);
      }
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

  async function runGenerateFlashcards() {
    flushAllDrafts();
    stopSpeakingNow();

    var notesText = state.notes.trim();
    var images = state.attachedImages;
    if (!hasSufficientMaterial(notesText, images)) {
      state.view = 'create';
      state.errorBanner = { message: t('msg.needNotes') };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return;
    }

    var cfg = requireAIConfig('generateFlashcards', {});
    if (!cfg) return;

    abortActiveRequest();
    activeController = new AbortController();
    var hasImages = Array.isArray(images) && images.length > 0;

    state.view = 'create';
    state.busyMessage = t('create.busyFlashcards');
    state.errorBanner = null;
    render();
    app.UI.announce(state.busyMessage, false);

    try {
      var prompts = app.Prompts.buildFlashcardPrompts({
        notes: notesText,
        hasImages: hasImages,
        cardCount: 10,
        subject: state.config.subject
      });

      var generated = await app.AIClient.requestStructuredJSON({
        config: cfg,
        systemPrompt: prompts.systemPrompt,
        userPrompt: prompts.userPrompt,
        images: images,
        validator: function (raw) {
          return app.AIClient.validateGeneratedFlashcards(raw, {
            notes: notesText,
            hasImages: hasImages
          });
        },
        signal: activeController.signal,
        timeoutMs: 45000
      });

      activeController = null;
      state.busyMessage = '';

      var setTitle = state.config.subject || (notesText ? notesText.split(/\n/)[0].slice(0, 60) : t('flashcards.title'));
      var savedSet = app.Storage.saveStudySet({
        id: state.activeSetId || undefined,
        title: setTitle,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        language: generated.detectedLanguage || app.Ingest.detectStudyLanguage(notesText),
        notes: state.notes,
        flashcards: generated.cards
      });

      var cards = savedSet ? savedSet.flashcards : generated.cards;
      state.activeSetId = savedSet ? savedSet.id : state.activeSetId;
      if (!app.Storage.isFocusView(state.view)) {
        state.focusReturnView = app.Storage.normalizeRoute(state.view);
      }
      state.flashcards = {
        setId: savedSet ? savedSet.id : null,
        title: savedSet ? savedSet.title : setTitle,
        detectedLanguage: generated.detectedLanguage || 'en',
        allCards: cards,
        queue: cards.slice(),
        flipped: false,
        isSpeaking: false
      };
      state.view = 'flashcards';
      render();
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
        retryAction: function () { runGenerateFlashcards(); }
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
    }
  }

  async function runGenerateCramSheet() {
    flushAllDrafts();
    stopSpeakingNow();

    var notesText = state.notes.trim();
    var images = state.attachedImages;
    if (!hasSufficientMaterial(notesText, images)) {
      state.view = 'create';
      state.errorBanner = { message: t('msg.needNotes') };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return;
    }

    var cfg = requireAIConfig('generateCramSheet', {});
    if (!cfg) return;

    abortActiveRequest();
    activeController = new AbortController();
    var hasImages = Array.isArray(images) && images.length > 0;

    state.view = 'create';
    state.busyMessage = t('create.busyCram');
    state.errorBanner = null;
    render();
    app.UI.announce(state.busyMessage, false);

    try {
      var prompts = app.Prompts.buildCramSheetPrompts({
        notes: notesText,
        hasImages: hasImages,
        subject: state.config.subject
      });

      var sheet = await app.AIClient.requestStructuredJSON({
        config: cfg,
        systemPrompt: prompts.systemPrompt,
        userPrompt: prompts.userPrompt,
        images: images,
        validator: function (raw) {
          return app.AIClient.validateGeneratedCramSheet(raw, {
            notes: notesText,
            hasImages: hasImages
          });
        },
        signal: activeController.signal,
        timeoutMs: 45000
      });

      activeController = null;
      state.busyMessage = '';

      var setTitle = sheet.title || state.config.subject || (notesText ? notesText.split(/\n/)[0].slice(0, 60) : t('cram.title'));
      var savedSet = app.Storage.saveStudySet({
        id: state.activeSetId || undefined,
        title: setTitle,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        language: sheet.detectedLanguage || app.Ingest.detectStudyLanguage(notesText),
        notes: state.notes,
        cramSheet: sheet
      });

      state.activeSetId = savedSet ? savedSet.id : state.activeSetId;
      if (!app.Storage.isFocusView(state.view)) {
        state.focusReturnView = app.Storage.normalizeRoute(state.view);
      }
      state.cram = {
        setId: savedSet ? savedSet.id : null,
        cramSheet: sheet,
        isSpeaking: false
      };
      state.view = 'cram';
      render();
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
        retryAction: function () { runGenerateCramSheet(); }
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
    }
  }

  async function runGradeShortAnswer(question) {
    flushSessionSave();
    var ans = state.answers[question.id] || {};
    var text = typeof ans.text === 'string' ? ans.text.trim() : '';

    if (!text) {
      state.grades[question.id] = await app.Grader.gradeShortAnswer({
        question: question,
        studentAnswer: '',
        detectedLanguage: state.exam.detectedLanguage
      });
      delete state.gradingErrors[question.id];
      state.justGradedQuestionId = question.id;
      persistActiveSession();
      render();
      return true;
    }

    if (question.type === 'fill_blank') {
      var localMatch = app.Grader.scoreFillBlankLocally(question, text);
      if (localMatch && localMatch.verdict === 'correct') {
        state.grades[question.id] = localMatch;
        delete state.gradingErrors[question.id];
        state.justGradedQuestionId = question.id;
        persistActiveSession();
        render();
        app.UI.announce(t('msg.checkedAnswer', { verdict: localMatch.verdict }), false);
        return true;
      }
    }

    var cfg = requireAIConfig('gradeShortAnswer', { questionId: question.id });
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
      delete state.gradingErrors[question.id];
      state.justGradedQuestionId = question.id;
      state.busyMessage = '';
      persistActiveSession();
      render();
      app.UI.announce(t('msg.checkedAnswer', { verdict: grade.verdict }), false);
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
        retryAction: function () { runGradeShortAnswer(question); }
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
      return false;
    }
  }

  async function retryGradeQuestionOnResults(qid) {
    if (!state.exam) return;
    var q = state.exam.questions.find(function (x) { return x.id === qid; });
    if (!q) return;

    var ans = state.answers[qid] || {};
    var text = typeof ans.text === 'string' ? ans.text.trim() : '';
    var cfg = requireAIConfig('retryResultGrade', { questionId: qid });
    if (!cfg) return;

    abortActiveRequest();
    activeController = new AbortController();
    state.errorBanner = null;

    try {
      var grade = await app.Grader.gradeShortAnswer({
        question: q,
        studentAnswer: text,
        detectedLanguage: state.exam.detectedLanguage,
        aiConfig: cfg,
        signal: activeController.signal
      });
      activeController = null;
      state.grades[qid] = grade;
      delete state.gradingErrors[qid];

      var histId = state.viewingHistoryId || state.lastSavedHistoryId;
      if (histId) {
        var nextSummary = app.Grader.summarizeResults(state.exam, state.grades);
        app.Storage.updateHistoryEntry(histId, {
          answers: state.answers,
          grades: state.grades,
          summary: nextSummary
        });
      }
      render();
      app.UI.announce(t('msg.checkedAnswer', { verdict: grade.verdict }), false);
    } catch (err) {
      activeController = null;
      if (err && err.code === 'aborted') return;
      state.errorBanner = {
        message: (err && err.userMessage) || t('msg.failGrade'),
        openSettings: err && (err.code === 'auth' || err.code === 'config')
      };
      render();
      app.UI.announce(state.errorBanner.message, true);
    }
  }

  async function finalizeTestAndShowResults() {
    if (!state.exam) return;
    flushSessionSave();
    stopSpeakingNow();

    state.exam.questions.forEach(function (q) {
      var ans = state.answers[q.id] || {};
      if (q.type === 'multiple_choice' && !state.grades[q.id]) {
        state.grades[q.id] = app.Grader.scoreMultipleChoice(q, ans.selectedIndex);
      } else if (q.type === 'true_false' && !state.grades[q.id]) {
        state.grades[q.id] = app.Grader.scoreTrueFalse(q, ans.selectedBool);
      }
    });

    var ungradedWritten = state.exam.questions.filter(function (q) {
      return (q.type === 'short_answer' || q.type === 'fill_blank') && !state.grades[q.id];
    });

    if (ungradedWritten.length > 0) {
      var cfg = app.Storage.getAIConfig();
      var hasNonEmptyAiCandidate = ungradedWritten.some(function (q) {
        var ans = state.answers[q.id] || {};
        var txt = typeof ans.text === 'string' ? ans.text.trim() : '';
        if (!txt) return false;
        if (q.type === 'fill_blank') {
          var exact = app.Grader.scoreFillBlankLocally(q, txt);
          if (exact && exact.verdict === 'correct') return false;
        }
        return true;
      });

      if (hasNonEmptyAiCandidate && app.Storage.isAIConnected(cfg)) {
        abortActiveRequest();
        activeController = new AbortController();
        state.busyMessage = t('msg.busyGrade');
        state.errorBanner = null;
        render();

        try {
          var batchRes = await app.Grader.gradeShortAnswersBatch({
            questions: ungradedWritten,
            answersById: state.answers,
            detectedLanguage: state.exam.detectedLanguage,
            aiConfig: cfg,
            signal: activeController.signal
          });
          activeController = null;
          Object.keys(batchRes.gradesById).forEach(function (id) {
            state.grades[id] = batchRes.gradesById[id];
            delete state.gradingErrors[id];
          });
          Object.keys(batchRes.errorsById).forEach(function (id) {
            state.gradingErrors[id] = batchRes.errorsById[id];
          });
        } catch (err) {
          activeController = null;
          state.busyMessage = '';
          if (err && err.code === 'aborted') {
            render();
            return;
          }
          ungradedWritten.forEach(function (q) {
            if (!state.grades[q.id]) {
              state.gradingErrors[q.id] = (err && err.userMessage) || t('msg.failGrade');
            }
          });
        }
      } else {
        // Offline / demo / unconfigured AI: score blanks and exact fill-in locally, mark remaining retryable without blocking Results
        var offlineRes = await app.Grader.gradeShortAnswersBatch({
          questions: ungradedWritten,
          answersById: state.answers,
          detectedLanguage: state.exam.detectedLanguage,
          aiConfig: null
        });
        Object.keys(offlineRes.gradesById).forEach(function (id) {
          state.grades[id] = offlineRes.gradesById[id];
          delete state.gradingErrors[id];
        });
        Object.keys(offlineRes.errorsById).forEach(function (id) {
          state.gradingErrors[id] = offlineRes.errorsById[id];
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
      var historyId = 'hist_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      app.Storage.addHistoryEntry({
        id: historyId,
        notes: state.notes,
        config: state.config,
        exam: state.exam,
        answers: state.answers,
        grades: state.grades,
        bookmarks: state.bookmarks,
        summary: summary,
        pastPrompts: state.pastPrompts,
        isReDrill: state.isReDrill
      });
      state.recordedInHistory = true;
      state.lastSavedHistoryId = historyId;
    }

    app.Storage.clearSession();
    render();
    app.UI.announce(t('msg.testDone'), false);
  }

  function launchInteractiveDemo(openMode, langOverride) {
    flushAllDrafts();
    stopSpeakingNow();
    abortActiveRequest();

    var lang = typeof langOverride === 'string' && langOverride ? langOverride : app.I18n.getLanguage();
    var pack = app.Ingest.getDemoStudyPack(lang);
    var savedSet = app.Storage.saveStudySet({
      id: pack.id,
      title: pack.title,
      subject: pack.subject,
      language: pack.exam.detectedLanguage,
      notes: pack.notes,
      flashcards: pack.flashcards,
      cramSheet: pack.cramSheet
    });

    state.notes = pack.notes;
    state.attachedImages = [];
    state.activeSetId = savedSet ? savedSet.id : pack.id;
    state.config = app.Storage.normalizeConfig({
      questionCount: 5,
      questionMix: 'varied',
      studyMode: 'tutor',
      difficultyLevel: 'balanced',
      subject: pack.subject,
      schoolLevel: '',
      gradeLevel: '',
      timerMinutes: null
    });
    app.Storage.saveMeta({ notesDraft: pack.notes });

    if (!app.Storage.isFocusView(state.view)) {
      state.focusReturnView = app.Storage.normalizeRoute(state.view);
    }

    if (openMode === 'flashcards') {
      var cards = savedSet ? savedSet.flashcards : pack.flashcards;
      state.flashcards = {
        setId: savedSet ? savedSet.id : pack.id,
        title: pack.title,
        detectedLanguage: pack.exam.detectedLanguage,
        allCards: cards,
        queue: cards.slice(),
        flipped: false,
        isSpeaking: false
      };
      state.view = 'flashcards';
      render();
      return;
    }

    if (openMode === 'cram') {
      state.cram = {
        setId: savedSet ? savedSet.id : pack.id,
        cramSheet: (savedSet && savedSet.cramSheet) || pack.cramSheet,
        isSpeaking: false
      };
      state.view = 'cram';
      render();
      return;
    }

    state.exam = pack.exam;
    state.answers = {};
    state.grades = {};
    state.gradingErrors = {};
    state.bookmarks = {};
    state.resultsFilter = 'all';
    state.studyPopoverOpen = false;
    state.currentIndex = 0;
    state.pastPrompts = pack.exam.questions.map(function (q) { return q.prompt; });
    state.isReDrill = false;
    state.reDrillTopics = [];
    state.isDemo = true;
    state.notesDrawerOpen = false;
    state.recordedInHistory = false;
    state.lastSavedHistoryId = null;
    state.viewingHistoryId = null;
    state.justGradedQuestionId = null;
    state.timerEndsAt = null;
    state.busyMessage = '';
    state.errorBanner = null;
    state.view = 'study';

    persistActiveSession();
    render();
    app.UI.announce(t('msg.readyExam', { count: pack.exam.questions.length }), false);
  }

  function openFlashcardsForSet(setId) {
    flushAllDrafts();
    stopSpeakingNow();
    if (!app.Storage.isFocusView(state.view)) {
      state.focusReturnView = app.Storage.normalizeRoute(state.view);
    }

    var sets = app.Storage.getStudySets();
    var target = setId
      ? sets.find(function (s) { return s.id === setId; })
      : sets.find(function (s) { return Array.isArray(s.flashcards) && s.flashcards.length > 0; });

    if (!target || !Array.isArray(target.flashcards) || target.flashcards.length === 0) {
      state.flashcards = {
        setId: null,
        title: t('flashcards.title'),
        detectedLanguage: app.I18n.getLanguage(),
        allCards: [],
        queue: [],
        flipped: false,
        isSpeaking: false
      };
      state.view = 'flashcards';
      render();
      return;
    }

    var now = Date.now();
    var due = target.flashcards.filter(function (c) {
      return typeof c.dueAt !== 'number' || c.dueAt <= now;
    });
    state.flashcards = {
      setId: target.id,
      title: target.title,
      detectedLanguage: target.language || app.Ingest.detectStudyLanguage(target.notes) || app.I18n.getLanguage(),
      allCards: target.flashcards,
      queue: due,
      flipped: false,
      isSpeaking: false
    };
    state.view = 'flashcards';
    render();
  }

  function openCramSheetForSet(setId) {
    flushAllDrafts();
    stopSpeakingNow();
    if (!app.Storage.isFocusView(state.view)) {
      state.focusReturnView = app.Storage.normalizeRoute(state.view);
    }

    var sets = app.Storage.getStudySets();
    var target = setId
      ? sets.find(function (s) { return s.id === setId; })
      : sets.find(function (s) { return Boolean(s.cramSheet); });

    if (!target || !target.cramSheet) return;

    state.cram = {
      setId: target.id,
      cramSheet: target.cramSheet,
      isSpeaking: false
    };
    state.view = 'cram';
    render();
  }

  var viewHandlers = {
    onNavigate: function (target) {
      flushAllDrafts();
      stopSpeakingNow();
      abortActiveRequest();
      state.busyMessage = '';
      state.authBanner = null;
      state.errorBanner = null;
      state.justGradedQuestionId = null;
      state.notesDrawerOpen = false;
      state.studyPopoverOpen = false;
      if (target !== 'results') state.viewingHistoryId = null;
      if (target === 'history') state.progressTab = 'history';
      else if (target === 'stats') state.progressTab = 'analytics';
      var normalized = app.Storage.normalizeRoute(target);
      if (!app.Storage.isFocusView(state.view) && app.Storage.isFocusView(normalized)) {
        state.focusReturnView = app.Storage.normalizeRoute(state.view);
      }
      state.view = normalized;
      render();
      var viewAnnouncementKeys = {
        home: 'msg.viewHome',
        library: 'msg.viewLibrary',
        create: 'msg.viewCreate',
        progress: 'msg.viewProgress',
        study: 'msg.viewStudy',
        results: 'msg.viewResults',
        flashcards: 'msg.viewFlashcards',
        cram: 'msg.viewCram'
      };
      if (viewAnnouncementKeys[normalized]) {
        app.UI.announce(app.I18n.t(viewAnnouncementKeys[normalized]));
      }
    },

    onLibraryFilterChange: function (patch) {
      if (!patch) return;
      if (patch.hasOwnProperty('query')) state.libraryQuery = String(patch.query || '');
      if (patch.hasOwnProperty('subject')) state.librarySubject = String(patch.subject || 'all');
      if (patch.rerenderFull !== false) {
        render();
      } else {
        app.UI.updateLibraryResultsInPlace(buildDashboardViewModel(), state, viewHandlers);
      }
    },

    onSelectLibrarySet: function (setId) {
      state.librarySelectedSetId = setId || null;
      render();
    },

    onSaveLibrarySetNotes: function (setId, patch) {
      var existing = app.Storage.getStudySetById(setId);
      if (!existing) return;
      var nextNotes = patch && patch.hasOwnProperty('notes') ? String(patch.notes || '') : existing.notes;
      var nextSubject = patch && patch.hasOwnProperty('subject') ? String(patch.subject || '') : existing.subject;
      var nextTitle = patch && patch.hasOwnProperty('title') ? String(patch.title || '') : existing.title;
      var saved = app.Storage.saveStudySet({
        id: existing.id,
        title: nextTitle || existing.title,
        subject: nextSubject,
        schoolLevel: existing.schoolLevel,
        gradeLevel: existing.gradeLevel,
        language: app.Ingest.detectStudyLanguage(nextNotes) || existing.language,
        notes: nextNotes,
        flashcards: existing.flashcards,
        cramSheet: existing.cramSheet
      });
      if (saved) {
        state.librarySelectedSetId = saved.id;
        if (state.activeSetId === saved.id) {
          state.notes = saved.notes;
          state.config.subject = saved.subject || '';
          app.Storage.saveMeta({ notesDraft: state.notes });
        }
        app.UI.announce(t('library.notesSaved'), false);
      }
      render();
    },

    onLaunchFromLibrary: function (setId, mode) {
      flushAllDrafts();
      var found = app.Storage.getStudySetById(setId);
      if (!found) return;
      if (!app.Storage.isFocusView(state.view)) {
        state.focusReturnView = app.Storage.normalizeRoute(state.view);
      }
      state.activeSetId = found.id;
      state.notes = found.notes || '';
      state.attachedImages = [];
      state.config.subject = found.subject || '';
      state.config.schoolLevel = found.schoolLevel || '';
      state.config.gradeLevel = found.gradeLevel || '';
      state.errorBanner = null;
      app.Storage.saveMeta({ notesDraft: state.notes });

      if (mode === 'cards' || mode === 'flashcards') {
        if (Array.isArray(found.flashcards) && found.flashcards.length > 0) {
          openFlashcardsForSet(found.id);
        } else {
          runGenerateFlashcards();
        }
        return;
      }
      if (mode === 'cram') {
        if (found.cramSheet) {
          openCramSheetForSet(found.id);
        } else {
          runGenerateCramSheet();
        }
        return;
      }
      var cfg = app.Storage.getAIConfig();
      if (!app.Storage.isAIConnected(cfg) && (found.id === 'demo_bio_en' || found.id === 'demo_bio_sv')) {
        launchInteractiveDemo('exam', found.language || app.I18n.getLanguage());
        return;
      }
      runGenerateExam({
        notes: state.notes,
        images: [],
        questionCount: state.config.questionCount,
        questionMix: state.config.questionMix,
        studyMode: state.config.studyMode,
        difficultyLevel: state.config.difficultyLevel,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        timerMinutes: state.config.timerMinutes
      });
    },

    onChangeProgressTab: function (tab) {
      state.progressTab = tab === 'history' ? 'history' : 'analytics';
      render();
    },

    onHistorySearch: function (query) {
      state.historyQuery = String(query || '');
      app.UI.updateHistoryListInPlace(buildDashboardViewModel(), state, viewHandlers);
    },

    onChangeStudioFormat: function (format) {
      if (format === 'cards' || format === 'cram') state.studioOutputFormat = format;
      else state.studioOutputFormat = 'test';
      render();
    },

    onExitFocusMode: function () {
      flushAllDrafts();
      stopSpeakingNow();
      abortActiveRequest();
      state.busyMessage = '';
      state.errorBanner = null;
      state.notesDrawerOpen = false;
      state.studyPopoverOpen = false;
      var target = app.Storage.normalizeRoute(state.focusReturnView || 'home');
      state.view = app.Storage.isFocusView(target) ? 'home' : target;
      render();
    },

    onToggleBookmark: function (qid) {
      if (!qid) return;
      if (state.bookmarks[qid]) delete state.bookmarks[qid];
      else state.bookmarks[qid] = true;
      persistActiveSession();
      render();
    },

    onSkipQuestion: function () {
      if (!state.exam || state.currentIndex >= state.exam.questions.length - 1) return;
      viewHandlers.onSelectQuestion(state.currentIndex + 1);
    },

    onToggleStudyPopover: function () {
      state.studyPopoverOpen = !state.studyPopoverOpen;
      render();
    },

    onPrevFlashcard: function () {
      if (state.view !== 'flashcards' || !Array.isArray(state.flashcards.queue) || state.flashcards.queue.length <= 1) return;
      stopSpeakingNow();
      state.flashcards.queue = app.Storage.rotateFlashcardQueue(state.flashcards.queue, -1);
      state.flashcards.flipped = false;
      render();
    },

    onNextFlashcard: function () {
      if (state.view !== 'flashcards' || !Array.isArray(state.flashcards.queue) || state.flashcards.queue.length <= 1) return;
      stopSpeakingNow();
      state.flashcards.queue = app.Storage.rotateFlashcardQueue(state.flashcards.queue, 1);
      state.flashcards.flipped = false;
      render();
    },

    onChangeResultsFilter: function (filter) {
      if (filter === 'missed' || filter === 'bookmarked') state.resultsFilter = filter;
      else state.resultsFilter = 'all';
      render();
    },

    onOpenConnectAI: function (triggerEl) {
      app.UI.openAIConnectModal({ aiState: app.Storage.getAIState(), focusTrigger: triggerEl });
    },

    onOpenPlanExam: function (triggerEl) {
      app.UI.openPlanExamModal({ plannedExam: app.Storage.getMeta().plannedExam, focusTrigger: triggerEl });
    },

    onLaunchDemo: function (langOverride) {
      launchInteractiveDemo('exam', langOverride);
    },

    onLaunchDemoFlashcards: function (langOverride) {
      launchInteractiveDemo('flashcards', langOverride);
    },

    onOpenFlashcards: function (setId) {
      openFlashcardsForSet(setId);
    },

    onOpenCramSheet: function (setId) {
      openCramSheetForSet(setId);
    },

    onGenerateFlashcards: function () {
      runGenerateFlashcards();
    },

    onGenerateCramSheet: function () {
      runGenerateCramSheet();
    },

    onFlipFlashcard: function () {
      if (state.view !== 'flashcards' || state.flashcards.queue.length === 0) return;
      stopSpeakingNow();
      state.flashcards.flipped = !state.flashcards.flipped;
      render();
    },

    onRateFlashcard: function (setId, cardId, rating) {
      stopSpeakingNow();
      var remaining = state.flashcards.queue.slice(1);
      if (setId) {
        var res = app.Storage.updateFlashcardProgress(setId, cardId, rating, Date.now());
        if (res && res.set) {
          state.flashcards.allCards = res.set.flashcards;
        }
      }
      if (rating === 0 && state.flashcards.queue[0]) {
        remaining.push(state.flashcards.queue[0]);
      }
      state.flashcards.queue = remaining;
      state.flashcards.flipped = false;
      render();
    },

    onReviewAllFlashcards: function () {
      stopSpeakingNow();
      state.flashcards.queue = state.flashcards.allCards.slice();
      state.flashcards.flipped = false;
      render();
    },

    onSelectStudySet: function (setId) {
      flushAllDrafts();
      var found = app.Storage.getStudySetById(setId);
      if (!found) return;
      state.activeSetId = found.id;
      state.notes = found.notes || '';
      state.config.subject = found.subject || state.config.subject;
      state.config.schoolLevel = found.schoolLevel || '';
      state.config.gradeLevel = found.gradeLevel || '';
      state.errorBanner = null;
      app.Storage.saveMeta({ notesDraft: state.notes });
      render();
    },

    onSaveStudySet: function (title) {
      flushAllDrafts();
      var saved = app.Storage.saveStudySet({
        id: state.activeSetId || undefined,
        title: title,
        subject: state.config.subject,
        schoolLevel: state.config.schoolLevel,
        gradeLevel: state.config.gradeLevel,
        language: app.Ingest.detectStudyLanguage(state.notes),
        notes: state.notes
      });
      if (saved) {
        state.activeSetId = saved.id;
        app.UI.announce(t('create.setSaved', { title: saved.title }), false);
      }
      render();
    },

    onDeleteStudySet: function (setId) {
      app.Storage.deleteStudySet(setId);
      if (state.activeSetId === setId) state.activeSetId = null;
      if (state.librarySelectedSetId === setId) state.librarySelectedSetId = null;
      render();
    },

    onIngestFiles: async function (fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      if (files.length === 0) return;

      for (var i = 0; i < files.length; i++) {
        var file = files[i];
        var isImage = (file.type && file.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp)$/i.test(file.name || '');
        state.busyMessage = t('create.readingFile', { name: file.name || 'file' });
        state.errorBanner = null;
        render();

        try {
          var res = await app.Ingest.ingestStudyFile(file);
          if (res.kind === 'image' && res.image) {
            state.attachedImages = state.attachedImages.concat([res.image]).slice(0, 5);
          } else if (res.kind === 'text' && res.text && res.text.trim()) {
            var separator = state.notes && state.notes.trim() ? '\n\n' : '';
            state.notes = (state.notes || '') + separator + res.text.trim();
            app.Storage.saveMeta({ notesDraft: state.notes });
          }
          app.UI.announce(t('create.loadedFile', { name: file.name }), false);
        } catch (_err) {
          state.errorBanner = {
            message: isImage ? t('create.photoErr') : t('create.fileErr', { name: file.name || 'file' })
          };
          app.UI.announce(state.errorBanner.message, true);
        }
      }
      state.busyMessage = '';
      render();
    },

    onRemoveImage: function (imgId) {
      state.attachedImages = state.attachedImages.filter(function (img) { return img.id !== imgId; });
      render();
    },

    onLoadSample: function () {
      flushNotesDraftSave();
      var lang = app.I18n.getLanguage();
      var sample = SAMPLE_NOTES_BY_LANG[lang] || SAMPLE_NOTES_BY_LANG.en;
      state.notes = sample;
      if (!state.config.subject) state.config.subject = lang === 'sv' ? 'Biologi' : 'Biology';
      state.errorBanner = null;
      notesDraftDirty = false;
      app.Storage.saveMeta({ notesDraft: sample });
      render();
    },

    onClearNotes: function () {
      if (notesSaveTimerId !== null) {
        window.clearTimeout(notesSaveTimerId);
        notesSaveTimerId = null;
      }
      notesDraftDirty = false;
      state.notes = '';
      state.attachedImages = [];
      state.activeSetId = null;
      state.errorBanner = null;
      app.Storage.saveMeta({ notesDraft: '' });
      render();
    },

    onNotesInput: function (txt) {
      state.notes = txt;
      scheduleNotesDraftSave();
    },

    onConfigChange: function (patch) {
      if (patch.questionCount) state.config.questionCount = patch.questionCount;
      if (patch.questionMix) state.config.questionMix = patch.questionMix;
      if (patch.studyMode) {
        state.config.studyMode = patch.studyMode;
        if (patch.studyMode === 'exam' && !state.config.timerMinutes && !patch.hasOwnProperty('timerMinutes')) {
          state.config.timerMinutes = 15;
        }
      }
      if (patch.difficultyLevel) state.config.difficultyLevel = patch.difficultyLevel;
      if (patch.hasOwnProperty('subject')) state.config.subject = patch.subject;
      if (patch.hasOwnProperty('schoolLevel')) state.config.schoolLevel = patch.schoolLevel;
      if (patch.hasOwnProperty('gradeLevel')) state.config.gradeLevel = patch.gradeLevel;
      if (patch.hasOwnProperty('timerMinutes')) state.config.timerMinutes = patch.timerMinutes;
    },

    onCreateTest: function () {
      runGenerateExam({
        notes: state.notes,
        images: state.attachedImages,
        questionCount: state.config.questionCount,
        questionMix: state.config.questionMix,
        studyMode: state.config.studyMode,
        difficultyLevel: state.config.difficultyLevel,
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
      state.bookmarks = saved.bookmarks || {};
      state.resultsFilter = 'all';
      state.studyPopoverOpen = false;
      state.gradingErrors = {};
      state.currentIndex = saved.currentIndex || 0;
      state.pastPrompts = saved.pastPrompts || [];
      state.isReDrill = Boolean(saved.isReDrill);
      state.reDrillTopics = saved.reDrillTopics || [];
      state.isDemo = Boolean(saved.isDemo);
      state.activeSetId = saved.activeSetId || null;
      state.recordedInHistory = Boolean(saved.recordedInHistory);
      state.lastSavedHistoryId = null;
      state.timerEndsAt = typeof saved.timerEndsAt === 'number' ? saved.timerEndsAt : null;
      state.viewingHistoryId = null;
      state.justGradedQuestionId = null;
      state.notesDrawerOpen = false;
      state.errorBanner = null;
      state.view = saved.view === 'results' ? 'results' : 'study';
      render();
    },

    onDiscardSession: function () {
      app.Storage.clearSession();
      render();
    },

    onBackToNotes: function () {
      stopSpeakingNow();
      abortActiveRequest();
      persistActiveSession();
      state.busyMessage = '';
      state.errorBanner = null;
      state.notesDrawerOpen = false;
      state.view = 'create';
      render();
    },

    onSelectQuestion: function (idx) {
      if (!state.exam || idx < 0 || idx >= state.exam.questions.length) return;
      stopSpeakingNow();
      flushSessionSave();
      state.currentIndex = idx;
      state.studyPopoverOpen = false;
      state.justGradedQuestionId = null;
      state.errorBanner = null;
      persistActiveSession();
      render();
    },

    onSelectMCOption: function (qid, idx) {
      state.answers[qid] = { selectedIndex: idx };
      persistActiveSession();
    },

    onSelectTrueFalse: function (qid, val) {
      state.answers[qid] = { selectedBool: Boolean(val) };
      persistActiveSession();
    },

    onShortAnswerInput: function (qid, txt) {
      state.answers[qid] = { text: txt };
      scheduleSessionSave();
    },

    onCheckAnswer: function (qid) {
      if (!state.exam) return;
      if (state.config && state.config.studyMode === 'exam') return;
      var q = state.exam.questions.find(function (x) { return x.id === qid; });
      if (!q) return;
      if (q.type === 'multiple_choice') {
        var ans = state.answers[qid] || {};
        state.grades[qid] = app.Grader.scoreMultipleChoice(q, ans.selectedIndex);
        state.justGradedQuestionId = q.id;
        persistActiveSession();
        render();
        app.UI.announce(t('msg.checkedAnswer', { verdict: state.grades[qid].verdict }), false);
      } else if (q.type === 'true_false') {
        var tfAns = state.answers[qid] || {};
        state.grades[qid] = app.Grader.scoreTrueFalse(q, tfAns.selectedBool);
        state.justGradedQuestionId = q.id;
        persistActiveSession();
        render();
        app.UI.announce(t('msg.checkedAnswer', { verdict: state.grades[qid].verdict }), false);
      } else {
        runGradeShortAnswer(q);
      }
    },

    onFinishTest: function () {
      finalizeTestAndShowResults();
    },

    onRetryGradeQuestion: function (qid) {
      retryGradeQuestionOnResults(qid);
    },

    onStartReDrill: function (weakTopics) {
      if (!weakTopics || weakTopics.length === 0) return;
      runGenerateExam({
        notes: state.notes,
        questionCount: Math.min(state.config.questionCount, 8),
        questionMix: state.config.questionMix,
        studyMode: 'tutor',
        difficultyLevel: state.config.difficultyLevel,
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
      stopSpeakingNow();
      state.notes = found.notes || state.notes;
      state.config = found.config || state.config;
      state.exam = found.exam;
      state.answers = found.answers || {};
      state.grades = found.grades || {};
      state.bookmarks = found.bookmarks || {};
      state.resultsFilter = 'all';
      state.gradingErrors = {};
      state.pastPrompts = found.pastPrompts || [];
      state.isReDrill = Boolean(found.isReDrill);
      state.viewingHistoryId = found.id;
      state.lastSavedHistoryId = found.id;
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
        studyMode: 'tutor',
        difficultyLevel: found.config ? found.config.difficultyLevel : 'balanced',
        subject: found.config ? found.config.subject : '',
        schoolLevel: found.config ? found.config.schoolLevel : '',
        gradeLevel: found.config ? found.config.gradeLevel : '',
        timerMinutes: null,
        weakTopics: weakTopics,
        pastPrompts: found.pastPrompts || []
      });
    },

    onDrillPersistentWeakTopic: function (topicTag, historyId) {
      var list = app.Storage.getHistory();
      var found = list.find(function (item) { return item.id === historyId; });
      if (!found || !found.notes || !topicTag) return;
      runGenerateExam({
        notes: found.notes,
        questionCount: 5,
        questionMix: found.config ? found.config.questionMix : 'mixed',
        studyMode: 'tutor',
        difficultyLevel: found.config ? found.config.difficultyLevel : 'balanced',
        subject: found.config ? found.config.subject : '',
        schoolLevel: found.config ? found.config.schoolLevel : '',
        gradeLevel: found.config ? found.config.gradeLevel : '',
        timerMinutes: null,
        weakTopics: [topicTag],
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
    },

    onToggleSpeak: function (text, detectedLanguage) {
      var currentlySpeaking = state.view === 'flashcards'
        ? state.flashcards.isSpeaking
        : state.view === 'cram'
          ? state.cram.isSpeaking
          : state.isSpeaking;

      if (currentlySpeaking) {
        stopSpeakingNow();
        render();
        return;
      }

      stopSpeakingNow();
      var started = app.Ingest.speakText(text, detectedLanguage, app.I18n.getLanguage(), function () {
        state.isSpeaking = false;
        state.flashcards.isSpeaking = false;
        state.cram.isSpeaking = false;
        if (state.view === 'study' || state.view === 'flashcards' || state.view === 'cram') {
          render();
        }
      });

      if (started) {
        if (state.view === 'flashcards') state.flashcards.isSpeaking = true;
        else if (state.view === 'cram') state.cram.isSpeaking = true;
        else state.isSpeaking = true;
        render();
      }
    },

    onOpenNotesRef: function (triggerEl) {
      app.UI.openNotesRefModal({ notes: state.notes, focusTrigger: triggerEl });
    },

    onToggleNotesDrawer: function () {
      state.notesDrawerOpen = !state.notesDrawerOpen;
      render();
    },

    onChangeWeeklyGoal: function (nextTarget) {
      app.Storage.saveMeta({ weeklyGoalTarget: nextTarget });
      render();
    },

    onExportBackup: function (includeSecrets) {
      var json = app.Storage.exportData(Boolean(includeSecrets));
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'openstudy-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    },

    onImportBackup: function (rawJson) {
      var res = app.Storage.importData(rawJson);
      if (res && res.ok) {
        var meta = app.Storage.getMeta();
        state.notes = meta.notesDraft || '';
        if (state.view === 'study' || state.view === 'results') {
          var restoredSession = app.Storage.getSession();
          if (restoredSession) {
            state.notes = restoredSession.notes || state.notes;
            state.config = restoredSession.config || state.config;
            state.exam = restoredSession.exam;
            state.answers = restoredSession.answers || {};
            state.grades = restoredSession.grades || {};
            state.bookmarks = restoredSession.bookmarks || {};
            state.resultsFilter = 'all';
            state.studyPopoverOpen = false;
            state.gradingErrors = {};
            state.currentIndex = restoredSession.currentIndex || 0;
            state.pastPrompts = restoredSession.pastPrompts || [];
            state.isReDrill = Boolean(restoredSession.isReDrill);
            state.reDrillTopics = restoredSession.reDrillTopics || [];
            state.recordedInHistory = Boolean(restoredSession.recordedInHistory);
            state.timerEndsAt = restoredSession.timerEndsAt || null;
            state.isDemo = Boolean(restoredSession.isDemo);
            state.activeSetId = restoredSession.activeSetId || null;
            state.view = restoredSession.view;
          } else if (!state.isDemo) {
            state.exam = null;
            state.view = 'home';
          }
        }
        app.I18n.setLanguage(meta.language);
        if (app.UI && typeof app.UI.syncSidebarTooltips === 'function') app.UI.syncSidebarTooltips();
        app.UI.applyTheme(meta.theme);
        app.UI.updateProfileDisplay(meta);
        app.UI.updateAIStatus(app.Storage.getAIConfig());
        render();
      }
      return res;
    }
  };

  function resumePendingActionAfterAIConnect() {
    var act = state.pendingAction;
    state.pendingAction = null;
    if (!act) return false;
    app.UI.closeAIConnectModal();
    if (act.type === 'generateExam') {
      runGenerateExam(act.params);
      return true;
    }
    if (act.type === 'generateFlashcards') {
      runGenerateFlashcards();
      return true;
    }
    if (act.type === 'generateCramSheet') {
      runGenerateCramSheet();
      return true;
    }
    if (act.type === 'gradeShortAnswer' && state.exam) {
      var q = state.exam.questions.find(function (x) { return x.id === act.params.questionId; });
      if (q) {
        runGradeShortAnswer(q);
        return true;
      }
    }
    if (act.type === 'retryResultGrade' && state.exam) {
      retryGradeQuestionOnResults(act.params.questionId);
      return true;
    }
    return false;
  }

  function handleGlobalKeydown(e) {
    if (app.UI && typeof app.UI.hasOpenDialog === 'function' && app.UI.hasOpenDialog()) return;

    var target = e.target;
    var tag = target && target.tagName ? target.tagName.toUpperCase() : '';
    var inputType = tag === 'INPUT' && target.type ? String(target.type).toLowerCase() : '';
    var isInputLike = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable);
    var isTextEntry = tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable) ||
      (tag === 'INPUT' && inputType !== 'radio' && inputType !== 'checkbox' && inputType !== 'button' && inputType !== 'submit' && inputType !== 'reset' && inputType !== 'range');

    if (state.view === 'study' && state.exam && !state.busyMessage) {
      if (e.key === 'Escape' && state.studyPopoverOpen) {
        e.preventDefault();
        state.studyPopoverOpen = false;
        render();
        return;
      }
      var q = state.exam.questions[state.currentIndex];
      if (!q) return;
      var isExamMode = state.config && state.config.studyMode === 'exam';
      var isGraded = !isExamMode && Boolean(state.grades[q.id]);

      if (isTextEntry) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isExamMode && !isGraded) {
          e.preventDefault();
          viewHandlers.onCheckAnswer(q.id);
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'ArrowLeft') {
        if (inputType === 'radio') e.preventDefault();
        if (state.currentIndex > 0) {
          e.preventDefault();
          viewHandlers.onSelectQuestion(state.currentIndex - 1);
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        if (inputType === 'radio') e.preventDefault();
        if (state.currentIndex < state.exam.questions.length - 1) {
          e.preventDefault();
          viewHandlers.onSelectQuestion(state.currentIndex + 1);
        }
        return;
      }

      var lower = String(e.key || '').toLowerCase();
      if (q.type === 'multiple_choice' && !isGraded) {
        var mcMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
        if (Object.prototype.hasOwnProperty.call(mcMap, lower)) {
          var optIdx = mcMap[lower];
          if (q.options && optIdx < q.options.length) {
            e.preventDefault();
            viewHandlers.onSelectMCOption(q.id, optIdx);
            var mcRadios = document.querySelectorAll('input[name="mc-' + q.id + '"]');
            if (mcRadios[optIdx]) mcRadios[optIdx].checked = true;
            app.UI.updateStudyProgressInPlace(state);
          }
          return;
        }
      }

      if (q.type === 'true_false' && !isGraded) {
        if (lower === 't' || lower === '1' || lower === 's') {
          e.preventDefault();
          viewHandlers.onSelectTrueFalse(q.id, true);
          var tfRadiosT = document.querySelectorAll('input[name="tf-' + q.id + '"]');
          if (tfRadiosT[0]) tfRadiosT[0].checked = true;
          app.UI.updateStudyProgressInPlace(state);
          return;
        }
        if (lower === 'f' || lower === '2') {
          e.preventDefault();
          viewHandlers.onSelectTrueFalse(q.id, false);
          var tfRadiosF = document.querySelectorAll('input[name="tf-' + q.id + '"]');
          if (tfRadiosF[1]) tfRadiosF[1].checked = true;
          app.UI.updateStudyProgressInPlace(state);
          return;
        }
      }

      if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        if (!isExamMode && !isGraded) {
          viewHandlers.onCheckAnswer(q.id);
        } else if (state.currentIndex < state.exam.questions.length - 1) {
          viewHandlers.onSelectQuestion(state.currentIndex + 1);
        }
      }
      return;
    }

    if (state.view === 'flashcards' && state.flashcards.queue.length > 0) {
      if (isInputLike || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        viewHandlers.onFlipFlashcard();
        return;
      }
      if (state.flashcards.flipped && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        e.preventDefault();
        var rating = Number(e.key) - 1;
        viewHandlers.onRateFlashcard(state.flashcards.setId, state.flashcards.queue[0].id, rating);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        viewHandlers.onPrevFlashcard();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        viewHandlers.onNextFlashcard();
      }
    }
  }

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
          language: patch.language || 'auto',
          weeklyGoalTarget: patch.weeklyGoalTarget
        });
        app.I18n.setLanguage(nextMeta.language);
        if (app.UI && typeof app.UI.syncSidebarTooltips === 'function') app.UI.syncSidebarTooltips();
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
          if (resumePendingActionAfterAIConnect()) return;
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
          if (resumePendingActionAfterAIConnect()) return;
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
      },
      onExportBackup: viewHandlers.onExportBackup,
      onImportBackup: viewHandlers.onImportBackup
    });

    document.addEventListener('keydown', handleGlobalKeydown);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushAllDrafts();
    });
    window.addEventListener('pagehide', flushAllDrafts);

    app.UI.setSidebarCollapsed(meta.sidebarCollapsed);
    app.UI.applyTheme(meta.theme);
    app.UI.updateProfileDisplay(meta);
    app.UI.updateAIStatus(app.Storage.getAIConfig());

    var hasPendingCallback = app.AIClient && typeof app.AIClient.hasPendingOpenRouterCallback === 'function' &&
      app.AIClient.hasPendingOpenRouterCallback();

    if (hasPendingCallback) {
      state.authBanner = { type: 'busy', message: t('ai.authExchanging') };
    } else if (window.location.hash) {
      var hashRoute = app.Storage.resolveRouteFromHash(window.location.hash);
      if (hashRoute && !app.Storage.isFocusView(hashRoute.view)) {
        state.view = hashRoute.view;
        if (hashRoute.progressTab) state.progressTab = hashRoute.progressTab;
      }
    }

    window.addEventListener('hashchange', function () {
      var nextRoute = app.Storage.resolveRouteFromHash(window.location.hash);
      if (nextRoute && !app.Storage.isFocusView(nextRoute.view)) {
        if (nextRoute.progressTab) state.progressTab = nextRoute.progressTab;
        state.view = nextRoute.view;
        render();
      }
    });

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

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
        (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  });
})(window.StudyApp = window.StudyApp || {});
