(function (app) {
  'use strict';

  var LETTERS = ['A', 'B', 'C', 'D'];
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SCHOOL_GRADES = {
    'Middle school': ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'],
    'High school': ['Year 1 (Grade 10)', 'Year 2 (Grade 11)', 'Year 3 (Grade 12)'],
    'University / College': ['Year 1', 'Year 2', 'Year 3', 'Year 4+']
  };

  var els = {};
  var modalHandlers = null;
  var lastFocusedBeforeAIModal = null;
  var lastFocusedBeforePlanModal = null;
  var lastFocusedBeforeProfileModal = null;
  var lastRenderedViewKey = '';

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
    chart: [{ d: 'M4 20V14M10 20V6M16 20V11M22 20H2', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }]
  };

  function announce(msg, assertive) {
    var r = assertive ? els.srAlert : els.srStatus;
    if (!r || !msg) return;
    r.textContent = '';
    window.setTimeout(function () { r.textContent = msg; }, 30);
  }

  function setDocumentTitle(t) {
    document.title = t + ' — OpenStudy';
  }

  function formatDateLabel(ts) {
    try {
      return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(ts));
    } catch (_err) {
      return new Date(ts).toLocaleDateString();
    }
  }

  function formatGreetingHeaderDate() {
    try {
      return new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    } catch (_err) {
      return new Date().toDateString();
    }
  }

  function getTimeOfDayGreeting(userName) {
    var hour = new Date().getHours();
    var base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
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
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays > 1) return 'In ' + diffDays + ' days';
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
    var label = connected ? 'AI: Ready' : 'AI: Not connected';
    var mobileLabel = connected ? 'AI: Ready' : 'AI: Off';
    els.aiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.aiStatusText.textContent = label;
    els.mobileAiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.mobileAiStatusText.textContent = mobileLabel;

    if (els.sidebarProviderLabel) {
      if (connected) {
        var providerInfo = app.Storage.PROVIDER_DEFAULTS[config.provider];
        els.sidebarProviderLabel.textContent = providerInfo ? providerInfo.label : 'Connected locally';
      } else {
        els.sidebarProviderLabel.textContent = 'Device-only mode';
      }
    }
  }

  function updateProfileDisplay(meta) {
    var name = meta && typeof meta.userName === 'string' ? meta.userName.trim() : '';
    if (els.sidebarProfileName) {
      els.sidebarProfileName.textContent = name || 'Local Study';
    }
    if (els.sidebarAvatarLetter) {
      els.sidebarAvatarLetter.textContent = name ? name.charAt(0).toUpperCase() : 'O';
    }
  }

  function syncAIModalProviderFields(provider, forcePlaceholder) {
    var defaults = app.Storage.PROVIDER_DEFAULTS[provider] || app.Storage.PROVIDER_DEFAULTS.gemini;
    els.aiModelInput.placeholder = defaults.defaultModel;
    if (forcePlaceholder) {
      els.aiModelInput.value = '';
    }
    var isCompat = provider === 'compatible';
    els.aiCompatNotice.hidden = !isCompat;
    if (isCompat) {
      els.aiAdvancedDetails.open = true;
    }
  }

  function openAIConnectModal(options) {
    var config = options && options.config;
    lastFocusedBeforeAIModal = (options && options.focusTrigger) || document.activeElement;
    var provider = config && config.provider ? config.provider : 'gemini';

    els.aiProviderSelect.value = provider;
    els.aiKeyInput.value = config && config.apiKey ? config.apiKey : '';
    els.aiKeyInput.type = 'password';
    els.aiKeyToggle.textContent = 'Show';
    els.aiKeyToggle.setAttribute('aria-pressed', 'false');

    els.aiModelInput.value = config && config.model ? config.model : '';
    els.aiBaseUrlInput.value = config && config.baseUrl ? config.baseUrl : '';
    els.aiFormError.textContent = '';
    els.aiFormError.hidden = true;
    els.aiRemoveBtn.hidden = !(config && config.apiKey);
    els.aiAdvancedDetails.open = Boolean(config && config.baseUrl) || provider === 'compatible';
    syncAIModalProviderFields(provider, false);

    if (!els.aiDialog.open) {
      if (typeof els.aiDialog.showModal === 'function') els.aiDialog.showModal();
      else els.aiDialog.setAttribute('open', 'open');
    }
    els.aiKeyInput.focus();
  }

  function closeAIConnectModal(options) {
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
      pill.textContent = 'Time up (00:00)';
      pill.classList.add('study-timer-pill--low');
      return;
    }
    pill.textContent = formatCountdownMs(remainingMs) + ' left';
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

    els.aiDialog = document.getElementById('ai-connect-dialog');
    els.aiForm = document.getElementById('ai-connect-form');
    els.aiDialogClose = document.getElementById('ai-dialog-close');
    els.aiProviderSelect = document.getElementById('ai-provider-select');
    els.aiKeyInput = document.getElementById('ai-key-input');
    els.aiKeyToggle = document.getElementById('ai-key-toggle');
    els.aiCompatNotice = document.getElementById('ai-compatible-url-notice');
    els.aiFormError = document.getElementById('ai-form-error');
    els.aiAdvancedDetails = document.getElementById('ai-advanced-details');
    els.aiModelInput = document.getElementById('ai-model-input');
    els.aiBaseUrlInput = document.getElementById('ai-baseurl-input');
    els.aiRemoveBtn = document.getElementById('ai-remove-btn');
    els.aiCancelBtn = document.getElementById('ai-cancel-btn');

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
    els.profileAiBtn = document.getElementById('profile-ai-btn');
    els.profileCancelBtn = document.getElementById('profile-cancel-btn');

    // Bind tactile press & spring release across app shell
    app.Motion.attachInteractivePhysics(document.body);

    // Sidebar & Mobile Drawer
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

    // AI Modal Triggers
    [els.aiStatusBtn, els.mobileAiStatusBtn].forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMobileDrawerOpen(false);
        if (modalHandlers.onOpenConnectAI) modalHandlers.onOpenConnectAI(btn);
      });
    });

    // Sidebar Footer Profile Trigger
    els.sidebarProfileBtn.addEventListener('click', function () {
      setMobileDrawerOpen(false);
      if (modalHandlers.onOpenProfile) modalHandlers.onOpenProfile(els.sidebarProfileBtn);
    });

    els.aiProviderSelect.addEventListener('change', function () {
      els.aiFormError.hidden = true;
      syncAIModalProviderFields(els.aiProviderSelect.value, true);
    });

    els.aiKeyInput.addEventListener('input', function () {
      if (!els.aiFormError.hidden) els.aiFormError.hidden = true;
    });
    els.aiBaseUrlInput.addEventListener('input', function () {
      if (!els.aiFormError.hidden) els.aiFormError.hidden = true;
    });

    els.aiKeyToggle.addEventListener('click', function () {
      var isH = els.aiKeyInput.type === 'password';
      els.aiKeyInput.type = isH ? 'text' : 'password';
      els.aiKeyToggle.textContent = isH ? 'Hide' : 'Show';
      els.aiKeyToggle.setAttribute('aria-pressed', isH ? 'true' : 'false');
    });

    els.aiForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var provider = els.aiProviderSelect.value;
      var key = els.aiKeyInput.value.trim();
      var baseUrl = els.aiBaseUrlInput.value.trim();

      if (!key) {
        els.aiFormError.textContent = 'Paste your secret study key first.';
        els.aiFormError.hidden = false;
        app.Motion.animateErrorShake(els.aiKeyInput);
        els.aiKeyInput.focus();
        return;
      }

      if ((provider === 'compatible' || baseUrl.length > 0) && !/^https?:\/\/\S+/i.test(baseUrl)) {
        els.aiAdvancedDetails.open = true;
        els.aiFormError.textContent = 'Enter a valid web address starting with https:// for this AI service.';
        els.aiFormError.hidden = false;
        app.Motion.animateErrorShake(els.aiBaseUrlInput);
        els.aiBaseUrlInput.focus();
        return;
      }

      if (modalHandlers.onSaveAIConfig) {
        modalHandlers.onSaveAIConfig({
          provider: provider,
          apiKey: key,
          model: els.aiModelInput.value.trim(),
          baseUrl: baseUrl
        });
      }
    });

    els.aiCancelBtn.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    els.aiDialogClose.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    els.aiRemoveBtn.addEventListener('click', function () { if (modalHandlers.onRemoveAIConfig) modalHandlers.onRemoveAIConfig(); });

    // Plan Exam Modal
    els.planForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = els.planTitleInput.value.trim();
      var date = els.planDateInput.value.trim();
      if (!title) {
        els.planFormError.textContent = 'Enter a subject or exam name.';
        els.planFormError.hidden = false;
        app.Motion.animateErrorShake(els.planTitleInput);
        els.planTitleInput.focus();
        return;
      }
      if (!date) {
        els.planFormError.textContent = 'Pick the exam date.';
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

    // Profile Modal
    els.profileForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (modalHandlers.onSaveProfile) {
        modalHandlers.onSaveProfile({ userName: els.profileNameInput.value.trim() });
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
    var metaText = badgeOnRight
      ? formatDateLabel(entry.completedAt) + ' · ' + pts + '/' + maxPts + ' correct'
      : pts + '/' + maxPts + ' correct · ' + formatDateLabel(entry.completedAt);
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
    setDocumentTitle('Home');
    updateSidebarNav('home');

    var stats = vm.stats;
    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    // 1. Greeting Header Lockup (matches Reference Image 1)
    var greetRow = el('header', 'home-greeting-row');
    var greetTile = el('span', 'home-greeting-tile');
    greetTile.appendChild(svgIcon(ICONS.grid, 20));
    greetRow.appendChild(greetTile);

    var greetText = el('div');
    greetText.appendChild(el('p', 'home-date-eyebrow', formatGreetingHeaderDate()));
    greetText.appendChild(el('h1', 'home-greeting-title', getTimeOfDayGreeting(vm.userName)));
    greetText.appendChild(el('p', 'home-greeting-sub', 'Keep building your progress for your next exam.'));
    greetRow.appendChild(greetText);
    stack.appendChild(greetRow);

    // 2. "Time to review" Card (matches Reference Image 1)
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
      revCopy.appendChild(el('h2', 'banner-title', 'Pick up where you left off'));
      revCopy.appendChild(el('p', 'banner-sub', 'You have an unfinished test (“' + vm.savedSession.exam.examTitle + '”) with ' + ansCount + ' of ' + qTotal + ' questions answered.'));
      var timeMeta = el('p', 'review-time-meta');
      timeMeta.appendChild(svgIcon(ICONS.clock, 13));
      timeMeta.appendChild(el('span', '', 'Takes about 5–10 minutes'));
      revCopy.appendChild(timeMeta);

      var resBtn = el('button', 'btn-primary', 'Pick up where you left off');
      resBtn.type = 'button';
      resBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      resBtn.addEventListener('click', handlers.onResumeSession);
      revActions.appendChild(resBtn);

      var discBtn = el('button', 'btn-ghost', 'Discard');
      discBtn.type = 'button';
      discBtn.addEventListener('click', handlers.onDiscardSession);
      revActions.appendChild(discBtn);
    } else {
      revCopy.appendChild(el('h2', 'banner-title', 'Time to review'));
      var daysMsg = stats.daysSinceLastPractice === null
        ? 'A short practice test helps you lock in key ideas and spot what you need to review.'
        : stats.daysSinceLastPractice === 0
          ? 'Keep your momentum going—one quick test helps reinforce what you studied today.'
          : stats.daysSinceLastPractice === 1
            ? 'It was 1 day since you last practiced. A short test helps keep knowledge fresh and spot weak areas.'
            : 'It has been ' + stats.daysSinceLastPractice + ' days since you last practiced. A short test helps keep knowledge fresh and spot what to review.';
      revCopy.appendChild(el('p', 'banner-sub', daysMsg));
      var timeMeta2 = el('p', 'review-time-meta');
      timeMeta2.appendChild(svgIcon(ICONS.clock, 13));
      timeMeta2.appendChild(el('span', '', 'Takes about 5–10 minutes'));
      revCopy.appendChild(timeMeta2);

      var revCta = el('button', 'btn-primary', 'Start a quick test');
      revCta.type = 'button';
      revCta.appendChild(svgIcon(ICONS.arrowRight, 16));
      revCta.addEventListener('click', function () { handlers.onNavigate('create'); });
      revActions.appendChild(revCta);
    }

    revLeft.appendChild(revCopy);
    reviewCard.appendChild(revLeft);
    reviewCard.appendChild(revActions);
    stack.appendChild(reviewCard);

    // 3. Warm Next-Step Banner (when AI is not connected yet)
    if (!vm.aiConnected) {
      var notice = el('section', 'hero-notice-banner');
      var noticeLeft = el('div', 'hero-notice-left');
      var noticeTile = el('span', 'badge-tile badge-tile--warm');
      noticeTile.appendChild(svgIcon(ICONS.sparkle, 20));
      noticeLeft.appendChild(noticeTile);

      var noticeCopy = el('div');
      noticeCopy.appendChild(el('p', 'eyebrow-label eyebrow-label--warm', 'Next step'));
      noticeCopy.appendChild(el('h2', 'banner-title', 'Connect your AI service to generate tests'));
      noticeCopy.appendChild(el('p', 'banner-sub', 'Paste your secret study key once—your key and notes stay safely in this browser.'));
      noticeLeft.appendChild(noticeCopy);

      var noticeActions = el('div', 'banner-actions-row');
      var connectBtn = el('button', 'btn-primary', 'Connect AI');
      connectBtn.type = 'button';
      connectBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      connectBtn.addEventListener('click', function () { handlers.onOpenConnectAI(connectBtn); });
      noticeActions.appendChild(connectBtn);

      notice.appendChild(noticeLeft);
      notice.appendChild(noticeActions);
      stack.appendChild(notice);
    }

    // 4. 3-Column KPI Stat Cards (Streak, Weekly Goal, Next Exam)
    var kpiGrid = el('div', 'kpi-grid-3');

    var streakCard = el('article', 'kpi-card kpi-card--orange');
    var sHead = el('div', 'kpi-card-head');
    sHead.appendChild(el('span', 'kpi-label', 'Streak'));
    var sIcon = el('span', 'kpi-icon-circle kpi-icon-circle--orange');
    sIcon.appendChild(svgIcon(ICONS.flame, 17));
    sHead.appendChild(sIcon);
    streakCard.appendChild(sHead);
    streakCard.appendChild(el('p', 'kpi-value', stats.streakDays > 0 ? stats.streakDays + (stats.streakDays === 1 ? ' day' : ' days') : 'Start today'));
    streakCard.appendChild(el('p', 'kpi-sub', stats.streakDays > 0 ? 'Keep your study habit going.' : 'Complete a short test today to start.'));
    kpiGrid.appendChild(streakCard);

    var goalCard = el('article', 'kpi-card kpi-card--green');
    var gHead = el('div', 'kpi-card-head');
    gHead.appendChild(el('span', 'kpi-label', 'Weekly Goal'));
    var gIcon = el('span', 'kpi-icon-circle kpi-icon-circle--green');
    gIcon.appendChild(svgIcon(ICONS.target, 17));
    gHead.appendChild(gIcon);
    goalCard.appendChild(gHead);
    var gValRow = el('div', 'kpi-value-row');
    gValRow.appendChild(el('span', 'kpi-value', String(stats.weeklyCount)));
    gValRow.appendChild(el('span', 'kpi-unit', '/' + stats.weeklyTarget + ' tests'));
    goalCard.appendChild(gValRow);
    var gProgWrap = el('div');
    var gTrack = el('div', 'kpi-progress-track');
    var gFill = el('div', 'kpi-progress-fill');
    gTrack.appendChild(gFill);
    gProgWrap.appendChild(gTrack);
    gProgWrap.appendChild(el('p', 'kpi-sub', stats.weeklyGoalPct + '% of weekly goal'));
    goalCard.appendChild(gProgWrap);
    kpiGrid.appendChild(goalCard);

    var nextCard = el('article', 'kpi-card kpi-card--blue');
    var nHead = el('div', 'kpi-card-head');
    nHead.appendChild(el('span', 'kpi-label', 'Next Exam'));
    var nIcon = el('span', 'kpi-icon-circle kpi-icon-circle--blue');
    nIcon.appendChild(svgIcon(ICONS.calendar, 17));
    nHead.appendChild(nIcon);
    nextCard.appendChild(nHead);
    if (vm.plannedExam) {
      nextCard.appendChild(el('p', 'kpi-value kpi-value--compact', vm.plannedExam.title));
      var planEdit = el('button', 'kpi-link-btn', formatPlannedCountdown(vm.plannedExam.date) + ' · Edit date →');
      planEdit.type = 'button';
      planEdit.addEventListener('click', function () { handlers.onOpenPlanExam(planEdit); });
      nextCard.appendChild(planEdit);
    } else {
      nextCard.appendChild(el('p', 'kpi-value kpi-value--compact', 'None planned'));
      var planAdd = el('button', 'kpi-link-btn', 'Plan an exam →');
      planAdd.type = 'button';
      planAdd.addEventListener('click', function () { handlers.onOpenPlanExam(planAdd); });
      nextCard.appendChild(planAdd);
    }
    kpiGrid.appendChild(nextCard);
    stack.appendChild(kpiGrid);

    // 5. Today's Focus Banner (Purple gradient card)
    var focus = el('section', 'focus-banner');
    var fLeft = el('div', 'hero-notice-left');
    var fTile = el('span', 'badge-tile badge-tile--purple');
    fTile.appendChild(svgIcon(ICONS.sparkle, 20));
    fLeft.appendChild(fTile);
    var fCopy = el('div');
    fCopy.appendChild(el('p', 'eyebrow-label eyebrow-label--purple', "Today's Focus"));
    var hasWeakFocus = stats.latestWeakTopics.length > 0 && vm.history.length > 0 && vm.history[0].notes;
    if (hasWeakFocus) {
      fCopy.appendChild(el('p', 'banner-sub', 'Recommended review: strengthen ' + stats.latestWeakTopics.slice(0, 3).join(', ') + ' from your latest test.'));
    } else {
      fCopy.appendChild(el('p', 'banner-sub', 'A quick 5-question practice test from your notes is enough to build momentum today.'));
    }
    fLeft.appendChild(fCopy);
    focus.appendChild(fLeft);

    var focusBtn = el('button', 'btn-primary', hasWeakFocus ? 'Practice Weak Topics' : 'Create Test');
    focusBtn.type = 'button';
    focusBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
    focusBtn.addEventListener('click', function () {
      if (hasWeakFocus) handlers.onReDrillFromHistory(vm.history[0].id);
      else handlers.onNavigate('create');
    });
    focus.appendChild(focusBtn);
    stack.appendChild(focus);

    // 6. 3-Column Quick Actions Row
    var quickGrid = el('div', 'quick-grid-3');

    var qCreate = el('button', 'quick-card quick-card--primary');
    qCreate.type = 'button';
    var qCreateTile = el('span', 'badge-tile badge-tile--dark');
    qCreateTile.appendChild(svgIcon(ICONS.plus, 18));
    qCreate.appendChild(qCreateTile);
    var qCreateText = el('span');
    qCreateText.appendChild(el('span', 'quick-card-title', 'Create New Test'));
    qCreateText.appendChild(el('span', 'quick-card-sub', 'AI-generated practice test'));
    qCreate.appendChild(qCreateText);
    qCreate.addEventListener('click', function () { handlers.onNavigate('create'); });
    quickGrid.appendChild(qCreate);

    var qPlan = el('button', 'quick-card');
    qPlan.type = 'button';
    var qPlanTile = el('span', 'badge-tile badge-tile--blue');
    qPlanTile.appendChild(svgIcon(ICONS.calendar, 18));
    qPlan.appendChild(qPlanTile);
    var qPlanText = el('span');
    qPlanText.appendChild(el('span', 'quick-card-title', 'Add Exam Date'));
    qPlanText.appendChild(el('span', 'quick-card-sub', 'Track an upcoming real test'));
    qPlan.appendChild(qPlanText);
    qPlan.addEventListener('click', function () { handlers.onOpenPlanExam(qPlan); });
    quickGrid.appendChild(qPlan);

    var qHist = el('button', 'quick-card');
    qHist.type = 'button';
    var qHistTile = el('span', 'badge-tile badge-tile--green');
    qHistTile.appendChild(svgIcon(ICONS.clock, 18));
    qHist.appendChild(qHistTile);
    var qHistText = el('span');
    qHistText.appendChild(el('span', 'quick-card-title', 'View History'));
    qHistText.appendChild(el('span', 'quick-card-sub', 'Your past practice tests'));
    qHist.appendChild(qHistText);
    qHist.addEventListener('click', function () { handlers.onNavigate('history'); });
    quickGrid.appendChild(qHist);

    stack.appendChild(quickGrid);

    // 7. Recent Activity Section
    var actHead = el('div', 'section-header-row');
    var actTitle = el('h2', 'section-heading-group');
    actTitle.appendChild(svgIcon(ICONS.trend, 18));
    actTitle.appendChild(el('span', '', 'Recent Activity'));
    actHead.appendChild(actTitle);

    if (vm.history.length > 0) {
      var viewAllBtn = el('button', 'btn-ghost', 'View all →');
      viewAllBtn.type = 'button';
      viewAllBtn.addEventListener('click', function () { handlers.onNavigate('history'); });
      actHead.appendChild(viewAllBtn);
    }
    stack.appendChild(actHead);

    var actList = el('div', 'activity-list');
    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', 'No completed tests yet'));
      empty.appendChild(el('p', 'banner-sub', 'Create your first practice test from class notes to track scores, streaks, and weak topics.'));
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
      defOpt.textContent = 'Select school level first';
      selectEl.appendChild(defOpt);
      return;
    }
    selectEl.disabled = false;
    var anyOpt = document.createElement('option');
    anyOpt.value = '';
    anyOpt.textContent = 'Choose grade / year (optional)';
    selectEl.appendChild(anyOpt);
    grades.forEach(function (g) {
      var o = document.createElement('option');
      o.value = g;
      o.textContent = g;
      if (g === selectedGrade) o.selected = true;
      selectEl.appendChild(o);
    });
  }

  function renderCreateView(state, handlers) {
    setDocumentTitle('Create Test');
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();

    // 1. Page Header Lockup (matches Reference Image 3: purple sparkle badge + CORE FEATURE + Create Test)
    var header = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--purple');
    tile.appendChild(svgIcon(ICONS.sparkle, 20));
    header.appendChild(tile);

    var hText = el('div');
    hText.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', 'Core feature'));
    hText.appendChild(el('h1', 'view-heading', 'Create Test'));
    hText.appendChild(el('p', 'view-subline', 'Paste your study material and AI will generate a realistic practice test tailored for you.'));
    header.appendChild(hText);
    frag.appendChild(header);

    // 2. Centered Form Wrapper (matches Reference Image 3)
    var centerWrap = el('div', 'create-center-wrap');

    // Resume Banner if active test exists
    if (state.savedSession && state.savedSession.view === 'study') {
      var resume = el('div', 'resume-banner');
      var rText = el('div', 'resume-banner-text');
      rText.appendChild(el('strong', '', 'Unfinished test saved: '));
      rText.appendChild(document.createTextNode(state.savedSession.exam.examTitle + ' (' + Object.keys(state.savedSession.answers || {}).length + '/' + state.savedSession.exam.questions.length + ' answered)'));
      resume.appendChild(rText);

      var rActions = el('div', 'resume-banner-actions');
      var rBtn = el('button', 'btn-primary btn-compact', 'Resume Test');
      rBtn.type = 'button';
      rBtn.addEventListener('click', handlers.onResumeSession);
      rActions.appendChild(rBtn);
      var dBtn = el('button', 'btn-ghost', 'Discard');
      dBtn.type = 'button';
      dBtn.addEventListener('click', handlers.onDiscardSession);
      rActions.appendChild(dBtn);
      resume.appendChild(rActions);
      centerWrap.appendChild(resume);
    }

    // Compact warm status bar if AI not connected (matches Reference Image 3 warm strip above card)
    if (!state.aiConnected) {
      var alertStrip = el('div', 'create-alert-strip');
      var aLeft = el('div', 'create-alert-left');
      var aIcon = el('span', 'create-alert-icon');
      aIcon.appendChild(svgIcon(ICONS.alertCircle, 17));
      aLeft.appendChild(aIcon);
      aLeft.appendChild(el('span', '', 'Connect your secret study key to create practice tests'));
      alertStrip.appendChild(aLeft);

      var connBtn = el('button', 'btn-primary btn-compact', 'Connect AI');
      connBtn.type = 'button';
      connBtn.addEventListener('click', function () { handlers.onOpenConnectAI(connBtn); });
      alertStrip.appendChild(connBtn);
      centerWrap.appendChild(alertStrip);
    }

    // Main Elevated Form Card
    var card = el('section', 'create-form-card');
    var cardHead = el('h2', 'create-card-heading');
    var cardHeadIcon = el('span', 'create-card-heading-icon');
    cardHeadIcon.appendChild(svgIcon(ICONS.doc, 20));
    cardHead.appendChild(cardHeadIcon);
    cardHead.appendChild(el('span', '', 'Add your study material'));
    card.appendChild(cardHead);

    // Subject Input
    var subjGroup = el('div', 'field-group');
    var subjLabel = el('label', 'field-label', 'Subject');
    subjLabel.setAttribute('for', 'create-subject-input');
    subjGroup.appendChild(subjLabel);
    var subjInput = document.createElement('input');
    subjInput.id = 'create-subject-input';
    subjInput.type = 'text';
    subjInput.className = 'create-input';
    subjInput.maxLength = 80;
    subjInput.placeholder = 'e.g. Biology';
    subjInput.value = state.config.subject || '';
    subjInput.addEventListener('input', function () {
      handlers.onConfigChange({ subject: subjInput.value });
    });
    subjGroup.appendChild(subjInput);
    card.appendChild(subjGroup);

    // 2-Column Row 1: School Level + Grade / Year
    var row1 = el('div', 'form-grid-2');

    var levelGroup = el('div', 'field-group');
    var levelLabel = el('label', 'field-label', 'School level');
    levelLabel.setAttribute('for', 'create-level-select');
    levelGroup.appendChild(levelLabel);
    var levelSelect = document.createElement('select');
    levelSelect.id = 'create-level-select';
    levelSelect.className = 'create-select';
    [
      { value: '', label: 'Choose school level' },
      { value: 'Middle school', label: 'Middle school' },
      { value: 'High school', label: 'High school' },
      { value: 'University / College', label: 'University / College' }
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
    var gradeLabel = el('label', 'field-label', 'Grade / Year');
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

    // 2-Column Row 2: Timer in minutes (optional) + Number of questions
    var row2 = el('div', 'form-grid-2');

    var timerGroup = el('div', 'field-group');
    var timerLabel = el('label', 'field-label', 'Timer in minutes (optional)');
    timerLabel.setAttribute('for', 'create-timer-input');
    timerGroup.appendChild(timerLabel);
    var timerInput = document.createElement('input');
    timerInput.id = 'create-timer-input';
    timerInput.type = 'number';
    timerInput.min = '1';
    timerInput.max = '240';
    timerInput.className = 'create-input';
    timerInput.placeholder = 'e.g. 60';
    timerInput.value = state.config.timerMinutes ? String(state.config.timerMinutes) : '';
    timerInput.addEventListener('input', function () {
      var val = parseInt(timerInput.value, 10);
      handlers.onConfigChange({ timerMinutes: Number.isFinite(val) && val > 0 ? Math.min(240, val) : null });
    });
    timerGroup.appendChild(timerInput);
    row2.appendChild(timerGroup);

    var countGroup = el('div', 'field-group');
    var countLabel = el('label', 'field-label', 'Number of questions');
    countLabel.setAttribute('for', 'create-count-select');
    countGroup.appendChild(countLabel);
    var countSelect = document.createElement('select');
    countSelect.id = 'create-count-select';
    countSelect.className = 'create-select';
    [5, 8, 10, 12, 15].forEach(function (cnt) {
      var opt = document.createElement('option');
      opt.value = String(cnt);
      opt.textContent = cnt + ' questions';
      if (state.config.questionCount === cnt) opt.selected = true;
      countSelect.appendChild(opt);
    });
    countSelect.addEventListener('change', function () {
      handlers.onConfigChange({ questionCount: Number(countSelect.value) });
    });
    countGroup.appendChild(countSelect);
    row2.appendChild(countGroup);

    card.appendChild(row2);

    // Study Material Upload Row + Textarea (matches Reference Image 3 "+ Add study material")
    var matGroup = el('div', 'field-group');
    matGroup.appendChild(el('span', 'field-label', 'Study material'));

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
    addMatBtn.appendChild(el('span', '', 'Add study material'));
    addMatBtn.addEventListener('click', function () { fileInput.click(); });
    uploadRow.appendChild(addMatBtn);

    var sampleBtn = el('button', 'btn-ghost', 'Try sample notes');
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', handlers.onLoadSample);
    uploadRow.appendChild(sampleBtn);

    if (state.notes && state.notes.trim().length > 0) {
      var clearBtn = el('button', 'btn-ghost', 'Clear');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', handlers.onClearNotes);
      uploadRow.appendChild(clearBtn);
    }
    matGroup.appendChild(uploadRow);

    var ta = document.createElement('textarea');
    ta.id = 'notes-textarea';
    ta.className = 'create-notes-textarea';
    ta.placeholder = 'Or paste your study material here...';
    ta.value = state.notes;
    matGroup.appendChild(ta);

    var metaRow = el('div', 'notes-meta-row');
    var countText = el('span');
    var hintText = el('span', 'length-warning');
    function updateMeta(val) {
      var trimmed = val.trim();
      var words = trimmed ? trimmed.split(/\s+/).length : 0;
      countText.textContent = words + (words === 1 ? ' word' : ' words') + ' · ' + val.length + ' characters';
      if (trimmed.length > 0 && trimmed.length < 80) {
        hintText.textContent = 'Add a bit more detail for stronger questions.';
      } else if (val.length > 14000) {
        hintText.textContent = 'Very long notes may take longer to process.';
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
        announce('Loaded ' + file.name + ' into study material.', false);
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
    metaRow.appendChild(countText);
    metaRow.appendChild(hintText);
    matGroup.appendChild(metaRow);
    card.appendChild(matGroup);

    // Format Pills + Primary Create Action
    var submitRow = el('div', 'create-submit-row');
    var formatPills = el('div', 'create-format-pills');
    [
      { value: 'mixed', label: 'Mixed' },
      { value: 'multiple_choice', label: 'Multiple choice' },
      { value: 'short_answer', label: 'Written answer' }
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

    var createBtn = el('button', 'btn-primary', state.busyMessage ? 'Creating...' : 'Create Practice Test');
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
      var cancelReqBtn = el('button', 'btn-secondary btn-compact', 'Cancel');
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
        var retryBtn = el('button', 'btn-secondary btn-compact', 'Try Again');
        retryBtn.type = 'button';
        retryBtn.addEventListener('click', state.errorBanner.retryAction);
        errActions.appendChild(retryBtn);
      }
      if (state.errorBanner.openSettings) {
        var settingsBtn = el('button', 'btn-secondary btn-compact', 'Check AI Settings');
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

    setDocumentTitle('Question ' + (state.currentIndex + 1) + ' of ' + total);
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();
    var top = el('div', 'study-top-row');
    var titleWrap = el('div', 'study-title-wrap');
    if (state.isReDrill) {
      titleWrap.appendChild(el('span', 'mode-badge', 'Weak-topic re-drill'));
    }
    titleWrap.appendChild(el('h1', 'view-heading', exam.examTitle));
    top.appendChild(titleWrap);

    var topActions = el('div', 'study-top-actions');
    if (typeof state.timerEndsAt === 'number') {
      var rem = state.timerEndsAt - Date.now();
      var timerPill = el('span', 'study-timer-pill' + (rem <= 60000 ? ' study-timer-pill--low' : ''),
        rem > 0 ? formatCountdownMs(rem) + ' left' : 'Time up (00:00)');
      timerPill.id = 'study-timer-pill';
      topActions.appendChild(timerPill);
    }

    var backBtn = el('button', 'btn-secondary btn-compact', 'Save & exit');
    backBtn.type = 'button';
    backBtn.addEventListener('click', handlers.onBackToNotes);
    topActions.appendChild(backBtn);
    top.appendChild(topActions);
    frag.appendChild(top);

    // Progress bar + Question nav strip
    var progBlock = el('div', 'progress-block');
    var progMeta = el('div', 'progress-meta');
    progMeta.appendChild(el('span', '', 'Question ' + (state.currentIndex + 1) + ' of ' + total));
    progMeta.appendChild(el('span', '', answeredCount + ' of ' + total + ' answered'));
    progBlock.appendChild(progMeta);

    var progTrack = el('div', 'progress-track');
    var progFill = el('div', 'progress-fill');
    progFill.style.transform = 'scaleX(' + ((state.currentIndex + 1) / total) + ')';
    progTrack.appendChild(progFill);
    progBlock.appendChild(progTrack);

    var navStrip = el('div', 'question-nav-strip');
    navStrip.setAttribute('role', 'navigation');
    navStrip.setAttribute('aria-label', 'Question navigation');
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
      dot.setAttribute('aria-label', 'Question ' + (idx + 1));
      dot.addEventListener('click', function () { handlers.onSelectQuestion(idx); });
      navStrip.appendChild(dot);
    });
    progBlock.appendChild(navStrip);
    frag.appendChild(progBlock);

    var sheet = el('section', 'workspace-sheet');
    var meta = el('div', 'question-meta-row');
    meta.appendChild(el('span', 'topic-chip', q.topicTag));
    meta.appendChild(el('span', 'type-label', q.type === 'multiple_choice' ? 'Multiple choice' : 'Written answer'));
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

          if (isCorrectOpt) li.appendChild(el('span', 'mc-tag', 'Correct answer'));
          else if (isSelectedOpt) li.appendChild(el('span', 'mc-tag', 'Your choice'));
          reviewList.appendChild(li);
        });
        sheet.appendChild(reviewList);
      }
    } else {
      if (!grade) {
        var sa = el('div', 'sa-block');
        var saLabel = el('label', 'field-label', 'Your written answer');
        saLabel.setAttribute('for', 'sa-input-' + q.id);
        sa.appendChild(saLabel);

        var ta = document.createElement('textarea');
        ta.id = 'sa-input-' + q.id;
        ta.className = 'text-input answer-textarea';
        ta.placeholder = 'Write your answer in your own words based on your notes...';
        ta.value = ans.text || '';
        ta.disabled = Boolean(state.busyMessage);
        ta.addEventListener('input', function () { handlers.onShortAnswerInput(q.id, ta.value); });
        sa.appendChild(ta);
        sheet.appendChild(sa);
      } else {
        var subBox = el('div', 'sa-submitted-box');
        subBox.appendChild(el('strong', '', 'Your answer: '));
        subBox.appendChild(document.createTextNode(grade.studentAnswer ? grade.studentAnswer : '(No answer written)'));
        sheet.appendChild(subBox);
      }
    }

    if (grade) {
      var feedback = el('div', 'feedback-panel feedback-panel--' + grade.verdict);
      var fHead = el('div', 'feedback-head');
      var statusLabel = grade.verdict === 'correct' ? 'Correct'
        : grade.verdict === 'partial' ? 'Partially correct' : 'Needs review';
      fHead.appendChild(el('span', 'feedback-status', statusLabel));
      fHead.appendChild(el('span', 'feedback-points', app.Grader.formatPoints(grade.score) + ' / 1 pt'));
      feedback.appendChild(fHead);

      feedback.appendChild(el('p', 'feedback-copy', grade.feedback || q.explanation));

      if (q.type === 'short_answer') {
        var hasMatched = Array.isArray(grade.matchedPoints) && grade.matchedPoints.length > 0;
        var hasMissing = Array.isArray(grade.missingPoints) && grade.missingPoints.length > 0;
        if (hasMatched || hasMissing) {
          var cols = el('div', 'rubric-columns');
          if (hasMatched) {
            var c1 = el('div');
            c1.appendChild(el('p', 'rubric-heading', 'What you included'));
            var ul1 = el('ul', 'rubric-list');
            grade.matchedPoints.forEach(function (pt) { ul1.appendChild(el('li', '', pt)); });
            c1.appendChild(ul1);
            cols.appendChild(c1);
          }
          if (hasMissing) {
            var c2 = el('div');
            c2.appendChild(el('p', 'rubric-heading', 'Key points to add'));
            var ul2 = el('ul', 'rubric-list');
            grade.missingPoints.forEach(function (pt) { ul2.appendChild(el('li', '', pt)); });
            c2.appendChild(ul2);
            cols.appendChild(c2);
          }
          feedback.appendChild(cols);
        }

        if (grade.verdict !== 'correct' && grade.correctedAnswer) {
          var modelP = el('p', 'feedback-copy');
          modelP.appendChild(el('strong', '', 'Suggested answer: '));
          modelP.appendChild(document.createTextNode(grade.correctedAnswer));
          feedback.appendChild(modelP);
        }
      }

      if (q.sourceExcerpt) {
        var quote = el('p', 'source-quote');
        quote.appendChild(el('strong', '', 'From your notes: '));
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
      var cancelBtn = el('button', 'btn-secondary btn-compact', 'Cancel');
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
        var rBtn = el('button', 'btn-secondary btn-compact', 'Try Again');
        rBtn.type = 'button';
        rBtn.addEventListener('click', state.errorBanner.retryAction);
        errActs.appendChild(rBtn);
      }
      err.appendChild(errActs);
      sheet.appendChild(err);
    }

    var footer = el('div', 'study-footer');
    var nav = el('div', 'study-nav-pair');
    if (state.currentIndex > 0) {
      var prev = el('button', 'btn-secondary', 'Previous');
      prev.type = 'button';
      prev.disabled = Boolean(state.busyMessage);
      prev.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex - 1); });
      nav.appendChild(prev);
    }
    if (!grade) {
      var check = el('button', 'btn-primary', 'Check Answer');
      check.type = 'button';
      check.disabled = Boolean(state.busyMessage);
      check.addEventListener('click', function () { handlers.onCheckAnswer(q.id); });
      nav.appendChild(check);
    }
    if (state.currentIndex < total - 1) {
      var next = el('button', 'btn-secondary', 'Next');
      next.type = 'button';
      next.disabled = Boolean(state.busyMessage);
      next.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex + 1); });
      nav.appendChild(next);
    }
    footer.appendChild(nav);

    var fin = el('button', 'btn-primary', 'Finish & See Results');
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
    setDocumentTitle('Results');
    updateSidebarNav(state.viewingHistoryId ? 'history' : 'create');

    var frag = document.createDocumentFragment();
    var topRow = el('div', 'page-header-row');
    var titleWrap = el('div');
    if (state.isReDrill) {
      titleWrap.appendChild(el('span', 'mode-badge', 'Weak-topic re-drill'));
    }
    titleWrap.appendChild(el('h1', 'view-heading', state.exam.examTitle + ' — Results'));
    topRow.appendChild(titleWrap);

    var backBtn = el('button', 'btn-secondary btn-compact', state.viewingHistoryId ? 'Back to History' : 'Back to Home');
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
    scoreWrap.appendChild(el('p', 'view-subline', app.Grader.formatPoints(summary.totalPoints) + ' / ' + app.Grader.formatPoints(summary.maxPoints) + ' points'));
    heroLeft.appendChild(scoreWrap);
    hero.appendChild(heroLeft);

    var breakdown = el('div', 'score-breakdown');
    if (summary.mcStats.count > 0) {
      breakdown.appendChild(el('span', '', 'Multiple choice: ' + app.Grader.formatPoints(summary.mcStats.earned) + ' / ' + summary.mcStats.count));
    }
    if (summary.saStats.count > 0) {
      breakdown.appendChild(el('span', '', 'Written answers: ' + app.Grader.formatPoints(summary.saStats.earned) + ' / ' + summary.saStats.count));
    }
    hero.appendChild(breakdown);
    sheet.appendChild(hero);

    sheet.appendChild(el('h2', 'section-title', 'Topic breakdown'));
    var topicList = el('ul', 'topic-list');
    var barFills = [];
    summary.topicMastery.forEach(function (t) {
      var li = el('li', 'topic-row');
      var top = el('div', 'topic-row-top');
      top.appendChild(el('span', 'topic-name', t.topicTag));

      var right = el('span', 'topic-score-group');
      right.appendChild(el('span', '', app.Grader.formatPoints(t.earnedPoints) + '/' + t.questionCount + ' (' + t.percentage + '%)'));
      right.appendChild(el('span', 'status-badge ' + (t.needsPractice ? 'status-badge--weak' : 'status-badge--strong'), t.needsPractice ? 'Needs practice' : 'Strong'));
      top.appendChild(right);
      li.appendChild(top);

      var track = el('div', 'topic-bar-track');
      var fill = el('div', 'topic-bar-fill' + (t.needsPractice ? ' topic-bar-fill--weak' : ''));
      track.appendChild(fill);
      li.appendChild(track);
      barFills.push({ node: fill, ratio: t.percentage / 100 });
      topicList.appendChild(li);
    });
    sheet.appendChild(topicList);

    var actions = el('div', 'results-actions');
    if (summary.weakTopics.length > 0 && state.notes && state.notes.trim()) {
      var reDrillBtn = el('button', 'btn-primary', 'Practice Weak Topics (' + summary.weakTopics.length + ')');
      reDrillBtn.type = 'button';
      reDrillBtn.addEventListener('click', function () {
        handlers.onStartReDrill(summary.weakTopics.map(function (w) { return w.topicTag; }));
      });
      actions.appendChild(reDrillBtn);
    }

    var newBtn = el('button', summary.weakTopics.length > 0 ? 'btn-secondary' : 'btn-primary', 'Create New Test');
    newBtn.type = 'button';
    newBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
    actions.appendChild(newBtn);

    var histBtn = el('button', 'btn-secondary', 'View History');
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
    details.appendChild(el('summary', 'review-summary-toggle', 'Review all ' + state.exam.questions.length + ' questions'));
    var items = el('div', 'review-items');
    state.exam.questions.forEach(function (q, idx) {
      var g = state.grades[q.id];
      var card = el('div', 'review-card');
      var head = el('div', 'review-card-head');
      head.appendChild(el('strong', '', 'Q' + (idx + 1) + ' · ' + q.topicTag));
      var verdictText = g
        ? (g.verdict === 'correct' ? 'Correct' : g.verdict === 'partial' ? 'Partial (' + app.Grader.formatPoints(g.score) + '/1)' : 'Incorrect')
        : 'Not answered';
      head.appendChild(el('span', '', verdictText));
      card.appendChild(head);
      card.appendChild(el('p', 'activity-title', q.prompt));

      if (q.type === 'multiple_choice') {
        var selText = g && typeof g.selectedIndex === 'number' && q.options[g.selectedIndex]
          ? LETTERS[g.selectedIndex] + '. ' + q.options[g.selectedIndex]
          : 'None selected';
        var ansLine = el('p', 'feedback-copy');
        ansLine.appendChild(el('strong', '', 'Your choice: '));
        ansLine.appendChild(document.createTextNode(selText + ' · '));
        ansLine.appendChild(el('strong', '', 'Correct: '));
        ansLine.appendChild(document.createTextNode(LETTERS[q.correctIndex] + '. ' + q.options[q.correctIndex]));
        card.appendChild(ansLine);
      } else {
        var saLine = el('p', 'feedback-copy');
        saLine.appendChild(el('strong', '', 'Your answer: '));
        saLine.appendChild(document.createTextNode((g && g.studentAnswer) ? g.studentAnswer : '(No answer written)'));
        card.appendChild(saLine);
      }

      card.appendChild(el('p', 'feedback-copy', (g && g.feedback) || q.explanation));
      if (q.sourceExcerpt) {
        var qCite = el('p', 'source-quote');
        qCite.appendChild(el('strong', '', 'From your notes: '));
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
    setDocumentTitle('History');
    updateSidebarNav('history');

    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    var head = el('div', 'page-header-row');
    var lockup = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--green');
    tile.appendChild(svgIcon(ICONS.clock, 20));
    lockup.appendChild(tile);
    var titleCol = el('div');
    titleCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', 'Archive'));
    titleCol.appendChild(el('h1', 'view-heading', 'Test History'));
    titleCol.appendChild(el('p', 'view-subline', 'Review completed tests stored on this device or drill weak topics again.'));
    lockup.appendChild(titleCol);
    head.appendChild(lockup);

    if (vm.history.length > 0) {
      var clearAll = el('button', 'btn-danger-ghost btn-compact', 'Clear History');
      clearAll.type = 'button';
      clearAll.addEventListener('click', handlers.onClearHistory);
      head.appendChild(clearAll);
    }
    stack.appendChild(head);

    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', 'Your history is empty'));
      empty.appendChild(el('p', 'banner-sub', 'Once you finish a practice test, your score, feedback, and topic breakdown appear here.'));
      var cta = el('button', 'btn-primary', 'Create Practice Test');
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
          var drillBtn = el('button', 'btn-secondary btn-compact', 'Practice Weak Topics');
          drillBtn.type = 'button';
          drillBtn.addEventListener('click', function () { handlers.onReDrillFromHistory(entry.id); });
          actions.appendChild(drillBtn);
        }
        var revBtn = el('button', 'btn-primary btn-compact', 'Review');
        revBtn.type = 'button';
        revBtn.addEventListener('click', function () { handlers.onOpenHistoryEntry(entry.id); });
        actions.appendChild(revBtn);

        var delBtn = el('button', 'btn-ghost', 'Remove');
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
    setDocumentTitle('Statistics');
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
    titleCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', 'Overview'));
    titleCol.appendChild(el('h1', 'view-heading', 'Your Progress'));
    titleCol.appendChild(el('p', 'view-subline', 'Follow your growth over time — tests, averages, and study habits.'));
    lockup.appendChild(titleCol);
    head.appendChild(lockup);
    stack.appendChild(head);

    var grid = el('div', 'kpi-grid-4');

    var c1 = el('article', 'kpi-card kpi-card--green');
    var h1 = el('div', 'kpi-card-head');
    h1.appendChild(el('span', 'kpi-label', 'Total Tests'));
    var i1 = el('span', 'kpi-icon-circle kpi-icon-circle--green');
    i1.appendChild(svgIcon(ICONS.book, 17));
    h1.appendChild(i1);
    c1.appendChild(h1);
    c1.appendChild(el('p', 'kpi-value', String(stats.totalTests)));
    c1.appendChild(el('p', 'kpi-sub', stats.totalTests === 1 ? 'Completed test' : 'Completed tests'));
    grid.appendChild(c1);

    var c2 = el('article', 'kpi-card kpi-card--purple');
    var h2 = el('div', 'kpi-card-head');
    h2.appendChild(el('span', 'kpi-label', 'Average Score'));
    var i2 = el('span', 'kpi-icon-circle kpi-icon-circle--purple');
    i2.appendChild(svgIcon(ICONS.ribbon, 17));
    h2.appendChild(i2);
    c2.appendChild(h2);
    c2.appendChild(el('p', 'kpi-value', stats.totalTests > 0 ? stats.averageScore + '%' : '—'));
    var avgNote = stats.totalTests === 0 ? 'No tests yet'
      : stats.averageScore >= 85 ? 'Strong mastery'
      : stats.averageScore >= 65 ? 'Good progress' : 'Room to improve';
    c2.appendChild(el('p', 'kpi-sub', avgNote));
    grid.appendChild(c2);

    var c3 = el('article', 'kpi-card kpi-card--orange');
    var h3 = el('div', 'kpi-card-head');
    h3.appendChild(el('span', 'kpi-label', 'Streak'));
    var i3 = el('span', 'kpi-icon-circle kpi-icon-circle--orange');
    i3.appendChild(svgIcon(ICONS.flame, 17));
    h3.appendChild(i3);
    c3.appendChild(h3);
    var sRow = el('div', 'kpi-value-row');
    sRow.appendChild(el('span', 'kpi-value', String(stats.streakDays)));
    sRow.appendChild(el('span', 'kpi-unit', 'd'));
    c3.appendChild(sRow);
    c3.appendChild(el('p', 'kpi-sub', stats.streakDays > 0 ? 'Consecutive days' : 'Start today'));
    grid.appendChild(c3);

    var c4 = el('article', 'kpi-card kpi-card--blue');
    var h4 = el('div', 'kpi-card-head');
    h4.appendChild(el('span', 'kpi-label', 'Weekly Goal'));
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
    subjText.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', 'Most Practiced Topic'));
    subjText.appendChild(el('p', 'banner-title', stats.topSubject || 'Complete a practice test to unlock'));
    subjCard.appendChild(subjText);
    stack.appendChild(subjCard);

    var actHead = el('div', 'section-header-row');
    var actTitle = el('h2', 'section-heading-group');
    actTitle.appendChild(svgIcon(ICONS.book, 18));
    actTitle.appendChild(el('span', '', 'Recent Activity'));
    actHead.appendChild(actTitle);
    stack.appendChild(actHead);

    var actList = el('div', 'activity-list');
    if (vm.history.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', 'No practice activity recorded yet'));
      empty.appendChild(el('p', 'banner-sub', 'Your completed practice tests and subject breakdown will appear here.'));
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
