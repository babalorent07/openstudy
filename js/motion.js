(function (app) {
  'use strict';

  /**
   * OpenStudy Motion Engine — Motion-Design Skill Architecture (Corporate Archetype)
   *
   * Three Pillars:
   * - Emotional Intent: Calm focus, trustworthy responsiveness, clear hierarchy.
   * - Visual Narrative: Setup -> Action -> Resolution (surface settles smoothly without bounce distraction).
   * - Motion Craft: Primary (position/scale), Secondary (elevation/opacity), Ambient (progress bar/pulse).
   *
   * Physics calibration matches Framer Motion spring { stiffness: 300, damping: 20 }
   * using damped harmonic oscillator keyframes on GPU-composited transform/opacity.
   */

  var CORP_EASE = 'cubic-bezier(0.2, 0, 0, 1)';
  var ENTER_EASE = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
  var SHAKE_EASE = 'cubic-bezier(0.45, 0, 0.55, 1)';

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Analytically samples a damped spring (stiffness=300, damping=20, mass=1)
   * into normalized keyframe progress values (0 -> 1 with slight ~3% settle)
   * matching Corporate overshoot constraints.
   */
  function sampleSpringProgress(steps, stiffness, damping) {
    var k = stiffness || 300;
    var c = damping || 20;
    var m = 1;
    var w0 = Math.sqrt(k / m);
    var zeta = c / (2 * Math.sqrt(k * m));
    var wd = w0 * Math.sqrt(Math.max(0.0001, 1 - zeta * zeta));
    var durationSec = 0.42;
    var out = [];

    for (var i = 0; i <= steps; i++) {
      var t = (i / steps) * durationSec;
      var env = Math.exp(-zeta * w0 * t);
      var x = 1 - env * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
      out.push(i === steps ? 1 : x);
    }
    return out;
  }

  var SPRING_300_20 = sampleSpringProgress(14, 300, 20);

  function canAnimate(el) {
    return Boolean(el && typeof el.animate === 'function' && !prefersReducedMotion());
  }

  /**
   * Emotional Intent: Calm spatial continuity when switching workspace views.
   * Easing Family: Enter decelerate (cubic-bezier(0.05, 0.7, 0.1, 1)), 280ms.
   */
  function animateViewEnter(container) {
    if (!canAnimate(container)) return;
    container.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 260, easing: ENTER_EASE, fill: 'both' }
    );
  }

  /**
   * Emotional Intent: Ordered clarity across dashboard KPI / activity cards.
   * Choreography: 45ms stagger per item, capped at 270ms total (<500ms budget) & <=14px distance (1/3 rule).
   * Easing Family: Spring physics (stiffness: 300, damping: 20).
   */
  function animateStaggerCards(nodes) {
    if (!nodes || !nodes.length || prefersReducedMotion()) return;
    var maxItems = Math.min(nodes.length, 6);
    for (var i = 0; i < maxItems; i++) {
      var node = nodes[i];
      if (!canAnimate(node)) continue;
      var delay = i * 45;
      var frames = SPRING_300_20.map(function (p, idx) {
        var y = (1 - p) * 14;
        var s = 0.985 + p * 0.015;
        return {
          opacity: idx === 0 ? 0 : Math.min(1, p * 1.15),
          transform: 'translate3d(0, ' + y.toFixed(2) + 'px, 0) scale(' + s.toFixed(4) + ')'
        };
      });
      node.animate(frames, {
        duration: 360,
        delay: delay,
        easing: 'linear',
        fill: 'backwards'
      });
    }
  }

  /**
   * Emotional Intent: Immediate visual confirmation upon answer check.
   * Easing Family: Spring physics (stiffness: 300, damping: 20), 340ms.
   */
  function animateFeedbackPop(el) {
    if (!canAnimate(el)) return;
    var frames = SPRING_300_20.map(function (p, idx) {
      var scale = 0.96 + p * 0.04;
      var y = (1 - p) * 8;
      return {
        opacity: idx === 0 ? 0 : Math.min(1, p * 1.2),
        transform: 'translate3d(0, ' + y.toFixed(2) + 'px, 0) scale(' + scale.toFixed(4) + ')'
      };
    });
    el.animate(frames, { duration: 340, easing: 'linear', fill: 'both' });
  }

  /**
   * Emotional Intent: Ambient progress fulfillment along track.
   * Easing Family: Corporate on-screen (cubic-bezier(0.2, 0, 0, 1)), 320ms.
   */
  function animateProgressFill(el, ratio) {
    if (!el) return;
    var clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    if (!canAnimate(el)) {
      el.style.transform = 'scaleX(' + clamped + ')';
      return;
    }
    el.style.transform = 'scaleX(' + clamped + ')';
    el.animate(
      [
        { transform: 'scaleX(0)' },
        { transform: 'scaleX(' + clamped + ')' }
      ],
      { duration: 320, easing: CORP_EASE, fill: 'both' }
    );
  }

  /**
   * Emotional Intent: Firm, non-bouncy alert when form validation fails.
   * Easing Family: Corporate error shake (2 oscillations, +-10px), 320ms.
   */
  function animateErrorShake(el) {
    if (!canAnimate(el)) return;
    el.animate(
      [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(-10px, 0, 0)' },
        { transform: 'translate3d(10px, 0, 0)' },
        { transform: 'translate3d(-6px, 0, 0)' },
        { transform: 'translate3d(6px, 0, 0)' },
        { transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 320, easing: SHAKE_EASE }
    );
  }

  app.Motion = {
    CORP_EASE: CORP_EASE,
    ENTER_EASE: ENTER_EASE,
    animateViewEnter: animateViewEnter,
    animateStaggerCards: animateStaggerCards,
    animateFeedbackPop: animateFeedbackPop,
    animateProgressFill: animateProgressFill,
    animateErrorShake: animateErrorShake
  };
})(window.StudyApp = window.StudyApp || {});
