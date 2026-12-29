/* Sabina Salgado Kinesiología: shared site script (no dependencies).
   Loaded with `defer` and versioned with ?v= in every page.
   Features: deferred GA4, mobile menu, comuna checker, action bar, event tracking. */
(function () {
  'use strict';

  var doc = document;
  var GA_ID = 'G-V2FYG9DKXL';
  var WA_NUMBER = '56963518268';
  var page = doc.body.getAttribute('data-page') || 'home';

  /* ---------------------------------------------------------------------
     1. Analytics: gtag.js (~180 KB) loads after the page settles or on the
     first interaction. The inline stub in <head> queues events meanwhile.
     --------------------------------------------------------------------- */
  var analyticsLoaded = false;
  var interactionEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'];

  function loadAnalytics() {
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    interactionEvents.forEach(function (name) {
      window.removeEventListener(name, loadAnalytics, { passive: true });
    });
    var script = doc.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    doc.head.appendChild(script);
  }

  interactionEvents.forEach(function (name) {
    window.addEventListener(name, loadAnalytics, { passive: true, once: true });
  });

  function scheduleIdleLoad() {
    window.setTimeout(function () {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(loadAnalytics, { timeout: 3000 });
      } else {
        loadAnalytics();
      }
    }, 3500);
  }

  if (doc.readyState === 'complete') {
    scheduleIdleLoad();
  } else {
    window.addEventListener('load', scheduleIdleLoad, { once: true });
  }

  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }

  /* ---------------------------------------------------------------------
     2. Mobile menu: disclosure pattern. Closed panel is display:none (out of
     the tab order). Escape closes and returns focus to the toggle. The
     panel also closes when keyboard focus moves outside it, so it never
     covers the element that receives focus.
     --------------------------------------------------------------------- */
  var toggle = doc.querySelector('[data-nav-toggle]');
  var nav = toggle ? doc.getElementById(toggle.getAttribute('aria-controls')) : null;
  var toggleLabel = toggle ? toggle.querySelector('[data-nav-label]') : null;
  var desktopQuery = window.matchMedia('(min-width: 64em)');

  function isMenuOpen() {
    return !!toggle && toggle.getAttribute('aria-expanded') === 'true';
  }

  function setMenu(open, options) {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (toggleLabel) toggleLabel.textContent = open ? 'Cerrar' : 'Menú';
    if (!open && options && options.returnFocus) toggle.focus();
  }

  if (toggle && nav) {
    var mobileOnly = nav.querySelector('.site-nav__cta');
    var desktopTarget = nav.querySelector('.site-nav__desktop-cta a') || nav.querySelector('a');
    var lastFocused = null;

    toggle.addEventListener('click', function () {
      setMenu(!isMenuOpen());
    });

    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isMenuOpen()) {
        setMenu(false, { returnFocus: true });
      }
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });

    doc.addEventListener('click', function (event) {
      if (!isMenuOpen()) return;
      if (!nav.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
    });

    // Close when focus leaves both the panel and the toggle (e.g. Tab past
    // the last item). A null relatedTarget means the window lost focus or
    // the user clicked a non-focusable area (handled by the click listener).
    var onFocusOut = function (event) {
      if (!isMenuOpen()) return;
      var next = event.relatedTarget;
      if (!next || nav.contains(next) || toggle.contains(next)) return;
      setMenu(false);
    };
    nav.addEventListener('focusout', onFocusOut);
    toggle.addEventListener('focusout', onFocusOut);

    // Remember the last focused element for browsers that blur a hidden
    // element before the breakpoint change event runs. A blur to nowhere at
    // mobile size (click on empty space, window switch) forgets it.
    doc.addEventListener('focusin', function (event) { lastFocused = event.target; });
    doc.addEventListener('focusout', function (event) {
      if (!event.relatedTarget && !desktopQuery.matches) lastFocused = null;
    });

    // At the desktop breakpoint the toggle and the mobile-only CTAs are hidden.
    // If one of them had focus, move it to the visible header CTA instead of
    // letting it fall back to <body>.
    var onBreakpoint = function (query) {
      if (!query.matches) return;
      var active = doc.activeElement;
      var candidate = active && active !== doc.body ? active : lastFocused;
      var wasHidden = !!candidate && (toggle.contains(candidate) || (!!mobileOnly && mobileOnly.contains(candidate)));
      var stillThere = active === candidate || !active || active === doc.body;
      setMenu(false);
      if (wasHidden && stillThere && desktopTarget) desktopTarget.focus();
    };
    if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', onBreakpoint);
  }

  /* ---------------------------------------------------------------------
     3. Comuna checker. Sabina serves every comuna of the Región
     Metropolitana; the visible list [data-comunas] only shows examples.
     Recognised names get their canonical spelling; any other input still
     gets an affirmative answer and the prefilled WhatsApp link. Never "no".
     --------------------------------------------------------------------- */

  // The 52 comunas of the Región Metropolitana ("Santiago" shown as
  // "Santiago Centro", as on the rest of the site).
  var RM_COMUNAS = [
    'Alhué', 'Buin', 'Calera de Tango', 'Cerrillos', 'Cerro Navia', 'Colina',
    'Conchalí', 'Curacaví', 'El Bosque', 'El Monte', 'Estación Central',
    'Huechuraba', 'Independencia', 'Isla de Maipo', 'La Cisterna', 'La Florida',
    'La Granja', 'La Pintana', 'La Reina', 'Lampa', 'Las Condes', 'Lo Barnechea',
    'Lo Espejo', 'Lo Prado', 'Macul', 'Maipú', 'María Pinto', 'Melipilla',
    'Ñuñoa', 'Padre Hurtado', 'Paine', 'Pedro Aguirre Cerda', 'Peñaflor',
    'Peñalolén', 'Pirque', 'Providencia', 'Pudahuel', 'Puente Alto', 'Quilicura',
    'Quinta Normal', 'Recoleta', 'Renca', 'San Bernardo', 'San Joaquín',
    'San José de Maipo', 'San Miguel', 'San Pedro', 'San Ramón', 'Santiago Centro',
    'Talagante', 'Tiltil', 'Vitacura'
  ];

  // Trailing words people add after the comuna: "Ñuñoa, Santiago, Chile".
  var TRAILING = /\s+(?:santiago de chile|region metropolitana(?: de santiago)?|metropolitana|santiago|region|rm|chile)$/;

  function normalize(value) {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^comuna (?:de )?/, '');
  }

  function stripTrailing(key) {
    var previous;
    do {
      previous = key;
      var stripped = key.replace(TRAILING, '');
      if (stripped) key = stripped;
    } while (key !== previous);
    return key;
  }

  function cleanTyped(value) {
    return value.replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function waLink(message) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(message);
  }

  // Exact-match only (too short or ambiguous to search inside longer text).
  var ALIASES = {
    'santiago': 'Santiago Centro',
    'stgo': 'Santiago Centro',
    'stgo centro': 'Santiago Centro',
    'centro': 'Santiago Centro',
    'santiago de chile': 'Santiago Centro',
    'til til': 'Tiltil',
    'pac': 'Pedro Aguirre Cerda'
  };

  var form = doc.querySelector('[data-coverage]');
  var listEl = doc.querySelector('[data-comunas]');

  if (form && listEl) {
    var input = form.querySelector('input[name="comuna"]');
    var select = form.querySelector('select[name="servicio"]');
    var answer = form.querySelector('[data-coverage-answer]');
    var datalist = doc.getElementById(input.getAttribute('list'));
    var messageEl = doc.querySelector('[data-coverage-message]');
    var cta = doc.querySelector('[data-coverage-cta]');
    var lastMatch = 'empty';
    var debounceId = 0;

    // Known comunas: the full RM list plus anything shown in the visible list.
    var comunas = RM_COMUNAS.slice();
    Array.prototype.forEach.call(listEl.querySelectorAll('li'), function (li) {
      var name = li.textContent.trim();
      if (comunas.indexOf(name) === -1) comunas.push(name);
    });
    var byKey = {};
    var keys = [];
    comunas.forEach(function (name) {
      var key = normalize(name);
      byKey[key] = name;
      keys.push(key);
      if (datalist) {
        var option = doc.createElement('option');
        option.value = name;
        datalist.appendChild(option);
      }
    });
    Object.keys(ALIASES).forEach(function (key) { byKey[key] = ALIASES[key]; });

    var preset = form.getAttribute('data-service');
    if (preset && select) select.value = preset;

    // A known comuna inside longer text ("Providencia, cerca del metro"):
    // earliest whole-word occurrence wins, then the longest name.
    function findInside(key) {
      var padded = ' ' + key + ' ';
      var best = null;
      keys.forEach(function (candidate) {
        var at = padded.indexOf(' ' + candidate + ' ');
        if (at === -1) return;
        if (!best || at < best.at || (at === best.at && candidate.length > best.key.length)) {
          best = { at: at, key: candidate };
        }
      });
      return best ? byKey[best.key] : '';
    }

    // `final` is true once the visitor commits the value (blur or Enter):
    // a partial entry then gets the affirmative answer too.
    function evaluate(final) {
      var typed = cleanTyped(input.value);
      var key = normalize(typed);
      if (!key) return { state: 'empty', place: '' };
      if (byKey[key]) return { state: 'match', place: byKey[key] };
      var trimmed = stripTrailing(key);
      if (byKey[trimmed]) return { state: 'match', place: byKey[trimmed] };
      var inside = findInside(trimmed);
      if (inside) return { state: 'match', place: inside };
      var partial = !final && (key.length < 3 || keys.some(function (candidate) {
        return candidate.indexOf(key) === 0;
      }));
      return { state: partial ? 'typing' : 'other', place: typed };
    }

    function buildMessage(result) {
      var service = select ? select.value : 'kinesiología a domicilio';
      var hasPlace = result.state === 'match' || result.state === 'other';
      var opening = hasPlace ? 'Hola Sabina, vivo en ' + result.place + ' y necesito ' : 'Hola Sabina, necesito ';
      return opening + service + '. ¿Tienes disponibilidad para una visita?';
    }

    function render(announce, final) {
      var result = evaluate(final);
      var message = buildMessage(result);
      if (messageEl) messageEl.textContent = message;
      if (cta) cta.setAttribute('href', waLink(message));

      if (!announce) return;
      var text = '';
      if (result.state === 'match') text = 'Sí, atiendo en ' + result.place + '.';
      if (result.state === 'other') text = 'Atiendo en todas las comunas de la Región Metropolitana. Escríbeme y coordinamos tu visita a ' + result.place + '.';
      if (answer.textContent !== text) {
        answer.textContent = text;
        answer.classList.remove('is-updated');
        void answer.offsetWidth; // restart the one-shot animation
        if (text) answer.classList.add('is-updated');
      }
      if ((result.state === 'match' || result.state === 'other') && result.state !== lastMatch) {
        track('coverage_check', { event_category: 'engagement', coverage_match: result.state === 'match' ? 'yes' : 'coordinate', page_type: page });
      }
      lastMatch = result.state;
    }

    input.addEventListener('input', function () {
      render(false);
      window.clearTimeout(debounceId);
      debounceId = window.setTimeout(function () { render(true); }, 450);
    });
    input.addEventListener('change', function () {
      window.clearTimeout(debounceId);
      var result = evaluate(true);
      if (result.state === 'match') input.value = result.place; // e.g. "nunoa" becomes "Ñuñoa"
      render(true, true);
    });
    if (select) select.addEventListener('change', function () { render(true); });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      window.clearTimeout(debounceId);
      render(true, true);
    });

    render(false);
  }

  /* ---------------------------------------------------------------------
     4. Mobile action bar. Shown only after the reader has scrolled past a
     contact block ([data-hide-action-bar]) and while none is in view, so it
     never covers the hero buttons on short screens and never flickers on
     the first scroll. Any pixel of a watched block in view hides it.
     --------------------------------------------------------------------- */
  var bar = doc.querySelector('[data-action-bar]');
  if (bar) {
    var watched = Array.prototype.slice.call(doc.querySelectorAll('[data-hide-action-bar]'));
    if ('IntersectionObserver' in window && watched.length) {
      var positions = watched.map(function () { return 'below'; });
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var index = watched.indexOf(entry.target);
          if (entry.isIntersecting) positions[index] = 'in';
          else positions[index] = entry.boundingClientRect.bottom <= 0 ? 'above' : 'below';
        });
        var anyInView = positions.indexOf('in') !== -1;
        var passedOne = positions.indexOf('above') !== -1;
        bar.classList.toggle('is-shown', !anyInView && passedOne);
      }, { rootMargin: '0px' });
      watched.forEach(function (el) { observer.observe(el); });
    } else {
      bar.classList.add('is-shown');
    }
  }

  /* ---------------------------------------------------------------------
     5. Event tracking (delegated). Event names match the previous site:
     contact_whatsapp, contact_instagram, share. Adds contact_phone.
     --------------------------------------------------------------------- */
  doc.addEventListener('click', function (event) {
    var link = event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href');
    var label = link.getAttribute('data-cta') || 'inline_link';

    if (href.indexOf('wa.me') !== -1) {
      if (link.hasAttribute('data-share')) {
        track('share', { event_category: 'referral', event_label: 'whatsapp_share', page_type: page });
      } else {
        track('contact_whatsapp', { event_category: 'contact', event_label: label, page_type: page });
      }
    } else if (href.indexOf('tel:') === 0) {
      track('contact_phone', { event_category: 'contact', event_label: label, page_type: page });
    } else if (href.indexOf('instagram.com') !== -1) {
      track('contact_instagram', { event_category: 'contact', event_label: 'instagram_profile', page_type: page });
    }
  });
})();
