(function (app) {
  'use strict';

  var LETTERS = ['A', 'B', 'C', 'D'];
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SCHOOL_GRADES = {
    'Middle school': [
      { value: 'Grade 6', en: 'Grade 6', sv: 'Årskurs 6' },
      { value: 'Grade 7', en: 'Grade 7', sv: 'Årskurs 7' },
      { value: 'Grade 8', en: 'Grade 8', sv: 'Årskurs 8' },
      { value: 'Grade 9', en: 'Grade 9', sv: 'Årskurs 9' }
    ],
    'High school': [
      { value: 'Year 1 (Grade 10)', en: 'Year 1 (Grade 10)', sv: 'Årskurs 1' },
      { value: 'Year 2 (Grade 11)', en: 'Year 2 (Grade 11)', sv: 'Årskurs 2' },
      { value: 'Year 3 (Grade 12)', en: 'Year 3 (Grade 12)', sv: 'Årskurs 3' }
    ],
    'University / College': [
      { value: 'Year 1', en: 'Year 1', sv: 'År 1' },
      { value: 'Year 2', en: 'Year 2', sv: 'År 2' },
      { value: 'Year 3', en: 'Year 3', sv: 'År 3' },
      { value: 'Year 4+', en: 'Year 4+', sv: 'År 4+' }
    ]
  };

  var els = {};
  var modalHandlers = null;
  var lastFocusedBeforeAIModal = null;
  var lastFocusedBeforePlanModal = null;
  var lastFocusedBeforeProfileModal = null;
  var lastRenderedViewKey = '';
  var aiTestController = null;

  function t(key, vars) {
    return app.I18n.t(key, vars);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgIcon(paths, size) {
    var s = size || 18;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(s));
    svg.setAttribute('height', String(s));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach(function (spec) {
      var shape = document.createElementNS(SVG_NS, spec.tag || 'path');
      Object.keys(spec).forEach(function (attr) {
        if (attr !== 'tag') shape.setAttribute(attr, spec[attr]);
      });
      svg.appendChild(shape);
    });
    return svg;
  }

  var ICONS = {
    grid: [
      { tag: 'rect', x: '4', y: '4', width: '6.5', height: '6.5', rx: '1.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'rect', x: '13.5', y: '4', width: '6.5', height: '6.5', rx: '1.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'rect', x: '4', y: '13.5', width: '6.5', height: '6.5', rx: '1.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'rect', x: '13.5', y: '13.5', width: '6.5', height: '6.5', rx: '1.5', stroke: 'currentColor', 'stroke-width': '1.8' }
    ],
    flame: [{ d: 'M12 2.5C12 2.5 17.5 7.2 17.5 13C17.5 16.59 15.04 19.5 12 19.5C8.96 19.5 6.5 16.59 6.5 13C6.5 10.6 7.7 8.4 9.2 7C9.2 9.2 10.6 10.6 12 10.6C12 8.2 12 2.5 12 2.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }],
    target: [
      { tag: 'circle', cx: '12', cy: '12', r: '8.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'circle', cx: '12', cy: '12', r: '4.2', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'circle', cx: '12', cy: '12', r: '1.2', fill: 'currentColor' }
    ],
    calendar: [
      { tag: 'rect', x: '3.5', y: '5', width: '17', height: '15.5', rx: '2.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M8 3.5V6.5M16 3.5V6.5M3.5 9.5H20.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }
    ],
    sparkle: [
      { d: 'M12 3L13.9 8.6L19.5 10.5L13.9 12.4L12 18L10.1 12.4L4.5 10.5L10.1 8.6L12 3Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { d: 'M18.5 16.5L19.2 18.5L21.2 19.2L19.2 19.9L18.5 21.9L17.8 19.9L15.8 19.2L17.8 18.5L18.5 16.5Z', fill: 'currentColor' }
    ],
    plus: [{ d: 'M12 5V19M5 12H19', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }],
    clock: [
      { tag: 'circle', cx: '12', cy: '12', r: '8.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M12 7.5V12L15 14', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    trend: [{ d: 'M3.5 16.5L9.5 10.5L13.5 14.5L20.5 7.5M15.5 7.5H20.5V12.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }],
    arrowRight: [{ d: 'M5 12H19M13.5 6.5L19 12L13.5 17.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }],
    book: [
      { d: 'M4.5 5.5C4.5 4.4 5.4 3.5 6.5 3.5H12V19.5H6.5C5.4 19.5 4.5 18.6 4.5 17.5V5.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { d: 'M19.5 5.5C19.5 4.4 18.6 3.5 17.5 3.5H12V19.5H17.5C18.6 19.5 19.5 18.6 19.5 17.5V5.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }
    ],
    doc: [
      { d: 'M6 3.5H14L18.5 8V20.5H6V3.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { d: 'M14 3.5V8H18.5M9 12.5H15.5M9 16H13.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }
    ],
    alertCircle: [
      { tag: 'circle', cx: '12', cy: '12', r: '9', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M12 8V12.5M12 16H12.01', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }
    ],
    ribbon: [
      { tag: 'circle', cx: '12', cy: '9.5', r: '5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M9 14L7.5 20.5L12 18L16.5 20.5L15 14', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }
    ],
    chart: [{ d: 'M4 20V14M10 20V6M16 20V11M22 20H2', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }],
    themeAuto: [
      { tag: 'circle', cx: '12', cy: '12', r: '8.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M12 3.5V20.5A8.5 8.5 0 0 0 12 3.5Z', fill: 'currentColor' }
    ],
    sun: [
      { tag: 'circle', cx: '12', cy: '12', r: '4.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { d: 'M12 2.5V5M12 19V21.5M4.5 12H2M22 12H19.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }
    ],
    moon: [
      { d: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5A8.5 8.5 0 1 0 20.5 14.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }
    ],
    check: [
      { d: 'M5 12.5L9.5 17L19 7.5', stroke: 'currentColor', 'stroke-width': '2.1', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ]
  };

  function announce(msg, assertive) {
    var r = assertive ? els.srAlert : els.srStatus;
    if (!r || !msg) return;
    r.textContent = '';
    window.setTimeout(function () { r.textContent = msg; }, 30);
  }

  function setDocumentTitle(titleText) {
    document.title = titleText + ' — OpenStudy';
  }

  function formatDateLabel(ts) {
    try {
      return new Intl.DateTimeFormat(app.I18n.getLocaleCode(), {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }).format(new Date(ts));
    } catch (_err) {
      return new Date(ts).toLocaleDateString();
    }
  }

  function formatGreetingHeaderDate() {
    try {
      var raw = new Intl.DateTimeFormat(app.I18n.getLocaleCode(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      }).format(new Date());
      return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
    } catch (_err) {
      return new Date().toDateString();
    }
  }

  function getTimeOfDayGreeting(userName) {
    var hour = new Date().getHours();
    var key = hour < 12 ? 'home.greetMorning' : hour < 18 ? 'home.greetAfternoon' : 'home.greetEvening';
    var base = t(key);
    var cleanName = typeof userName === 'string' ? userName.trim() : '';
    return cleanName ? base + ', ' + cleanName + ' 👋' : base + ' 👋';
  }

  function formatCountdownMs(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function formatPlannedCountdown(dateStr) {
    if (!dateStr) return '';
    var parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    var target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diffDays === 0) return t('home.today');
    if (diffDays === 1) return t('home.tomorrow');
    if (diffDays > 1) return t('home.inDays', { days: diffDays });
    return formatDateLabel(target.getTime());
  }

  function updateSidebarNav(activeKey) {
    els.navItems.forEach(function (btn) {
      var key = btn.getAttribute('data-nav');
      if (key === activeKey) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }

  function setSidebarCollapsed(collapsed) {
    els.appShell.setAttribute('data-sidebar-collapsed', collapsed ? 'true' : 'false');
    els.sidebarCollapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function setMobileDrawerOpen(open) {
    els.appShell.setAttribute('data-mobile-open', open ? 'true' : 'false');
    els.mobileMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    els.sidebarBackdrop.hidden = !open;
  }

  function updateAIStatus(config) {
    var connected = Boolean(config && config.apiKey);
    els.aiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.aiStatusText.textContent = connected ? t('ai.ready') : t('ai.notConnected');
    els.mobileAiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.mobileAiStatusText.textContent = connected ? t('ai.ready') : t('ai.mobileOff');

    if (els.sidebarProviderLabel) {
      if (connected) {
        var providerInfo = app.Storage.PROVIDER_DEFAULTS[config.provider];
        els.sidebarProviderLabel.textContent = providerInfo ? providerInfo.label : t('ai.connectedLocally');
      } else {
        els.sidebarProviderLabel.textContent = t('ai.deviceOnly');
      }
    }
  }

  function updateProfileDisplay(meta) {
    var name = meta && typeof meta.userName === 'string' ? meta.userName.trim() : '';
    if (els.sidebarProfileName) {
      els.sidebarProfileName.textContent = name || t('profile.localStudy');
    }
    if (els.sidebarAvatarLetter) {
      els.sidebarAvatarLetter.textContent = name ? name.charAt(0).toUpperCase() : 'O';
    }
  }

  function normalizeThemePref(pref) {
    return pref === 'light' || pref === 'dark' ? pref : 'auto';
  }

  function resolveTheme(pref) {
    var normalized = normalizeThemePref(pref);
    if (normalized === 'light' || normalized === 'dark') return normalized;
    var prefersDark = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  function nextThemePref(current) {
    if (current === 'auto') return 'light';
    if (current === 'light') return 'dark';
    return 'auto';
  }

  function applyTheme(pref) {
    var normalized = normalizeThemePref(pref);
    var resolved = resolveTheme(normalized);
    var root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-pref', normalized);
    root.style.colorScheme = resolved;

    if (els.sidebarThemeInputs) {
      els.sidebarThemeInputs.forEach(function (inp) {
        inp.checked = inp.value === normalized;
      });
    }

    if (els.profileThemeSelect) {
      els.profileThemeSelect.value = normalized;
    }

    var iconKey = normalized === 'light' ? 'sun' : normalized === 'dark' ? 'moon' : 'themeAuto';
    var modeLabel = t('theme.' + normalized);
    var ariaText = t('theme.cycleAria', { mode: modeLabel });

    [els.sidebarThemeCycleBtn, els.mobileThemeBtn].forEach(function (btn) {
      if (!btn) return;
      btn.replaceChildren(svgIcon(ICONS[iconKey], 16));
      btn.setAttribute('aria-label', ariaText);
      btn.setAttribute('title', ariaText);
    });

    return resolved;
  }

  function getModelsForProvider(provider) {
    if (provider === 'gemini') return ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
    if (provider === 'groq') return ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'];
    if (provider === 'openai') return ['gpt-4o-mini', 'gpt-4o', 'gpt-3.5-turbo'];
    if (provider === 'openrouter') return ['openrouter/free', 'google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'meta-llama/llama-3.3-70b-instruct'];
    return [];
  }

  function syncAIModalProviderFields(provider, forcePlaceholder) {
    var defaults = app.Storage.PROVIDER_DEFAULTS[provider] || app.Storage.PROVIDER_DEFAULTS.gemini;
    var models = getModelsForProvider(provider);
    els.aiModelSelect.replaceChildren();
    
    var placeholderOpt = document.createElement('option');
    placeholderOpt.value = '';
    placeholderOpt.textContent = defaults.defaultModel + ' (Default)';
    els.aiModelSelect.appendChild(placeholderOpt);
    
    models.forEach(function(m) {
      var opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      els.aiModelSelect.appendChild(opt);
    });

    var isCompat = provider === 'compatible';
    els.aiCompatNotice.hidden = !isCompat;
    if (isCompat) {
      els.aiAdvancedDetails.open = true;
    }
  }

  function syncAIModalSaveVisibility() {
    var manualOpen = Boolean(els.aiManualDetails && els.aiManualDetails.open);
    var hasKey = Boolean(els.aiKeyInput && els.aiKeyInput.value.trim());
    if (els.aiSaveBtn) {
      els.aiSaveBtn.hidden = !manualOpen;
    }
    if (els.aiTestBtn) {
      els.aiTestBtn.hidden = !(manualOpen || hasKey);
    }
  }

  function setAIModalChecking(checking, mode) {
    var active = Boolean(checking);
    if (els.aiSaveBtn) {
      els.aiSaveBtn.disabled = active;
      els.aiSaveBtn.textContent = active && mode === 'save' ? t('modal.ai.testingBtn') : t('modal.ai.save');
    }
    if (els.aiTestBtn) {
      els.aiTestBtn.disabled = active;
      els.aiTestBtn.textContent = active && mode === 'test' ? t('modal.ai.testingBtn') : t('modal.ai.testBtn');
    }
    if (els.aiSaveAnywayBtn) {
      els.aiSaveAnywayBtn.disabled = active;
    }
  }

  function abortAITestIfActive() {
    if (aiTestController) {
      aiTestController.abort();
      aiTestController = null;
    }
    setAIModalChecking(false, '');
  }

  function clearAIModalFeedback() {
    if (els.aiFormError) {
      els.aiFormError.hidden = true;
      els.aiFormError.textContent = '';
    }
    if (els.aiFormStatus) {
      els.aiFormStatus.hidden = true;
      els.aiFormStatus.textContent = '';
    }
    if (els.aiSaveAnywayBtn) {
      els.aiSaveAnywayBtn.hidden = true;
    }
  }

  function openAIConnectModal(options) {
    abortAITestIfActive();
    var config = options && options.config;
    var errMsg = options && options.errorMessage ? String(options.errorMessage) : '';
    var supported = app.AIClient && typeof app.AIClient.isOneClickAuthSupported === 'function'
      ? app.AIClient.isOneClickAuthSupported()
      : true;
    lastFocusedBeforeAIModal = (options && options.focusTrigger) || document.activeElement;
    var provider = config && config.provider ? config.provider : 'gemini';

    if (els.aiConnectedBanner) {
      if (config && config.apiKey) {
        var providerInfo = app.Storage.PROVIDER_DEFAULTS[config.provider];
        var providerName = providerInfo ? providerInfo.label : t('ai.connectedLocally');
        var modelLabel = config.model || (providerInfo ? providerInfo.defaultModel : '');
        els.aiConnectedBanner.replaceChildren(
          svgIcon(ICONS.check, 16),
          el('span', '', t('modal.ai.connectedBanner', { provider: providerName, model: modelLabel }))
        );
        els.aiConnectedBanner.hidden = false;
      } else {
        els.aiConnectedBanner.hidden = true;
        els.aiConnectedBanner.replaceChildren();
      }
    }

    if (els.aiOpenRouterBtn) {
      var isOpenRouterConnected = Boolean(config && config.apiKey && config.provider === 'openrouter');
      els.aiOpenRouterBtn.textContent = isOpenRouterConnected
        ? t('modal.ai.reconnectOpenRouterBtn')
        : t('modal.ai.openRouterBtn');
      els.aiOpenRouterBtn.disabled = !supported;
    }
    if (els.aiFileNotice) {
      els.aiFileNotice.hidden = supported;
    }

    els.aiProviderSelect.value = provider;
    els.aiKeyInput.value = config && config.apiKey ? config.apiKey : '';
    els.aiKeyInput.type = 'password';
    els.aiKeyToggle.textContent = t('modal.ai.show');
    els.aiKeyToggle.setAttribute('aria-pressed', 'false');
    if (els.aiKeyHint) {
      els.aiKeyHint.textContent = t('modal.ai.keyAutoHint');
      els.aiKeyHint.classList.remove('field-hint--ok');
    }

    els.aiModelSelect.value = config && config.model ? config.model : '';
    els.aiBaseUrlInput.value = config && config.baseUrl ? config.baseUrl : '';
    clearAIModalFeedback();
    if (errMsg) {
      els.aiFormError.textContent = errMsg;
      els.aiFormError.hidden = false;
    }
    els.aiRemoveBtn.hidden = !(config && config.apiKey);

    var openManual = !supported || Boolean(config && config.apiKey && config.provider !== 'openrouter') || Boolean(options && options.openManual);
    if (els.aiManualDetails) {
      els.aiManualDetails.open = openManual;
    }
    els.aiAdvancedDetails.open = Boolean(config && config.baseUrl) || provider === 'compatible';
    syncAIModalProviderFields(provider, false);
    syncAIModalSaveVisibility();

    if (!els.aiDialog.open) {
      if (typeof els.aiDialog.showModal === 'function') els.aiDialog.showModal();
      else els.aiDialog.setAttribute('open', 'open');
    }
    if (openManual) {
      els.aiKeyInput.focus();
    } else if (els.aiOpenRouterBtn && !els.aiOpenRouterBtn.disabled) {
      els.aiOpenRouterBtn.focus();
    } else if (els.aiDialogClose) {
      els.aiDialogClose.focus();
    }
  }

  function closeAIConnectModal(options) {
    abortAITestIfActive();
    if (els.aiDialog.open) {
      if (typeof els.aiDialog.close === 'function') els.aiDialog.close();
      else els.aiDialog.removeAttribute('open');
    }
    if (options && options.restoreFocus !== false && lastFocusedBeforeAIModal && typeof lastFocusedBeforeAIModal.focus === 'function') {
      lastFocusedBeforeAIModal.focus();
    }
  }

  function openPlanExamModal(options) {
    var planned = options && options.plannedExam;
    lastFocusedBeforePlanModal = (options && options.focusTrigger) || document.activeElement;
    els.planTitleInput.value = planned && planned.title ? planned.title : '';
    els.planDateInput.value = planned && planned.date ? planned.date : '';
    els.planFormError.textContent = '';
    els.planFormError.hidden = true;
    els.planRemoveBtn.hidden = !planned;

    if (!els.planDialog.open) {
      if (typeof els.planDialog.showModal === 'function') els.planDialog.showModal();
      else els.planDialog.setAttribute('open', 'open');
    }
    els.planTitleInput.focus();
  }

  function closePlanExamModal(options) {
    if (els.planDialog.open) {
      if (typeof els.planDialog.close === 'function') els.planDialog.close();
      else els.planDialog.removeAttribute('open');
    }
    if (options && options.restoreFocus !== false && lastFocusedBeforePlanModal && typeof lastFocusedBeforePlanModal.focus === 'function') {
      lastFocusedBeforePlanModal.focus();
    }
  }

  function openProfileModal(options) {
    var meta = (options && options.meta) || {};
    lastFocusedBeforeProfileModal = (options && options.focusTrigger) || document.activeElement;
    els.profileNameInput.value = meta.userName || '';
    if (els.profileThemeSelect) {
      els.profileThemeSelect.value = normalizeThemePref(meta.theme);
    }
    els.profileLanguageSelect.value = meta.language || 'auto';

    if (!els.profileDialog.open) {
      if (typeof els.profileDialog.showModal === 'function') els.profileDialog.showModal();
      else els.profileDialog.setAttribute('open', 'open');
    }
    els.profileNameInput.focus();
  }

  function closeProfileModal(options) {
    if (els.profileDialog.open) {
      if (typeof els.profileDialog.close === 'function') els.profileDialog.close();
      else els.profileDialog.removeAttribute('open');
    }
    if (options && options.restoreFocus !== false && lastFocusedBeforeProfileModal && typeof lastFocusedBeforeProfileModal.focus === 'function') {
      lastFocusedBeforeProfileModal.focus();
    }
  }

  function updateStudyTimerDisplay(remainingMs) {
    var pill = document.getElementById('study-timer-pill');
    if (!pill) return;
    if (remainingMs <= 0) {
      pill.textContent = t('study.timeUp');
      pill.classList.add('study-timer-pill--low');
      return;
    }
    pill.textContent = t('study.timeLeft', { time: formatCountdownMs(remainingMs) });
    if (remainingMs <= 60000) pill.classList.add('study-timer-pill--low');
    else pill.classList.remove('study-timer-pill--low');
  }

  function init(handlers) {
    modalHandlers = handlers;
    els.appShell = document.getElementById('app-shell');
    els.viewRoot = document.getElementById('view-root');
    els.mainPanel = document.getElementById('main-content');
    els.srStatus = document.getElementById('sr-status');
    els.srAlert = document.getElementById('sr-alert');
    els.sidebarBackdrop = document.getElementById('sidebar-backdrop');
    els.sidebarCollapseBtn = document.getElementById('sidebar-collapse-btn');
    els.mobileMenuBtn = document.getElementById('mobile-menu-btn');
    els.brandHomeLink = document.getElementById('brand-home-link');
    els.navItems = Array.prototype.slice.call(document.querySelectorAll('.nav-item[data-nav]'));

    els.aiStatusBtn = document.getElementById('ai-status-btn');
    els.aiStatusText = document.getElementById('ai-status-text');
    els.mobileAiStatusBtn = document.getElementById('mobile-ai-status-btn');
    els.mobileAiStatusText = document.getElementById('mobile-ai-status-text');
    els.sidebarProfileBtn = document.getElementById('sidebar-profile-btn');
    els.sidebarAvatarLetter = document.getElementById('sidebar-avatar-letter');
    els.sidebarProfileName = document.getElementById('sidebar-profile-name');
    els.sidebarProviderLabel = document.getElementById('sidebar-provider-label');
    els.sidebarThemeInputs = Array.prototype.slice.call(document.querySelectorAll('input[name="sidebarTheme"]'));
    els.sidebarThemeCycleBtn = document.getElementById('sidebar-theme-cycle-btn');
    els.mobileThemeBtn = document.getElementById('mobile-theme-btn');

    els.aiDialog = document.getElementById('ai-connect-dialog');
    els.aiForm = document.getElementById('ai-connect-form');
    els.aiDialogClose = document.getElementById('ai-dialog-close');
    els.aiConnectedBanner = document.getElementById('ai-connected-banner');
    els.aiOpenRouterBtn = document.getElementById('ai-openrouter-btn');
    els.aiFileNotice = document.getElementById('ai-file-notice');
    els.aiManualDetails = document.getElementById('ai-manual-details');
    els.aiProviderSelect = document.getElementById('ai-provider-select');
    els.aiKeyInput = document.getElementById('ai-key-input');
    els.aiKeyToggle = document.getElementById('ai-key-toggle');
    els.aiKeyHint = document.getElementById('ai-key-hint');
    els.aiCompatNotice = document.getElementById('ai-compatible-url-notice');
    els.aiFormStatus = document.getElementById('ai-form-status');
    els.aiFormError = document.getElementById('ai-form-error');
    els.aiAdvancedDetails = document.getElementById('ai-advanced-details');
    els.aiModelSelect = document.getElementById('ai-model-select');
    els.aiBaseUrlInput = document.getElementById('ai-baseurl-input');
    els.aiRemoveBtn = document.getElementById('ai-remove-btn');
    els.aiCancelBtn = document.getElementById('ai-cancel-btn');
    els.aiTestBtn = document.getElementById('ai-test-btn');
    els.aiSaveAnywayBtn = document.getElementById('ai-save-anyway-btn');
    els.aiSaveBtn = document.getElementById('ai-save-btn');

    els.planDialog = document.getElementById('plan-exam-dialog');
    els.planForm = document.getElementById('plan-exam-form');
    els.planDialogClose = document.getElementById('plan-dialog-close');
    els.planTitleInput = document.getElementById('plan-title-input');
    els.planDateInput = document.getElementById('plan-date-input');
    els.planFormError = document.getElementById('plan-form-error');
    els.planRemoveBtn = document.getElementById('plan-remove-btn');
    els.planCancelBtn = document.getElementById('plan-cancel-btn');

    els.profileDialog = document.getElementById('profile-dialog');
    els.profileForm = document.getElementById('profile-form');
    els.profileDialogClose = document.getElementById('profile-dialog-close');
    els.profileNameInput = document.getElementById('profile-name-input');
    els.profileThemeSelect = document.getElementById('profile-theme-select');
    els.profileLanguageSelect = document.getElementById('profile-language-select');
    els.profileAiBtn = document.getElementById('profile-ai-btn');
    els.profileCancelBtn = document.getElementById('profile-cancel-btn');

    app.Motion.attachInteractivePhysics(document.body);

    els.sidebarCollapseBtn.addEventListener('click', function () {
      if (modalHandlers.onToggleSidebar) modalHandlers.onToggleSidebar();
    });
    els.mobileMenuBtn.addEventListener('click', function () {
      var open = els.appShell.getAttribute('data-mobile-open') === 'true';
      setMobileDrawerOpen(!open);
    });
    els.sidebarBackdrop.addEventListener('click', function () { setMobileDrawerOpen(false); });
    els.brandHomeLink.addEventListener('click', function (e) {
      e.preventDefault();
      setMobileDrawerOpen(false);
      if (modalHandlers.onNavigate) modalHandlers.onNavigate('home');
    });
    els.navItems.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMobileDrawerOpen(false);
        if (modalHandlers.onNavigate) modalHandlers.onNavigate(btn.getAttribute('data-nav'));
      });
    });

    [els.aiStatusBtn, els.mobileAiStatusBtn].forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMobileDrawerOpen(false);
        if (modalHandlers.onOpenConnectAI) modalHandlers.onOpenConnectAI(btn);
      });
    });

    els.sidebarProfileBtn.addEventListener('click', function () {
      setMobileDrawerOpen(false);
      if (modalHandlers.onOpenProfile) modalHandlers.onOpenProfile(els.sidebarProfileBtn);
    });

    els.sidebarThemeInputs.forEach(function (inp) {
      inp.addEventListener('change', function () {
        if (inp.checked && modalHandlers.onChangeTheme) {
          modalHandlers.onChangeTheme(inp.value);
        }
      });
    });

    [els.sidebarThemeCycleBtn, els.mobileThemeBtn].forEach(function (btn) {
      if (!btn) return;
      btn.addEventListener('click', function () {
        var currentPref = normalizeThemePref(document.documentElement.getAttribute('data-theme-pref'));
        var next = nextThemePref(currentPref);
        if (modalHandlers.onChangeTheme) modalHandlers.onChangeTheme(next);
      });
    });

    if (typeof window.matchMedia === 'function') {
      var darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      var onSystemThemeChange = function () {
        if (normalizeThemePref(document.documentElement.getAttribute('data-theme-pref')) === 'auto') {
          applyTheme('auto');
        }
      };
      if (typeof darkMq.addEventListener === 'function') darkMq.addEventListener('change', onSystemThemeChange);
      else if (typeof darkMq.addListener === 'function') darkMq.addListener(onSystemThemeChange);
    }

    if (els.aiManualDetails) {
      els.aiManualDetails.addEventListener('toggle', syncAIModalSaveVisibility);
    }

    if (els.aiOpenRouterBtn) {
      els.aiOpenRouterBtn.addEventListener('click', function () {
        els.aiFormError.hidden = true;
        els.aiOpenRouterBtn.disabled = true;
        els.aiOpenRouterBtn.textContent = t('modal.ai.connectingBtn');
        if (modalHandlers.onStartOpenRouterSignIn) {
          Promise.resolve(modalHandlers.onStartOpenRouterSignIn()).catch(function (err) {
            els.aiOpenRouterBtn.disabled = false;
            els.aiOpenRouterBtn.textContent = t('modal.ai.openRouterBtn');
            els.aiFormError.textContent = (err && err.userMessage) || t('modal.ai.errOpenRouterFailed');
            els.aiFormError.hidden = false;
          });
        }
      });
    }

    els.aiProviderSelect.addEventListener('change', function () {
      clearAIModalFeedback();
      if (els.aiKeyHint) {
        els.aiKeyHint.textContent = t('modal.ai.keyAutoHint');
        els.aiKeyHint.classList.remove('field-hint--ok');
      }
      syncAIModalProviderFields(els.aiProviderSelect.value, true);
    });

    els.aiKeyInput.addEventListener('input', function () {
      clearAIModalFeedback();
      var detected = app.Storage.detectProviderFromKey(els.aiKeyInput.value);
      if (detected) {
        if (els.aiProviderSelect.value !== detected) {
          els.aiProviderSelect.value = detected;
          syncAIModalProviderFields(detected, true);
        }
        var info = app.Storage.PROVIDER_DEFAULTS[detected];
        if (els.aiKeyHint && info) {
          els.aiKeyHint.textContent = t('modal.ai.keyDetected', { provider: info.label });
          els.aiKeyHint.classList.add('field-hint--ok');
        }
      } else if (els.aiKeyHint) {
        els.aiKeyHint.textContent = t('modal.ai.keyAutoHint');
        els.aiKeyHint.classList.remove('field-hint--ok');
      }
      syncAIModalSaveVisibility();
    });
    els.aiModelInput.addEventListener('input', clearAIModalFeedback);
    els.aiBaseUrlInput.addEventListener('input', clearAIModalFeedback);

    els.aiKeyToggle.addEventListener('click', function () {
      var isH = els.aiKeyInput.type === 'password';
      els.aiKeyInput.type = isH ? 'text' : 'password';
      els.aiKeyToggle.textContent = isH ? t('modal.ai.hide') : t('modal.ai.show');
      els.aiKeyToggle.setAttribute('aria-pressed', isH ? 'true' : 'false');
    });

    function buildAICandidateFromModal() {
      var provider = els.aiProviderSelect.value;
      var key = app.Storage.sanitizeApiKey(els.aiKeyInput.value);
      var baseUrl = els.aiBaseUrlInput.value.trim();

      if (!key) {
        if (els.aiManualDetails) els.aiManualDetails.open = true;
        syncAIModalSaveVisibility();
        els.aiFormError.textContent = t('modal.ai.errKey');
        els.aiFormError.hidden = false;
        app.Motion.animateErrorShake(els.aiKeyInput);
        els.aiKeyInput.focus();
        return null;
      }

      if ((provider === 'compatible' || baseUrl.length > 0) && !/^https?:\/\/\S+/i.test(baseUrl)) {
        if (els.aiManualDetails) els.aiManualDetails.open = true;
        els.aiAdvancedDetails.open = true;
        syncAIModalSaveVisibility();
        els.aiFormError.textContent = t('modal.ai.errUrl');
        els.aiFormError.hidden = false;
        app.Motion.animateErrorShake(els.aiBaseUrlInput);
        els.aiBaseUrlInput.focus();
        return null;
      }

      els.aiKeyInput.value = key;
      return {
        provider: provider,
        apiKey: key,
        model: els.aiModelSelect.value,
        baseUrl: baseUrl
      };
    }

    async function verifyCandidateInModal(candidate, mode) {
      clearAIModalFeedback();
      abortAITestIfActive();
      aiTestController = new AbortController();
      setAIModalChecking(true, mode);

      try {
        var res = await app.AIClient.testConnection(candidate, aiTestController.signal);
        aiTestController = null;
        setAIModalChecking(false, '');
        return { ok: true, config: (res && res.config) || candidate };
      } catch (err) {
        aiTestController = null;
        setAIModalChecking(false, '');
        if (err && err.code === 'aborted') return { ok: false, aborted: true };
        var msg = (err && err.userMessage) || t('err.network');
        els.aiFormError.textContent = msg;
        els.aiFormError.hidden = false;
        if (err && err.code === 'auth') {
          if (els.aiManualDetails) els.aiManualDetails.open = true;
          syncAIModalSaveVisibility();
          app.Motion.animateErrorShake(els.aiKeyInput);
          els.aiKeyInput.focus();
        } else if (err && err.code === 'config') {
          if (els.aiManualDetails) els.aiManualDetails.open = true;
          els.aiAdvancedDetails.open = true;
          syncAIModalSaveVisibility();
        }
        if (mode === 'save' && err && (err.code === 'network' || err.code === 'rate_limit' || err.code === 'server' || err.code === 'timeout')) {
          if (els.aiSaveAnywayBtn) els.aiSaveAnywayBtn.hidden = false;
        }
        return { ok: false, err: err };
      }
    }

    if (els.aiTestBtn) {
      els.aiTestBtn.addEventListener('click', async function () {
        var candidate = buildAICandidateFromModal();
        if (!candidate) return;
        var res = await verifyCandidateInModal(candidate, 'test');
        if (res.ok && els.aiFormStatus) {
          els.aiFormStatus.textContent = t('modal.ai.testSuccess');
          els.aiFormStatus.hidden = false;
        }
      });
    }

    if (els.aiSaveAnywayBtn) {
      els.aiSaveAnywayBtn.addEventListener('click', function () {
        var candidate = buildAICandidateFromModal();
        if (!candidate) return;
        if (modalHandlers.onSaveAIConfig) modalHandlers.onSaveAIConfig(candidate);
      });
    }

    els.aiForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var candidate = buildAICandidateFromModal();
      if (!candidate) return;
      var res = await verifyCandidateInModal(candidate, 'save');
      if (res.ok && modalHandlers.onSaveAIConfig) {
        modalHandlers.onSaveAIConfig(res.config);
      }
    });

    els.aiCancelBtn.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    els.aiDialogClose.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    els.aiDialog.addEventListener('cancel', function (e) {
      e.preventDefault();
      if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI();
    });
    els.aiRemoveBtn.addEventListener('click', function () { if (modalHandlers.onRemoveAIConfig) modalHandlers.onRemoveAIConfig(); });

    els.planForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = els.planTitleInput.value.trim();
      var date = els.planDateInput.value.trim();
      if (!title) {
        els.planFormError.textContent = t('modal.plan.errTitle');
        els.planFormError.hidden = false;
        app.Motion.animateErrorShake(els.planTitleInput);
        els.planTitleInput.focus();
        return;
      }
      if (!date) {
        els.planFormError.textContent = t('modal.plan.errDate');
        els.planFormError.hidden = false;
        app.Motion.animateErrorShake(els.planDateInput);
        els.planDateInput.focus();
        return;
      }
      if (modalHandlers.onSavePlannedExam) modalHandlers.onSavePlannedExam({ title: title, date: date });
    });

    els.planCancelBtn.addEventListener('click', function () { closePlanExamModal(); });
    els.planDialogClose.addEventListener('click', function () { closePlanExamModal(); });
    els.planRemoveBtn.addEventListener('click', function () {
      if (modalHandlers.onRemovePlannedExam) modalHandlers.onRemovePlannedExam();
    });

    els.profileForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (modalHandlers.onSaveProfile) {
        modalHandlers.onSaveProfile({
          userName: els.profileNameInput.value.trim(),
          theme: els.profileThemeSelect ? els.profileThemeSelect.value : 'auto',
          language: els.profileLanguageSelect.value
        });
      }
    });
    els.profileCancelBtn.addEventListener('click', function () { closeProfileModal(); });
    els.profileDialogClose.addEventListener('click', function () { closeProfileModal(); });
    els.profileAiBtn.addEventListener('click', function () {
      closeProfileModal({ restoreFocus: false });
      if (modalHandlers.onOpenConnectAI) modalHandlers.onOpenConnectAI(els.aiStatusBtn);
    });
  }

  function applyViewTransition(viewKey, staggerSelector) {
    if (lastRenderedViewKey !== viewKey) {
      lastRenderedViewKey = viewKey;
      app.Motion.animateViewEnter(els.viewRoot);
      if (staggerSelector) {
        var nodes = els.viewRoot.querySelectorAll(staggerSelector);
        app.Motion.animateStaggerCards(nodes);
      }
    }
  }

  function buildActivityCard(entry, handlers, badgeOnRight) {
    var card = el('button', 'activity-card');
    card.type = 'button';

    var letter = (entry.summary && entry.summary.letterGrade) || app.Grader.gradeToLetter(entry.summary ? entry.summary.percentage : 0);
    var pct = entry.summary ? entry.summary.percentage : 0;
    var badgeTone = pct >= 80 ? 'grade-badge--strong' : pct >= 60 ? 'grade-badge--mid' : 'grade-badge--low';

    var left = el('div', 'activity-card-left');
    if (!badgeOnRight) {
      left.appendChild(el('span', 'grade-badge ' + badgeTone, letter));
    }

    var textWrap = el('div');
    textWrap.appendChild(el('p', 'activity-title', entry.exam.examTitle));
    var pts = app.Grader.formatPoints(entry.summary.totalPoints);
    var maxPts = app.Grader.formatPoints(entry.summary.maxPoints);
    var correctStr = t('home.correctMeta', { pts: pts, max: maxPts });
    var metaText = badgeOnRight
      ? formatDateLabel(entry.completedAt) + ' · ' + correctStr
      : correctStr + ' · ' + formatDateLabel(entry.completedAt);
    textWrap.appendChild(el('p', 'activity-meta', metaText));
    left.appendChild(textWrap);
    card.appendChild(left);

    var right = el('span', 'activity-arrow');
    if (badgeOnRight) {
      right.appendChild(el('span', 'grade-badge ' + badgeTone, letter));
    } else {
      right.appendChild(svgIcon(ICONS.arrowRight, 16));
    }
    card.appendChild(right);

    card.addEventListener('click', function () { handlers.onOpenHistoryEntry(entry.id); });
    return card;
  }

  function renderHomeView(vm, handlers) {
    setDocumentTitle(t('title.home'));
    updateSidebarNav('home');

    var stats = vm.stats;
    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    // 1. Greeting Header Lockup
    var greetRow = el('header', 'home-greeting-row');
    var greetTile = el('span', 'home-greeting-tile');
    greetTile.appendChild(svgIcon(ICONS.grid, 20));
    greetRow.appendChild(greetTile);

    var greetText = el('div');
    greetText.appendChild(el('p', 'home-date-eyebrow', formatGreetingHeaderDate()));
    greetText.appendChild(el('h1', 'home-greeting-title', getTimeOfDayGreeting(vm.userName)));
    greetText.appendChild(el('p', 'home-greeting-sub', t('home.subtitle')));
    greetRow.appendChild(greetText);
    stack.appendChild(greetRow);

    // 2. Time to Review Card
    var reviewCard = el('section', 'review-prompt-card');
    var revLeft = el('div', 'hero-notice-left');
    var revIcon = el('span', 'review-prompt-icon');
    revIcon.appendChild(svgIcon(ICONS.target, 20));
    revLeft.appendChild(revIcon);

    var revCopy = el('div');
    var revActions = el('div', 'banner-actions-row');

    if (vm.savedSession && vm.savedSession.view === 'study') {
      var ansCount = Object.keys(vm.savedSession.answers || {}).length;
      var qTotal = vm.savedSession.exam.questions.length;
      revCopy.appendChild(el('h2', 'banner-title', t('home.resumeTitle')));
      revCopy.appendChild(el('p', 'banner-sub', t('home.resumeDesc', {
        title: vm.savedSession.exam.examTitle,
        answered: ansCount,
        total: qTotal
      })));
      var timeMeta = el('p', 'review-time-meta');
      timeMeta.appendChild(svgIcon(ICONS.clock, 13));
      timeMeta.appendChild(el('span', '', t('home.reviewTime')));
      revCopy.appendChild(timeMeta);

      var resBtn = el('button', 'btn-primary', t('home.resumeBtn'));
      resBtn.type = 'button';
      resBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      resBtn.addEventListener('click', handlers.onResumeSession);
      revActions.appendChild(resBtn);

      var discBtn = el('button', 'btn-ghost', t('home.discard'));
      discBtn.type = 'button';
      discBtn.addEventListener('click', handlers.onDiscardSession);
      revActions.appendChild(discBtn);
    } else {
      revCopy.appendChild(el('h2', 'banner-title', t('home.reviewTitle')));
      var daysMsg = stats.daysSinceLastPractice === null
        ? t('home.reviewDescEmpty')
        : stats.daysSinceLastPractice === 0
          ? t('home.reviewDescToday')
          : stats.daysSinceLastPractice === 1
            ? t('home.reviewDescOneDay')
            : t('home.reviewDescDays', { days: stats.daysSinceLastPractice });
      revCopy.appendChild(el('p', 'banner-sub', daysMsg));
      var timeMeta2 = el('p', 'review-time-meta');
      timeMeta2.appendChild(svgIcon(ICONS.clock, 13));
      timeMeta2.appendChild(el('span', '', t('home.reviewTime')));
      revCopy.appendChild(timeMeta2);

      var revCta = el('button', 'btn-primary', t('home.reviewBtn'));
      revCta.type = 'button';
      revCta.appendChild(svgIcon(ICONS.arrowRight, 16));
      revCta.addEventListener('click', function () { handlers.onNavigate('create'); });
      revActions.appendChild(revCta);
    }

    revLeft.appendChild(revCopy);
    reviewCard.appendChild(revLeft);
    reviewCard.appendChild(revActions);
    stack.appendChild(reviewCard);

    // 3. OpenRouter async connection status or Warm Next-Step Banner
    if (vm.authBanner && vm.authBanner.type === 'busy') {
      var authBusy = el('div', 'inline-banner inline-banner--busy ai-auth-banner');
      var authBusyLeft = el('span', 'busy-indicator');
      authBusyLeft.appendChild(el('span', 'busy-dot'));
      authBusyLeft.appendChild(el('span', '', vm.authBanner.message));
      authBusy.appendChild(authBusyLeft);
      stack.appendChild(authBusy);
    } else if (vm.authBanner && vm.authBanner.type === 'success') {
      var authOk = el('div', 'ai-connected-banner ai-auth-banner');
      authOk.appendChild(svgIcon(ICONS.check, 16));
      authOk.appendChild(el('span', '', vm.authBanner.message));
      stack.appendChild(authOk);
    } else if (!vm.aiConnected) {
      var notice = el('section', 'hero-notice-banner');
      var noticeLeft = el('div', 'hero-notice-left');
      var noticeTile = el('span', 'badge-tile badge-tile--warm');
      noticeTile.appendChild(svgIcon(ICONS.sparkle, 20));
      noticeLeft.appendChild(noticeTile);

      var noticeCopy = el('div');
      noticeCopy.appendChild(el('p', 'eyebrow-label eyebrow-label--warm', t('home.nextStep')));
      noticeCopy.appendChild(el('h2', 'banner-title', t('home.connectTitle')));
      noticeCopy.appendChild(el('p', 'banner-sub', t('home.connectDesc')));
      noticeLeft.appendChild(noticeCopy);

      var noticeActions = el('div', 'banner-actions-row');
      var connectBtn = el('button', 'btn-primary', t('home.connectBtn'));
      connectBtn.type = 'button';
      connectBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      connectBtn.addEventListener('click', function () { handlers.onOpenConnectAI(connectBtn); });
      noticeActions.appendChild(connectBtn);

      notice.appendChild(noticeLeft);
      notice.appendChild(noticeActions);
      stack.appendChild(notice);
    }

    // 4. 3-Column KPI Stat Cards
    var kpiGrid = el('div', 'kpi-grid-3');

    var streakCard = el('article', 'kpi-card kpi-card--orange');
    var sHead = el('div', 'kpi-card-head');
    sHead.appendChild(el('span', 'kpi-label', t('home.streakLabel')));
    var sIcon = el('span', 'kpi-icon-circle kpi-icon-circle--orange');
    sIcon.appendChild(svgIcon(ICONS.flame, 17));
    sHead.appendChild(sIcon);
    streakCard.appendChild(sHead);
    var streakText = stats.streakDays > 0
      ? (stats.streakDays === 1 ? t('home.streakDay', { count: 1 }) : t('home.streakDays', { count: stats.streakDays }))
      : t('home.streakStart');
    streakCard.appendChild(el('p', 'kpi-value', streakText));
    streakCard.appendChild(el('p', 'kpi-sub', stats.streakDays > 0 ? t('home.streakActiveSub') : t('home.streakEmptySub')));
    kpiGrid.appendChild(streakCard);

    var goalCard = el('article', 'kpi-card kpi-card--green');
    var gHead = el('div', 'kpi-card-head');
    gHead.appendChild(el('span', 'kpi-label', t('home.weeklyLabel')));
    var gIcon = el('span', 'kpi-icon-circle kpi-icon-circle--green');
    gIcon.appendChild(svgIcon(ICONS.target, 17));
    gHead.appendChild(gIcon);
    goalCard.appendChild(gHead);
    var gValRow = el('div', 'kpi-value-row');
    gValRow.appendChild(el('span', 'kpi-value', String(stats.weeklyCount)));
    gValRow.appendChild(el('span', 'kpi-unit', t('home.weeklyUnit', { target: stats.weeklyTarget })));
    goalCard.appendChild(gValRow);
    var gProgWrap = el('div');
    var gTrack = el('div', 'kpi-progress-track');
    var gFill = el('div', 'kpi-progress-fill');
    gTrack.appendChild(gFill);
    gProgWrap.appendChild(gTrack);
    gProgWrap.appendChild(el('p', 'kpi-sub', t('home.weeklyPct', { pct: stats.weeklyGoalPct })));
    goalCard.appendChild(gProgWrap);
    kpiGrid.appendChild(goalCard);

    var nextCard = el('article', 'kpi-card kpi-card--blue');
    var nHead = el('div', 'kpi-card-head');
    nHead.appendChild(el('span', 'kpi-label', t('home.nextExamLabel')));
    var nIcon = el('span', 'kpi-icon-circle kpi-icon-circle--blue');
    nIcon.appendChild(svgIcon(ICONS.calendar, 17));
    nHead.appendChild(nIcon);
    nextCard.appendChild(nHead);
    if (vm.plannedExam) {
      nextCard.appendChild(el('p', 'kpi-value kpi-value--compact', vm.plannedExam.title));
      var planEdit = el('button', 'kpi-link-btn', t('home.nextExamEdit', { when: formatPlannedCountdown(vm.plannedExam.date) }));
      planEdit.type = 'button';
      planEdit.addEventListener('click', function () { handlers.onOpenPlanExam(planEdit); });
      nextCard.appendChild(planEdit);
    } else {
      nextCard.appendChild(el('p', 'kpi-value kpi-value--compact', t('home.nextExamNone')));
      var planAdd = el('button', 'kpi-link-btn', t('home.nextExamPlan'));
      planAdd.type = 'button';
      planAdd.addEventListener('click', function () { handlers.onOpenPlanExam(planAdd); });
      nextCard.appendChild(planAdd);
    }
    kpiGrid.appendChild(nextCard);
    stack.appendChild(kpiGrid);

    // 5. Today's Focus Banner
    var focus = el('section', 'focus-banner');
    var fLeft = el('div', 'hero-notice-left');
    var fTile = el('span', 'badge-tile badge-tile--purple');
    fTile.appendChild(svgIcon(ICONS.sparkle, 20));
    fLeft.appendChild(fTile);
    var fCopy = el('div');
    fCopy.appendChild(el('p', 'eyebrow-label eyebrow-label--purple', t('home.focusEyebrow')));
    var hasWeakFocus = stats.latestWeakTopics.length > 0 && vm.history.length > 0 && vm.history[0].notes;
    if (hasWeakFocus) {
      fCopy.appendChild(el('p', 'banner-sub', t('home.focusWeak', { topics: stats.latestWeakTopics.slice(0, 3).join(', ') })));
    } else {
      fCopy.appendChild(el('p', 'banner-sub', t('home.focusDefault')));
    }
    fLeft.appendChild(fCopy);
    focus.appendChild(fLeft);

    var focusBtn = el('button', 'btn-primary', hasWeakFocus ? t('home.focusWeakBtn') : t('home.focusDefaultBtn'));
    focusBtn.type = 'button';
    focusBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
    focusBtn.addEventListener('click', function () {
      if (hasWeakFocus) handlers.onReDrillFromHistory(vm.history[0].id);
      else handlers.onNavigate('create');
    });
    focus.appendChild(focusBtn);
    stack.appendChild(focus);

    // 6. Quick Actions Row
    var quickGrid = el('div', 'quick-grid-3');

    var qCreate = el('button', 'quick-card quick-card--primary');
    qCreate.type = 'button';
    var qCreateTile = el('span', 'badge-tile badge-tile--dark');
    qCreateTile.appendChild(svgIcon(ICONS.plus, 18));
    qCreate.appendChild(qCreateTile);
    var qCreateText = el('span');
    qCreateText.appendChild(el('span', 'quick-card-title', t('home.quickCreateTitle')));
    qCreateText.appendChild(el('span', 'quick-card-sub', t('home.quickCreateSub')));
    qCreate.appendChild(qCreateText);
    qCreate.addEventListener('click', function () { handlers.onNavigate('create'); });
    quickGrid.appendChild(qCreate);

    var qPlan = el('button', 'quick-card');
    qPlan.type = 'button';
    var qPlanTile = el('span', 'badge-tile badge-tile--blue');
    qPlanTile.appendChild(svgIcon(ICONS.calendar, 18));
    qPlan.appendChild(qPlanTile);
    var qPlanText = el('span');
    qPlanText.appendChild(el('span', 'quick-card-title', t('home.quickPlanTitle')));
    qPlanText.appendChild(el('span', 'quick-card-sub', t('home.quickPlanSub')));
    qPlan.appendChild(qPlanText);
    qPlan.addEventListener('click', function () { handlers.onOpenPlanExam(qPlan); });
    quickGrid.appendChild(qPlan);

    var qHist = el('button', 'quick-card');
    qHist.type = 'button';
    var qHistTile = el('span', 'badge-tile badge-tile--green');
    qHistTile.appendChild(svgIcon(ICONS.clock, 18));
    qHist.appendChild(qHistTile);
    var qHistText = el('span');
    qHistText.appendChild(el('span', 'quick-card-title', t('home.quickHistTitle')));
    qHistText.appendChild(el('span', 'quick-card-sub', t('home.quickHistSub')));
    qHist.appendChild(qHistText);
    qHist.addEventListener('click', function () { handlers.onNavigate('history'); });
    quickGrid.appendChild(qHist);

    stack.appendChild(quickGrid);

    // 7. Recent Activity Section
    var actHead = el('div', 'section-header-row');
    var actTitle = el('h2', 'section-heading-group');
    actTitle.appendChild(svgIcon(ICONS.trend, 18));
    actTitle.appendChild(el('span', '', t('home.recentTitle')));
    actHead.appendChild(actTitle);

    if (vm.history.length > 0) {
      var viewAllBtn = el('button', 'btn-ghost', t('home.viewAll'));
      viewAllBtn.type = 'button';
      viewAllBtn.addEventListener('click', function () { handlers.onNavigate('history'); });
      actHead.appendChild(viewAllBtn);
    }
    stack.appendChild(actHead);

    var actList = el('div', 'activity-list');
    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('home.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('home.emptySub')));
      actList.appendChild(empty);
    } else {
      vm.history.slice(0, 4).forEach(function (entry) {
        actList.appendChild(buildActivityCard(entry, handlers, false));
      });
    }
    stack.appendChild(actList);

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    app.Motion.animateProgressFill(gFill, stats.weeklyCount / stats.weeklyTarget);
    applyViewTransition('home', '.review-prompt-card, .kpi-card, .quick-card');
  }

  function populateGradeSelect(selectEl, schoolLevel, selectedGrade) {
    selectEl.replaceChildren();
    var grades = SCHOOL_GRADES[schoolLevel] || null;
    if (!grades) {
      selectEl.disabled = true;
      var defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = t('create.gradeNeedLevel');
      selectEl.appendChild(defOpt);
      return;
    }
    selectEl.disabled = false;
    var anyOpt = document.createElement('option');
    anyOpt.value = '';
    anyOpt.textContent = t('create.gradeOptional');
    selectEl.appendChild(anyOpt);
    var lang = app.I18n.getLanguage();
    grades.forEach(function (g) {
      var o = document.createElement('option');
      o.value = g.value;
      o.textContent = lang === 'sv' ? g.sv : g.en;
      if (g.value === selectedGrade) o.selected = true;
      selectEl.appendChild(o);
    });
  }

  function renderCreateView(state, handlers) {
    setDocumentTitle(t('title.create'));
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();

    var header = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--purple');
    tile.appendChild(svgIcon(ICONS.sparkle, 20));
    header.appendChild(tile);

    var hText = el('div');
    hText.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('create.eyebrow')));
    hText.appendChild(el('h1', 'view-heading', t('create.heading')));
    hText.appendChild(el('p', 'view-subline', t('create.subline')));
    header.appendChild(hText);
    frag.appendChild(header);

    var centerWrap = el('div', 'create-center-wrap');

    if (state.savedSession && state.savedSession.view === 'study') {
      var resume = el('div', 'resume-banner');
      var rText = el('div', 'resume-banner-text');
      rText.appendChild(el('strong', '', t('create.unfinished')));
      rText.appendChild(document.createTextNode(t('create.unfinishedMeta', {
        title: state.savedSession.exam.examTitle,
        answered: Object.keys(state.savedSession.answers || {}).length,
        total: state.savedSession.exam.questions.length
      })));
      resume.appendChild(rText);

      var rActions = el('div', 'resume-banner-actions');
      var rBtn = el('button', 'btn-primary btn-compact', t('create.resumeBtn'));
      rBtn.type = 'button';
      rBtn.addEventListener('click', handlers.onResumeSession);
      rActions.appendChild(rBtn);
      var dBtn = el('button', 'btn-ghost', t('home.discard'));
      dBtn.type = 'button';
      dBtn.addEventListener('click', handlers.onDiscardSession);
      rActions.appendChild(dBtn);
      resume.appendChild(rActions);
      centerWrap.appendChild(resume);
    }

    if (state.authBanner && state.authBanner.type === 'busy') {
      var cAuthBusy = el('div', 'inline-banner inline-banner--busy');
      var cAuthLeft = el('span', 'busy-indicator');
      cAuthLeft.appendChild(el('span', 'busy-dot'));
      cAuthLeft.appendChild(el('span', '', state.authBanner.message));
      cAuthBusy.appendChild(cAuthLeft);
      centerWrap.appendChild(cAuthBusy);
    } else if (state.authBanner && state.authBanner.type === 'success') {
      var cAuthOk = el('div', 'ai-connected-banner');
      cAuthOk.appendChild(svgIcon(ICONS.check, 16));
      cAuthOk.appendChild(el('span', '', state.authBanner.message));
      centerWrap.appendChild(cAuthOk);
    } else if (!state.aiConnected) {
      var alertStrip = el('div', 'create-alert-strip');
      var aLeft = el('div', 'create-alert-left');
      var aIcon = el('span', 'create-alert-icon');
      aIcon.appendChild(svgIcon(ICONS.alertCircle, 17));
      aLeft.appendChild(aIcon);
      aLeft.appendChild(el('span', '', t('create.connectStrip')));
      alertStrip.appendChild(aLeft);

      var connBtn = el('button', 'btn-primary btn-compact', t('home.connectBtn'));
      connBtn.type = 'button';
      connBtn.addEventListener('click', function () { handlers.onOpenConnectAI(connBtn); });
      alertStrip.appendChild(connBtn);
      centerWrap.appendChild(alertStrip);
    }

    var card = el('section', 'create-form-card');
    var cardHead = el('h2', 'create-card-heading');
    var cardHeadIcon = el('span', 'create-card-heading-icon');
    cardHeadIcon.appendChild(svgIcon(ICONS.doc, 20));
    cardHead.appendChild(cardHeadIcon);
    cardHead.appendChild(el('span', '', t('create.cardTitle')));
    card.appendChild(cardHead);

    var subjGroup = el('div', 'field-group');
    var subjLabel = el('label', 'field-label', t('create.subjectLabel'));
    subjLabel.setAttribute('for', 'create-subject-input');
    subjGroup.appendChild(subjLabel);
    var subjInput = document.createElement('input');
    subjInput.id = 'create-subject-input';
    subjInput.type = 'text';
    subjInput.className = 'create-input';
    subjInput.maxLength = 80;
    subjInput.placeholder = t('create.subjectPlaceholder');
    subjInput.value = state.config.subject || '';
    subjInput.addEventListener('input', function () {
      handlers.onConfigChange({ subject: subjInput.value });
    });
    subjGroup.appendChild(subjInput);
    card.appendChild(subjGroup);

    var row1 = el('div', 'form-grid-2');

    var levelGroup = el('div', 'field-group');
    var levelLabel = el('label', 'field-label', t('create.levelLabel'));
    levelLabel.setAttribute('for', 'create-level-select');
    levelGroup.appendChild(levelLabel);
    var levelSelect = document.createElement('select');
    levelSelect.id = 'create-level-select';
    levelSelect.className = 'create-select';
    [
      { value: '', label: t('create.levelChoose') },
      { value: 'Middle school', label: t('create.levelMiddle') },
      { value: 'High school', label: t('create.levelHigh') },
      { value: 'University / College', label: t('create.levelUni') }
    ].forEach(function (optSpec) {
      var opt = document.createElement('option');
      opt.value = optSpec.value;
      opt.textContent = optSpec.label;
      if ((state.config.schoolLevel || '') === optSpec.value) opt.selected = true;
      levelSelect.appendChild(opt);
    });
    levelGroup.appendChild(levelSelect);
    row1.appendChild(levelGroup);

    var gradeGroup = el('div', 'field-group');
    var gradeLabel = el('label', 'field-label', t('create.gradeLabel'));
    gradeLabel.setAttribute('for', 'create-grade-select');
    gradeGroup.appendChild(gradeLabel);
    var gradeSelect = document.createElement('select');
    gradeSelect.id = 'create-grade-select';
    gradeSelect.className = 'create-select';
    populateGradeSelect(gradeSelect, state.config.schoolLevel || '', state.config.gradeLevel || '');
    gradeGroup.appendChild(gradeSelect);
    row1.appendChild(gradeGroup);

    levelSelect.addEventListener('change', function () {
      var lvl = levelSelect.value;
      populateGradeSelect(gradeSelect, lvl, '');
      handlers.onConfigChange({ schoolLevel: lvl, gradeLevel: '' });
    });
    gradeSelect.addEventListener('change', function () {
      handlers.onConfigChange({ gradeLevel: gradeSelect.value });
    });

    card.appendChild(row1);

    var row2 = el('div', 'form-grid-2');

    var timerGroup = el('div', 'field-group');
    var timerLabel = el('label', 'field-label', t('create.timerLabel'));
    timerLabel.setAttribute('for', 'create-timer-input');
    timerGroup.appendChild(timerLabel);
    var timerInput = document.createElement('input');
    timerInput.id = 'create-timer-input';
    timerInput.type = 'number';
    timerInput.min = '1';
    timerInput.max = '240';
    timerInput.className = 'create-input';
    timerInput.placeholder = t('create.timerPlaceholder');
    timerInput.value = state.config.timerMinutes ? String(state.config.timerMinutes) : '';
    timerInput.addEventListener('input', function () {
      var val = parseInt(timerInput.value, 10);
      handlers.onConfigChange({ timerMinutes: Number.isFinite(val) && val > 0 ? Math.min(240, val) : null });
    });
    timerGroup.appendChild(timerInput);
    row2.appendChild(timerGroup);

    var countGroup = el('div', 'field-group');
    var countLabel = el('label', 'field-label', t('create.countLabel'));
    countLabel.setAttribute('for', 'create-count-select');
    countGroup.appendChild(countLabel);
    var countSelect = document.createElement('select');
    countSelect.id = 'create-count-select';
    countSelect.className = 'create-select';
    [5, 8, 10, 12, 15].forEach(function (cnt) {
      var opt = document.createElement('option');
      opt.value = String(cnt);
      opt.textContent = t('create.countOption', { count: cnt });
      if (state.config.questionCount === cnt) opt.selected = true;
      countSelect.appendChild(opt);
    });
    countSelect.addEventListener('change', function () {
      handlers.onConfigChange({ questionCount: Number(countSelect.value) });
    });
    countGroup.appendChild(countSelect);
    row2.appendChild(countGroup);

    card.appendChild(row2);

    var matGroup = el('div', 'field-group');
    matGroup.appendChild(el('span', 'field-label', t('create.materialLabel')));

    var uploadRow = el('div', 'create-upload-row');
    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.txt,.md,.csv,text/plain,text/markdown';
    fileInput.className = 'visually-hidden';
    fileInput.id = 'create-file-input';
    uploadRow.appendChild(fileInput);

    var addMatBtn = el('button', 'create-add-btn');
    addMatBtn.type = 'button';
    addMatBtn.appendChild(svgIcon(ICONS.plus, 14));
    addMatBtn.appendChild(el('span', '', t('create.addMaterialBtn')));
    addMatBtn.addEventListener('click', function () { fileInput.click(); });
    uploadRow.appendChild(addMatBtn);

    var sampleBtn = el('button', 'btn-ghost', t('create.sampleBtn'));
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', handlers.onLoadSample);
    uploadRow.appendChild(sampleBtn);

    if (state.notes && state.notes.trim().length > 0) {
      var clearBtn = el('button', 'btn-ghost', t('create.clearBtn'));
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', handlers.onClearNotes);
      uploadRow.appendChild(clearBtn);
    }
    matGroup.appendChild(uploadRow);

    var ta = document.createElement('textarea');
    ta.id = 'notes-textarea';
    ta.className = 'create-notes-textarea';
    ta.placeholder = t('create.notesPlaceholder');
    ta.value = state.notes;
    matGroup.appendChild(ta);

    var metaRow = el('div', 'notes-meta-row');
    var countText = el('span');
    var hintText = el('span', 'length-warning');
    function updateMeta(val) {
      var trimmed = val.trim();
      var words = trimmed ? trimmed.split(/\s+/).length : 0;
      var wordLabel = words === 1 ? t('create.wordSingle') : t('create.wordPlural', { count: words });
      countText.textContent = wordLabel + ' · ' + t('create.charPlural', { count: val.length });
      if (trimmed.length > 0 && trimmed.length < 80) {
        hintText.textContent = t('create.hintShort');
      } else if (val.length > 14000) {
        hintText.textContent = t('create.hintLong');
      } else {
        hintText.textContent = '';
      }
    }
    updateMeta(state.notes);
    ta.addEventListener('input', function () {
      updateMeta(ta.value);
      handlers.onNotesInput(ta.value);
    });
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var text = typeof reader.result === 'string' ? reader.result : '';
        if (!text.trim()) return;
        var next = ta.value.trim() ? ta.value.trim() + '\n\n' + text.trim() : text.trim();
        ta.value = next;
        updateMeta(next);
        handlers.onNotesInput(next);
        announce(t('create.loadedFile', { name: file.name }), false);
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
    metaRow.appendChild(countText);
    metaRow.appendChild(hintText);
    matGroup.appendChild(metaRow);
    card.appendChild(matGroup);

    var submitRow = el('div', 'create-submit-row');
    var formatPills = el('div', 'create-format-pills');
    [
      { value: 'mixed', label: t('create.mixMixed') },
      { value: 'multiple_choice', label: t('create.mixMc') },
      { value: 'short_answer', label: t('create.mixShort') }
    ].forEach(function (item) {
      var opt = el('label', 'pill-option');
      var inp = document.createElement('input');
      inp.type = 'radio';
      inp.name = 'questionMix';
      inp.value = item.value;
      inp.checked = state.config.questionMix === item.value;
      inp.addEventListener('change', function () { handlers.onConfigChange({ questionMix: item.value }); });
      opt.appendChild(inp);
      opt.appendChild(el('span', 'pill-label', item.label));
      formatPills.appendChild(opt);
    });
    submitRow.appendChild(formatPills);

    var createBtn = el('button', 'btn-primary', state.busyMessage ? t('create.creatingBtn') : t('create.submitBtn'));
    createBtn.type = 'button';
    createBtn.disabled = Boolean(state.busyMessage);
    if (!state.busyMessage) createBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
    createBtn.addEventListener('click', handlers.onCreateTest);
    submitRow.appendChild(createBtn);
    card.appendChild(submitRow);

    if (state.busyMessage) {
      var busy = el('div', 'inline-banner inline-banner--busy');
      var busyLeft = el('span', 'busy-indicator');
      busyLeft.appendChild(el('span', 'busy-dot'));
      busyLeft.appendChild(el('span', '', state.busyMessage));
      busy.appendChild(busyLeft);
      var cancelReqBtn = el('button', 'btn-secondary btn-compact', t('create.cancel'));
      cancelReqBtn.type = 'button';
      cancelReqBtn.addEventListener('click', handlers.onCancelBusy);
      busy.appendChild(cancelReqBtn);
      card.appendChild(busy);
    } else if (state.errorBanner) {
      var errBanner = el('div', 'inline-banner inline-banner--error');
      errBanner.setAttribute('role', 'alert');
      errBanner.appendChild(el('span', '', state.errorBanner.message));
      var errActions = el('div', 'banner-actions');
      if (state.errorBanner.retryAction) {
        var retryBtn = el('button', 'btn-secondary btn-compact', t('create.tryAgain'));
        retryBtn.type = 'button';
        retryBtn.addEventListener('click', state.errorBanner.retryAction);
        errActions.appendChild(retryBtn);
      }
      if (state.errorBanner.openSettings) {
        var settingsBtn = el('button', 'btn-secondary btn-compact', t('create.checkSettings'));
        settingsBtn.type = 'button';
        settingsBtn.addEventListener('click', function () { handlers.onOpenConnectAI(settingsBtn); });
        errActions.appendChild(settingsBtn);
      }
      errBanner.appendChild(errActions);
      card.appendChild(errBanner);
    }

    centerWrap.appendChild(card);
    frag.appendChild(centerWrap);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('create', '.create-form-card');
  }

  function renderStudyView(state, handlers) {
    var exam = state.exam;
    var total = exam.questions.length;
    var q = exam.questions[state.currentIndex];
    var ans = state.answers[q.id] || {};
    var grade = state.grades[q.id];
    var answeredCount = exam.questions.filter(function (item) {
      var a = state.answers[item.id];
      if (state.grades[item.id]) return true;
      if (!a) return false;
      return item.type === 'multiple_choice' ? typeof a.selectedIndex === 'number' : Boolean(a.text && a.text.trim());
    }).length;

    setDocumentTitle(t('title.study', { current: state.currentIndex + 1, total: total }));
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();
    var top = el('div', 'study-top-row');
    var titleWrap = el('div', 'study-title-wrap');
    if (state.isReDrill) {
      titleWrap.appendChild(el('span', 'mode-badge', t('study.reDrillBadge')));
    }
    titleWrap.appendChild(el('h1', 'view-heading', exam.examTitle));
    top.appendChild(titleWrap);

    var topActions = el('div', 'study-top-actions');
    if (typeof state.timerEndsAt === 'number') {
      var rem = state.timerEndsAt - Date.now();
      var timerPill = el('span', 'study-timer-pill' + (rem <= 60000 ? ' study-timer-pill--low' : ''),
        rem > 0 ? t('study.timeLeft', { time: formatCountdownMs(rem) }) : t('study.timeUp'));
      timerPill.id = 'study-timer-pill';
      topActions.appendChild(timerPill);
    }

    var backBtn = el('button', 'btn-secondary btn-compact', t('study.saveExit'));
    backBtn.type = 'button';
    backBtn.addEventListener('click', handlers.onBackToNotes);
    topActions.appendChild(backBtn);
    top.appendChild(topActions);
    frag.appendChild(top);

    var progBlock = el('div', 'progress-block');
    var progMeta = el('div', 'progress-meta');
    progMeta.appendChild(el('span', '', t('study.qProgress', { current: state.currentIndex + 1, total: total })));
    progMeta.appendChild(el('span', '', t('study.aProgress', { answered: answeredCount, total: total })));
    progBlock.appendChild(progMeta);

    var progTrack = el('div', 'progress-track');
    var progFill = el('div', 'progress-fill');
    progFill.style.transform = 'scaleX(' + ((state.currentIndex + 1) / total) + ')';
    progTrack.appendChild(progFill);
    progBlock.appendChild(progTrack);

    var navStrip = el('div', 'question-nav-strip');
    navStrip.setAttribute('role', 'navigation');
    navStrip.setAttribute('aria-label', t('study.qNavAria'));
    exam.questions.forEach(function (item, idx) {
      var dot = el('button', 'q-dot', String(idx + 1));
      dot.type = 'button';
      if (idx === state.currentIndex) dot.setAttribute('aria-current', 'step');
      var itemGrade = state.grades[item.id];
      var itemAns = state.answers[item.id];
      if (itemGrade) dot.setAttribute('data-state', itemGrade.verdict);
      else if (itemAns && (typeof itemAns.selectedIndex === 'number' || (itemAns.text && itemAns.text.trim()))) {
        dot.setAttribute('data-state', 'answered');
      }
      dot.setAttribute('aria-label', t('study.qLabelAria', { num: idx + 1 }));
      dot.addEventListener('click', function () { handlers.onSelectQuestion(idx); });
      navStrip.appendChild(dot);
    });
    progBlock.appendChild(navStrip);
    frag.appendChild(progBlock);

    var sheet = el('section', 'workspace-sheet');
    var meta = el('div', 'question-meta-row');
    meta.appendChild(el('span', 'topic-chip', q.topicTag));
    meta.appendChild(el('span', 'type-label', q.type === 'multiple_choice' ? t('study.typeMc') : t('study.typeShort')));
    sheet.appendChild(meta);

    sheet.appendChild(el('h2', 'question-prompt', q.prompt));

    if (q.type === 'multiple_choice') {
      if (!grade) {
        var box = el('div', 'mc-options');
        q.options.forEach(function (opt, idx) {
          var label = el('label', 'mc-option-label');
          var input = document.createElement('input');
          input.type = 'radio';
          input.className = 'mc-option-input';
          input.name = 'mc-' + q.id;
          input.checked = ans.selectedIndex === idx;
          input.addEventListener('change', function () { handlers.onSelectMCOption(q.id, idx); });
          label.appendChild(input);
          label.appendChild(el('span', 'mc-letter', LETTERS[idx] + '.'));
          label.appendChild(el('span', '', opt));
          box.appendChild(label);
        });
        sheet.appendChild(box);
      } else {
        var reviewList = el('ul', 'mc-review-list');
        q.options.forEach(function (opt, idx) {
          var isCorrectOpt = idx === q.correctIndex;
          var isSelectedOpt = grade.selectedIndex === idx;
          var cls = 'mc-review-item';
          if (isCorrectOpt) cls += ' mc-review-item--correct';
          else if (isSelectedOpt) cls += ' mc-review-item--wrong-selected';

          var li = el('li', cls);
          var main = el('div', 'mc-review-main');
          main.appendChild(el('span', 'mc-letter', LETTERS[idx] + '.'));
          main.appendChild(el('span', '', opt));
          li.appendChild(main);

          if (isCorrectOpt) li.appendChild(el('span', 'mc-tag', t('study.correctOpt')));
          else if (isSelectedOpt) li.appendChild(el('span', 'mc-tag', t('study.yourChoice')));
          reviewList.appendChild(li);
        });
        sheet.appendChild(reviewList);
      }
    } else {
      if (!grade) {
        var sa = el('div', 'sa-block');
        var saLabel = el('label', 'field-label', t('study.writtenLabel'));
        saLabel.setAttribute('for', 'sa-input-' + q.id);
        sa.appendChild(saLabel);

        var ta = document.createElement('textarea');
        ta.id = 'sa-input-' + q.id;
        ta.className = 'text-input answer-textarea';
        ta.placeholder = t('study.writtenPlaceholder');
        ta.value = ans.text || '';
        ta.disabled = Boolean(state.busyMessage);
        ta.addEventListener('input', function () { handlers.onShortAnswerInput(q.id, ta.value); });
        sa.appendChild(ta);
        sheet.appendChild(sa);
      } else {
        var subBox = el('div', 'sa-submitted-box');
        subBox.appendChild(el('strong', '', t('study.yourAnswer')));
        subBox.appendChild(document.createTextNode(grade.studentAnswer ? grade.studentAnswer : t('study.noAnswer')));
        sheet.appendChild(subBox);
      }
    }

    if (grade) {
      var feedback = el('div', 'feedback-panel feedback-panel--' + grade.verdict);
      var fHead = el('div', 'feedback-head');
      var statusLabel = grade.verdict === 'correct' ? t('study.verdictCorrect')
        : grade.verdict === 'partial' ? t('study.verdictPartial') : t('study.verdictIncorrect');
      fHead.appendChild(el('span', 'feedback-status', statusLabel));
      fHead.appendChild(el('span', 'feedback-points', t('study.ptsLabel', { pts: app.Grader.formatPoints(grade.score) })));
      feedback.appendChild(fHead);

      feedback.appendChild(el('p', 'feedback-copy', grade.feedback || q.explanation));

      if (q.type === 'short_answer') {
        var hasMatched = Array.isArray(grade.matchedPoints) && grade.matchedPoints.length > 0;
        var hasMissing = Array.isArray(grade.missingPoints) && grade.missingPoints.length > 0;
        if (hasMatched || hasMissing) {
          var cols = el('div', 'rubric-columns');
          if (hasMatched) {
            var c1 = el('div');
            c1.appendChild(el('p', 'rubric-heading', t('study.included')));
            var ul1 = el('ul', 'rubric-list');
            grade.matchedPoints.forEach(function (pt) { ul1.appendChild(el('li', '', pt)); });
            c1.appendChild(ul1);
            cols.appendChild(c1);
          }
          if (hasMissing) {
            var c2 = el('div');
            c2.appendChild(el('p', 'rubric-heading', t('study.missing')));
            var ul2 = el('ul', 'rubric-list');
            grade.missingPoints.forEach(function (pt) { ul2.appendChild(el('li', '', pt)); });
            c2.appendChild(ul2);
            cols.appendChild(c2);
          }
          feedback.appendChild(cols);
        }

        if (grade.verdict !== 'correct' && grade.correctedAnswer) {
          var modelP = el('p', 'feedback-copy');
          modelP.appendChild(el('strong', '', t('study.suggested')));
          modelP.appendChild(document.createTextNode(grade.correctedAnswer));
          feedback.appendChild(modelP);
        }
      }

      if (q.sourceExcerpt) {
        var quote = el('p', 'source-quote');
        quote.appendChild(el('strong', '', t('study.fromNotes')));
        quote.appendChild(document.createTextNode('“' + q.sourceExcerpt + '”'));
        feedback.appendChild(quote);
      }

      sheet.appendChild(feedback);
      if (state.justGradedQuestionId === q.id) {
        app.Motion.animateFeedbackPop(feedback);
      }
    }

    if (state.busyMessage) {
      var busy = el('div', 'inline-banner inline-banner--busy');
      var bLeft = el('span', 'busy-indicator');
      bLeft.appendChild(el('span', 'busy-dot'));
      bLeft.appendChild(el('span', '', state.busyMessage));
      busy.appendChild(bLeft);
      var cancelBtn = el('button', 'btn-secondary btn-compact', t('create.cancel'));
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', handlers.onCancelBusy);
      busy.appendChild(cancelBtn);
      sheet.appendChild(busy);
    } else if (state.errorBanner) {
      var err = el('div', 'inline-banner inline-banner--error');
      err.setAttribute('role', 'alert');
      err.appendChild(el('span', '', state.errorBanner.message));
      var errActs = el('div', 'banner-actions');
      if (state.errorBanner.retryAction) {
        var rBtn = el('button', 'btn-secondary btn-compact', t('create.tryAgain'));
        rBtn.type = 'button';
        rBtn.addEventListener('click', state.errorBanner.retryAction);
        errActs.appendChild(rBtn);
      }
      if (state.errorBanner.openSettings) {
        var sBtn = el('button', 'btn-secondary btn-compact', t('create.checkSettings'));
        sBtn.type = 'button';
        sBtn.addEventListener('click', function () { handlers.onOpenConnectAI(sBtn); });
        errActs.appendChild(sBtn);
      }
      err.appendChild(errActs);
      sheet.appendChild(err);
    }

    var footer = el('div', 'study-footer');
    var nav = el('div', 'study-nav-pair');
    if (state.currentIndex > 0) {
      var prev = el('button', 'btn-secondary', t('study.prev'));
      prev.type = 'button';
      prev.disabled = Boolean(state.busyMessage);
      prev.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex - 1); });
      nav.appendChild(prev);
    }
    if (!grade) {
      var check = el('button', 'btn-primary', t('study.check'));
      check.type = 'button';
      check.disabled = Boolean(state.busyMessage);
      check.addEventListener('click', function () { handlers.onCheckAnswer(q.id); });
      nav.appendChild(check);
    }
    if (state.currentIndex < total - 1) {
      var next = el('button', 'btn-secondary', t('study.next'));
      next.type = 'button';
      next.disabled = Boolean(state.busyMessage);
      next.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex + 1); });
      nav.appendChild(next);
    }
    footer.appendChild(nav);

    var fin = el('button', 'btn-primary', t('study.finish'));
    fin.type = 'button';
    fin.disabled = Boolean(state.busyMessage);
    fin.addEventListener('click', handlers.onFinishTest);
    footer.appendChild(fin);
    sheet.appendChild(footer);

    frag.appendChild(sheet);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('study');
  }

  function renderResultsView(state, summary, handlers) {
    setDocumentTitle(t('title.results'));
    updateSidebarNav(state.viewingHistoryId ? 'history' : 'create');

    var frag = document.createDocumentFragment();
    var topRow = el('div', 'page-header-row');
    var titleWrap = el('div');
    if (state.isReDrill) {
      titleWrap.appendChild(el('span', 'mode-badge', t('study.reDrillBadge')));
    }
    titleWrap.appendChild(el('h1', 'view-heading', state.exam.examTitle + t('results.titleSuffix')));
    topRow.appendChild(titleWrap);

    var backBtn = el('button', 'btn-secondary btn-compact', state.viewingHistoryId ? t('results.backHistory') : t('results.backHome'));
    backBtn.type = 'button';
    backBtn.addEventListener('click', function () {
      handlers.onNavigate(state.viewingHistoryId ? 'history' : 'home');
    });
    topRow.appendChild(backBtn);
    frag.appendChild(topRow);

    var sheet = el('section', 'workspace-sheet');

    var hero = el('div', 'score-hero');
    var heroLeft = el('div', 'activity-card-left');
    var gradeTone = summary.percentage >= 80 ? 'grade-badge--strong' : summary.percentage >= 60 ? 'grade-badge--mid' : 'grade-badge--low';
    heroLeft.appendChild(el('span', 'grade-badge ' + gradeTone, summary.letterGrade));
    var scoreWrap = el('div');
    scoreWrap.appendChild(el('p', 'score-main', summary.percentage + '%'));
    scoreWrap.appendChild(el('p', 'view-subline', t('results.points', {
      pts: app.Grader.formatPoints(summary.totalPoints),
      max: app.Grader.formatPoints(summary.maxPoints)
    })));
    heroLeft.appendChild(scoreWrap);
    hero.appendChild(heroLeft);

    var breakdown = el('div', 'score-breakdown');
    if (summary.mcStats.count > 0) {
      breakdown.appendChild(el('span', '', t('results.mcSplit', {
        earned: app.Grader.formatPoints(summary.mcStats.earned),
        count: summary.mcStats.count
      })));
    }
    if (summary.saStats.count > 0) {
      breakdown.appendChild(el('span', '', t('results.saSplit', {
        earned: app.Grader.formatPoints(summary.saStats.earned),
        count: summary.saStats.count
      })));
    }
    hero.appendChild(breakdown);
    sheet.appendChild(hero);

    sheet.appendChild(el('h2', 'section-title', t('results.topicTitle')));
    var topicList = el('ul', 'topic-list');
    var barFills = [];
    summary.topicMastery.forEach(function (tm) {
      var li = el('li', 'topic-row');
      var top = el('div', 'topic-row-top');
      top.appendChild(el('span', 'topic-name', tm.topicTag));

      var right = el('span', 'topic-score-group');
      right.appendChild(el('span', '', app.Grader.formatPoints(tm.earnedPoints) + '/' + tm.questionCount + ' (' + tm.percentage + '%)'));
      right.appendChild(el('span', 'status-badge ' + (tm.needsPractice ? 'status-badge--weak' : 'status-badge--strong'), tm.needsPractice ? t('results.needsPractice') : t('results.strong')));
      top.appendChild(right);
      li.appendChild(top);

      var track = el('div', 'topic-bar-track');
      var fill = el('div', 'topic-bar-fill' + (tm.needsPractice ? ' topic-bar-fill--weak' : ''));
      track.appendChild(fill);
      li.appendChild(track);
      barFills.push({ node: fill, ratio: tm.percentage / 100 });
      topicList.appendChild(li);
    });
    sheet.appendChild(topicList);

    var actions = el('div', 'results-actions');
    if (summary.weakTopics.length > 0 && state.notes && state.notes.trim()) {
      var reDrillBtn = el('button', 'btn-primary', t('results.practiceWeak', { count: summary.weakTopics.length }));
      reDrillBtn.type = 'button';
      reDrillBtn.addEventListener('click', function () {
        handlers.onStartReDrill(summary.weakTopics.map(function (w) { return w.topicTag; }));
      });
      actions.appendChild(reDrillBtn);
    }

    var newBtn = el('button', summary.weakTopics.length > 0 ? 'btn-secondary' : 'btn-primary', t('results.newTest'));
    newBtn.type = 'button';
    newBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
    actions.appendChild(newBtn);

    var histBtn = el('button', 'btn-secondary', t('results.viewHistory'));
    histBtn.type = 'button';
    histBtn.addEventListener('click', function () { handlers.onNavigate('history'); });
    actions.appendChild(histBtn);
    sheet.appendChild(actions);

    if (state.errorBanner) {
      var err = el('div', 'inline-banner inline-banner--error');
      err.setAttribute('role', 'alert');
      err.appendChild(el('span', '', state.errorBanner.message));
      sheet.appendChild(err);
    }

    var details = el('details', 'review-details');
    details.appendChild(el('summary', 'review-summary-toggle', t('results.reviewAll', { count: state.exam.questions.length })));
    var items = el('div', 'review-items');
    state.exam.questions.forEach(function (q, idx) {
      var g = state.grades[q.id];
      var card = el('div', 'review-card');
      var head = el('div', 'review-card-head');
      head.appendChild(el('strong', '', 'Q' + (idx + 1) + ' · ' + q.topicTag));
      var verdictText = g
        ? (g.verdict === 'correct' ? t('study.verdictCorrect')
          : g.verdict === 'partial' ? t('results.partialScore', { score: app.Grader.formatPoints(g.score) })
          : t('study.verdictIncorrect'))
        : t('results.notAnswered');
      head.appendChild(el('span', '', verdictText));
      card.appendChild(head);
      card.appendChild(el('p', 'activity-title', q.prompt));

      if (q.type === 'multiple_choice') {
        var selText = g && typeof g.selectedIndex === 'number' && q.options[g.selectedIndex]
          ? LETTERS[g.selectedIndex] + '. ' + q.options[g.selectedIndex]
          : t('results.noneSelected');
        var ansLine = el('p', 'feedback-copy');
        ansLine.appendChild(el('strong', '', t('study.yourChoice') + ': '));
        ansLine.appendChild(document.createTextNode(selText + ' · '));
        ansLine.appendChild(el('strong', '', t('results.correctPrefix')));
        ansLine.appendChild(document.createTextNode(LETTERS[q.correctIndex] + '. ' + q.options[q.correctIndex]));
        card.appendChild(ansLine);
      } else {
        var saLine = el('p', 'feedback-copy');
        saLine.appendChild(el('strong', '', t('study.yourAnswer')));
        saLine.appendChild(document.createTextNode((g && g.studentAnswer) ? g.studentAnswer : t('study.noAnswer')));
        card.appendChild(saLine);
      }

      card.appendChild(el('p', 'feedback-copy', (g && g.feedback) || q.explanation));
      if (q.sourceExcerpt) {
        var qCite = el('p', 'source-quote');
        qCite.appendChild(el('strong', '', t('study.fromNotes')));
        qCite.appendChild(document.createTextNode('“' + q.sourceExcerpt + '”'));
        card.appendChild(qCite);
      }
      items.appendChild(card);
    });
    details.appendChild(items);
    sheet.appendChild(details);

    frag.appendChild(sheet);
    els.viewRoot.replaceChildren(frag);
    barFills.forEach(function (b) { app.Motion.animateProgressFill(b.node, b.ratio); });
    applyViewTransition('results', '.topic-row');
  }

  function renderHistoryView(vm, handlers) {
    setDocumentTitle(t('title.history'));
    updateSidebarNav('history');

    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    var head = el('div', 'page-header-row');
    var lockup = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--green');
    tile.appendChild(svgIcon(ICONS.clock, 20));
    lockup.appendChild(tile);
    var titleCol = el('div');
    titleCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('history.eyebrow')));
    titleCol.appendChild(el('h1', 'view-heading', t('history.title')));
    titleCol.appendChild(el('p', 'view-subline', t('history.sub')));
    lockup.appendChild(titleCol);
    head.appendChild(lockup);

    if (vm.history.length > 0) {
      var clearAll = el('button', 'btn-danger-ghost btn-compact', t('history.clearAll'));
      clearAll.type = 'button';
      clearAll.addEventListener('click', handlers.onClearHistory);
      head.appendChild(clearAll);
    }
    stack.appendChild(head);

    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('history.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('history.emptySub')));
      var cta = el('button', 'btn-primary', t('results.newTest'));
      cta.type = 'button';
      cta.addEventListener('click', function () { handlers.onNavigate('create'); });
      empty.appendChild(cta);
      stack.appendChild(empty);
    } else {
      var list = el('div', 'activity-list');
      vm.history.forEach(function (entry) {
        var card = el('article', 'history-item-card');
        var left = el('div', 'activity-card-left');
        var pct = entry.summary.percentage;
        var letter = entry.summary.letterGrade || app.Grader.gradeToLetter(pct);
        var tone = pct >= 80 ? 'grade-badge--strong' : pct >= 60 ? 'grade-badge--mid' : 'grade-badge--low';
        left.appendChild(el('span', 'grade-badge ' + tone, letter));

        var info = el('div');
        info.appendChild(el('p', 'activity-title', entry.exam.examTitle));
        info.appendChild(el('p', 'activity-meta', pct + '% (' + app.Grader.formatPoints(entry.summary.totalPoints) + '/' + app.Grader.formatPoints(entry.summary.maxPoints) + ') · ' + formatDateLabel(entry.completedAt)));
        left.appendChild(info);
        card.appendChild(left);

        var actions = el('div', 'history-item-actions');
        if (entry.summary.weakTopics && entry.summary.weakTopics.length > 0 && entry.notes) {
          var drillBtn = el('button', 'btn-secondary btn-compact', t('home.focusWeakBtn'));
          drillBtn.type = 'button';
          drillBtn.addEventListener('click', function () { handlers.onReDrillFromHistory(entry.id); });
          actions.appendChild(drillBtn);
        }
        var revBtn = el('button', 'btn-primary btn-compact', t('history.review'));
        revBtn.type = 'button';
        revBtn.addEventListener('click', function () { handlers.onOpenHistoryEntry(entry.id); });
        actions.appendChild(revBtn);

        var delBtn = el('button', 'btn-ghost', t('history.remove'));
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () { handlers.onDeleteHistoryEntry(entry.id); });
        actions.appendChild(delBtn);

        card.appendChild(actions);
        list.appendChild(card);
      });
      stack.appendChild(list);
    }

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('history', '.history-item-card');
  }

  function renderStatsView(vm, handlers) {
    setDocumentTitle(t('title.stats'));
    updateSidebarNav('stats');

    var stats = vm.stats;
    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    var head = el('div', 'page-header-row');
    var lockup = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--green');
    tile.appendChild(svgIcon(ICONS.chart, 20));
    lockup.appendChild(tile);
    var titleCol = el('div');
    titleCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('stats.eyebrow')));
    titleCol.appendChild(el('h1', 'view-heading', t('stats.title')));
    titleCol.appendChild(el('p', 'view-subline', t('stats.sub')));
    lockup.appendChild(titleCol);
    head.appendChild(lockup);
    stack.appendChild(head);

    var grid = el('div', 'kpi-grid-4');

    var c1 = el('article', 'kpi-card kpi-card--green');
    var h1 = el('div', 'kpi-card-head');
    h1.appendChild(el('span', 'kpi-label', t('stats.totalTests')));
    var i1 = el('span', 'kpi-icon-circle kpi-icon-circle--green');
    i1.appendChild(svgIcon(ICONS.book, 17));
    h1.appendChild(i1);
    c1.appendChild(h1);
    c1.appendChild(el('p', 'kpi-value', String(stats.totalTests)));
    c1.appendChild(el('p', 'kpi-sub', stats.totalTests === 1 ? t('stats.completedSingle') : t('stats.completedPlural')));
    grid.appendChild(c1);

    var c2 = el('article', 'kpi-card kpi-card--purple');
    var h2 = el('div', 'kpi-card-head');
    h2.appendChild(el('span', 'kpi-label', t('stats.avgScore')));
    var i2 = el('span', 'kpi-icon-circle kpi-icon-circle--purple');
    i2.appendChild(svgIcon(ICONS.ribbon, 17));
    h2.appendChild(i2);
    c2.appendChild(h2);
    c2.appendChild(el('p', 'kpi-value', stats.totalTests > 0 ? stats.averageScore + '%' : '—'));
    var avgNote = stats.totalTests === 0 ? t('stats.noTestsYet')
      : stats.averageScore >= 85 ? t('stats.avgStrong')
      : stats.averageScore >= 65 ? t('stats.avgGood') : t('stats.avgImprove');
    c2.appendChild(el('p', 'kpi-sub', avgNote));
    grid.appendChild(c2);

    var c3 = el('article', 'kpi-card kpi-card--orange');
    var h3 = el('div', 'kpi-card-head');
    h3.appendChild(el('span', 'kpi-label', t('home.streakLabel')));
    var i3 = el('span', 'kpi-icon-circle kpi-icon-circle--orange');
    i3.appendChild(svgIcon(ICONS.flame, 17));
    h3.appendChild(i3);
    c3.appendChild(h3);
    var sRow = el('div', 'kpi-value-row');
    sRow.appendChild(el('span', 'kpi-value', String(stats.streakDays)));
    sRow.appendChild(el('span', 'kpi-unit', 'd'));
    c3.appendChild(sRow);
    c3.appendChild(el('p', 'kpi-sub', stats.streakDays > 0 ? t('stats.streakDaysSub') : t('home.streakStart')));
    grid.appendChild(c3);

    var c4 = el('article', 'kpi-card kpi-card--blue');
    var h4 = el('div', 'kpi-card-head');
    h4.appendChild(el('span', 'kpi-label', t('home.weeklyLabel')));
    var i4 = el('span', 'kpi-icon-circle kpi-icon-circle--blue');
    i4.appendChild(svgIcon(ICONS.target, 17));
    h4.appendChild(i4);
    c4.appendChild(h4);
    var wRow = el('div', 'kpi-value-row');
    wRow.appendChild(el('span', 'kpi-value', String(stats.weeklyCount)));
    wRow.appendChild(el('span', 'kpi-unit', '/' + stats.weeklyTarget));
    c4.appendChild(wRow);
    var wTrack = el('div', 'kpi-progress-track');
    var wFill = el('div', 'kpi-progress-fill');
    wTrack.appendChild(wFill);
    c4.appendChild(wTrack);
    grid.appendChild(c4);

    stack.appendChild(grid);

    var subjCard = el('article', 'highlight-subject-card');
    var subjTile = el('span', 'badge-tile badge-tile--green');
    subjTile.appendChild(svgIcon(ICONS.trend, 20));
    subjCard.appendChild(subjTile);
    var subjText = el('div');
    subjText.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('stats.topTopicLabel')));
    subjText.appendChild(el('p', 'banner-title', stats.topSubject || t('stats.topTopicEmpty')));
    subjCard.appendChild(subjText);
    stack.appendChild(subjCard);

    var actHead = el('div', 'section-header-row');
    var actTitle = el('h2', 'section-heading-group');
    actTitle.appendChild(svgIcon(ICONS.book, 18));
    actTitle.appendChild(el('span', '', t('stats.recentTitle')));
    actHead.appendChild(actTitle);
    stack.appendChild(actHead);

    var actList = el('div', 'activity-list');
    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('stats.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('stats.emptySub')));
      actList.appendChild(empty);
    } else {
      vm.history.slice(0, 6).forEach(function (entry) {
        actList.appendChild(buildActivityCard(entry, handlers, true));
      });
    }
    stack.appendChild(actList);

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    app.Motion.animateProgressFill(wFill, stats.weeklyCount / stats.weeklyTarget);
    applyViewTransition('stats', '.kpi-card, .highlight-subject-card');
  }

  app.UI = {
    init: init,
    applyTheme: applyTheme,
    updateAIStatus: updateAIStatus,
    updateProfileDisplay: updateProfileDisplay,
    setSidebarCollapsed: setSidebarCollapsed,
    updateStudyTimerDisplay: updateStudyTimerDisplay,
    openAIConnectModal: openAIConnectModal,
    closeAIConnectModal: closeAIConnectModal,
    openPlanExamModal: openPlanExamModal,
    closePlanExamModal: closePlanExamModal,
    openProfileModal: openProfileModal,
    closeProfileModal: closeProfileModal,
    announce: announce,
    renderHomeView: renderHomeView,
    renderCreateView: renderCreateView,
    renderStudyView: renderStudyView,
    renderResultsView: renderResultsView,
    renderHistoryView: renderHistoryView,
    renderStatsView: renderStatsView
  };
})(window.StudyApp = window.StudyApp || {});
