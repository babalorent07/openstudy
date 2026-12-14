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
  var lastFocusedBeforeNotesModal = null;
  var lastRenderedViewKey = '';
  var expandedProviderConfigs = {};
  var aiTier2Expanded = false;
  var aiModalErrorState = { provider: null, message: '' };
  var resultsFilter = 'all';

  function t(key, vars) {
    return app.I18n.t(key, vars);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function formattedEl(tag, className, text) {
    var node = el(tag, className);
    if (app.Ingest && typeof app.Ingest.renderFormattedText === 'function') {
      app.Ingest.renderFormattedText(node, text);
    } else {
      node.textContent = text !== undefined && text !== null ? String(text) : '';
    }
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
    arrowLeft: [{ d: 'M19 12H5M10.5 6.5L5 12L10.5 17.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }],
    bookmark: [{ d: 'M6.5 4.5H17.5V20L12 16.2L6.5 20V4.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }],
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
    ],
    chevronDown: [
      { d: 'M6 9L12 15L18 9', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    chevronRight: [
      { d: 'M9 6L15 12L9 18', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    providerOpenrouter: [
      { d: 'M4 12H9L12 6L15 18L18 12H21', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    providerGemini: [
      { d: 'M12 3C12.8 8.2 15.8 11.2 21 12C15.8 12.8 12.8 15.8 12 21C11.2 15.8 8.2 12.8 3 12C8.2 11.2 11.2 8.2 12 3Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }
    ],
    providerAnthropic: [
      { d: 'M6 19L11 5H13L18 19M8.5 14H15.5', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    providerOpenai: [
      { tag: 'circle', cx: '12', cy: '12', r: '7.5', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'circle', cx: '12', cy: '12', r: '3', stroke: 'currentColor', 'stroke-width': '1.8' }
    ],
    providerDeepseek: [
      { d: 'M4 13C6.5 9 11 7 16 8.5C18.5 9.2 20 11 20.5 13C18.5 15.8 14.5 17 10.5 16.5C7.5 16 5.5 14.8 4 13Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { tag: 'circle', cx: '14.5', cy: '11.5', r: '1.1', fill: 'currentColor' }
    ],
    providerGroq: [
      { d: 'M13 3L5 14H12L11 21L19 10H12L13 3Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }
    ],
    providerCompatible: [
      { tag: 'rect', x: '4', y: '5', width: '16', height: '6', rx: '1.8', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'rect', x: '4', y: '13', width: '16', height: '6', rx: '1.8', stroke: 'currentColor', 'stroke-width': '1.8' },
      { tag: 'circle', cx: '8', cy: '8', r: '1', fill: 'currentColor' },
      { tag: 'circle', cx: '8', cy: '16', r: '1', fill: 'currentColor' }
    ],
    volume: [
      { d: 'M11 5L6 9H3V15H6L11 19V5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { d: 'M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5M18.5 6C21 8.8 21 15.2 18.5 18', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }
    ],
    layers: [
      { d: 'M12 3L3 8L12 13L21 8L12 3Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { d: 'M3 12.5L12 17.5L21 12.5M3 16.5L12 21.5L21 16.5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ],
    printer: [
      { d: 'M7 8V4H17V8M7 17H5A2 2 0 0 1 3 15V10A2 2 0 0 1 5 8H19A2 2 0 0 1 21 10V15A2 2 0 0 1 19 17H17', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { tag: 'rect', x: '7', y: '14', width: '10', height: '6', rx: '1', stroke: 'currentColor', 'stroke-width': '1.8' }
    ],
    camera: [
      { d: 'M4 8.5A2 2 0 0 1 6 6.5H8.5L10 4.5H14L15.5 6.5H18A2 2 0 0 1 20 8.5V17.5A2 2 0 0 1 18 19.5H6A2 2 0 0 1 4 17.5V8.5Z', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' },
      { tag: 'circle', cx: '12', cy: '13', r: '3.2', stroke: 'currentColor', 'stroke-width': '1.8' }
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
    var normalized = (activeKey === 'history' || activeKey === 'stats') ? 'progress' : activeKey;
    if (!Array.isArray(els.navItems)) return;
    els.navItems.forEach(function (btn) {
      var key = btn.getAttribute('data-nav');
      if (key === normalized) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }

  function setFocusMode(isFocus) {
    var flag = Boolean(isFocus);
    if (els.appShell) {
      els.appShell.setAttribute('data-focus-mode', flag ? 'true' : 'false');
    }
    if (flag) {
      setMobileDrawerOpen(false);
    }
  }

  function syncSidebarTooltips(collapsed) {
    var isCollapsed = typeof collapsed === 'boolean'
      ? collapsed
      : Boolean(els.appShell && els.appShell.getAttribute('data-sidebar-collapsed') === 'true');
    var items = [
      els.sidebarCollapseBtn,
      els.aiStatusBtn,
      els.sidebarThemeCycleBtn,
      els.sidebarProfileBtn
    ].concat(els.navItems || []);

    items.forEach(function (node) {
      if (!node || typeof node.getAttribute !== 'function') return;
      if (isCollapsed) {
        var titleText = node.getAttribute('title');
        var backupText = node.getAttribute('data-title-backup');
        var tip = titleText || backupText || node.getAttribute('aria-label') || '';
        if (titleText) node.setAttribute('data-title-backup', titleText);
        if (tip) node.setAttribute('data-tooltip', tip);
        node.removeAttribute('title');
      } else {
        var restored = node.getAttribute('data-title-backup');
        if (restored) {
          node.setAttribute('title', restored);
          node.removeAttribute('data-title-backup');
        }
        node.removeAttribute('data-tooltip');
      }
    });
  }

  function setSidebarCollapsed(collapsed) {
    els.appShell.setAttribute('data-sidebar-collapsed', collapsed ? 'true' : 'false');
    els.sidebarCollapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    syncSidebarTooltips(Boolean(collapsed));
  }

  function setMobileDrawerOpen(open) {
    if (els.appShell) els.appShell.setAttribute('data-mobile-open', open ? 'true' : 'false');
    if (els.mobileMenuBtn) els.mobileMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (els.sidebarBackdrop) els.sidebarBackdrop.hidden = !open;
  }

  function updateAIStatus(config) {
    var connected = app.Storage && typeof app.Storage.isAIConnected === 'function'
      ? app.Storage.isAIConnected(config)
      : Boolean(config && config.apiKey);
    els.aiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.aiStatusText.textContent = connected ? t('ai.ready') : t('ai.notConnected');
    els.mobileAiStatusBtn.setAttribute('data-connected', connected ? 'true' : 'false');
    els.mobileAiStatusText.textContent = connected ? t('ai.ready') : t('ai.mobileOff');

    if (els.sidebarProviderLabel) {
      if (connected) {
        els.sidebarProviderLabel.textContent = getProviderDisplayName(config.provider);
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

    if (els.viewRoot && typeof els.viewRoot.querySelectorAll === 'function') {
      var focusThemeBtns = els.viewRoot.querySelectorAll('.focus-theme-btn');
      for (var fi = 0; fi < focusThemeBtns.length; fi++) {
        focusThemeBtns[fi].replaceChildren(svgIcon(ICONS[iconKey], 16));
        focusThemeBtns[fi].setAttribute('aria-label', ariaText);
        focusThemeBtns[fi].setAttribute('title', ariaText);
      }
    }

    syncSidebarTooltips();

    return resolved;
  }

  var PROVIDER_META = {
    openrouter: { nameKey: 'modal.ai.serviceOpenrouter', icon: 'providerOpenrouter', dashKey: 'modal.ai.dashOpenrouter' },
    gemini: { nameKey: 'modal.ai.serviceGemini', icon: 'providerGemini', dashKey: 'modal.ai.dashGemini' },
    anthropic: { nameKey: 'modal.ai.serviceAnthropic', icon: 'providerAnthropic', dashKey: 'modal.ai.dashAnthropic' },
    openai: { nameKey: 'modal.ai.serviceOpenai', icon: 'providerOpenai', dashKey: 'modal.ai.dashOpenai' },
    deepseek: { nameKey: 'modal.ai.serviceDeepseek', icon: 'providerDeepseek', dashKey: 'modal.ai.dashDeepseek' },
    groq: { nameKey: 'modal.ai.serviceGroq', icon: 'providerGroq', dashKey: 'modal.ai.dashGroq' },
    compatible: { nameKey: 'modal.ai.serviceCompat', icon: 'providerCompatible', dashKey: '' }
  };

  function getProviderDisplayName(provider) {
    var meta = PROVIDER_META[provider];
    if (meta && meta.nameKey) return t(meta.nameKey);
    var defaults = app.Storage && app.Storage.PROVIDER_DEFAULTS && app.Storage.PROVIDER_DEFAULTS[provider];
    return defaults ? defaults.label : t('ai.connectedLocally');
  }

  function isElementFocusable(node) {
    if (!node || !node.isConnected || typeof node.focus !== 'function') return false;
    var rects = typeof node.getClientRects === 'function' ? node.getClientRects() : null;
    return Boolean(rects && rects.length > 0);
  }

  function restoreModalFocus(savedEl, preferredFallbacks) {
    if (isElementFocusable(savedEl)) {
      savedEl.focus();
      return;
    }
    var list = Array.isArray(preferredFallbacks) ? preferredFallbacks : [];
    list = list.concat([els.aiStatusBtn, els.mobileAiStatusBtn, els.sidebarProfileBtn, els.mainPanel]);
    for (var i = 0; i < list.length; i++) {
      if (isElementFocusable(list[i])) {
        list[i].focus();
        return;
      }
    }
  }

  function createKeyVisibilityToggle(inputEl) {
    var btn = el('button', 'btn-secondary btn-compact', t('modal.ai.show'));
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', function () {
      var isHidden = inputEl.type === 'password';
      inputEl.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? t('modal.ai.hide') : t('modal.ai.show');
      btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    });
    return btn;
  }

  function buildProviderCard(provider, aiState, supported) {
    var defaults = app.Storage.PROVIDER_DEFAULTS[provider] || app.Storage.PROVIDER_DEFAULTS.compatible;
    var entry = (aiState && aiState.providers && aiState.providers[provider]) || { apiKey: '', model: '', baseUrl: '' };
    var isConfigured = app.Storage.isProviderConfigured(provider, entry);
    var isActive = Boolean(aiState && aiState.activeProvider === provider && isConfigured);
    var meta = PROVIDER_META[provider] || PROVIDER_META.compatible;
    var displayName = getProviderDisplayName(provider);
    var isConfigOpen = Boolean(expandedProviderConfigs[provider]);

    var card = el('section', 'ai-provider-card' + (provider === 'openrouter' ? ' ai-spotlight-card' : ''));
    card.setAttribute('data-provider', provider);
    card.setAttribute('data-active', isActive ? 'true' : 'false');
    card.setAttribute('data-configured', isConfigured ? 'true' : 'false');

    // Card Header
    var head = el('div', 'ai-provider-head');
    var titleGroup = el('div', 'ai-provider-title-group');
    var iconWrap = el('span', 'ai-provider-icon');
    iconWrap.appendChild(svgIcon(ICONS[meta.icon] || ICONS.providerCompatible, 16));
    titleGroup.appendChild(iconWrap);
    titleGroup.appendChild(el('span', 'ai-provider-name', displayName));

    if (isActive) {
      titleGroup.appendChild(el('span', 'ai-provider-badge ai-provider-badge--active', t('modal.ai.badgeActive')));
    } else if (provider === 'gemini') {
      titleGroup.appendChild(el('span', 'ai-provider-badge', t('modal.ai.badgeRecommended')));
    } else if (provider === 'openrouter') {
      titleGroup.appendChild(el('span', 'ai-provider-badge', t('modal.ai.badgeOneClick')));
    }
    head.appendChild(titleGroup);

    var headActions = el('div', 'ai-provider-head-actions');
    if (isConfigured && !isActive) {
      var useBtn = el('button', 'btn-secondary btn-compact', t('modal.ai.useThis'));
      useBtn.type = 'button';
      useBtn.addEventListener('click', function () {
        aiModalErrorState = { provider: null, message: '' };
        if (modalHandlers && modalHandlers.onSelectAIProvider) {
          modalHandlers.onSelectAIProvider(provider);
        }
      });
      headActions.appendChild(useBtn);
    }

    var configBtn = el('button', 'btn-ghost btn-compact ai-configure-btn');
    configBtn.type = 'button';
    configBtn.setAttribute('aria-expanded', isConfigOpen ? 'true' : 'false');
    configBtn.appendChild(el('span', '', t('modal.ai.configureBtn')));
    configBtn.appendChild(svgIcon(isConfigOpen ? ICONS.chevronDown : ICONS.chevronRight, 14));
    configBtn.addEventListener('click', function () {
      expandedProviderConfigs[provider] = !expandedProviderConfigs[provider];
      aiModalErrorState = { provider: null, message: '' };
      renderAIModalContent({ focusProvider: expandedProviderConfigs[provider] ? provider : null, focusPart: 'config' });
    });
    headActions.appendChild(configBtn);
    head.appendChild(headActions);
    card.appendChild(head);

    // Inline error node (populated when this provider fails validation)
    var errEl = el('p', 'form-error');
    errEl.setAttribute('role', 'alert');
    var hasProviderError = aiModalErrorState.provider === provider && Boolean(aiModalErrorState.message);
    errEl.textContent = hasProviderError ? aiModalErrorState.message : '';
    errEl.hidden = !hasProviderError;

    function showCardError(msg, focusEl) {
      aiModalErrorState = { provider: provider, message: msg };
      errEl.textContent = msg;
      errEl.hidden = false;
      if (focusEl) {
        app.Motion.animateErrorShake(focusEl);
        focusEl.focus();
      }
    }

    function clearCardError() {
      if (aiModalErrorState.provider === provider) {
        aiModalErrorState = { provider: null, message: '' };
      }
      if (!errEl.hidden) errEl.hidden = true;
    }

    // Track drawer input refs so key-form submission preserves unsaved drawer edits too
    var drawerModelInput = null;
    var drawerBaseUrlInput = null;
    var drawerKeyInput = null;

    // Card Body
    var body = el('div', 'ai-provider-body');

    if (isConfigured) {
      var confBar = el('div', 'ai-provider-configured-bar');
      var confLeft = el('div', 'ai-provider-configured-left');
      confLeft.appendChild(svgIcon(ICONS.check, 15));
      var confText = provider === 'compatible' && !entry.apiKey
        ? t('modal.ai.customConfigured')
        : t('modal.ai.keyConfigured');
      confLeft.appendChild(el('span', '', confText));
      var activeModel = entry.model || defaults.defaultModel;
      if (activeModel) {
        confLeft.appendChild(el('span', 'ai-provider-model-pill', activeModel));
      }
      confBar.appendChild(confLeft);

      var resetBtn = el('button', 'btn-ghost btn-compact ai-reset-btn',
        provider === 'compatible' ? t('modal.ai.resetCustom') : t('modal.ai.resetKey'));
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', function () {
        aiModalErrorState = { provider: null, message: '' };
        if (modalHandlers && modalHandlers.onRemoveAIProvider) {
          modalHandlers.onRemoveAIProvider(provider);
        }
      });
      confBar.appendChild(resetBtn);
      body.appendChild(confBar);
    } else if (provider === 'compatible') {
      var compatRow = el('div', 'ai-provider-compat-row');
      compatRow.appendChild(el('p', 'ai-provider-hint', t('modal.ai.compatSummary')));
      body.appendChild(compatRow);
    } else {
      if (provider === 'openrouter') {
        var oneClickBox = el('div', 'ai-provider-oneclick');
        var oneClickCopy = el('div');
        oneClickCopy.appendChild(el('p', 'ai-oneclick-desc', t('modal.ai.oneClickDesc')));
        oneClickCopy.appendChild(el('p', 'field-hint', t('modal.ai.spotlightSub')));
        oneClickBox.appendChild(oneClickCopy);
        var orBtn = el('button', 'btn-primary ai-openrouter-btn', t('modal.ai.openRouterBtn'));
        orBtn.type = 'button';
        orBtn.disabled = !supported;
        orBtn.addEventListener('click', function () {
          clearCardError();
          if (els.aiGlobalError) els.aiGlobalError.hidden = true;
          orBtn.disabled = true;
          orBtn.textContent = t('modal.ai.connectingBtn');
          if (modalHandlers && modalHandlers.onStartOpenRouterSignIn) {
            Promise.resolve(modalHandlers.onStartOpenRouterSignIn()).catch(function (err) {
              orBtn.disabled = !supported;
              orBtn.textContent = t('modal.ai.openRouterBtn');
              showCardError((err && err.userMessage) || t('modal.ai.errOpenRouterFailed'), orBtn);
            });
          }
        });
        oneClickBox.appendChild(orBtn);
        body.appendChild(oneClickBox);

        if (!supported) {
          body.appendChild(el('p', 'ai-file-notice', t('modal.ai.fileNotice')));
        }
      } else if (defaults.dashboardUrl && meta.dashKey) {
        var hintP = el('p', 'ai-provider-hint');
        hintP.appendChild(document.createTextNode(t('modal.ai.getKeyPrefix')));
        var dashLink = el('a', 'ai-provider-link', t(meta.dashKey));
        dashLink.href = defaults.dashboardUrl;
        dashLink.target = '_blank';
        dashLink.rel = 'noopener noreferrer';
        hintP.appendChild(dashLink);
        hintP.appendChild(document.createTextNode('.'));
        body.appendChild(hintP);
      }

      var keyForm = el('form', 'ai-provider-key-form');
      keyForm.noValidate = true;

      var keyInputId = 'ai-key-input-' + provider;
      var keyLabel = el('label', 'visually-hidden', t('modal.ai.keyLabel', { provider: displayName }));
      keyLabel.setAttribute('for', keyInputId);
      keyForm.appendChild(keyLabel);

      var keyInput = document.createElement('input');
      keyInput.id = keyInputId;
      keyInput.type = 'password';
      keyInput.className = 'text-input ai-provider-key-input';
      keyInput.autocomplete = 'off';
      keyInput.spellcheck = false;
      keyInput.placeholder = defaults.keyPlaceholder || t('modal.ai.keyPlaceholder');
      keyInput.value = entry.apiKey || '';
      keyInput.addEventListener('input', clearCardError);
      keyForm.appendChild(keyInput);

      keyForm.appendChild(createKeyVisibilityToggle(keyInput));

      var saveKeyBtn = el('button', 'btn-primary btn-compact', t('modal.ai.saveKey'));
      saveKeyBtn.type = 'submit';
      keyForm.appendChild(saveKeyBtn);

      keyForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var rawKey = keyInput.value.trim();
        if (!rawKey) {
          showCardError(t('modal.ai.errKey'), keyInput);
          return;
        }
        var rawUrl = drawerBaseUrlInput ? drawerBaseUrlInput.value.trim() : entry.baseUrl;
        if (rawUrl && !app.Storage.isValidAIUrl(rawUrl)) {
          expandedProviderConfigs[provider] = true;
          showCardError(t('modal.ai.errUrl'), drawerBaseUrlInput);
          return;
        }
        var rawModel = drawerModelInput ? drawerModelInput.value.trim() : entry.model;
        clearCardError();
        if (modalHandlers && modalHandlers.onSaveAIConfig) {
          modalHandlers.onSaveAIConfig({
            provider: provider,
            apiKey: rawKey,
            model: rawModel,
            baseUrl: rawUrl
          });
        }
      });

      body.appendChild(keyForm);
    }

    card.appendChild(body);

    // Per-Provider Configure Drawer
    if (isConfigOpen) {
      var drawer = el('div', 'ai-provider-config-drawer');
      var cfgForm = el('form', 'ai-provider-config-form');
      cfgForm.noValidate = true;

      if (provider === 'compatible') {
        var urlGroup = el('div', 'field-group');
        var urlId = 'ai-baseurl-' + provider;
        var urlLbl = el('label', 'field-label', t('modal.ai.baseUrlLabel'));
        urlLbl.setAttribute('for', urlId);
        urlGroup.appendChild(urlLbl);
        drawerBaseUrlInput = document.createElement('input');
        drawerBaseUrlInput.id = urlId;
        drawerBaseUrlInput.type = 'url';
        drawerBaseUrlInput.className = 'text-input';
        drawerBaseUrlInput.autocomplete = 'off';
        drawerBaseUrlInput.spellcheck = false;
        drawerBaseUrlInput.placeholder = 'http://localhost:11434/v1/chat/completions';
        drawerBaseUrlInput.value = entry.baseUrl || '';
        drawerBaseUrlInput.addEventListener('input', clearCardError);
        urlGroup.appendChild(drawerBaseUrlInput);
        urlGroup.appendChild(el('p', 'field-hint', t('modal.ai.compatUrlHint')));
        cfgForm.appendChild(urlGroup);

        var cModelGroup = el('div', 'field-group');
        var cModelId = 'ai-model-' + provider;
        var cModelLbl = el('label', 'field-label', t('modal.ai.modelLabel'));
        cModelLbl.setAttribute('for', cModelId);
        cModelGroup.appendChild(cModelLbl);
        drawerModelInput = document.createElement('input');
        drawerModelInput.id = cModelId;
        drawerModelInput.type = 'text';
        drawerModelInput.className = 'text-input';
        drawerModelInput.autocomplete = 'off';
        drawerModelInput.spellcheck = false;
        drawerModelInput.placeholder = defaults.defaultModel;
        drawerModelInput.value = entry.model || '';
        cModelGroup.appendChild(drawerModelInput);
        cfgForm.appendChild(cModelGroup);

        var cKeyGroup = el('div', 'field-group');
        var cKeyId = 'ai-optkey-' + provider;
        var cKeyLbl = el('label', 'field-label', t('modal.ai.keyOptionalLabel'));
        cKeyLbl.setAttribute('for', cKeyId);
        cKeyGroup.appendChild(cKeyLbl);
        var cKeyRow = el('div', 'key-input-row');
        drawerKeyInput = document.createElement('input');
        drawerKeyInput.id = cKeyId;
        drawerKeyInput.type = 'password';
        drawerKeyInput.className = 'text-input';
        drawerKeyInput.autocomplete = 'off';
        drawerKeyInput.spellcheck = false;
        drawerKeyInput.placeholder = t('modal.ai.keyPlaceholder');
        drawerKeyInput.value = entry.apiKey || '';
        cKeyRow.appendChild(drawerKeyInput);
        cKeyRow.appendChild(createKeyVisibilityToggle(drawerKeyInput));
        cKeyGroup.appendChild(cKeyRow);
        cfgForm.appendChild(cKeyGroup);
      } else {
        var mGroup = el('div', 'field-group');
        var mId = 'ai-model-' + provider;
        var mLbl = el('label', 'field-label', t('modal.ai.modelLabel'));
        mLbl.setAttribute('for', mId);
        mGroup.appendChild(mLbl);
        drawerModelInput = document.createElement('input');
        drawerModelInput.id = mId;
        drawerModelInput.type = 'text';
        drawerModelInput.className = 'text-input';
        drawerModelInput.autocomplete = 'off';
        drawerModelInput.spellcheck = false;
        drawerModelInput.placeholder = defaults.defaultModel;
        drawerModelInput.value = entry.model || '';
        mGroup.appendChild(drawerModelInput);
        cfgForm.appendChild(mGroup);

        var uGroup = el('div', 'field-group');
        var uId = 'ai-baseurl-' + provider;
        var uLbl = el('label', 'field-label', t('modal.ai.baseUrlOptionalLabel'));
        uLbl.setAttribute('for', uId);
        uGroup.appendChild(uLbl);
        drawerBaseUrlInput = document.createElement('input');
        drawerBaseUrlInput.id = uId;
        drawerBaseUrlInput.type = 'url';
        drawerBaseUrlInput.className = 'text-input';
        drawerBaseUrlInput.autocomplete = 'off';
        drawerBaseUrlInput.spellcheck = false;
        drawerBaseUrlInput.placeholder = defaults.defaultBaseUrl;
        drawerBaseUrlInput.value = entry.baseUrl || '';
        drawerBaseUrlInput.addEventListener('input', clearCardError);
        uGroup.appendChild(drawerBaseUrlInput);
        uGroup.appendChild(el('p', 'field-hint', t('modal.ai.baseUrlHint')));
        cfgForm.appendChild(uGroup);
      }

      var cfgActions = el('div', 'ai-provider-config-actions');
      var cfgSaveBtn = el('button', provider === 'compatible' ? 'btn-primary btn-compact' : 'btn-secondary btn-compact',
        provider === 'compatible' ? t('modal.ai.saveKey') : t('modal.ai.saveSettings'));
      cfgSaveBtn.type = 'submit';
      cfgActions.appendChild(cfgSaveBtn);
      cfgForm.appendChild(cfgActions);

      cfgForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nextUrl = drawerBaseUrlInput ? drawerBaseUrlInput.value.trim() : '';
        var nextModel = drawerModelInput ? drawerModelInput.value.trim() : '';

        if (provider === 'compatible') {
          if (!app.Storage.isValidAIUrl(nextUrl)) {
            showCardError(t('modal.ai.errUrl'), drawerBaseUrlInput);
            return;
          }
          clearCardError();
          expandedProviderConfigs[provider] = false;
          if (modalHandlers && modalHandlers.onSaveAIConfig) {
            modalHandlers.onSaveAIConfig({
              provider: provider,
              apiKey: drawerKeyInput ? drawerKeyInput.value.trim() : entry.apiKey,
              model: nextModel,
              baseUrl: nextUrl
            });
          }
          return;
        }

        if (nextUrl && !app.Storage.isValidAIUrl(nextUrl)) {
          showCardError(t('modal.ai.errUrl'), drawerBaseUrlInput);
          return;
        }

        var inlineKeyEl = card.querySelector('.ai-provider-key-input');
        var nextKey = inlineKeyEl ? inlineKeyEl.value.trim() : entry.apiKey;
        clearCardError();
        expandedProviderConfigs[provider] = false;
        if (modalHandlers && modalHandlers.onSaveAIConfig) {
          modalHandlers.onSaveAIConfig({
            provider: provider,
            apiKey: nextKey,
            model: nextModel,
            baseUrl: nextUrl,
            activate: Boolean(nextKey)
          });
        }
      });

      drawer.appendChild(cfgForm);
      card.appendChild(drawer);
    }

    card.appendChild(errEl);
    return card;
  }

  function renderAIModalContent(options) {
    var aiState = (options && options.aiState) || app.Storage.getAIState();
    var activeConfig = app.Storage.getAIConfig();
    var hasAnyConfigured = app.Storage.PROVIDER_ORDER.some(function (p) {
      return app.Storage.isProviderConfigured(p, aiState.providers[p]);
    });
    var supported = app.AIClient && typeof app.AIClient.isOneClickAuthSupported === 'function'
      ? app.AIClient.isOneClickAuthSupported()
      : true;

    if (els.aiConnectedBanner) {
      if (activeConfig && app.Storage.isAIConnected(activeConfig)) {
        els.aiConnectedBanner.replaceChildren(
          svgIcon(ICONS.check, 16),
          el('span', '', t('modal.ai.connectedBanner', {
            provider: getProviderDisplayName(activeConfig.provider),
            model: activeConfig.model
          }))
        );
        els.aiConnectedBanner.hidden = false;
      } else {
        els.aiConnectedBanner.hidden = true;
        els.aiConnectedBanner.replaceChildren();
      }
    }

    if (els.aiGlobalError) {
      var errMsg = options && options.errorMessage ? String(options.errorMessage) : '';
      els.aiGlobalError.textContent = errMsg;
      els.aiGlobalError.hidden = !errMsg;
    }

    if (els.aiRemoveBtn) {
      els.aiRemoveBtn.hidden = !hasAnyConfigured;
    }

    if (els.aiProviderList) {
      var frag = document.createDocumentFragment();
      var hasOpenRouter = app.Storage.PROVIDER_ORDER.indexOf('openrouter') !== -1;
      if (hasOpenRouter) {
        frag.appendChild(buildProviderCard('openrouter', aiState, supported));
      }

      var tier2Providers = app.Storage.PROVIDER_ORDER.filter(function (p) { return p !== 'openrouter'; });
      if (tier2Providers.length > 0) {
        var toggleBtn = el('button', 'btn-ghost btn-compact ai-tier2-toggle');
        toggleBtn.type = 'button';
        toggleBtn.setAttribute('aria-expanded', aiTier2Expanded ? 'true' : 'false');
        toggleBtn.appendChild(el('span', '', aiTier2Expanded ? t('modal.ai.tier2ToggleHide') : t('modal.ai.tier2ToggleShow')));
        toggleBtn.appendChild(svgIcon(aiTier2Expanded ? ICONS.chevronDown : ICONS.chevronRight, 14));
        frag.appendChild(toggleBtn);

        var tier2Panel = el('div', 'ai-tier2-panel');
        tier2Panel.hidden = !aiTier2Expanded;
        tier2Providers.forEach(function (provider) {
          tier2Panel.appendChild(buildProviderCard(provider, aiState, supported));
        });
        frag.appendChild(tier2Panel);

        toggleBtn.addEventListener('click', function () {
          aiTier2Expanded = !aiTier2Expanded;
          renderAIModalContent({ aiState: aiState });
          var nextToggle = els.aiProviderList.querySelector('.ai-tier2-toggle');
          if (nextToggle && typeof nextToggle.focus === 'function') nextToggle.focus();
        });
      }
      els.aiProviderList.replaceChildren(frag);
    }

    if (options && options.focusProvider && els.aiProviderList) {
      var targetCard = els.aiProviderList.querySelector('.ai-provider-card[data-provider="' + options.focusProvider + '"]');
      if (targetCard) {
        var targetEl = options.focusPart === 'config'
          ? targetCard.querySelector('.ai-provider-config-drawer input')
          : targetCard.querySelector('.ai-provider-key-input, .ai-reset-btn, .ai-configure-btn');
        if (targetEl && typeof targetEl.focus === 'function') targetEl.focus();
      }
    }
  }

  function refreshAIConnectModal(options) {
    if (!els.aiDialog || !els.aiDialog.open) return;
    renderAIModalContent(options);
  }

  function openAIConnectModal(options) {
    var aiState = (options && options.aiState) || app.Storage.getAIState();
    var errMsg = options && options.errorMessage ? String(options.errorMessage) : '';
    lastFocusedBeforeAIModal = (options && options.focusTrigger) || document.activeElement;
    expandedProviderConfigs = {};
    aiModalErrorState = { provider: null, message: '' };
    var activeProv = aiState && aiState.activeProvider;
    aiTier2Expanded = Boolean(
      activeProv &&
      activeProv !== 'openrouter' &&
      aiState.providers &&
      app.Storage.isProviderConfigured(activeProv, aiState.providers[activeProv])
    );

    if (aiState.activeProvider === 'compatible' && app.Storage.isProviderConfigured('compatible', aiState.providers.compatible)) {
      expandedProviderConfigs.compatible = false;
    }

    renderAIModalContent({
      aiState: aiState,
      errorMessage: errMsg
    });

    if (!els.aiDialog.open) {
      if (typeof els.aiDialog.showModal === 'function') els.aiDialog.showModal();
      else els.aiDialog.setAttribute('open', 'open');
      if (app.Motion && app.Motion.animateDialogOpen) app.Motion.animateDialogOpen(els.aiDialog);
    }

    if (els.aiDialogClose) {
      els.aiDialogClose.focus();
    }
  }

  function closeAIConnectModal(options) {
    if (els.aiDialog && (els.aiDialog.open || els.aiDialog.hasAttribute('open'))) {
      if (typeof els.aiDialog.close === 'function' && els.aiDialog.open) els.aiDialog.close();
      else els.aiDialog.removeAttribute('open');
    }
    var target = lastFocusedBeforeAIModal;
    lastFocusedBeforeAIModal = null;
    if (!options || options.restoreFocus !== false) {
      restoreModalFocus(target, [els.aiStatusBtn, els.mobileAiStatusBtn]);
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
      if (app.Motion && app.Motion.animateDialogOpen) app.Motion.animateDialogOpen(els.planDialog);
    }
    els.planTitleInput.focus();
  }

  function closePlanExamModal(options) {
    if (els.planDialog && (els.planDialog.open || els.planDialog.hasAttribute('open'))) {
      if (typeof els.planDialog.close === 'function' && els.planDialog.open) els.planDialog.close();
      else els.planDialog.removeAttribute('open');
    }
    var target = lastFocusedBeforePlanModal;
    lastFocusedBeforePlanModal = null;
    if (!options || options.restoreFocus !== false) {
      restoreModalFocus(target, [els.mainPanel]);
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
    if (els.profileGoalInput) {
      els.profileGoalInput.value = String(meta.weeklyGoalTarget || 5);
    }
    if (els.profileIncludeSecrets) {
      els.profileIncludeSecrets.checked = false;
    }
    if (els.profileBackupStatus) {
      els.profileBackupStatus.hidden = true;
      els.profileBackupStatus.textContent = '';
    }

    if (!els.profileDialog.open) {
      if (typeof els.profileDialog.showModal === 'function') els.profileDialog.showModal();
      else els.profileDialog.setAttribute('open', 'open');
      if (app.Motion && app.Motion.animateDialogOpen) app.Motion.animateDialogOpen(els.profileDialog);
    }
    els.profileNameInput.focus();
  }

  function closeProfileModal(options) {
    if (els.profileDialog && (els.profileDialog.open || els.profileDialog.hasAttribute('open'))) {
      if (typeof els.profileDialog.close === 'function' && els.profileDialog.open) els.profileDialog.close();
      else els.profileDialog.removeAttribute('open');
    }
    var target = lastFocusedBeforeProfileModal;
    lastFocusedBeforeProfileModal = null;
    if (!options || options.restoreFocus !== false) {
      restoreModalFocus(target, [els.sidebarProfileBtn, els.mobileMenuBtn]);
    }
  }

  function openNotesRefModal(options) {
    if (!els.notesRefDialog) return;
    lastFocusedBeforeNotesModal = (options && options.focusTrigger) || document.activeElement;
    var text = options && typeof options.notes === 'string' ? options.notes.trim() : '';
    if (els.notesRefBody) {
      if (text) {
        app.Ingest.renderFormattedText(els.notesRefBody, text);
      } else {
        els.notesRefBody.textContent = t('modal.notesRef.empty');
      }
    }
    if (!els.notesRefDialog.open) {
      if (typeof els.notesRefDialog.showModal === 'function') els.notesRefDialog.showModal();
      else els.notesRefDialog.setAttribute('open', 'open');
      if (app.Motion && app.Motion.animateDialogOpen) app.Motion.animateDialogOpen(els.notesRefDialog);
    }
    if (els.notesRefClose) els.notesRefClose.focus();
  }

  function closeNotesRefModal(options) {
    if (!els.notesRefDialog) return;
    if (els.notesRefDialog.open || els.notesRefDialog.hasAttribute('open')) {
      if (typeof els.notesRefDialog.close === 'function' && els.notesRefDialog.open) els.notesRefDialog.close();
      else els.notesRefDialog.removeAttribute('open');
    }
    var target = lastFocusedBeforeNotesModal;
    lastFocusedBeforeNotesModal = null;
    if (!options || options.restoreFocus !== false) {
      restoreModalFocus(target, [els.mainPanel]);
    }
  }

  function wireDialogBackdropAndEscape(dialogEl, closeFn) {
    if (!dialogEl) return;
    var pointerDownOnBackdrop = false;
    dialogEl.addEventListener('cancel', function (e) {
      e.preventDefault();
      closeFn();
    });
    dialogEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && (dialogEl.open || dialogEl.hasAttribute('open'))) {
        e.preventDefault();
        e.stopPropagation();
        closeFn();
      }
    });
    dialogEl.addEventListener('pointerdown', function (e) {
      pointerDownOnBackdrop = e.target === dialogEl;
    });
    dialogEl.addEventListener('click', function (e) {
      if (e.target === dialogEl && pointerDownOnBackdrop) closeFn();
      pointerDownOnBackdrop = false;
    });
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
    if (remainingMs <= 120000) pill.classList.add('study-timer-pill--low');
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
    els.aiDialogClose = document.getElementById('ai-dialog-close');
    els.aiConnectedBanner = document.getElementById('ai-connected-banner');
    els.aiGlobalError = document.getElementById('ai-global-error');
    els.aiProviderList = document.getElementById('ai-provider-list');
    els.aiRemoveBtn = document.getElementById('ai-remove-btn');
    els.aiDoneBtn = document.getElementById('ai-done-btn');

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
    els.profileGoalInput = document.getElementById('profile-goal-input');
    els.profileIncludeSecrets = document.getElementById('profile-include-secrets');
    els.profileExportBtn = document.getElementById('profile-export-btn');
    els.profileImportBtn = document.getElementById('profile-import-btn');
    els.profileImportFile = document.getElementById('profile-import-file');
    els.profileBackupStatus = document.getElementById('profile-backup-status');
    els.profileAiBtn = document.getElementById('profile-ai-btn');
    els.profileCancelBtn = document.getElementById('profile-cancel-btn');

    els.notesRefDialog = document.getElementById('notes-ref-dialog');
    els.notesRefBody = document.getElementById('notes-ref-body');
    els.notesRefClose = document.getElementById('notes-ref-close');
    els.notesRefDone = document.getElementById('notes-ref-done');

    app.Motion.attachInteractivePhysics(document.body);

    els.sidebarCollapseBtn.addEventListener('click', function () {
      if (modalHandlers.onToggleSidebar) modalHandlers.onToggleSidebar();
    });
    els.mobileMenuBtn.addEventListener('click', function () {
      var open = els.appShell.getAttribute('data-mobile-open') === 'true';
      setMobileDrawerOpen(!open);
    });
    els.sidebarBackdrop.addEventListener('click', function () { setMobileDrawerOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.appShell && els.appShell.getAttribute('data-mobile-open') === 'true') {
        setMobileDrawerOpen(false);
        if (isElementFocusable(els.mobileMenuBtn)) els.mobileMenuBtn.focus();
      }
    });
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

    els.aiDoneBtn.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    els.aiDialogClose.addEventListener('click', function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
    wireDialogBackdropAndEscape(els.aiDialog, function () { if (modalHandlers.onCancelConnectAI) modalHandlers.onCancelConnectAI(); });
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
    wireDialogBackdropAndEscape(els.planDialog, closePlanExamModal);
    els.planRemoveBtn.addEventListener('click', function () {
      if (modalHandlers.onRemovePlannedExam) modalHandlers.onRemovePlannedExam();
    });

    els.profileForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (modalHandlers.onSaveProfile) {
        var goalVal = els.profileGoalInput ? parseInt(els.profileGoalInput.value, 10) : 5;
        modalHandlers.onSaveProfile({
          userName: els.profileNameInput.value.trim(),
          theme: els.profileThemeSelect ? els.profileThemeSelect.value : 'auto',
          language: els.profileLanguageSelect.value,
          weeklyGoalTarget: Number.isFinite(goalVal) ? Math.max(1, Math.min(20, goalVal)) : 5
        });
      }
    });
    els.profileCancelBtn.addEventListener('click', function () { closeProfileModal(); });
    els.profileDialogClose.addEventListener('click', function () { closeProfileModal(); });
    wireDialogBackdropAndEscape(els.profileDialog, closeProfileModal);
    els.profileAiBtn.addEventListener('click', function () {
      closeProfileModal({ restoreFocus: false });
      if (modalHandlers.onOpenConnectAI) modalHandlers.onOpenConnectAI(els.aiStatusBtn);
    });

    if (els.profileExportBtn) {
      els.profileExportBtn.addEventListener('click', function () {
        var includeSecrets = Boolean(els.profileIncludeSecrets && els.profileIncludeSecrets.checked);
        if (modalHandlers.onExportBackup) modalHandlers.onExportBackup(includeSecrets);
      });
    }
    if (els.profileImportBtn && els.profileImportFile) {
      els.profileImportBtn.addEventListener('click', function () { els.profileImportFile.click(); });
      els.profileImportFile.addEventListener('change', function () {
        var file = els.profileImportFile.files && els.profileImportFile.files[0];
        if (!file) return;
        if (!file.size || file.size > 10 * 1024 * 1024) {
          if (els.profileBackupStatus) {
            els.profileBackupStatus.textContent = t('modal.profile.importErr');
            els.profileBackupStatus.hidden = false;
          }
          els.profileImportFile.value = '';
          return;
        }
        var reader = new FileReader();
        reader.onerror = function () {
          if (els.profileBackupStatus) {
            els.profileBackupStatus.textContent = t('modal.profile.importErr');
            els.profileBackupStatus.hidden = false;
          }
        };
        reader.onload = function () {
          var res = modalHandlers.onImportBackup ? modalHandlers.onImportBackup(String(reader.result || '')) : null;
          if (els.profileBackupStatus && res) {
            els.profileBackupStatus.textContent = res.ok
              ? t('modal.profile.importSuccess', { sets: res.counts.studySets, history: res.counts.history })
              : t('modal.profile.importErr');
            els.profileBackupStatus.hidden = false;
          }
        };
        reader.readAsText(file);
        els.profileImportFile.value = '';
      });
    }

    if (els.notesRefClose) els.notesRefClose.addEventListener('click', function () { closeNotesRefModal(); });
    if (els.notesRefDone) els.notesRefDone.addEventListener('click', function () { closeNotesRefModal(); });
    wireDialogBackdropAndEscape(els.notesRefDialog, closeNotesRefModal);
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
    var titleRow = el('div', 'activity-title-row');
    titleRow.appendChild(el('p', 'activity-title', entry.exam.examTitle));
    var subjectLabel = (entry.config && entry.config.subject)
      || (entry.exam && Array.isArray(entry.exam.topics) && entry.exam.topics[0])
      || '';
    if (subjectLabel) {
      titleRow.appendChild(el('span', 'activity-subject-badge', subjectLabel));
    }
    textWrap.appendChild(titleRow);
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
    right.appendChild(el('span', 'activity-score-pill', pct + '%'));
    if (badgeOnRight) {
      right.appendChild(el('span', 'grade-badge ' + badgeTone, letter));
    } else {
      right.appendChild(el('span', 'activity-review-pill', t('home.heroReviewPill')));
      right.appendChild(svgIcon(ICONS.arrowRight, 16));
    }
    card.appendChild(right);

    card.addEventListener('click', function () { handlers.onOpenHistoryEntry(entry.id); });
    return card;
  }

  function buildHeroMiniRing(answered, total) {
    var ringWrap = el('div', 'hero-mini-ring');
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 44 44');
    svg.setAttribute('aria-hidden', 'true');
    var r = 18;
    var circ = 2 * Math.PI * r;
    var track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('class', 'hero-mini-ring-track');
    track.setAttribute('cx', '22');
    track.setAttribute('cy', '22');
    track.setAttribute('r', String(r));
    svg.appendChild(track);

    var ratio = total > 0 ? Math.max(0, Math.min(1, answered / total)) : 0;
    var arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('class', 'hero-mini-ring-arc');
    arc.setAttribute('cx', '22');
    arc.setAttribute('cy', '22');
    arc.setAttribute('r', String(r));
    arc.setAttribute('stroke-dasharray', circ.toFixed(2));
    arc.setAttribute('stroke-dashoffset', (circ * (1 - ratio)).toFixed(2));
    svg.appendChild(arc);

    ringWrap.appendChild(svg);
    ringWrap.appendChild(el('span', 'hero-mini-ring-text', answered + '/' + total));
    return ringWrap;
  }

  function renderHomeView(vm, handlers) {
    setDocumentTitle(t('title.home'));
    updateSidebarNav('home');

    var stats = vm.stats;
    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    // 1. Greeting Header Lockup
    var greetRow = el('header', 'home-greeting-row');
    var greetLeft = el('div', 'home-greeting-left');
    var greetTile = el('span', 'home-greeting-tile');
    greetTile.appendChild(svgIcon(ICONS.grid, 20));
    greetLeft.appendChild(greetTile);

    var greetText = el('div');
    greetText.appendChild(el('p', 'home-date-eyebrow', formatGreetingHeaderDate()));
    greetText.appendChild(el('h1', 'home-greeting-title', getTimeOfDayGreeting(vm.userName)));
    greetText.appendChild(el('p', 'home-greeting-sub', t('home.subtitle')));
    greetLeft.appendChild(greetText);
    greetRow.appendChild(greetLeft);
    stack.appendChild(greetRow);

    // Optional OpenRouter auth progress/success banner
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
    }

    // 2. Action-First Bento Grid (65% Next Best Action / 35% Today's Pulse 2x2)
    var bentoGrid = el('div', 'home-bento-grid');
    var nextAction = app.Storage.resolveHomeNextAction(vm);

    var heroCard = el('section', 'home-hero-card' + (nextAction.kind === 'demo' ? ' hero-card--demo' : ''));
    var heroTop = el('div', 'hero-top-row');
    var heroLeft = el('div', 'hero-main-left');
    var heroCopy = el('div');
    var heroActions = el('div', 'banner-actions-row');

    if (nextAction.kind === 'resume') {
      heroLeft.appendChild(buildHeroMiniRing(nextAction.answered, nextAction.total));
      heroCopy.appendChild(el('span', 'hero-eyebrow-pill', t('home.heroActiveBadge')));
      heroCopy.appendChild(el('h2', 'banner-title', t('home.resumeTitle')));
      heroCopy.appendChild(el('p', 'banner-sub', t('home.resumeDesc', {
        title: nextAction.title,
        answered: nextAction.answered,
        total: nextAction.total
      })));

      var resBtn = el('button', 'btn-primary', t('home.resumeBtn'));
      resBtn.type = 'button';
      resBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      resBtn.addEventListener('click', handlers.onResumeSession);
      heroActions.appendChild(resBtn);

      var discBtn = el('button', 'btn-ghost', t('home.discard'));
      discBtn.type = 'button';
      discBtn.addEventListener('click', handlers.onDiscardSession);
      heroActions.appendChild(discBtn);
    } else if (nextAction.kind === 'due_cards') {
      var dueIcon = el('span', 'badge-tile badge-tile--purple');
      dueIcon.appendChild(svgIcon(ICONS.layers, 20));
      heroLeft.appendChild(dueIcon);
      heroCopy.appendChild(el('h2', 'banner-title', t('home.dueCardsTitle', { count: nextAction.dueCount })));
      heroCopy.appendChild(el('p', 'banner-sub', t('home.dueCardsDesc')));

      var fcBtn = el('button', 'btn-primary', t('home.dueCardsBtn'));
      fcBtn.type = 'button';
      fcBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      fcBtn.addEventListener('click', function () { handlers.onOpenFlashcards(nextAction.setId || null); });
      heroActions.appendChild(fcBtn);

      var createSecondary = el('button', 'btn-secondary', t('home.focusDefaultBtn'));
      createSecondary.type = 'button';
      createSecondary.addEventListener('click', function () { handlers.onNavigate('create'); });
      heroActions.appendChild(createSecondary);
    } else if (nextAction.kind === 'weak_topics') {
      var weakIcon = el('span', 'badge-tile badge-tile--warm');
      weakIcon.appendChild(svgIcon(ICONS.sparkle, 20));
      heroLeft.appendChild(weakIcon);
      var weakSlice = (stats.persistentWeakTopics && stats.persistentWeakTopics.length > 0)
        ? stats.persistentWeakTopics.slice(0, 3)
        : [{ topicTag: nextAction.topicTag, percentage: nextAction.percentage }];
      var topicNames = weakSlice.map(function (w) { return w.topicTag; }).join(', ');
      heroCopy.appendChild(el('span', 'hero-eyebrow-pill', t('home.heroWeakBadge')));
      heroCopy.appendChild(el('h2', 'banner-title', t('home.heroWeakTitle')));
      heroCopy.appendChild(el('p', 'banner-sub', t('home.heroWeakDesc', { topics: topicNames })));
      var conceptRow = el('div', 'hero-concept-pills');
      weakSlice.forEach(function (w) {
        conceptRow.appendChild(el('span', 'hero-concept-pill', w.topicTag + ' · ' + w.percentage + '%'));
      });
      heroCopy.appendChild(conceptRow);

      var drillCta = el('button', 'btn-primary', t('home.heroWeakBtn'));
      drillCta.type = 'button';
      drillCta.appendChild(svgIcon(ICONS.arrowRight, 16));
      drillCta.addEventListener('click', function () {
        if (nextAction.historyId && handlers.onReDrillFromHistory) {
          handlers.onReDrillFromHistory(nextAction.historyId);
        } else {
          handlers.onNavigate('create');
        }
      });
      heroActions.appendChild(drillCta);

      var newTestSec = el('button', 'btn-secondary', t('results.newTest'));
      newTestSec.type = 'button';
      newTestSec.addEventListener('click', function () { handlers.onNavigate('create'); });
      heroActions.appendChild(newTestSec);
    } else {
      var demoIcon = el('span', 'badge-tile badge-tile--green');
      demoIcon.appendChild(svgIcon(ICONS.target, 20));
      heroLeft.appendChild(demoIcon);
      heroCopy.appendChild(el('span', 'hero-eyebrow-pill', t('home.demoQuickHint')));
      heroCopy.appendChild(el('h2', 'banner-title', t('home.demoTitle')));
      heroCopy.appendChild(el('p', 'banner-sub', t('home.demoDesc')));

      var uiLang = app.I18n.getLanguage();
      var demoEnBtn = el('button', uiLang === 'sv' ? 'btn-secondary' : 'btn-primary', t('home.demoEnBtn'));
      demoEnBtn.type = 'button';
      if (uiLang !== 'sv') demoEnBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      demoEnBtn.addEventListener('click', function () { handlers.onLaunchDemo('en'); });

      var demoSvBtn = el('button', uiLang === 'sv' ? 'btn-primary' : 'btn-secondary', t('home.demoSvBtn'));
      demoSvBtn.type = 'button';
      if (uiLang === 'sv') demoSvBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      demoSvBtn.addEventListener('click', function () { handlers.onLaunchDemo('sv'); });

      if (uiLang === 'sv') {
        heroActions.appendChild(demoSvBtn);
        heroActions.appendChild(demoEnBtn);
      } else {
        heroActions.appendChild(demoEnBtn);
        heroActions.appendChild(demoSvBtn);
      }

      var ownBtn = el('button', 'btn-secondary', t('home.demoCreateBtn'));
      ownBtn.type = 'button';
      ownBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
      heroActions.appendChild(ownBtn);

      if (!vm.aiConnected) {
        var connLink = el('button', 'hero-sub-link', t('home.demoConnectLink'));
        connLink.type = 'button';
        connLink.addEventListener('click', function () { handlers.onOpenConnectAI(connLink); });
        heroActions.appendChild(connLink);
      }
    }

    heroLeft.appendChild(heroCopy);
    heroTop.appendChild(heroLeft);
    heroCard.appendChild(heroTop);
    heroCard.appendChild(heroActions);
    bentoGrid.appendChild(heroCard);

    // Right: Today's Pulse 2x2 Card
    var pulseCard = el('aside', 'pulse-card');
    var pulseHead = el('div', 'pulse-card-head');
    pulseHead.appendChild(el('h2', 'pulse-card-title', t('home.pulseTitle')));
    var stepper = el('div', 'goal-stepper');
    var decBtn = el('button', 'goal-step-btn', '−');
    decBtn.type = 'button';
    decBtn.setAttribute('aria-label', t('home.goalDecrease'));
    decBtn.title = t('home.goalDecrease');
    decBtn.disabled = stats.weeklyTarget <= 1;
    decBtn.addEventListener('click', function () {
      handlers.onChangeWeeklyGoal(Math.max(1, stats.weeklyTarget - 1));
    });
    var incBtn = el('button', 'goal-step-btn', '+');
    incBtn.type = 'button';
    incBtn.setAttribute('aria-label', t('home.goalIncrease'));
    incBtn.title = t('home.goalIncrease');
    incBtn.disabled = stats.weeklyTarget >= 20;
    incBtn.addEventListener('click', function () {
      handlers.onChangeWeeklyGoal(Math.min(20, stats.weeklyTarget + 1));
    });
    stepper.appendChild(decBtn);
    stepper.appendChild(incBtn);
    pulseHead.appendChild(stepper);
    pulseCard.appendChild(pulseHead);

    var pulseGrid = el('div', 'pulse-grid');

    // Tile 1: Streak
    var tStreak = el('div', 'pulse-tile');
    var tsHead = el('div', 'pulse-tile-head');
    tsHead.appendChild(el('span', 'pulse-tile-label', t('home.streakLabel')));
    tStreak.appendChild(tsHead);
    var streakText = stats.streakDays > 0
      ? (stats.streakDays === 1 ? t('home.streakDay', { count: 1 }) : t('home.streakDays', { count: stats.streakDays }))
      : t('home.streakStart');
    tStreak.appendChild(el('p', 'pulse-tile-value', streakText));
    tStreak.appendChild(el('p', 'pulse-tile-sub', stats.streakDays > 0 ? t('home.streakActiveSub') : t('home.streakEmptySub')));
    pulseGrid.appendChild(tStreak);

    // Tile 2: Weekly Goal
    var tGoal = el('div', 'pulse-tile');
    var tgHead = el('div', 'pulse-tile-head');
    tgHead.appendChild(el('span', 'pulse-tile-label', t('home.weeklyLabel')));
    tGoal.appendChild(tgHead);
    tGoal.appendChild(el('p', 'pulse-tile-value', stats.weeklyCount + ' ' + t('home.weeklyUnit', { target: stats.weeklyTarget })));
    tGoal.appendChild(el('p', 'pulse-tile-sub', t('home.weeklyPct', { pct: stats.weeklyGoalPct })));
    pulseGrid.appendChild(tGoal);

    // Tile 3: Average Score
    var tAvg = el('div', 'pulse-tile');
    var taHead = el('div', 'pulse-tile-head');
    taHead.appendChild(el('span', 'pulse-tile-label', t('home.avgScoreLabel')));
    tAvg.appendChild(taHead);
    tAvg.appendChild(el('p', 'pulse-tile-value', stats.totalTests > 0 ? stats.averageScore + '%' : '—'));
    var avgSub = stats.totalTests === 0 ? t('home.avgScoreEmpty')
      : stats.averageScore >= 85 ? t('home.avgScoreStrong')
      : stats.averageScore >= 65 ? t('home.avgScoreGood') : t('home.avgScoreImprove');
    tAvg.appendChild(el('p', 'pulse-tile-sub', avgSub));
    pulseGrid.appendChild(tAvg);

    // Tile 4: Next Exam
    var tNext = el('div', 'pulse-tile');
    var tnHead = el('div', 'pulse-tile-head');
    tnHead.appendChild(el('span', 'pulse-tile-label', t('home.nextExamLabel')));
    tNext.appendChild(tnHead);
    if (vm.plannedExam) {
      tNext.appendChild(el('p', 'pulse-tile-value', formatPlannedCountdown(vm.plannedExam.date)));
      var planEdit = el('button', 'kpi-link-btn', vm.plannedExam.title + ' · ' + t('home.nextExamChange'));
      planEdit.type = 'button';
      planEdit.addEventListener('click', function () { handlers.onOpenPlanExam(planEdit); });
      tNext.appendChild(planEdit);
    } else {
      tNext.appendChild(el('p', 'pulse-tile-value', t('home.nextExamNone')));
      var planAdd = el('button', 'kpi-link-btn', t('home.nextExamPlan'));
      planAdd.type = 'button';
      planAdd.addEventListener('click', function () { handlers.onOpenPlanExam(planAdd); });
      tNext.appendChild(planAdd);
    }
    pulseGrid.appendChild(tNext);

    pulseCard.appendChild(pulseGrid);

    if (Array.isArray(stats.weeklyDays) && stats.weeklyDays.length === 7) {
      var daysRow = el('div', 'weekly-days-row');
      stats.weeklyDays.forEach(function (dayItem) {
        var dayCol = el('div', 'weekly-day-item' + (dayItem.isToday ? ' weekly-day-item--today' : ''));
        var circleCls = 'weekly-day-circle' + (dayItem.completed ? ' weekly-day-circle--done' : dayItem.isToday ? ' weekly-day-circle--today' : '');
        var circle = el('span', circleCls);
        if (dayItem.completed) {
          circle.appendChild(svgIcon(ICONS.check, 11));
        }
        dayCol.appendChild(circle);
        dayCol.appendChild(el('span', 'weekly-day-label', t(dayItem.labelKey)));
        daysRow.appendChild(dayCol);
      });
      pulseCard.appendChild(daysRow);
    }

    bentoGrid.appendChild(pulseCard);
    stack.appendChild(bentoGrid);

    // 3. Quick Continue / Recent Sets
    var sets = Array.isArray(vm.studySets) ? vm.studySets : [];
    var recHead = el('div', 'section-header-row');
    var recTitle = el('h2', 'section-heading-group');
    recTitle.appendChild(svgIcon(ICONS.book, 18));
    recTitle.appendChild(el('span', '', sets.length > 0 ? t('home.recentSetsTitle') : t('home.recentTitle')));
    recHead.appendChild(recTitle);

    var libLink = el('button', 'btn-ghost', sets.length > 0 ? t('home.manageLibrary') : t('home.viewAll'));
    libLink.type = 'button';
    libLink.addEventListener('click', function () {
      handlers.onNavigate(sets.length > 0 ? 'library' : 'history');
    });
    recHead.appendChild(libLink);
    stack.appendChild(recHead);

    if (sets.length > 0) {
      var setsList = el('div', 'recent-sets-list');
      var nowMs = Date.now();
      sets.slice(0, 4).forEach(function (s) {
        var row = el('article', 'recent-set-row');
        var main = el('div', 'recent-set-main');
        var tile = el('span', 'badge-tile badge-tile--green');
        tile.appendChild(svgIcon(ICONS.book, 18));
        main.appendChild(tile);

        var info = el('div');
        var titleRow = el('div', 'activity-title-row');
        titleRow.appendChild(el('p', 'activity-title', s.title));
        if (s.subject) {
          titleRow.appendChild(el('span', 'activity-subject-badge', s.subject));
        }
        info.appendChild(titleRow);

        var cards = Array.isArray(s.flashcards) ? s.flashcards : [];
        var dueCount = cards.filter(function (c) { return typeof c.dueAt !== 'number' || c.dueAt <= nowMs; }).length;
        var metaParts = [];
        if (dueCount > 0) metaParts.push(t('home.recentSetDue', { count: dueCount }));
        else if (cards.length > 0) metaParts.push(t('home.recentSetCards', { count: cards.length }));
        else metaParts.push(t('home.recentSetReady'));
        if (s.updatedAt) metaParts.push(formatDateLabel(s.updatedAt));
        info.appendChild(el('p', 'activity-meta', metaParts.join(' · ')));
        main.appendChild(info);
        row.appendChild(main);

        var chips = el('div', 'recent-set-chips');
        var testChip = el('button', 'chip-action chip-action--primary');
        testChip.type = 'button';
        testChip.appendChild(svgIcon(ICONS.sparkle, 13));
        testChip.appendChild(el('span', '', t('home.chipTest')));
        testChip.addEventListener('click', function () { handlers.onLaunchFromLibrary(s.id, 'test'); });
        chips.appendChild(testChip);

        var cardsChip = el('button', 'chip-action');
        cardsChip.type = 'button';
        cardsChip.appendChild(svgIcon(ICONS.layers, 13));
        cardsChip.appendChild(el('span', '', t('home.chipCards')));
        cardsChip.addEventListener('click', function () { handlers.onLaunchFromLibrary(s.id, 'cards'); });
        chips.appendChild(cardsChip);

        var cramChip = el('button', 'chip-action');
        cramChip.type = 'button';
        cramChip.appendChild(svgIcon(ICONS.doc, 13));
        cramChip.appendChild(el('span', '', t('home.chipCram')));
        cramChip.addEventListener('click', function () { handlers.onLaunchFromLibrary(s.id, 'cram'); });
        chips.appendChild(cramChip);

        row.appendChild(chips);
        setsList.appendChild(row);
      });
      stack.appendChild(setsList);
    } else if (vm.history.length > 0) {
      var actList = el('div', 'activity-list');
      vm.history.slice(0, 3).forEach(function (entry) {
        actList.appendChild(buildActivityCard(entry, handlers, false));
      });
      stack.appendChild(actList);
    } else {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('home.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('home.emptySub')));
      stack.appendChild(empty);
    }

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('home', '.home-hero-card, .pulse-card, .recent-set-row');
  }

  function buildLibraryBody(vm, appState, handlers) {
    var sets = Array.isArray(vm.studySets) ? vm.studySets : [];
    var query = (appState && appState.libraryQuery) || '';
    var subject = (appState && appState.librarySubject) || 'all';
    var filtered = app.Storage.filterStudySets(sets, query, subject);

    var selectedId = appState && appState.librarySelectedSetId;
    var selectedSet = filtered.find(function (s) { return s.id === selectedId; }) || filtered[0] || null;

    var layout = el('div', 'library-layout');

    if (sets.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('library.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('library.emptySub')));
      var createBtn = el('button', 'btn-primary', t('library.newSetBtn'));
      createBtn.type = 'button';
      createBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
      empty.appendChild(createBtn);
      return empty;
    }

    if (filtered.length === 0) {
      var noMatch = el('div', 'empty-state-card');
      noMatch.appendChild(el('p', 'banner-sub', t('library.noMatch')));
      return noMatch;
    }

    var cardsGrid = el('div', 'library-cards-grid');
    var nowMs = Date.now();
    filtered.forEach(function (s) {
      var isSelected = Boolean(selectedSet && selectedSet.id === s.id);
      var card = el('button', 'library-card');
      card.type = 'button';
      if (isSelected) card.setAttribute('aria-current', 'true');
      card.addEventListener('click', function () {
        if (handlers.onSelectLibrarySet) handlers.onSelectLibrarySet(s.id);
      });

      var top = el('div');
      top.appendChild(el('p', 'activity-title', s.title));
      var meta = (s.subject || t('library.noSubject')) + (s.updatedAt ? ' · ' + formatDateLabel(s.updatedAt) : '');
      top.appendChild(el('p', 'activity-meta', meta));
      card.appendChild(top);

      var badges = el('div', 'library-card-badges');
      var cards = Array.isArray(s.flashcards) ? s.flashcards : [];
      var dueCount = cards.filter(function (c) { return typeof c.dueAt !== 'number' || c.dueAt <= nowMs; }).length;
      if (dueCount > 0) {
        badges.appendChild(el('span', 'status-badge status-badge--weak', t('home.recentSetDue', { count: dueCount })));
      } else if (cards.length > 0) {
        badges.appendChild(el('span', 'topic-chip', t('library.cardCount', { count: cards.length })));
      }
      if (s.cramSheet) {
        badges.appendChild(el('span', 'activity-subject-badge', t('library.cramReady')));
      }
      card.appendChild(badges);
      cardsGrid.appendChild(card);
    });
    layout.appendChild(cardsGrid);

    var detail = el('aside', 'library-detail-panel');
    if (!selectedSet) {
      detail.appendChild(el('p', 'banner-title', t('library.selectPromptTitle')));
      detail.appendChild(el('p', 'banner-sub', t('library.selectPromptSub')));
    } else {
      var dHead = el('div', 'library-detail-head');
      var dTitleWrap = el('div');
      dTitleWrap.appendChild(el('h2', 'banner-title', selectedSet.title));
      dTitleWrap.appendChild(el('p', 'activity-meta', (selectedSet.subject || t('library.noSubject')) + (selectedSet.updatedAt ? ' · ' + formatDateLabel(selectedSet.updatedAt) : '')));
      dHead.appendChild(dTitleWrap);

      var delBtn = el('button', 'btn-danger-ghost btn-compact', t('history.remove'));
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        if (handlers.onDeleteStudySet) handlers.onDeleteStudySet(selectedSet.id);
      });
      dHead.appendChild(delBtn);
      detail.appendChild(dHead);

      var notesLbl = el('label', 'field-label', t('library.notesLabel'));
      var notesArea = el('textarea', 'create-notes-textarea');
      notesArea.rows = 8;
      notesArea.value = selectedSet.notes || '';
      notesLbl.appendChild(notesArea);
      detail.appendChild(notesLbl);

      var editRow = el('div', 'banner-actions-row');
      var saveNotesBtn = el('button', 'btn-secondary btn-compact library-save-notes-btn', t('library.saveNotesBtn'));
      saveNotesBtn.type = 'button';
      saveNotesBtn.addEventListener('click', function () {
        if (handlers.onSaveLibrarySetNotes) {
          handlers.onSaveLibrarySetNotes(selectedSet.id, { notes: notesArea.value });
        }
      });
      editRow.appendChild(saveNotesBtn);

      var openStudioBtn = el('button', 'btn-ghost', t('library.openInStudio'));
      openStudioBtn.type = 'button';
      openStudioBtn.addEventListener('click', function () {
        if (handlers.onSelectStudySet) handlers.onSelectStudySet(selectedSet.id);
        handlers.onNavigate('create');
      });
      editRow.appendChild(openStudioBtn);
      detail.appendChild(editRow);

      var launchRow = el('div', 'library-detail-actions');
      var lTest = el('button', 'btn-primary btn-compact', t('library.launchTest'));
      lTest.type = 'button';
      lTest.addEventListener('click', function () { handlers.onLaunchFromLibrary(selectedSet.id, 'test'); });
      launchRow.appendChild(lTest);

      var lCards = el('button', 'btn-secondary btn-compact', t('library.launchCards'));
      lCards.type = 'button';
      lCards.addEventListener('click', function () { handlers.onLaunchFromLibrary(selectedSet.id, 'cards'); });
      launchRow.appendChild(lCards);

      var lCram = el('button', 'btn-secondary btn-compact', t('library.launchCram'));
      lCram.type = 'button';
      lCram.addEventListener('click', function () { handlers.onLaunchFromLibrary(selectedSet.id, 'cram'); });
      launchRow.appendChild(lCram);

      detail.appendChild(launchRow);
    }
    layout.appendChild(detail);
    return layout;
  }

  function updateLibraryResultsInPlace(vm, appState, handlers) {
    if (!els.viewRoot) return;
    var slot = els.viewRoot.querySelector('.library-results-slot');
    if (!slot) {
      renderLibraryView(vm, appState, handlers);
      return;
    }
    slot.replaceChildren(buildLibraryBody(vm, appState, handlers));
  }

  function renderLibraryView(vm, appState, handlers) {
    setDocumentTitle(t('title.library'));
    updateSidebarNav('library');

    var sets = Array.isArray(vm.studySets) ? vm.studySets : [];
    var query = (appState && appState.libraryQuery) || '';
    var activeSubject = (appState && appState.librarySubject) || 'all';
    var subjects = app.Storage.getUniqueSubjects(sets, vm.history || []);

    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    var head = el('div', 'page-header-row');
    var lockup = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--green');
    tile.appendChild(svgIcon(ICONS.book, 20));
    lockup.appendChild(tile);
    var tCol = el('div');
    tCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('library.eyebrow')));
    tCol.appendChild(el('h1', 'view-heading', t('library.title')));
    tCol.appendChild(el('p', 'view-subline', t('library.sub')));
    lockup.appendChild(tCol);
    head.appendChild(lockup);

    var newBtn = el('button', 'btn-primary', t('library.newSetBtn'));
    newBtn.type = 'button';
    newBtn.appendChild(svgIcon(ICONS.plus, 16));
    newBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
    head.appendChild(newBtn);
    stack.appendChild(head);

    var toolbar = el('div', 'library-toolbar');
    var searchWrap = el('div', 'library-search-wrap');
    var searchInp = el('input', 'text-input');
    searchInp.type = 'search';
    searchInp.placeholder = t('library.searchPlaceholder');
    searchInp.setAttribute('aria-label', t('library.searchPlaceholder'));
    searchInp.value = query;
    searchInp.addEventListener('input', function () {
      if (handlers.onLibraryFilterChange) {
        handlers.onLibraryFilterChange({ query: searchInp.value, rerenderFull: false });
      }
    });
    searchWrap.appendChild(searchInp);
    toolbar.appendChild(searchWrap);

    var pills = el('div', 'filter-pills-row');
    var allBtn = el('button', 'filter-pill', t('library.filterAll'));
    allBtn.type = 'button';
    allBtn.setAttribute('aria-pressed', activeSubject === 'all' ? 'true' : 'false');
    allBtn.addEventListener('click', function () {
      if (handlers.onLibraryFilterChange) handlers.onLibraryFilterChange({ subject: 'all', rerenderFull: true });
    });
    pills.appendChild(allBtn);

    subjects.forEach(function (subj) {
      var sb = el('button', 'filter-pill', subj);
      sb.type = 'button';
      sb.setAttribute('aria-pressed', activeSubject.toLowerCase() === subj.toLowerCase() ? 'true' : 'false');
      sb.addEventListener('click', function () {
        if (handlers.onLibraryFilterChange) handlers.onLibraryFilterChange({ subject: subj, rerenderFull: true });
      });
      pills.appendChild(sb);
    });
    toolbar.appendChild(pills);
    stack.appendChild(toolbar);

    var slot = el('div', 'library-results-slot');
    slot.appendChild(buildLibraryBody(vm, appState, handlers));
    stack.appendChild(slot);

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('library', '.library-card');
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

    var outputFormat = state.studioOutputFormat === 'cards' || state.studioOutputFormat === 'cram'
      ? state.studioOutputFormat
      : 'test';
    var studySets = Array.isArray(state.studySets) ? state.studySets : [];
    var activeSet = state.activeSetId
      ? studySets.find(function (s) { return s.id === state.activeSetId; }) || null
      : null;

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

    var wideWrap = el('div', 'create-wide-wrap');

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
      wideWrap.appendChild(resume);
    }

    if (state.authBanner && state.authBanner.type === 'busy') {
      var cAuthBusy = el('div', 'inline-banner inline-banner--busy');
      var cAuthLeft = el('span', 'busy-indicator');
      cAuthLeft.appendChild(el('span', 'busy-dot'));
      cAuthLeft.appendChild(el('span', '', state.authBanner.message));
      cAuthBusy.appendChild(cAuthLeft);
      wideWrap.appendChild(cAuthBusy);
    } else if (state.authBanner && state.authBanner.type === 'success') {
      var cAuthOk = el('div', 'ai-connected-banner');
      cAuthOk.appendChild(svgIcon(ICONS.check, 16));
      cAuthOk.appendChild(el('span', '', state.authBanner.message));
      wideWrap.appendChild(cAuthOk);
    } else if (!state.aiConnected) {
      var alertStrip = el('div', 'create-alert-strip');
      var aLeft = el('div', 'create-alert-left');
      var aIcon = el('span', 'create-alert-icon');
      aIcon.appendChild(svgIcon(ICONS.alertCircle, 17));
      aLeft.appendChild(aIcon);
      aLeft.appendChild(el('span', '', t('create.connectStrip')));
      alertStrip.appendChild(aLeft);

      var aRight = el('div', 'banner-actions-row');
      var demoStripEnBtn = el('button', 'btn-secondary btn-compact', t('home.demoEnBtn'));
      demoStripEnBtn.type = 'button';
      demoStripEnBtn.addEventListener('click', function () { handlers.onLaunchDemo('en'); });
      aRight.appendChild(demoStripEnBtn);

      var demoStripSvBtn = el('button', 'btn-secondary btn-compact', t('home.demoSvBtn'));
      demoStripSvBtn.type = 'button';
      demoStripSvBtn.addEventListener('click', function () { handlers.onLaunchDemo('sv'); });
      aRight.appendChild(demoStripSvBtn);

      var connBtn = el('button', 'btn-primary btn-compact', t('home.connectBtn'));
      connBtn.type = 'button';
      connBtn.addEventListener('click', function () { handlers.onOpenConnectAI(connBtn); });
      aRight.appendChild(connBtn);
      alertStrip.appendChild(aRight);
      wideWrap.appendChild(alertStrip);
    }

    // Studio Layout: Distraction-Free Source Canvas (Left) + Docked 3-Step Inspector (Right)
    var grid = el('div', 'create-studio-grid');

    // LEFT COLUMN: Subject + Save to Library + Upload + Dropzone
    var notesCard = el('section', 'create-panel-card');
    var cardHead = el('h2', 'create-card-heading');
    var cardHeadIcon = el('span', 'create-card-heading-icon');
    cardHeadIcon.appendChild(svgIcon(ICONS.doc, 20));
    cardHead.appendChild(cardHeadIcon);
    cardHead.appendChild(el('span', '', t('create.materialLabel')));
    notesCard.appendChild(cardHead);

    var canvasTopRow = el('div', 'create-canvas-top-row');
    var subjWrap = el('div', 'field-group');
    var subjLabel = el('label', 'field-label', t('create.subjectLabel'));
    subjLabel.setAttribute('for', 'create-subject-input');
    subjWrap.appendChild(subjLabel);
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
    subjWrap.appendChild(subjInput);
    canvasTopRow.appendChild(subjWrap);

    var saveSetBtn = el('button', 'btn-secondary btn-compact', t('create.saveSetBtn'));
    saveSetBtn.type = 'button';

    var saveInline = el('div', 'study-sets-save-inline');
    saveInline.hidden = true;
    var saveInlineLabel = el('label', 'study-sets-save-label');
    saveInlineLabel.appendChild(el('span', 'visually-hidden', t('create.setTitleLabel')));
    var saveInlineInput = document.createElement('input');
    saveInlineInput.type = 'text';
    saveInlineInput.className = 'create-input study-sets-save-input';
    saveInlineInput.maxLength = 80;
    saveInlineInput.placeholder = t('create.saveSetTitlePlaceholder');
    saveInlineLabel.appendChild(saveInlineInput);
    saveInline.appendChild(saveInlineLabel);

    var saveConfirmBtn = el('button', 'btn-primary btn-compact', t('create.saveSetConfirm'));
    saveConfirmBtn.type = 'button';
    var saveCancelBtn = el('button', 'btn-secondary btn-compact', t('create.cancel'));
    saveCancelBtn.type = 'button';
    saveInline.appendChild(saveConfirmBtn);
    saveInline.appendChild(saveCancelBtn);

    function submitInlineSave() {
      var chosen = saveInlineInput.value.trim();
      if (!chosen) {
        saveInlineInput.focus();
        return;
      }
      saveInline.hidden = true;
      saveSetBtn.hidden = false;
      handlers.onSaveStudySet(chosen);
    }

    function cancelInlineSave() {
      saveInline.hidden = true;
      saveSetBtn.hidden = false;
      saveSetBtn.focus();
    }

    saveSetBtn.addEventListener('click', function () {
      var defaultTitle = state.config.subject || (state.notes ? state.notes.trim().split(/\n/)[0].slice(0, 48) : '');
      saveInlineInput.value = defaultTitle;
      saveSetBtn.hidden = true;
      saveInline.hidden = false;
      saveInlineInput.focus();
      if (typeof saveInlineInput.select === 'function') saveInlineInput.select();
    });
    saveConfirmBtn.addEventListener('click', submitInlineSave);
    saveCancelBtn.addEventListener('click', cancelInlineSave);
    saveInlineInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitInlineSave();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelInlineSave();
      }
    });

    canvasTopRow.appendChild(saveSetBtn);
    canvasTopRow.appendChild(saveInline);
    notesCard.appendChild(canvasTopRow);

    var uploadRow = el('div', 'create-upload-row');
    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.multiple = true;
    fileInput.accept = '.txt,.md,.csv,.pdf,.docx,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp';
    fileInput.className = 'visually-hidden';
    fileInput.id = 'create-file-input';
    uploadRow.appendChild(fileInput);

    var photoInput = document.createElement('input');
    photoInput.type = 'file';
    photoInput.multiple = true;
    photoInput.accept = 'image/png,image/jpeg,image/webp';
    photoInput.className = 'visually-hidden';
    photoInput.id = 'create-photo-input';
    uploadRow.appendChild(photoInput);

    var addMatBtn = el('button', 'create-add-btn');
    addMatBtn.type = 'button';
    addMatBtn.appendChild(svgIcon(ICONS.plus, 14));
    addMatBtn.appendChild(el('span', '', t('create.addMaterialBtn')));
    addMatBtn.addEventListener('click', function () { fileInput.click(); });
    uploadRow.appendChild(addMatBtn);

    var addPhotoBtn = el('button', 'create-add-btn');
    addPhotoBtn.type = 'button';
    addPhotoBtn.appendChild(svgIcon(ICONS.camera, 14));
    addPhotoBtn.appendChild(el('span', '', t('create.addPhotoBtn')));
    addPhotoBtn.addEventListener('click', function () { photoInput.click(); });
    uploadRow.appendChild(addPhotoBtn);

    var sampleBtn = el('button', 'btn-ghost', t('create.sampleBtn'));
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', handlers.onLoadSample);
    uploadRow.appendChild(sampleBtn);

    if ((state.notes && state.notes.trim().length > 0) || (state.attachedImages && state.attachedImages.length > 0)) {
      var clearBtn = el('button', 'btn-ghost', t('create.clearBtn'));
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', handlers.onClearNotes);
      uploadRow.appendChild(clearBtn);
    }
    notesCard.appendChild(uploadRow);

    if (Array.isArray(state.attachedImages) && state.attachedImages.length > 0) {
      var photoStrip = el('div', 'photo-strip');
      state.attachedImages.forEach(function (img) {
        var thumb = el('div', 'photo-thumb');
        var imgEl = document.createElement('img');
        imgEl.src = img.dataUrl;
        imgEl.alt = img.name;
        thumb.appendChild(imgEl);
        var rm = el('button', 'photo-remove-btn', '×');
        rm.type = 'button';
        rm.setAttribute('aria-label', t('create.removePhotoAria', { name: img.name }));
        rm.addEventListener('click', function () { handlers.onRemoveImage(img.id); });
        thumb.appendChild(rm);
        photoStrip.appendChild(thumb);
      });
      notesCard.appendChild(photoStrip);
    }

    var dropzone = el('div', 'notes-dropzone');
    var ta = document.createElement('textarea');
    ta.id = 'notes-textarea';
    ta.className = 'create-notes-textarea';
    ta.placeholder = t('create.notesPlaceholder');
    ta.value = state.notes;
    dropzone.appendChild(ta);
    dropzone.appendChild(el('p', 'dropzone-hint', t('create.dropHint')));
    notesCard.appendChild(dropzone);

    function autoGrowTextarea(node) {
      if (!node || typeof node.scrollHeight !== 'number' || typeof window.getComputedStyle !== 'function') return;
      node.style.height = 'auto';
      var nextH = Math.max(220, Math.min(440, node.scrollHeight));
      node.style.height = nextH + 'px';
    }
    if (ta.value) autoGrowTextarea(ta);

    var metaRow = el('div', 'notes-meta-row');
    var countText = el('span');
    var hintText = el('span', 'length-warning');
    function updateMeta(val) {
      var trimmedLen = val.trim().length;
      var words = app.Ingest && typeof app.Ingest.countWordsFast === 'function'
        ? app.Ingest.countWordsFast(val)
        : (trimmedLen ? val.trim().split(/\s+/).length : 0);
      var wordLabel = words === 1 ? t('create.wordSingle') : t('create.wordPlural', { count: words });
      countText.textContent = wordLabel + ' · ' + t('create.charPlural', { count: val.length });
      if (trimmedLen > 0 && trimmedLen < 80 && (!state.attachedImages || state.attachedImages.length === 0)) {
        hintText.textContent = t('create.hintShort');
      } else if (val.length > 14000) {
        hintText.textContent = t('create.hintLong');
      } else {
        hintText.textContent = '';
      }
    }
    updateMeta(state.notes);
    ta.addEventListener('input', function () {
      autoGrowTextarea(ta);
      updateMeta(ta.value);
      handlers.onNotesInput(ta.value);
    });

    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files.length > 0) {
        handlers.onIngestFiles(fileInput.files);
      }
      fileInput.value = '';
    });
    photoInput.addEventListener('change', function () {
      if (photoInput.files && photoInput.files.length > 0) {
        handlers.onIngestFiles(photoInput.files);
      }
      photoInput.value = '';
    });

    dropzone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropzone.classList.add('notes-dropzone--over');
    });
    dropzone.addEventListener('dragleave', function () {
      dropzone.classList.remove('notes-dropzone--over');
    });
    dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropzone.classList.remove('notes-dropzone--over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handlers.onIngestFiles(e.dataTransfer.files);
      }
    });

    metaRow.appendChild(countText);
    metaRow.appendChild(hintText);
    notesCard.appendChild(metaRow);
    grid.appendChild(notesCard);

    // RIGHT COLUMN: Docked 3-Step Studio Inspector
    var cfgCard = el('section', 'create-panel-card');
    var cfgHead = el('h2', 'create-card-heading');
    cfgHead.appendChild(el('span', '', t('create.cardTitle')));
    cfgCard.appendChild(cfgHead);

    // Step 1: Output Format Segmented Control
    var formatGroup = el('div', 'field-group');
    formatGroup.appendChild(el('span', 'field-label', t('create.studioStepFormat')));
    var formatSeg = el('div', 'studio-format-segmented');
    [
      { id: 'test', label: t('create.formatTest') },
      { id: 'cards', label: t('create.formatCards') },
      { id: 'cram', label: t('create.formatCram') }
    ].forEach(function (fmt) {
      var segBtn = el('button', 'studio-seg-btn', fmt.label);
      segBtn.type = 'button';
      segBtn.setAttribute('aria-pressed', outputFormat === fmt.id ? 'true' : 'false');
      segBtn.addEventListener('click', function () {
        if (handlers.onChangeStudioFormat) handlers.onChangeStudioFormat(fmt.id);
      });
      formatSeg.appendChild(segBtn);
    });
    formatGroup.appendChild(formatSeg);
    cfgCard.appendChild(formatGroup);

    var timerInput = null;

    if (outputFormat === 'test') {
      // Step 2: Essential Practice Test Controls
      var step2Label = el('span', 'field-label', t('create.studioStepOptions'));
      cfgCard.appendChild(step2Label);

      var modeGroup = el('div', 'field-group');
      var modeSeg = el('div', 'mode-segmented');
      var modeHint = el('p', 'field-hint', state.config.studyMode === 'exam' ? t('create.modeExamHint') : t('create.modeTutorHint'));
      [
        { value: 'tutor', label: t('create.modeTutor') },
        { value: 'exam', label: t('create.modeExam') }
      ].forEach(function (mItem) {
        var mOpt = el('label', 'theme-seg-option');
        var mInp = document.createElement('input');
        mInp.type = 'radio';
        mInp.name = 'studyMode';
        mInp.value = mItem.value;
        mInp.checked = (state.config.studyMode || 'tutor') === mItem.value;
        mInp.addEventListener('change', function () {
          handlers.onConfigChange({ studyMode: mItem.value });
          modeHint.textContent = mItem.value === 'exam' ? t('create.modeExamHint') : t('create.modeTutorHint');
          if (mItem.value === 'exam' && timerInput && !timerInput.value) {
            timerInput.value = '15';
          }
        });
        mOpt.appendChild(mInp);
        mOpt.appendChild(el('span', 'theme-seg-label', mItem.label));
        modeSeg.appendChild(mOpt);
      });
      modeGroup.appendChild(modeSeg);
      modeGroup.appendChild(modeHint);
      cfgCard.appendChild(modeGroup);

      var countGroup = el('div', 'field-group');
      countGroup.appendChild(el('span', 'field-label', t('create.countLabel')));
      var countGrid = el('div', 'seg-count-grid');
      [5, 10, 15, 20].forEach(function (cnt) {
        var cOpt = el('label', 'seg-pill-option');
        var cInp = document.createElement('input');
        cInp.type = 'radio';
        cInp.name = 'questionCount';
        cInp.value = String(cnt);
        cInp.checked = Number(state.config.questionCount) === cnt;
        cInp.addEventListener('change', function () {
          handlers.onConfigChange({ questionCount: cnt });
        });
        cOpt.appendChild(cInp);
        cOpt.appendChild(el('span', 'seg-pill-label', String(cnt)));
        countGrid.appendChild(cOpt);
      });
      countGroup.appendChild(countGrid);
      cfgCard.appendChild(countGroup);

      var diffGroup = el('div', 'field-group');
      diffGroup.appendChild(el('span', 'field-label', t('create.difficultyLabel')));
      var diffGrid = el('div', 'diff-pill-grid');
      [
        { value: 'balanced', badge: '≈', label: t('create.diffMixedPill') },
        { value: 'E', badge: 'E', label: t('create.diffEPill') },
        { value: 'C', badge: 'C', label: t('create.diffCPill') },
        { value: 'A', badge: 'A', label: t('create.diffAPill') }
      ].forEach(function (d) {
        var dOpt = el('label', 'diff-pill-option');
        var dInp = document.createElement('input');
        dInp.type = 'radio';
        dInp.name = 'difficultyLevel';
        dInp.value = d.value;
        dInp.checked = (state.config.difficultyLevel || 'balanced') === d.value;
        dInp.addEventListener('change', function () {
          handlers.onConfigChange({ difficultyLevel: d.value });
        });
        var dLbl = el('span', 'diff-pill-label');
        dLbl.appendChild(el('span', 'diff-badge-chip diff-badge-chip--' + d.value, d.badge));
        dLbl.appendChild(el('span', '', d.label));
        dOpt.appendChild(dInp);
        dOpt.appendChild(dLbl);
        diffGrid.appendChild(dOpt);
      });
      diffGroup.appendChild(diffGrid);
      cfgCard.appendChild(diffGroup);

      // Step 3: Collapsed "More options" Disclosure
      var moreDetails = document.createElement('details');
      moreDetails.className = 'studio-more-options';
      moreDetails.open = false;
      var moreSummary = document.createElement('summary');
      moreSummary.textContent = t('create.studioMoreOptions');
      moreDetails.appendChild(moreSummary);

      var moreFields = el('div', 'studio-more-fields');

      var mixGroup = el('div', 'field-group');
      mixGroup.appendChild(el('span', 'field-label', t('create.mixLabel')));
      var formatPills = el('div', 'create-format-pills');
      [
        { value: 'mixed', label: t('create.mixMixed') },
        { value: 'varied', label: t('create.mixVaried') },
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
      mixGroup.appendChild(formatPills);
      moreFields.appendChild(mixGroup);

      var row2 = el('div', 'form-grid-2');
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
      row2.appendChild(levelGroup);

      var gradeGroup = el('div', 'field-group');
      var gradeLabel = el('label', 'field-label', t('create.gradeLabel'));
      gradeLabel.setAttribute('for', 'create-grade-select');
      gradeGroup.appendChild(gradeLabel);
      var gradeSelect = document.createElement('select');
      gradeSelect.id = 'create-grade-select';
      gradeSelect.className = 'create-select';
      populateGradeSelect(gradeSelect, state.config.schoolLevel || '', state.config.gradeLevel || '');
      gradeGroup.appendChild(gradeSelect);
      row2.appendChild(gradeGroup);

      levelSelect.addEventListener('change', function () {
        var lvl = levelSelect.value;
        populateGradeSelect(gradeSelect, lvl, '');
        handlers.onConfigChange({ schoolLevel: lvl, gradeLevel: '' });
      });
      gradeSelect.addEventListener('change', function () {
        handlers.onConfigChange({ gradeLevel: gradeSelect.value });
      });
      moreFields.appendChild(row2);

      var timerGroup = el('div', 'field-group');
      var timerLabel = el('label', 'field-label', t('create.timerLabel'));
      timerLabel.setAttribute('for', 'create-timer-input');
      timerGroup.appendChild(timerLabel);
      timerInput = document.createElement('input');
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
      moreFields.appendChild(timerGroup);

      moreDetails.appendChild(moreFields);
      cfgCard.appendChild(moreDetails);

      var createBtn = el('button', 'btn-primary', state.busyMessage ? t('create.creatingBtn') : t('create.submitBtn'));
      createBtn.type = 'button';
      createBtn.disabled = Boolean(state.busyMessage);
      if (!state.busyMessage) createBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      createBtn.addEventListener('click', handlers.onCreateTest);
      cfgCard.appendChild(createBtn);
    } else if (outputFormat === 'cards') {
      cfgCard.appendChild(el('p', 'field-hint', t('create.cardsHelp')));
      var fcModeBtn = el('button', 'btn-primary', state.busyMessage ? t('create.creatingBtn') : t('create.ctaCards'));
      fcModeBtn.type = 'button';
      fcModeBtn.disabled = Boolean(state.busyMessage);
      if (!state.busyMessage) fcModeBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      fcModeBtn.addEventListener('click', handlers.onGenerateFlashcards);
      cfgCard.appendChild(fcModeBtn);

      if (activeSet && Array.isArray(activeSet.flashcards) && activeSet.flashcards.length > 0) {
        var openFcBtn = el('button', 'btn-secondary btn-compact', t('create.openFlashcardsBtn'));
        openFcBtn.type = 'button';
        openFcBtn.disabled = Boolean(state.busyMessage);
        openFcBtn.addEventListener('click', function () { handlers.onOpenFlashcards(activeSet.id); });
        cfgCard.appendChild(openFcBtn);
      }
    } else {
      cfgCard.appendChild(el('p', 'field-hint', t('create.cramHelp')));
      var cramModeBtn = el('button', 'btn-primary', state.busyMessage ? t('create.creatingBtn') : t('create.ctaCram'));
      cramModeBtn.type = 'button';
      cramModeBtn.disabled = Boolean(state.busyMessage);
      if (!state.busyMessage) cramModeBtn.appendChild(svgIcon(ICONS.arrowRight, 16));
      cramModeBtn.addEventListener('click', handlers.onGenerateCramSheet);
      cfgCard.appendChild(cramModeBtn);

      if (activeSet && activeSet.cramSheet) {
        var openCramBtn = el('button', 'btn-secondary btn-compact', t('create.openCramSheetBtn'));
        openCramBtn.type = 'button';
        openCramBtn.disabled = Boolean(state.busyMessage);
        openCramBtn.addEventListener('click', function () { handlers.onOpenCramSheet(activeSet.id); });
        cfgCard.appendChild(openCramBtn);
      }
    }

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
      cfgCard.appendChild(busy);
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
      cfgCard.appendChild(errBanner);
    }

    grid.appendChild(cfgCard);
    wideWrap.appendChild(grid);
    frag.appendChild(wideWrap);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('create', '.create-panel-card');
  }

  function isQuestionAnswered(item, answers, grades) {
    if (grades && grades[item.id]) return true;
    var a = answers && answers[item.id];
    if (!a) return false;
    if (item.type === 'multiple_choice') return typeof a.selectedIndex === 'number';
    if (item.type === 'true_false') return typeof a.selectedBool === 'boolean';
    return Boolean(a.text && a.text.trim());
  }

  function updateStudyProgressInPlace(state) {
    if (!state || !state.exam) return;
    var isExamMode = state.config && state.config.studyMode === 'exam';
    var effectiveGrades = isExamMode ? null : state.grades;
    var total = state.exam.questions.length;
    var answeredCount = state.exam.questions.filter(function (item) {
      return isQuestionAnswered(item, state.answers, effectiveGrades);
    }).length;
    var counterEl = document.getElementById('study-answered-count');
    if (counterEl) {
      counterEl.textContent = t('study.aProgress', { answered: answeredCount, total: total });
    }
    var dots = document.querySelectorAll('.question-nav-strip .q-dot');
    for (var i = 0; i < state.exam.questions.length; i++) {
      var dot = dots[i];
      if (!dot) continue;
      var item = state.exam.questions[i];
      var itemGrade = effectiveGrades ? effectiveGrades[item.id] : null;
      if (itemGrade) {
        dot.setAttribute('data-state', itemGrade.verdict);
      } else if (isQuestionAnswered(item, state.answers, effectiveGrades)) {
        dot.setAttribute('data-state', 'answered');
      } else {
        dot.removeAttribute('data-state');
      }
    }
  }

  function buildFocusThemeButton() {
    var currentPref = normalizeThemePref(document.documentElement.getAttribute('data-theme-pref'));
    var iconKey = currentPref === 'light' ? 'sun' : currentPref === 'dark' ? 'moon' : 'themeAuto';
    var ariaText = t('theme.cycleAria', { mode: t('theme.' + currentPref) });
    var btn = el('button', 'focus-theme-btn');
    btn.type = 'button';
    btn.appendChild(svgIcon(ICONS[iconKey], 16));
    btn.setAttribute('aria-label', ariaText);
    btn.setAttribute('title', ariaText);
    btn.addEventListener('click', function () {
      var pref = normalizeThemePref(document.documentElement.getAttribute('data-theme-pref'));
      var next = nextThemePref(pref);
      if (modalHandlers && modalHandlers.onChangeTheme) {
        modalHandlers.onChangeTheme(next);
      } else {
        applyTheme(next);
      }
    });
    return btn;
  }

  function buildFocusBar(opts) {
    var bar = el('header', 'focus-bar');
    var left = el('div', 'focus-bar-left');

    var exitBtn = el('button', 'focus-exit-btn');
    exitBtn.type = 'button';
    exitBtn.appendChild(svgIcon(ICONS.arrowLeft, 15));
    exitBtn.appendChild(el('span', '', (opts && opts.exitLabel) || t('focus.exit')));
    if (opts && opts.exitTitle) exitBtn.setAttribute('title', opts.exitTitle);
    exitBtn.addEventListener('click', function () {
      if (opts && typeof opts.onExit === 'function') opts.onExit();
    });
    left.appendChild(exitBtn);
    left.appendChild(el('h1', 'focus-title', (opts && opts.title) || ''));
    if (opts && Array.isArray(opts.badges)) {
      opts.badges.forEach(function (badgeNode) {
        if (badgeNode) left.appendChild(badgeNode);
      });
    }
    bar.appendChild(left);

    if (opts && Array.isArray(opts.centerNodes) && opts.centerNodes.length > 0) {
      var center = el('div', 'focus-bar-center');
      opts.centerNodes.forEach(function (cn) {
        if (cn) center.appendChild(cn);
      });
      bar.appendChild(center);
    }

    var right = el('div', 'focus-bar-right');
    if (opts && Array.isArray(opts.rightNodes)) {
      opts.rightNodes.forEach(function (rn) {
        if (rn) right.appendChild(rn);
      });
    }
    right.appendChild(buildFocusThemeButton());
    bar.appendChild(right);
    return bar;
  }

  function renderStudyView(state, handlers) {
    var exam = state.exam;
    var total = exam.questions.length;
    var q = exam.questions[state.currentIndex];
    var ans = state.answers[q.id] || {};
    var isExamMode = state.config && state.config.studyMode === 'exam';
    var grade = isExamMode ? null : state.grades[q.id];
    var answeredCount = exam.questions.filter(function (item) {
      return isQuestionAnswered(item, state.answers, isExamMode ? null : state.grades);
    }).length;
    var hasNotes = Boolean(state.notes && state.notes.trim());
    var notesOpen = Boolean(state.notesDrawerOpen && hasNotes);
    var isBookmarked = Boolean(state.bookmarks && state.bookmarks[q.id]);

    setDocumentTitle(t('title.study', { current: state.currentIndex + 1, total: total }));
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();

    var focusBadges = [];
    if (state.isReDrill) {
      focusBadges.push(el('span', 'focus-mode-pill', t('study.reDrillBadge')));
    }
    if (isExamMode) {
      focusBadges.push(el('span', 'focus-mode-pill focus-mode-pill--exam', t('study.examModeBadge')));
    }
    if (state.isDemo) {
      focusBadges.push(el('span', 'focus-mode-pill', t('study.demoBadge')));
    }

    var progressBtn = el('button', 'focus-progress-btn');
    progressBtn.type = 'button';
    progressBtn.setAttribute('aria-expanded', state.studyPopoverOpen ? 'true' : 'false');
    progressBtn.setAttribute('aria-label', t('focus.popoverAria'));
    progressBtn.appendChild(el('span', '', t('study.qProgress', { current: state.currentIndex + 1, total: total })));
    progressBtn.appendChild(svgIcon(ICONS.chevronDown, 14));

    var popover = el('div', 'study-q-popover');
    popover.hidden = !state.studyPopoverOpen;

    var popHead = el('div', 'study-q-popover-head');
    popHead.appendChild(el('span', '', t('study.qNavAria')));
    var ansSpan = el('span', '', t('study.aProgress', { answered: answeredCount, total: total }));
    ansSpan.id = 'study-answered-count';
    popHead.appendChild(ansSpan);
    popover.appendChild(popHead);

    var progTrack = el('div', 'progress-track');
    var progFill = el('div', 'progress-fill');
    progFill.style.transform = 'scaleX(' + ((state.currentIndex + 1) / total) + ')';
    progTrack.appendChild(progFill);
    popover.appendChild(progTrack);

    var navStrip = el('div', 'question-nav-strip');
    navStrip.setAttribute('role', 'navigation');
    navStrip.setAttribute('aria-label', t('study.qNavAria'));
    exam.questions.forEach(function (item, idx) {
      var dot = el('button', 'q-dot', String(idx + 1));
      dot.type = 'button';
      if (idx === state.currentIndex) dot.setAttribute('aria-current', 'step');
      var itemGrade = isExamMode ? null : state.grades[item.id];
      if (itemGrade) dot.setAttribute('data-state', itemGrade.verdict);
      else if (isQuestionAnswered(item, state.answers, isExamMode ? null : state.grades)) {
        dot.setAttribute('data-state', 'answered');
      }
      dot.setAttribute('aria-label', t('study.qLabelAria', { num: idx + 1 }));
      dot.addEventListener('click', function () { handlers.onSelectQuestion(idx); });
      navStrip.appendChild(dot);
    });
    popover.appendChild(navStrip);

    progressBtn.addEventListener('click', function () {
      if (handlers.onToggleStudyPopover) {
        handlers.onToggleStudyPopover();
      } else {
        popover.hidden = !popover.hidden;
        progressBtn.setAttribute('aria-expanded', popover.hidden ? 'false' : 'true');
      }
    });

    var focusRightNodes = [];
    if (typeof state.timerEndsAt === 'number') {
      var rem = state.timerEndsAt - Date.now();
      var timerPill = el('span', 'study-timer-pill' + (rem <= 120000 ? ' study-timer-pill--low' : ''),
        rem > 0 ? t('study.timeLeft', { time: formatCountdownMs(rem) }) : t('study.timeUp'));
      timerPill.id = 'study-timer-pill';
      focusRightNodes.push(timerPill);
    }

    if (app.Ingest && app.Ingest.isSpeechSupported()) {
      var listenBtn = el('button', 'btn-secondary btn-compact');
      listenBtn.type = 'button';
      listenBtn.id = 'study-listen-btn';
      listenBtn.appendChild(svgIcon(ICONS.volume, 15));
      listenBtn.appendChild(el('span', '', state.isSpeaking ? t('study.stopListenBtn') : t('study.listenBtn')));
      listenBtn.addEventListener('click', function () {
        var spoken = q.prompt + (q.type === 'multiple_choice' && q.options ? '. ' + q.options.map(function (o, idx) { return LETTERS[idx] + ': ' + o; }).join('. ') : '');
        handlers.onToggleSpeak(spoken, exam.detectedLanguage);
      });
      focusRightNodes.push(listenBtn);
    }

    if (hasNotes) {
      var refBtn = el('button', 'btn-secondary btn-compact focus-notes-btn', t('focus.notes'));
      refBtn.type = 'button';
      refBtn.setAttribute('aria-pressed', notesOpen ? 'true' : 'false');
      refBtn.setAttribute('aria-expanded', notesOpen ? 'true' : 'false');
      refBtn.addEventListener('click', function () {
        if (handlers.onToggleNotesDrawer) handlers.onToggleNotesDrawer();
        else if (handlers.onOpenNotesRef) handlers.onOpenNotesRef(refBtn);
      });
      focusRightNodes.push(refBtn);
    }

    frag.appendChild(buildFocusBar({
      title: exam.examTitle,
      exitLabel: t('focus.exit'),
      exitTitle: t('study.saveExit'),
      onExit: function () {
        if (handlers.onExitFocusMode) handlers.onExitFocusMode();
        else if (handlers.onBackToNotes) handlers.onBackToNotes();
      },
      badges: focusBadges,
      centerNodes: [progressBtn, popover],
      rightNodes: focusRightNodes
    }));

    var workspace = el('div', 'study-workspace');
    var splitLayout = el('div', 'study-split-layout');
    splitLayout.setAttribute('data-notes-open', notesOpen ? 'true' : 'false');

    var questionPane = el('div', 'study-question-pane');
    var sheet = el('section', 'study-question-card');
    var meta = el('div', 'question-meta-row');
    var metaLeft = el('div', 'question-meta-left');
    metaLeft.appendChild(el('span', 'topic-chip', q.topicTag));
    var typeStr = q.type === 'multiple_choice' ? t('study.typeMc')
      : q.type === 'true_false' ? t('study.typeTrueFalse')
      : q.type === 'fill_blank' ? t('study.typeFillBlank')
      : t('study.typeShort');
    metaLeft.appendChild(el('span', 'type-label', typeStr));
    meta.appendChild(metaLeft);

    var bmBtn = el('button', 'q-bookmark-btn');
    bmBtn.type = 'button';
    bmBtn.setAttribute('aria-pressed', isBookmarked ? 'true' : 'false');
    bmBtn.appendChild(svgIcon(ICONS.bookmark, 14));
    bmBtn.appendChild(el('span', '', isBookmarked ? t('study.bookmarked') : t('study.bookmark')));
    bmBtn.addEventListener('click', function () {
      if (handlers.onToggleBookmark) handlers.onToggleBookmark(q.id);
    });
    meta.appendChild(bmBtn);
    sheet.appendChild(meta);

    sheet.appendChild(formattedEl('h2', 'question-prompt', q.prompt));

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
          input.addEventListener('change', function () {
            handlers.onSelectMCOption(q.id, idx);
            updateStudyProgressInPlace(state);
          });
          label.appendChild(input);
          var mcKeycap = el('span', 'mc-keycap', LETTERS[idx]);
          mcKeycap.setAttribute('aria-hidden', 'true');
          label.appendChild(mcKeycap);
          label.appendChild(formattedEl('span', '', opt));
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
          main.appendChild(formattedEl('span', '', opt));
          li.appendChild(main);

          if (isCorrectOpt) li.appendChild(el('span', 'mc-tag', t('study.correctOpt')));
          else if (isSelectedOpt) li.appendChild(el('span', 'mc-tag', t('study.yourChoice')));
          reviewList.appendChild(li);
        });
        sheet.appendChild(reviewList);
      }
    } else if (q.type === 'true_false') {
      var tfItems = [
        { val: true, key: 'T', label: t('study.trueLabel') },
        { val: false, key: 'F', label: t('study.falseLabel') }
      ];
      if (!grade) {
        var tfBox = el('div', 'mc-options');
        tfItems.forEach(function (tf) {
          var tfLabel = el('label', 'mc-option-label');
          var tfInput = document.createElement('input');
          tfInput.type = 'radio';
          tfInput.className = 'mc-option-input';
          tfInput.name = 'tf-' + q.id;
          tfInput.checked = ans.selectedBool === tf.val;
          tfInput.addEventListener('change', function () {
            handlers.onSelectTrueFalse(q.id, tf.val);
            updateStudyProgressInPlace(state);
          });
          tfLabel.appendChild(tfInput);
          var tfKeycap = el('span', 'mc-keycap', tf.key);
          tfKeycap.setAttribute('aria-hidden', 'true');
          tfLabel.appendChild(tfKeycap);
          tfLabel.appendChild(el('span', '', tf.label));
          tfBox.appendChild(tfLabel);
        });
        sheet.appendChild(tfBox);
      } else {
        var tfRev = el('ul', 'mc-review-list');
        tfItems.forEach(function (tf) {
          var isC = tf.val === q.correctBool;
          var isS = grade.selectedBool === tf.val;
          var tCls = 'mc-review-item' + (isC ? ' mc-review-item--correct' : isS ? ' mc-review-item--wrong-selected' : '');
          var tLi = el('li', tCls);
          var tMain = el('div', 'mc-review-main');
          tMain.appendChild(el('span', 'mc-letter', tf.key + '.'));
          tMain.appendChild(el('span', '', tf.label));
          tLi.appendChild(tMain);
          if (isC) tLi.appendChild(el('span', 'mc-tag', t('study.correctOpt')));
          else if (isS) tLi.appendChild(el('span', 'mc-tag', t('study.yourChoice')));
          tfRev.appendChild(tLi);
        });
        sheet.appendChild(tfRev);
      }
    } else {
      if (!grade) {
        var sa = el('div', 'sa-block');
        var saLabel = el('label', 'field-label', q.type === 'fill_blank' ? t('study.typeFillBlank') : t('study.writtenLabel'));
        saLabel.setAttribute('for', 'sa-input-' + q.id);
        sa.appendChild(saLabel);

        if (q.type === 'fill_blank') {
          var inp = document.createElement('input');
          inp.type = 'text';
          inp.id = 'sa-input-' + q.id;
          inp.className = 'text-input';
          inp.placeholder = t('study.fillPlaceholder');
          inp.value = ans.text || '';
          inp.disabled = Boolean(state.busyMessage);
          inp.addEventListener('input', function () {
            handlers.onShortAnswerInput(q.id, inp.value);
            updateStudyProgressInPlace(state);
          });
          sa.appendChild(inp);
        } else {
          var ta = document.createElement('textarea');
          ta.id = 'sa-input-' + q.id;
          ta.className = 'text-input answer-textarea';
          ta.placeholder = t('study.writtenPlaceholder');
          ta.value = ans.text || '';
          ta.disabled = Boolean(state.busyMessage);
          ta.addEventListener('input', function () {
            handlers.onShortAnswerInput(q.id, ta.value);
            updateStudyProgressInPlace(state);
          });
          sa.appendChild(ta);
        }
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

      feedback.appendChild(formattedEl('p', 'feedback-copy', grade.feedback || q.explanation));

      if (q.type === 'short_answer' || q.type === 'fill_blank') {
        var hasMatched = Array.isArray(grade.matchedPoints) && grade.matchedPoints.length > 0;
        var hasMissing = Array.isArray(grade.missingPoints) && grade.missingPoints.length > 0;
        if (hasMatched || hasMissing) {
          var cols = el('div', 'rubric-columns');
          if (hasMatched) {
            var c1 = el('div');
            c1.appendChild(el('p', 'rubric-heading', t('study.included')));
            var ul1 = el('ul', 'rubric-list');
            grade.matchedPoints.forEach(function (pt) { ul1.appendChild(formattedEl('li', '', pt)); });
            c1.appendChild(ul1);
            cols.appendChild(c1);
          }
          if (hasMissing) {
            var c2 = el('div');
            c2.appendChild(el('p', 'rubric-heading', t('study.missing')));
            var ul2 = el('ul', 'rubric-list');
            grade.missingPoints.forEach(function (pt) { ul2.appendChild(formattedEl('li', '', pt)); });
            c2.appendChild(ul2);
            cols.appendChild(c2);
          }
          feedback.appendChild(cols);
        }

        if (grade.verdict !== 'correct' && grade.correctedAnswer) {
          var modelP = el('p', 'feedback-copy');
          modelP.appendChild(el('strong', '', t('study.suggested')));
          modelP.appendChild(formattedEl('span', '', grade.correctedAnswer));
          feedback.appendChild(modelP);
        }
      }

      if (q.sourceExcerpt) {
        var quote = el('p', 'source-quote');
        quote.appendChild(el('strong', '', t('study.fromNotes')));
        quote.appendChild(formattedEl('span', '', '“' + q.sourceExcerpt + '”'));
        feedback.appendChild(quote);
      }

      sheet.appendChild(feedback);
      if (state.justGradedQuestionId === q.id) {
        app.Motion.animateFeedbackPop(feedback);
      }
    } else if (isExamMode) {
      sheet.appendChild(el('p', 'shortcuts-hint', t('study.examWithheldHint')));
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
        var studySettingsBtn = el('button', 'btn-secondary btn-compact', t('create.checkSettings'));
        studySettingsBtn.type = 'button';
        studySettingsBtn.addEventListener('click', function () { handlers.onOpenConnectAI(studySettingsBtn); });
        errActs.appendChild(studySettingsBtn);
      }
      err.appendChild(errActs);
      sheet.appendChild(err);
    }

    var isLast = state.currentIndex === total - 1;
    var allAnswered = answeredCount === total;
    var footer = el('div', 'study-footer');
    var nav = el('div', 'study-nav-pair');
    if (state.currentIndex > 0) {
      var prev = el('button', 'btn-secondary', t('study.prev'));
      prev.type = 'button';
      prev.disabled = Boolean(state.busyMessage);
      prev.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex - 1); });
      nav.appendChild(prev);
    }
    var showCheck = !isExamMode && !grade;
    if (showCheck) {
      var check = el('button', 'btn-primary', t('study.check'));
      check.type = 'button';
      check.disabled = Boolean(state.busyMessage);
      check.addEventListener('click', function () { handlers.onCheckAnswer(q.id); });
      nav.appendChild(check);
      if (state.currentIndex < total - 1) {
        var skipBtn = el('button', 'btn-ghost', t('study.skip'));
        skipBtn.type = 'button';
        skipBtn.disabled = Boolean(state.busyMessage);
        skipBtn.addEventListener('click', function () {
          if (handlers.onSkipQuestion) handlers.onSkipQuestion();
          else handlers.onSelectQuestion(state.currentIndex + 1);
        });
        nav.appendChild(skipBtn);
      }
    } else if (state.currentIndex < total - 1) {
      var next = el('button', 'btn-primary', t('study.next'));
      next.type = 'button';
      next.disabled = Boolean(state.busyMessage);
      next.addEventListener('click', function () { handlers.onSelectQuestion(state.currentIndex + 1); });
      nav.appendChild(next);
    }
    footer.appendChild(nav);

    var allComplete = isExamMode ? answeredCount === total : Object.keys(state.grades || {}).length === total;
    var fin = el('button', allComplete ? 'btn-primary' : 'btn-ghost', t('study.finish'));
    fin.type = 'button';
    fin.disabled = Boolean(state.busyMessage);
    fin.addEventListener('click', handlers.onFinishTest);
    footer.appendChild(fin);
    sheet.appendChild(footer);
    sheet.appendChild(el('p', 'shortcuts-hint', t('study.shortcutsHint')));

    questionPane.appendChild(sheet);
    splitLayout.appendChild(questionPane);

    if (notesOpen) {
      var drawer = el('aside', 'study-notes-drawer');
      drawer.setAttribute('aria-label', t('study.notesDrawerTitle'));
      var drawerHead = el('div', 'study-notes-drawer-head');
      drawerHead.appendChild(el('h2', 'study-notes-drawer-title', t('study.notesDrawerTitle')));
      var drawerCloseBtn = el('button', 'btn-ghost btn-compact', t('study.hideNotesBtn'));
      drawerCloseBtn.type = 'button';
      drawerCloseBtn.addEventListener('click', function () {
        if (handlers.onToggleNotesDrawer) handlers.onToggleNotesDrawer();
      });
      drawerHead.appendChild(drawerCloseBtn);
      drawer.appendChild(drawerHead);
      drawer.appendChild(formattedEl('div', 'study-notes-drawer-body', state.notes));
      splitLayout.appendChild(drawer);
    }

    workspace.appendChild(splitLayout);
    frag.appendChild(workspace);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('study');
  }

  function buildScoreRing(percentage) {
    var wrap = el('div', 'score-ring-wrap');
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'score-ring-svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('aria-hidden', 'true');

    if (percentage >= 80) {
      var defs = document.createElementNS(SVG_NS, 'defs');
      var grad = document.createElementNS(SVG_NS, 'linearGradient');
      grad.setAttribute('id', 'score-ring-forest-grad');
      grad.setAttribute('x1', '0%');
      grad.setAttribute('y1', '0%');
      grad.setAttribute('x2', '100%');
      grad.setAttribute('y2', '100%');
      var stop1 = document.createElementNS(SVG_NS, 'stop');
      stop1.setAttribute('offset', '0%');
      stop1.setAttribute('stop-color', '#2E5144');
      var stop2 = document.createElementNS(SVG_NS, 'stop');
      stop2.setAttribute('offset', '100%');
      stop2.setAttribute('stop-color', '#059669');
      grad.appendChild(stop1);
      grad.appendChild(stop2);
      defs.appendChild(grad);
      svg.appendChild(defs);
    }

    var r = 33;
    var circ = 2 * Math.PI * r;
    var track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('class', 'score-ring-track');
    track.setAttribute('cx', '40');
    track.setAttribute('cy', '40');
    track.setAttribute('r', String(r));
    svg.appendChild(track);

    var arcCls = 'score-ring-arc' + (percentage < 60 ? ' score-ring-arc--low' : percentage < 80 ? ' score-ring-arc--mid' : '');
    var arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('class', arcCls);
    if (percentage >= 80) {
      arc.style.stroke = 'url(#score-ring-forest-grad)';
    }
    arc.setAttribute('cx', '40');
    arc.setAttribute('cy', '40');
    arc.setAttribute('r', String(r));
    arc.setAttribute('stroke-dasharray', circ.toFixed(2));
    var targetOffset = circ * (1 - Math.max(0, Math.min(100, percentage)) / 100);

    var reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      arc.setAttribute('stroke-dashoffset', circ.toFixed(2));
      window.requestAnimationFrame(function () {
        arc.setAttribute('stroke-dashoffset', targetOffset.toFixed(2));
      });
    } else {
      arc.setAttribute('stroke-dashoffset', targetOffset.toFixed(2));
    }
    svg.appendChild(arc);

    wrap.appendChild(svg);
    wrap.appendChild(el('span', 'score-ring-label', percentage + '%'));
    return wrap;
  }

  function renderResultsView(state, summary, handlers) {
    setDocumentTitle(t('title.results'));
    updateSidebarNav(state.viewingHistoryId ? 'progress' : 'create');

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

    var hasWeakReDrill = summary.weakTopics.length > 0 && state.notes && state.notes.trim();
    if (hasWeakReDrill) {
      var reDrillBanner = el('div', 'results-redrill-banner');
      var bannerText = el('div');
      bannerText.appendChild(el('p', 'banner-title', t('results.reDrillBannerTitle')));
      bannerText.appendChild(el('p', 'banner-sub', t('results.reDrillBannerDesc', {
        topics: summary.weakTopics.map(function (w) { return w.topicTag + ' (' + w.percentage + '%)'; }).join(', ')
      })));
      reDrillBanner.appendChild(bannerText);

      var bannerReDrillBtn = el('button', 'btn-primary', t('results.practiceWeak', { count: summary.weakTopics.length }));
      bannerReDrillBtn.type = 'button';
      bannerReDrillBtn.addEventListener('click', function () {
        handlers.onStartReDrill(summary.weakTopics.map(function (w) { return w.topicTag; }));
      });
      reDrillBanner.appendChild(bannerReDrillBtn);
      sheet.appendChild(reDrillBanner);
    }

    var hero = el('div', 'score-hero');
    var heroLeft = el('div', 'activity-card-left');
    heroLeft.appendChild(buildScoreRing(summary.percentage));
    var scoreWrap = el('div');
    var gradeTone = summary.percentage >= 80 ? 'grade-badge--strong' : summary.percentage >= 60 ? 'grade-badge--mid' : 'grade-badge--low';
    var badgeLine = el('div', 'activity-card-left');
    badgeLine.appendChild(el('span', 'grade-badge ' + gradeTone, summary.letterGrade));
    var ptsCol = el('div');
    ptsCol.appendChild(el('p', 'score-main', t('results.points', {
      pts: app.Grader.formatPoints(summary.totalPoints),
      max: app.Grader.formatPoints(summary.maxPoints)
    })));
    ptsCol.appendChild(el('p', 'view-subline', summary.percentage + '%'));
    if (summary.percentage >= 80) {
      var mBadge = el('span', 'milestone-badge');
      mBadge.appendChild(svgIcon(ICONS.ribbon, 13));
      mBadge.appendChild(el('span', '', t('results.milestoneBadge')));
      ptsCol.appendChild(mBadge);
    }
    badgeLine.appendChild(ptsCol);
    scoreWrap.appendChild(badgeLine);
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
    var newBtn = el('button', hasWeakReDrill ? 'btn-secondary' : 'btn-primary', t('results.newTest'));
    newBtn.type = 'button';
    newBtn.addEventListener('click', function () { handlers.onNavigate('create'); });
    actions.appendChild(newBtn);

    var printBtn = el('button', 'btn-secondary');
    printBtn.type = 'button';
    printBtn.appendChild(svgIcon(ICONS.printer, 15));
    printBtn.appendChild(el('span', '', t('results.printBtn')));
    printBtn.addEventListener('click', function () {
      if (detailsEl) detailsEl.open = true;
      window.print();
    });
    actions.appendChild(printBtn);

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

    var detailsEl = el('details', 'review-details');
    detailsEl.open = true;
    detailsEl.appendChild(el('summary', 'review-summary-toggle', t('results.reviewAll', { count: state.exam.questions.length })));
    detailsEl.appendChild(el('h2', 'section-title print-only', t('results.printAnswerKey')));

    var bookmarksMap = (state && state.bookmarks) || {};
    var activeResFilter = (state && typeof state.resultsFilter === 'string') ? state.resultsFilter : resultsFilter;
    if (activeResFilter !== 'missed' && activeResFilter !== 'bookmarked') activeResFilter = 'all';

    var allCount = state.exam.questions.length;
    var missedCount = app.Storage.filterResultsQuestions(state.exam.questions, state.grades, bookmarksMap, 'missed').length;
    var bookmarkedCount = app.Storage.filterResultsQuestions(state.exam.questions, state.grades, bookmarksMap, 'bookmarked').length;

    var filterRow = el('div', 'filter-pills-row');
    var itemsWrap = el('div', 'review-items');

    function renderReviewList(activeFilter) {
      itemsWrap.replaceChildren();
      var filteredList = app.Storage.filterResultsQuestions(state.exam.questions, state.grades, bookmarksMap, activeFilter);
      if (filteredList.length === 0) {
        itemsWrap.appendChild(el('p', 'field-hint', t('results.noFilterMatch')));
        return;
      }
      filteredList.forEach(function (q) {
        var idx = state.exam.questions.indexOf(q);
        var g = state.grades[q.id];

        var card = el('div', 'review-card');
        var head = el('div', 'review-card-head');
        var headTitle = 'Q' + (idx + 1) + ' · ' + q.topicTag + (bookmarksMap[q.id] ? ' ★' : '');
        head.appendChild(el('strong', '', headTitle));
        var verdictText = g
          ? (g.verdict === 'correct' ? t('study.verdictCorrect')
            : g.verdict === 'partial' ? t('results.partialScore', { score: app.Grader.formatPoints(g.score) })
            : t('study.verdictIncorrect'))
          : t('results.notAnswered');
        head.appendChild(el('span', '', verdictText));
        card.appendChild(head);
        card.appendChild(formattedEl('p', 'activity-title', q.prompt));

        if (q.type === 'multiple_choice') {
          var selText = g && typeof g.selectedIndex === 'number' && q.options[g.selectedIndex]
            ? LETTERS[g.selectedIndex] + '. ' + q.options[g.selectedIndex]
            : t('results.noneSelected');
          var ansLine = el('p', 'feedback-copy');
          ansLine.appendChild(el('strong', '', t('study.yourChoice') + ': '));
          ansLine.appendChild(formattedEl('span', '', selText + ' · '));
          ansLine.appendChild(el('strong', '', t('results.correctPrefix')));
          ansLine.appendChild(formattedEl('span', '', LETTERS[q.correctIndex] + '. ' + q.options[q.correctIndex]));
          card.appendChild(ansLine);
        } else if (q.type === 'true_false') {
          var tfSel = g && typeof g.selectedBool === 'boolean'
            ? (g.selectedBool ? t('study.trueLabel') : t('study.falseLabel'))
            : t('results.noneSelected');
          var tfLine = el('p', 'feedback-copy');
          tfLine.appendChild(el('strong', '', t('study.yourChoice') + ': '));
          tfLine.appendChild(document.createTextNode(tfSel + ' · '));
          tfLine.appendChild(el('strong', '', t('results.correctPrefix')));
          tfLine.appendChild(document.createTextNode(q.correctBool ? t('study.trueLabel') : t('study.falseLabel')));
          card.appendChild(tfLine);
        } else {
          var saLine = el('p', 'feedback-copy');
          saLine.appendChild(el('strong', '', t('study.yourAnswer')));
          saLine.appendChild(document.createTextNode((g && g.studentAnswer) ? g.studentAnswer : t('study.noAnswer')));
          card.appendChild(saLine);
        }

        var pendingErr = state.gradingErrors && state.gradingErrors[q.id];
        if (pendingErr) {
          var pendBanner = el('div', 'inline-banner inline-banner--error');
          pendBanner.appendChild(el('span', '', t('study.pendingNotice')));
          var retryOne = el('button', 'btn-secondary btn-compact', t('results.retryGradeBtn'));
          retryOne.type = 'button';
          retryOne.addEventListener('click', function () { handlers.onRetryGradeQuestion(q.id); });
          pendBanner.appendChild(retryOne);
          card.appendChild(pendBanner);
        } else {
          card.appendChild(formattedEl('p', 'feedback-copy', (g && g.feedback) || q.explanation));
        }

        if (q.sourceExcerpt) {
          var qCite = el('p', 'source-quote');
          qCite.appendChild(el('strong', '', t('study.fromNotes')));
          qCite.appendChild(formattedEl('span', '', '“' + q.sourceExcerpt + '”'));
          card.appendChild(qCite);
        }
        itemsWrap.appendChild(card);
      });
    }

    [
      { id: 'all', label: t('results.filterAll', { count: allCount }) },
      { id: 'missed', label: t('results.filterMissed', { count: missedCount }) },
      { id: 'bookmarked', label: t('results.filterBookmarked', { count: bookmarkedCount }) }
    ].forEach(function (fItem) {
      var fp = el('button', 'filter-pill', fItem.label);
      fp.type = 'button';
      fp.setAttribute('aria-pressed', activeResFilter === fItem.id ? 'true' : 'false');
      fp.addEventListener('click', function () {
        resultsFilter = fItem.id;
        var allPills = filterRow.querySelectorAll('.filter-pill');
        for (var k = 0; k < allPills.length; k++) {
          allPills[k].setAttribute('aria-pressed', allPills[k] === fp ? 'true' : 'false');
        }
        renderReviewList(fItem.id);
        if (handlers.onChangeResultsFilter) {
          handlers.onChangeResultsFilter(fItem.id);
        }
      });
      filterRow.appendChild(fp);
    });

    detailsEl.appendChild(filterRow);
    renderReviewList(activeResFilter);
    detailsEl.appendChild(itemsWrap);
    sheet.appendChild(detailsEl);

    frag.appendChild(sheet);
    els.viewRoot.replaceChildren(frag);
    barFills.forEach(function (b) { app.Motion.animateProgressFill(b.node, b.ratio); });
    applyViewTransition('results', '.topic-row');
  }

  function buildHistoryItemsList(vm, historyQuery, handlers) {
    var allHistory = Array.isArray(vm.history) ? vm.history : [];
    if (allHistory.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('history.emptyTitle')));
      empty.appendChild(el('p', 'banner-sub', t('history.emptySub')));
      var cta = el('button', 'btn-primary', t('results.newTest'));
      cta.type = 'button';
      cta.addEventListener('click', function () { handlers.onNavigate('create'); });
      empty.appendChild(cta);
      return empty;
    }

    var filtered = app.Storage.filterHistoryEntries(allHistory, historyQuery || '');
    if (filtered.length === 0) {
      var noMatch = el('div', 'empty-state-card');
      noMatch.appendChild(el('p', 'banner-sub', t('progress.historyNoMatch')));
      return noMatch;
    }

    var list = el('div', 'activity-list');
    filtered.forEach(function (entry) {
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
    return list;
  }

  function updateHistoryListInPlace(vm, appState, handlers) {
    if (!els.viewRoot) return;
    var slot = els.viewRoot.querySelector('.history-list-slot');
    if (!slot) {
      renderProgressView(vm, appState, handlers);
      return;
    }
    slot.replaceChildren(buildHistoryItemsList(vm, (appState && appState.historyQuery) || '', handlers));
  }

  function buildAnalyticsPanel(vm, handlers) {
    var stats = vm.stats;
    var wrap = el('div', 'dashboard-stack');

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
    c3.appendChild(el('p', 'kpi-value', stats.streakDays + 'd'));
    c3.appendChild(el('p', 'kpi-sub', stats.streakDays > 0 ? t('stats.streakDaysSub') : t('home.streakStart')));
    grid.appendChild(c3);

    var c4 = el('article', 'kpi-card kpi-card--blue');
    var h4 = el('div', 'kpi-card-head');
    h4.appendChild(el('span', 'kpi-label', t('stats.dueCardsLabel')));
    var i4 = el('span', 'kpi-icon-circle kpi-icon-circle--blue');
    i4.appendChild(svgIcon(ICONS.layers, 17));
    h4.appendChild(i4);
    c4.appendChild(h4);
    c4.appendChild(el('p', 'kpi-value', String(stats.dueFlashcardsCount || 0)));
    c4.appendChild(el('p', 'kpi-sub', (stats.dueFlashcardsCount || 0) > 0 ? t('stats.dueCardsSub') : t('stats.dueCardsZero')));
    grid.appendChild(c4);

    wrap.appendChild(grid);

    // Insights Grid: Pure SVG Score Trend (Theme-aware var(--accent-fill)) + Cross-Test Topic Mastery Bars
    var insights = el('div', 'stats-insights-grid');

    var trendCard = el('article', 'trend-card');
    var trendHead = el('div', 'trend-card-head');
    trendHead.appendChild(el('h2', 'section-heading-group', t('stats.trendTitle')));
    var trendHoverPill = el('span', 'trend-hover-readout', '');
    trendHoverPill.setAttribute('aria-live', 'polite');
    trendHead.appendChild(trendHoverPill);
    trendCard.appendChild(trendHead);

    var trendData = Array.isArray(stats.scoreTrend) ? stats.scoreTrend : [];
    if (trendData.length < 2) {
      trendCard.appendChild(el('p', 'field-hint', t('stats.trendEmpty')));
    } else {
      var latestPt = trendData[trendData.length - 1];
      var defaultReadout = '#' + trendData.length + ' · ' + latestPt.percentage + '%';
      trendHoverPill.textContent = defaultReadout;

      var chartW = 420;
      var chartH = 176;
      var padLeft = 40;
      var padRight = 16;
      var padTop = 16;
      var padBottom = 28;
      var plotW = chartW - padLeft - padRight;
      var plotH = chartH - padTop - padBottom;
      var baselineY = padTop + plotH;

      var svgTrend = document.createElementNS(SVG_NS, 'svg');
      svgTrend.setAttribute('class', 'trend-svg');
      svgTrend.setAttribute('viewBox', '0 0 ' + chartW + ' ' + chartH);
      svgTrend.setAttribute('role', 'img');
      svgTrend.setAttribute('aria-label', t('stats.trendTitle'));

      var defs = document.createElementNS(SVG_NS, 'defs');
      var grad = document.createElementNS(SVG_NS, 'linearGradient');
      grad.setAttribute('id', 'openstudy-trend-area-grad');
      grad.setAttribute('x1', '0');
      grad.setAttribute('y1', '0');
      grad.setAttribute('x2', '0');
      grad.setAttribute('y2', '1');
      var stopTop = document.createElementNS(SVG_NS, 'stop');
      stopTop.setAttribute('offset', '0%');
      stopTop.setAttribute('stop-color', 'var(--accent-fill)');
      stopTop.setAttribute('stop-opacity', '0.28');
      var stopBottom = document.createElementNS(SVG_NS, 'stop');
      stopBottom.setAttribute('offset', '100%');
      stopBottom.setAttribute('stop-color', 'var(--accent-fill)');
      stopBottom.setAttribute('stop-opacity', '0.02');
      grad.appendChild(stopTop);
      grad.appendChild(stopBottom);
      defs.appendChild(grad);
      svgTrend.appendChild(defs);

      [0, 25, 50, 75, 100].forEach(function (pctMark) {
        var yPos = baselineY - (pctMark / 100) * plotH;
        var guide = document.createElementNS(SVG_NS, 'line');
        guide.setAttribute('x1', String(padLeft));
        guide.setAttribute('x2', String(chartW - padRight));
        guide.setAttribute('y1', yPos.toFixed(1));
        guide.setAttribute('y2', yPos.toFixed(1));
        guide.setAttribute('stroke', 'var(--border-hairline)');
        guide.setAttribute('stroke-dasharray', pctMark === 0 ? 'none' : '3 3');
        svgTrend.appendChild(guide);

        var yLabel = document.createElementNS(SVG_NS, 'text');
        yLabel.setAttribute('x', String(padLeft - 6));
        yLabel.setAttribute('y', (yPos + 3.5).toFixed(1));
        yLabel.setAttribute('text-anchor', 'end');
        yLabel.setAttribute('class', 'trend-axis-label');
        yLabel.textContent = pctMark + '%';
        svgTrend.appendChild(yLabel);
      });

      var pts = trendData.map(function (pt, idx) {
        var pctClamped = Math.max(0, Math.min(100, pt.percentage));
        var x = padLeft + (idx * (plotW / (trendData.length - 1)));
        var y = baselineY - (pctClamped / 100) * plotH;
        return {
          idx: idx + 1,
          x: x,
          y: y,
          pct: pctClamped,
          title: pt.title || ('#' + (idx + 1))
        };
      });

      var lineD = pts.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      }).join(' ');
      var areaD = lineD + ' L' + pts[pts.length - 1].x.toFixed(1) + ' ' + baselineY.toFixed(1) +
        ' L' + pts[0].x.toFixed(1) + ' ' + baselineY.toFixed(1) + ' Z';

      var areaPath = document.createElementNS(SVG_NS, 'path');
      areaPath.setAttribute('d', areaD);
      areaPath.setAttribute('fill', 'url(#openstudy-trend-area-grad)');
      svgTrend.appendChild(areaPath);

      var linePath = document.createElementNS(SVG_NS, 'path');
      linePath.setAttribute('d', lineD);
      linePath.setAttribute('fill', 'none');
      linePath.setAttribute('stroke', 'var(--accent-fill)');
      linePath.setAttribute('stroke-width', '2.5');
      linePath.setAttribute('stroke-linecap', 'round');
      linePath.setAttribute('stroke-linejoin', 'round');
      svgTrend.appendChild(linePath);

      var xStep = pts.length > 8 ? 2 : 1;
      pts.forEach(function (p, idx) {
        if (idx % xStep === 0 || idx === pts.length - 1) {
          var xLabel = document.createElementNS(SVG_NS, 'text');
          xLabel.setAttribute('x', p.x.toFixed(1));
          xLabel.setAttribute('y', String(chartH - 7));
          xLabel.setAttribute('text-anchor', idx === 0 ? 'start' : idx === pts.length - 1 ? 'end' : 'middle');
          xLabel.setAttribute('class', 'trend-axis-label');
          xLabel.textContent = '#' + p.idx;
          svgTrend.appendChild(xLabel);
        }

        var dotGroup = document.createElementNS(SVG_NS, 'g');
        dotGroup.setAttribute('class', 'trend-dot-group');
        dotGroup.setAttribute('tabindex', '0');
        dotGroup.setAttribute('role', 'img');
        dotGroup.setAttribute('aria-label', p.title + ': ' + p.pct + '%');

        var titleEl = document.createElementNS(SVG_NS, 'title');
        titleEl.textContent = p.title + ' — ' + p.pct + '%';
        dotGroup.appendChild(titleEl);

        var hitTarget = document.createElementNS(SVG_NS, 'circle');
        hitTarget.setAttribute('cx', p.x.toFixed(1));
        hitTarget.setAttribute('cy', p.y.toFixed(1));
        hitTarget.setAttribute('r', '12');
        hitTarget.setAttribute('fill', 'transparent');
        dotGroup.appendChild(hitTarget);

        var dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', p.x.toFixed(1));
        dot.setAttribute('cy', p.y.toFixed(1));
        dot.setAttribute('r', '4.5');
        dot.setAttribute('class', 'trend-dot');
        dotGroup.appendChild(dot);

        var showPoint = function () {
          var shortTitle = p.title.length > 22 ? p.title.slice(0, 21) + '…' : p.title;
          trendHoverPill.textContent = shortTitle + ' · ' + p.pct + '%';
        };
        var resetPoint = function () {
          trendHoverPill.textContent = defaultReadout;
        };
        dotGroup.addEventListener('mouseenter', showPoint);
        dotGroup.addEventListener('focus', showPoint);
        dotGroup.addEventListener('mouseleave', resetPoint);
        dotGroup.addEventListener('blur', resetPoint);

        svgTrend.appendChild(dotGroup);
      });
      trendCard.appendChild(svgTrend);
    }
    insights.appendChild(trendCard);

    var weakCard = el('article', 'weak-topics-card');
    weakCard.appendChild(el('h2', 'section-heading-group', t('stats.topicMasteryTitle')));
    var topicMastery = Array.isArray(stats.aggregatedTopicMastery) ? stats.aggregatedTopicMastery : [];
    if (topicMastery.length === 0) {
      weakCard.appendChild(el('p', 'field-hint', t('stats.topicMasteryEmpty')));
    } else {
      var masteryList = el('div', 'topic-mastery-list');
      topicMastery.slice(0, 8).forEach(function (wt) {
        var row = el('div', 'topic-mastery-row');
        var topLine = el('div', 'topic-mastery-head');

        var leftInfo = el('div', 'topic-mastery-label-col');
        leftInfo.appendChild(el('strong', 'topic-name', wt.topicTag));
        var metaDetail = app.Grader.formatPoints(wt.earnedPoints) + '/' + wt.totalQuestions + ' · ' +
          (wt.appearances === 1 ? t('stats.topicTestsSingle') : t('stats.topicTestsPlural', { count: wt.appearances }));
        leftInfo.appendChild(el('span', 'topic-mastery-sub', metaDetail));
        topLine.appendChild(leftInfo);

        var rightInfo = el('div', 'topic-mastery-actions');
        var pctBadge = el('span', 'topic-mastery-pct' + (wt.needsPractice ? ' is-weak' : ' is-strong'), wt.percentage + '%');
        rightInfo.appendChild(pctBadge);
        if (wt.needsPractice && wt.latestHistoryId) {
          var drillBtn = el('button', 'btn-secondary btn-compact', t('stats.drillTopicBtn'));
          drillBtn.type = 'button';
          drillBtn.addEventListener('click', function () {
            handlers.onDrillPersistentWeakTopic(wt.topicTag, wt.latestHistoryId);
          });
          rightInfo.appendChild(drillBtn);
        }
        topLine.appendChild(rightInfo);
        row.appendChild(topLine);

        var track = el('div', 'topic-mastery-track');
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-valuemin', '0');
        track.setAttribute('aria-valuemax', '100');
        track.setAttribute('aria-valuenow', String(wt.percentage));
        track.setAttribute('aria-label', wt.topicTag + ' ' + wt.percentage + '%');
        var fill = el('div', 'topic-mastery-fill' + (wt.needsPractice ? ' is-weak' : ' is-strong'));
        fill.style.width = Math.max(4, Math.min(100, wt.percentage)) + '%';
        track.appendChild(fill);
        row.appendChild(track);

        masteryList.appendChild(row);
      });
      weakCard.appendChild(masteryList);
    }
    insights.appendChild(weakCard);
    wrap.appendChild(insights);

    var subjCard = el('article', 'highlight-subject-card');
    var subjTile = el('span', 'badge-tile badge-tile--green');
    subjTile.appendChild(svgIcon(ICONS.trend, 20));
    subjCard.appendChild(subjTile);
    var subjText = el('div');
    subjText.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('stats.topTopicLabel')));
    subjText.appendChild(el('p', 'banner-title', stats.topSubject || t('stats.topTopicEmpty')));
    subjCard.appendChild(subjText);
    wrap.appendChild(subjCard);

    return wrap;
  }

  function renderProgressView(vm, appState, handlers) {
    var activeTab = (appState && appState.progressTab) === 'history' ? 'history' : 'analytics';
    setDocumentTitle(activeTab === 'history' ? t('title.history') : t('title.progress'));
    updateSidebarNav('progress');

    var frag = document.createDocumentFragment();
    var stack = el('div', 'dashboard-stack');

    var head = el('div', 'page-header-row');
    var lockup = el('div', 'page-title-lockup');
    var tile = el('span', 'badge-tile badge-tile--green');
    tile.appendChild(svgIcon(activeTab === 'history' ? ICONS.clock : ICONS.chart, 20));
    lockup.appendChild(tile);
    var titleCol = el('div');
    titleCol.appendChild(el('p', 'eyebrow-label eyebrow-label--muted', t('progress.eyebrow')));
    titleCol.appendChild(el('h1', 'view-heading', t('progress.title')));
    titleCol.appendChild(el('p', 'view-subline', t('progress.sub')));
    lockup.appendChild(titleCol);
    head.appendChild(lockup);

    var tablist = el('div', 'progress-tabs');
    tablist.setAttribute('role', 'tablist');
    var tabAnalytics = el('button', 'progress-tab-btn', t('progress.tabAnalytics'));
    tabAnalytics.type = 'button';
    tabAnalytics.setAttribute('role', 'tab');
    tabAnalytics.setAttribute('aria-selected', activeTab === 'analytics' ? 'true' : 'false');
    tabAnalytics.addEventListener('click', function () {
      if (handlers.onChangeProgressTab) handlers.onChangeProgressTab('analytics');
    });
    tablist.appendChild(tabAnalytics);

    var tabHistory = el('button', 'progress-tab-btn', t('progress.tabHistory', { count: vm.history.length }));
    tabHistory.type = 'button';
    tabHistory.setAttribute('role', 'tab');
    tabHistory.setAttribute('aria-selected', activeTab === 'history' ? 'true' : 'false');
    tabHistory.addEventListener('click', function () {
      if (handlers.onChangeProgressTab) handlers.onChangeProgressTab('history');
    });
    tablist.appendChild(tabHistory);
    head.appendChild(tablist);
    stack.appendChild(head);

    if (activeTab === 'history') {
      var histToolbar = el('div', 'history-toolbar');
      var hSearchWrap = el('div', 'library-search-wrap');
      var hSearch = el('input', 'text-input');
      hSearch.type = 'search';
      hSearch.placeholder = t('progress.historySearchPlaceholder');
      hSearch.setAttribute('aria-label', t('progress.historySearchPlaceholder'));
      hSearch.value = (appState && appState.historyQuery) || '';
      hSearch.addEventListener('input', function () {
        if (handlers.onHistorySearch) handlers.onHistorySearch(hSearch.value);
      });
      hSearchWrap.appendChild(hSearch);
      histToolbar.appendChild(hSearchWrap);

      if (vm.history.length > 0) {
        var clearAll = el('button', 'btn-danger-ghost btn-compact', t('history.clearAll'));
        clearAll.type = 'button';
        clearAll.addEventListener('click', handlers.onClearHistory);
        histToolbar.appendChild(clearAll);
      }
      stack.appendChild(histToolbar);

      var histSlot = el('div', 'history-list-slot');
      histSlot.appendChild(buildHistoryItemsList(vm, (appState && appState.historyQuery) || '', handlers));
      stack.appendChild(histSlot);
    } else {
      stack.appendChild(buildAnalyticsPanel(vm, handlers));
    }

    frag.appendChild(stack);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('progress-' + activeTab, activeTab === 'history' ? '.history-item-card' : '.kpi-card, .trend-card, .weak-topics-card');
  }

  function renderHistoryView(vm, handlers) {
    renderProgressView(vm, { progressTab: 'history', historyQuery: '' }, handlers);
  }

  function renderStatsView(vm, handlers) {
    renderProgressView(vm, { progressTab: 'analytics', historyQuery: '' }, handlers);
  }

  function renderFlashcardsView(fcState, handlers) {
    setDocumentTitle(t('title.flashcards'));
    updateSidebarNav('create');

    var frag = document.createDocumentFragment();
    var fcRightNodes = [];
    if (fcState.queue.length > 0 && app.Ingest && app.Ingest.isSpeechSupported()) {
      var cardObj = fcState.queue[0];
      var speakFcBtn = el('button', 'btn-secondary btn-compact');
      speakFcBtn.type = 'button';
      speakFcBtn.appendChild(svgIcon(ICONS.volume, 15));
      speakFcBtn.appendChild(el('span', '', fcState.isSpeaking ? t('study.stopListenBtn') : t('study.listenBtn')));
      speakFcBtn.addEventListener('click', function () {
        handlers.onToggleSpeak(fcState.flipped ? cardObj.back : cardObj.front, fcState.detectedLanguage);
      });
      fcRightNodes.push(speakFcBtn);
    }

    frag.appendChild(buildFocusBar({
      title: fcState.title || t('flashcards.title'),
      exitLabel: t('focus.exit'),
      exitTitle: t('flashcards.backBtn'),
      onExit: function () {
        if (handlers.onExitFocusMode) handlers.onExitFocusMode();
        else if (handlers.onNavigate) handlers.onNavigate('home');
      },
      rightNodes: fcRightNodes
    }));

    var workspace = el('div', 'fc-workspace');

    if (fcState.allCards.length === 0) {
      var empty = el('div', 'empty-state-card');
      empty.appendChild(el('p', 'banner-title', t('flashcards.title')));
      empty.appendChild(el('p', 'banner-sub', t('flashcards.emptySub')));
      var fcUiLang = app.I18n.getLanguage();
      var fcDemoRow = el('div', 'banner-actions-row banner-actions-row--center');
      var goEnBtn = el('button', fcUiLang === 'sv' ? 'btn-secondary' : 'btn-primary', t('home.demoEnBtn'));
      goEnBtn.type = 'button';
      goEnBtn.addEventListener('click', function () { handlers.onLaunchDemoFlashcards('en'); });
      var goSvBtn = el('button', fcUiLang === 'sv' ? 'btn-primary' : 'btn-secondary', t('home.demoSvBtn'));
      goSvBtn.type = 'button';
      goSvBtn.addEventListener('click', function () { handlers.onLaunchDemoFlashcards('sv'); });
      if (fcUiLang === 'sv') {
        fcDemoRow.appendChild(goSvBtn);
        fcDemoRow.appendChild(goEnBtn);
      } else {
        fcDemoRow.appendChild(goEnBtn);
        fcDemoRow.appendChild(goSvBtn);
      }
      empty.appendChild(fcDemoRow);
      workspace.appendChild(empty);
    } else if (fcState.queue.length === 0) {
      var done = el('div', 'empty-state-card');
      done.appendChild(el('p', 'banner-title', t('flashcards.doneTitle')));
      done.appendChild(el('p', 'banner-sub', t('flashcards.doneSub')));
      var allBtn = el('button', 'btn-primary', t('flashcards.reviewAllBtn'));
      allBtn.type = 'button';
      allBtn.addEventListener('click', handlers.onReviewAllFlashcards);
      done.appendChild(allBtn);
      workspace.appendChild(done);
    } else {
      var card = fcState.queue[0];

      var masteryRow = el('div', 'fc-mastery-row');
      masteryRow.appendChild(el('span', '', t('flashcards.dueMeta', {
        due: fcState.queue.length,
        total: fcState.allCards.length
      })));
      masteryRow.appendChild(el('span', '', t('flashcards.shortcutsLegend')));
      workspace.appendChild(masteryRow);

      var progTrack = el('div', 'progress-track');
      var progFill = el('div', 'progress-fill');
      var totalCards = Math.max(1, fcState.allCards.length);
      var completedCards = Math.max(0, fcState.allCards.length - fcState.queue.length);
      progFill.style.transform = 'scaleX(' + Math.max(0.06, completedCards / totalCards) + ')';
      progTrack.appendChild(progFill);
      workspace.appendChild(progTrack);

      var stage = el('div', 'fc-stage');
      var cardBtn = el('button', 'fc-card' + (fcState.flipped ? ' fc-card--flipped' : ''));
      cardBtn.type = 'button';
      cardBtn.setAttribute('aria-pressed', fcState.flipped ? 'true' : 'false');
      cardBtn.addEventListener('click', handlers.onFlipFlashcard);

      var frontFace = el('div', 'fc-face');
      var fMeta = el('div', 'question-meta-row');
      fMeta.appendChild(el('span', 'topic-chip', card.topicTag || 'General'));
      fMeta.appendChild(el('span', 'type-label', t('flashcards.frontLabel')));
      frontFace.appendChild(fMeta);
      frontFace.appendChild(formattedEl('p', 'fc-face-text', card.front));
      frontFace.appendChild(el('span', 'field-hint', t('flashcards.flipBtn')));
      cardBtn.appendChild(frontFace);

      var backFace = el('div', 'fc-face fc-face--back');
      var bMeta = el('div', 'question-meta-row');
      bMeta.appendChild(el('span', 'topic-chip', card.topicTag || 'General'));
      bMeta.appendChild(el('span', 'type-label', t('flashcards.backLabel')));
      backFace.appendChild(bMeta);
      backFace.appendChild(formattedEl('p', 'fc-face-text', card.back));
      if (card.sourceExcerpt) {
        var bQuote = el('p', 'source-quote');
        bQuote.appendChild(el('strong', '', t('study.fromNotes')));
        bQuote.appendChild(formattedEl('span', '', '“' + card.sourceExcerpt + '”'));
        backFace.appendChild(bQuote);
      } else {
        backFace.appendChild(el('span', 'field-hint', t('flashcards.ratePrompt')));
      }
      cardBtn.appendChild(backFace);
      stage.appendChild(cardBtn);
      workspace.appendChild(stage);

      var footerSlot = el('div', 'fc-footer-slot');

      var revealLayer = el('div', 'fc-footer-layer');
      revealLayer.hidden = Boolean(fcState.flipped);
      var revealRow = el('div', 'fc-reveal-row');
      var prevCardBtn = el('button', 'btn-secondary', t('flashcards.prevCard'));
      prevCardBtn.type = 'button';
      prevCardBtn.disabled = fcState.queue.length <= 1;
      prevCardBtn.addEventListener('click', function () {
        if (handlers.onPrevFlashcard) handlers.onPrevFlashcard();
      });
      revealRow.appendChild(prevCardBtn);

      var revealBtn = el('button', 'btn-primary', t('flashcards.flipBtn') + ' (' + t('flashcards.revealHint') + ')');
      revealBtn.type = 'button';
      revealBtn.addEventListener('click', handlers.onFlipFlashcard);
      revealRow.appendChild(revealBtn);

      var skipCardBtn = el('button', 'btn-secondary', t('flashcards.nextCard'));
      skipCardBtn.type = 'button';
      skipCardBtn.disabled = fcState.queue.length <= 1;
      skipCardBtn.addEventListener('click', function () {
        if (handlers.onNextFlashcard) handlers.onNextFlashcard();
      });
      revealRow.appendChild(skipCardBtn);
      revealLayer.appendChild(revealRow);
      footerSlot.appendChild(revealLayer);

      var rateLayer = el('div', 'fc-footer-layer');
      rateLayer.hidden = !fcState.flipped;
      var rateRow = el('div', 'fc-ratings-row');
      [
        { rating: 0, cls: 'fc-rating-btn--again', label: t('flashcards.rateAgain'), key: '1' },
        { rating: 1, cls: 'fc-rating-btn--hard', label: t('flashcards.rateHard'), key: '2' },
        { rating: 2, cls: 'fc-rating-btn--good', label: t('flashcards.rateGood'), key: '3' },
        { rating: 3, cls: 'fc-rating-btn--easy', label: t('flashcards.rateEasy'), key: '4' }
      ].forEach(function (r) {
        var rb = el('button', 'fc-rating-btn ' + r.cls);
        rb.type = 'button';
        rb.appendChild(el('span', '', r.label));
        rb.appendChild(el('span', 'field-hint', '[' + r.key + ']'));
        rb.addEventListener('click', function () {
          handlers.onRateFlashcard(fcState.setId, card.id, r.rating);
        });
        rateRow.appendChild(rb);
      });
      rateLayer.appendChild(rateRow);
      footerSlot.appendChild(rateLayer);

      workspace.appendChild(footerSlot);
    }

    frag.appendChild(workspace);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('flashcards');
  }

  function renderCramView(cramState, handlers) {
    setDocumentTitle(t('title.cram'));
    updateSidebarNav('create');

    var sheetData = cramState.cramSheet;
    var frag = document.createDocumentFragment();
    var cramRightNodes = [];
    if (sheetData && app.Ingest && app.Ingest.isSpeechSupported()) {
      var speakCramBtn = el('button', 'btn-secondary btn-compact');
      speakCramBtn.type = 'button';
      speakCramBtn.appendChild(svgIcon(ICONS.volume, 15));
      speakCramBtn.appendChild(el('span', '', cramState.isSpeaking ? t('study.stopListenBtn') : t('study.listenBtn')));
      speakCramBtn.addEventListener('click', function () {
        var spoken = sheetData.title + '. ' + sheetData.overview;
        handlers.onToggleSpeak(spoken, sheetData.detectedLanguage);
      });
      cramRightNodes.push(speakCramBtn);
    }
    var printBtn = el('button', 'btn-secondary btn-compact');
    printBtn.type = 'button';
    printBtn.appendChild(svgIcon(ICONS.printer, 15));
    printBtn.appendChild(el('span', '', t('cram.printBtn')));
    printBtn.addEventListener('click', function () { window.print(); });
    cramRightNodes.push(printBtn);

    frag.appendChild(buildFocusBar({
      title: sheetData ? sheetData.title : t('cram.title'),
      exitLabel: t('focus.exit'),
      exitTitle: t('cram.backBtn'),
      onExit: function () {
        if (handlers.onExitFocusMode) handlers.onExitFocusMode();
        else if (handlers.onNavigate) handlers.onNavigate('home');
      },
      badges: [el('span', 'focus-mode-pill', t('cram.title'))],
      rightNodes: cramRightNodes
    }));

    var workspace = el('div', 'cram-workspace');

    if (sheetData) {
      var cramWrap = el('div', 'cram-sheet');

      var ovSec = el('section', 'cram-section cram-section--wide');
      ovSec.appendChild(el('h2', 'section-heading-group', t('cram.overviewTitle')));
      ovSec.appendChild(formattedEl('p', 'feedback-copy', sheetData.overview));
      cramWrap.appendChild(ovSec);

      var hasTerms = Array.isArray(sheetData.keyTerms) && sheetData.keyTerms.length > 0;
      var hasFormulas = Array.isArray(sheetData.formulasAndRules) && sheetData.formulasAndRules.length > 0;

      if (hasTerms) {
        var termSec = el('section', 'cram-section');
        termSec.appendChild(el('h2', 'section-heading-group', t('cram.termsTitle')));
        var termGrid = el('div', 'cram-grid');
        sheetData.keyTerms.forEach(function (kt) {
          var card = el('article', 'cram-item-card');
          card.appendChild(formattedEl('strong', 'topic-name', kt.term));
          card.appendChild(formattedEl('p', 'feedback-copy', kt.definition));
          if (kt.sourceExcerpt) card.appendChild(formattedEl('p', 'source-quote', '“' + kt.sourceExcerpt + '”'));
          termGrid.appendChild(card);
        });
        termSec.appendChild(termGrid);
        cramWrap.appendChild(termSec);
      }

      if (hasFormulas) {
        var formSec = el('section', 'cram-section');
        formSec.appendChild(el('h2', 'section-heading-group', t('cram.formulasTitle')));
        var formGrid = el('div', 'cram-grid');
        sheetData.formulasAndRules.forEach(function (fr) {
          var card = el('article', 'cram-item-card');
          card.appendChild(formattedEl('strong', 'topic-name', fr.label));
          if (fr.expression) card.appendChild(formattedEl('p', 'activity-title', fr.expression));
          if (fr.explanation) card.appendChild(formattedEl('p', 'feedback-copy', fr.explanation));
          if (fr.sourceExcerpt) card.appendChild(formattedEl('p', 'source-quote', '“' + fr.sourceExcerpt + '”'));
          formGrid.appendChild(card);
        });
        formSec.appendChild(formGrid);
        cramWrap.appendChild(formSec);
      }

      if (Array.isArray(sheetData.commonPitfalls) && sheetData.commonPitfalls.length > 0) {
        var pitSec = el('section', 'cram-section' + (hasTerms && hasFormulas ? ' cram-section--wide' : ''));
        pitSec.appendChild(el('h2', 'section-heading-group', t('cram.pitfallsTitle')));
        var pitGrid = el('div', 'cram-grid');
        sheetData.commonPitfalls.forEach(function (cp) {
          var card = el('article', 'cram-item-card');
          card.appendChild(formattedEl('strong', 'topic-name', cp.pitfall));
          card.appendChild(formattedEl('p', 'feedback-copy', cp.tip));
          if (cp.sourceExcerpt) card.appendChild(formattedEl('p', 'source-quote', '“' + cp.sourceExcerpt + '”'));
          pitGrid.appendChild(card);
        });
        pitSec.appendChild(pitGrid);
        cramWrap.appendChild(pitSec);
      }

      workspace.appendChild(cramWrap);
    }

    frag.appendChild(workspace);
    els.viewRoot.replaceChildren(frag);
    applyViewTransition('cram', '.cram-section');
  }

  function hasOpenDialog() {
    return [els.aiDialog, els.planDialog, els.profileDialog, els.notesRefDialog].some(function (dlg) {
      return Boolean(dlg && (dlg.open || dlg.hasAttribute('open')));
    });
  }

  app.UI = {
    init: init,
    hasOpenDialog: hasOpenDialog,
    applyTheme: applyTheme,
    updateAIStatus: updateAIStatus,
    updateProfileDisplay: updateProfileDisplay,
    setSidebarCollapsed: setSidebarCollapsed,
    setFocusMode: setFocusMode,
    syncSidebarTooltips: syncSidebarTooltips,
    updateStudyTimerDisplay: updateStudyTimerDisplay,
    updateStudyProgressInPlace: updateStudyProgressInPlace,
    updateLibraryResultsInPlace: updateLibraryResultsInPlace,
    updateHistoryListInPlace: updateHistoryListInPlace,
    openAIConnectModal: openAIConnectModal,
    refreshAIConnectModal: refreshAIConnectModal,
    closeAIConnectModal: closeAIConnectModal,
    openPlanExamModal: openPlanExamModal,
    closePlanExamModal: closePlanExamModal,
    openProfileModal: openProfileModal,
    closeProfileModal: closeProfileModal,
    openNotesRefModal: openNotesRefModal,
    closeNotesRefModal: closeNotesRefModal,
    announce: announce,
    renderHomeView: renderHomeView,
    renderLibraryView: renderLibraryView,
    renderCreateView: renderCreateView,
    renderStudyView: renderStudyView,
    renderResultsView: renderResultsView,
    renderProgressView: renderProgressView,
    renderHistoryView: renderHistoryView,
    renderStatsView: renderStatsView,
    renderFlashcardsView: renderFlashcardsView,
    renderCramView: renderCramView
  };
})(window.StudyApp = window.StudyApp || {});
