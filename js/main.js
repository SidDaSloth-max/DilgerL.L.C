// Mobile nav toggle
var navToggle = document.getElementById('navToggle');
var mainNav = document.getElementById('mainNav');
if (navToggle && mainNav) {
  navToggle.addEventListener('click', function () {
    var isOpen = mainNav.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  // Close the menu after choosing a link
  mainNav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      mainNav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });

  // Escape closes the menu and returns focus to the toggle
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mainNav.classList.contains('open')) {
      mainNav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.focus();
    }
  });
}

// Homepage slogan: the three words sit on a diagonal and slide into a stack as the page scrolls.
// main.css does this with a scroll-driven animation, which the browser keeps in the same frame as the scrolling.
// This is only the stand-in for browsers without that: it sets --p (0 to 1, how far together the words are).
function initSlogan() {
  var hero = document.querySelector('.hero-primary');
  if (!hero || !hero.querySelector('.slogan') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.CSS && window.CSS.supports('animation-timeline: scroll()')) return;
  function update() {
    var run = hero.offsetHeight * 0.25;   // together sooner than in main.css, as the words don't hang back here
    var p = run ? Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / run)) : 0;
    hero.style.setProperty('--p', (p * (2 - p)).toFixed(4));
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}
initSlogan();

// The header stays hidden at the top of the page and fades in once the visitor scrolls.
// On the homepage it waits until the top of the screen passes the top of the second hero; other pages show it after 80px.
var siteHeader = document.querySelector('.site-header');
var primaryHero = document.querySelector('.hero-primary');
function updateHeaderVisibility() {
  if (!siteHeader) return;
  var pastStart = primaryHero ? primaryHero.getBoundingClientRect().bottom <= 1 : (document.body.hasAttribute('data-header') || window.scrollY > 80);
  if (pastStart) {
    siteHeader.classList.add('visible');
  } else {
    siteHeader.classList.remove('visible');
    if (mainNav && navToggle) {
      mainNav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  }
}
window.addEventListener('scroll', updateHeaderVisibility, { passive: true });
window.addEventListener('resize', updateHeaderVisibility);
updateHeaderVisibility();

var yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// GA4 event tracking
function trackCall(label) {
  if (typeof gtag === 'function') {
    gtag('event', 'call_click', { event_category: 'engagement', event_label: label });
  }
}

// GA4's enhanced measurement auto-collects an event named form_submit, so the lead event uses GA4's recommended generate_lead name instead.
function trackFormSubmit(label) {
  if (typeof gtag === 'function') {
    gtag('event', 'generate_lead', { event_category: 'engagement', event_label: label });
  }
}

function trackCta(label) {
  if (typeof gtag === 'function') {
    gtag('event', 'cta_click', { event_category: 'engagement', event_label: label });
  }
}

function trackOutbound(label) {
  if (typeof gtag === 'function') {
    gtag('event', 'outbound_click', { event_category: 'engagement', event_label: label });
  }
}

// Start Building page: a five-step quote request, sent to Netlify Forms as the form "start-building".
// Without JavaScript the five steps simply show one after another and the form posts normally.
function initStartBuilding() {
  var form = document.getElementById('startForm');
  if (!form) return;
  var steps = Array.prototype.slice.call(form.querySelectorAll('.wizard-step'));
  var dots = Array.prototype.slice.call(document.querySelectorAll('.wizard-steps li'));
  var counts = [document.getElementById('wizardCount'), document.getElementById('wizardBarCount')];
  var backBtn = document.getElementById('wizardBack');
  var nextBtn = document.getElementById('wizardNext');
  var sendBtn = document.getElementById('wizardSend');
  var status = document.getElementById('wizardStatus');
  var recap = document.getElementById('wizardRecap');
  var done = document.getElementById('wizardDone');
  var current = 0;

  // The service cards only feed the "services_selected" field (one readable line in the notification email),
  // so they are taken out of the submitted fields. Without JavaScript they would post as "services".
  var serviceBoxes = Array.prototype.slice.call(form.querySelectorAll('input[name="services"]'));
  serviceBoxes.forEach(function (box) { box.removeAttribute('name'); });

  // Pricing page buttons link here with ?interest=<service name> to start with that card picked
  var wanted = new URLSearchParams(window.location.search).get('interest');
  if (wanted) serviceBoxes.forEach(function (box) { if (box.value === wanted) box.checked = true; });

  function chosenServices() { return serviceBoxes.filter(function (box) { return box.checked; }); }
  function answer(name) {
    var picked = form.querySelector('input[name="' + name + '"]:checked');
    return picked ? picked.value : '';
  }

  // Steps 1, 2 and 4 need an answer before Next; step 3 is optional; step 5 uses the browser's own required-field checks
  function ready(i) {
    if (i === 0) return chosenServices().length > 0;
    if (i === 1) return answer('starting_point') !== '';
    if (i === 3) return answer('timeline') !== '';
    return true;
  }

  function line(label, text) {
    var li = document.createElement('li');
    var strong = document.createElement('strong');
    strong.textContent = label;
    li.appendChild(strong);
    li.appendChild(document.createTextNode(' ' + text));
    return li;
  }

  // "Your request" box above the contact fields: what they picked, with the prices that are listed on the pricing page
  function buildRecap() {
    var title = document.createElement('h3');
    title.textContent = 'Your request';
    var list = document.createElement('ul');
    chosenServices().forEach(function (box) {
      list.appendChild(line(box.value + ':', box.getAttribute('data-price') || box.getAttribute('data-note') || "we'll quote this for your business"));
    });
    var start = answer('starting_point');
    var when = answer('timeline');
    if (start) list.appendChild(line('Starting from:', start));
    if (when) list.appendChild(line('Timeline:', when));
    recap.textContent = '';
    recap.appendChild(title);
    recap.appendChild(list);
  }

  function show(i, moved) {
    current = i;
    steps.forEach(function (step, n) { step.hidden = n !== i; });
    dots.forEach(function (dot, n) {
      dot.classList.toggle('is-current', n === i);
      dot.classList.toggle('is-done', n < i);
    });
    counts.forEach(function (el) { if (el) el.textContent = 'Step ' + (i + 1) + ' of ' + steps.length; });
    backBtn.hidden = i === 0;
    nextBtn.hidden = i === steps.length - 1;
    sendBtn.hidden = i !== steps.length - 1;
    nextBtn.disabled = !ready(i);
    status.textContent = '';
    status.className = 'form-status';
    if (i === steps.length - 1) buildRecap();
    if (moved) {
      var legend = steps[i].querySelector('legend');
      legend.setAttribute('tabindex', '-1');
      legend.focus({ preventScroll: true });
      document.getElementById('wizardTop').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function next() { if (current < steps.length - 1 && ready(current)) show(current + 1, true); }
  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', function () { if (current > 0) show(current - 1, true); });
  form.addEventListener('change', function () { nextBtn.disabled = !ready(current); });

  // Enter moves to the next step instead of sending a half-finished form
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || current === steps.length - 1 || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    next();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    for (var i = 0; i < steps.length - 1; i++) {
      if (!ready(i)) { show(i, true); return; }
    }
    form.elements['services_selected'].value = chosenServices().map(function (box) { return box.value; }).join(', ');
    sendBtn.disabled = true;
    setButtonText(sendBtn, 'Sending...');
    status.textContent = '';
    status.className = 'form-status';

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString()
    })
      .then(function (response) {
        if (!response.ok) throw new Error('Submission failed');
        trackFormSubmit('start building page');
        form.hidden = true;
        document.getElementById('wizardTop').hidden = true;
        done.hidden = false;
        done.focus({ preventScroll: true });
        done.scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
      .catch(function () {
        status.textContent = 'Something went wrong sending your request. Please call us at (360) 363-0584 instead.';
        status.className = 'form-status error';
        sendBtn.disabled = false;
        setButtonText(sendBtn, 'Get My Quote');
      });
  });

  show(0, false);
}

// Cookie settings. The visitor's choice is kept in this browser (localStorage, not a cookie) as "accepted" or "rejected".
// Until a visitor accepts, Google Analytics runs without its cookies (every page sets consent to "denied" before it loads)
// and the visit and lead counter (/track.js, which keeps a random ID in localStorage) is not loaded at all.
var COOKIE_KEY = 'dilger_cookie_choice';

function savedCookieChoice() {
  try { return localStorage.getItem(COOKIE_KEY); } catch (e) { return null; }
}

function loadVisitCounter() {
  if (document.getElementById('visitCounter')) return;
  var s = document.createElement('script');
  s.id = 'visitCounter';
  s.defer = true;
  s.src = '/track.js';
  s.setAttribute('data-site', 'dilger-llc');
  document.head.appendChild(s);
}

// Removes what analytics stored earlier: the visit counter's ID and Google Analytics' _ga cookies
function forgetAnalytics() {
  try { localStorage.removeItem('dl_vid'); } catch (e) {}
  var host = location.hostname;
  var parts = host.split('.');
  var scopes = ['', '; domain=' + host, '; domain=.' + host];
  if (parts.length > 2) scopes.push('; domain=.' + parts.slice(-2).join('.'));
  document.cookie.split(';').forEach(function (pair) {
    var name = pair.split('=')[0].trim();
    if (name.indexOf('_ga') !== 0) return;
    scopes.forEach(function (scope) { document.cookie = name + '=; Max-Age=0; path=/' + scope; });
  });
}

function applyCookieChoice(choice) {
  var on = choice === 'accepted';
  if (typeof gtag === 'function') gtag('consent', 'update', { analytics_storage: on ? 'granted' : 'denied' });
  if (on) loadVisitCounter(); else forgetAnalytics();
}

function initCookies() {
  var banner = document.createElement('section');
  banner.className = 'cookie-banner';
  banner.setAttribute('aria-label', 'Cookie settings');
  banner.innerHTML =
    '<div class="cookie-text"><strong>Cookie Settings</strong>' +
    '<p>We use cookies and similar technologies to see how visitors use our site. Essential storage keeps the site working; analytics only runs if you accept. <a href="/privacy.html#cookies">Learn more</a></p></div>' +
    '<div class="cookie-actions">' +
    '<button type="button" class="cookie-btn is-ghost" data-cookie="customize">Customize</button>' +
    '<button type="button" class="cookie-btn is-light" data-cookie="reject">Reject All</button>' +
    '<button type="button" class="cookie-btn is-accent" data-cookie="accept">Accept All</button>' +
    '</div>';

  var dialog = document.createElement('dialog');
  dialog.className = 'cookie-dialog';
  dialog.setAttribute('aria-labelledby', 'cookieDialogTitle');
  dialog.innerHTML =
    '<div class="cookie-dialog-body">' +
    '<h2 id="cookieDialogTitle">Cookie preferences</h2>' +
    '<p class="cookie-intro">Choose which cookies and similar storage this site may use. You can change this any time with the Cookie Settings link at the bottom of every page.</p>' +
    '<div class="cookie-row"><div><strong>Essential</strong><p>Keeps the site working and remembers your cookie choice.</p></div><span class="cookie-always">Always on</span></div>' +
    '<div class="cookie-row"><div><strong id="cookieAnalyticsLabel">Analytics</strong><p>Google Analytics and our visit counter show us which pages get visited and how people find us. Off unless you turn it on.</p></div>' +
    '<input type="checkbox" role="switch" class="cookie-switch" id="cookieAnalytics" aria-labelledby="cookieAnalyticsLabel"></div>' +
    '<div class="cookie-dialog-actions">' +
    '<button type="button" class="cookie-btn is-outline" data-cookie="save">Save Preferences</button>' +
    '<button type="button" class="cookie-btn is-accent" data-cookie="accept">Accept All</button>' +
    '</div></div>';

  var toggle = dialog.querySelector('#cookieAnalytics');

  function save(value) {
    try { localStorage.setItem(COOKIE_KEY, value); } catch (e) {}
    applyCookieChoice(value);
    banner.hidden = true;
    if (dialog.open) dialog.close();
  }

  function openDialog() {
    toggle.checked = savedCookieChoice() === 'accepted';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function onClick(e) {
    var button = e.target.closest && e.target.closest('[data-cookie]');
    if (!button) return;
    var action = button.getAttribute('data-cookie');
    if (action === 'accept') save('accepted');
    else if (action === 'reject') save('rejected');
    else if (action === 'save') save(toggle.checked ? 'accepted' : 'rejected');
    else if (action === 'customize') openDialog();
  }
  banner.addEventListener('click', onClick);
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) dialog.close();   // a click on the dimmed area behind the window
    else onClick(e);
  });

  // The "Cookie Settings" link in every footer
  Array.prototype.forEach.call(document.querySelectorAll('[data-cookie-settings]'), function (link) {
    link.addEventListener('click', openDialog);
  });

  var choice = savedCookieChoice();
  banner.hidden = choice !== null;
  document.body.appendChild(banner);
  document.body.appendChild(dialog);

  // The pages already set Google's consent before it loads; this covers the visit counter and anything stored earlier
  if (choice === 'accepted') loadVisitCounter(); else forgetAnalytics();
}

// Recent Work gallery: 3 cards in view (set by --per-view in the CSS) with a faded card on each side; next/previous loop endlessly.
// The track always holds [faded left card, cards in view..., faded right card, ...the rest], resting one card to the left.
function initGallery() {
  var gallery = document.querySelector('[data-gallery]');
  if (!gallery) return;
  var viewport = gallery.querySelector('.gallery-viewport');
  var track = gallery.querySelector('.gallery-track');
  var prevBtn = gallery.querySelector('.gallery-prev');
  var nextBtn = gallery.querySelector('.gallery-next');
  var status = gallery.querySelector('.gallery-status');
  if (!viewport || !track || !prevBtn || !nextBtn || track.children.length < 4) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var animating = false;
  var DURATION = 500;

  function perView() {
    var n = parseInt(getComputedStyle(gallery).getPropertyValue('--per-view'), 10);
    return n > 0 ? n : 1;
  }

  // Slides the track so that card k sits at the left edge of the cards in view (k = 1 is the resting position)
  function pos(k) {
    return 'translateX(calc((100% + var(--gap)) / var(--per-view) * ' + (-k) + '))';
  }

  // Cards from index "from" to "to" are the ones in view; everything else is faded and can't be tabbed to or read out
  function fade(from, to) {
    for (var i = 0; i < track.children.length; i++) {
      track.children[i].classList.toggle('is-faded', i < from || i > to);
    }
  }

  function applyState(announce) {
    var n = perView();
    var names = [];
    fade(1, n);
    for (var i = 0; i < track.children.length; i++) {
      var slide = track.children[i];
      if (i >= 1 && i <= n) {
        slide.removeAttribute('inert');
        slide.removeAttribute('aria-hidden');
        names.push(slide.getAttribute('data-name'));
      } else {
        slide.setAttribute('inert', '');
        slide.setAttribute('aria-hidden', 'true');
      }
    }
    gallery.classList.toggle('is-static', track.children.length < n + 2);
    if (announce && status) status.textContent = 'Showing ' + names.join(', ') + '.';
  }

  function whenDone(fn) {
    var finished = false;
    var timer;
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      track.removeEventListener('transitionend', onEnd);
      fn();
    }
    function onEnd(e) { if (e.target === track) finish(); }
    track.addEventListener('transitionend', onEnd);
    timer = setTimeout(finish, DURATION + 150);
  }

  function go(dir) {
    var n = perView();
    if (animating || track.children.length < n + 2) return;

    if (reduceMotion.matches) {
      if (dir > 0) track.appendChild(track.firstElementChild);
      else track.insertBefore(track.lastElementChild, track.firstElementChild);
      applyState(true);
      return;
    }

    animating = true;
    void track.offsetWidth; // settle any pending reset before animating again

    if (dir > 0) {
      // With few projects the faded card sliding in on the right has to be borrowed for a moment
      var clone = null;
      if (track.children.length < n + 3) {
        clone = track.firstElementChild.cloneNode(true);
        clone.setAttribute('inert', '');
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      }
      track.style.transition = 'transform ' + DURATION + 'ms ease';
      fade(2, n + 1);
      track.style.transform = pos(2);
      whenDone(function () {
        track.style.transition = 'none';
        if (clone) track.removeChild(clone);
        track.appendChild(track.firstElementChild);
        track.style.transform = pos(1);
        applyState(true);
        animating = false;
      });
    } else {
      // Bring the last card round to the front, offset out of sight, then slide everything back one place
      track.style.transition = 'none';
      track.insertBefore(track.lastElementChild, track.firstElementChild);
      track.style.transform = pos(2);
      void track.offsetWidth;
      track.style.transition = 'transform ' + DURATION + 'ms ease';
      fade(1, n);
      track.style.transform = pos(1);
      whenDone(function () {
        applyState(true);
        animating = false;
      });
    }
  }

  prevBtn.addEventListener('click', function () { go(-1); });
  nextBtn.addEventListener('click', function () { go(1); });

  gallery.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { go(-1); }
    else if (e.key === 'ArrowRight') { go(1); }
  });

  // Swipe on touch screens
  var startX = null;
  var startY = null;
  viewport.addEventListener('touchstart', function (e) {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });
  viewport.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    var dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  }, { passive: true });

  window.addEventListener('resize', function () { if (!animating) applyState(false); });

  // The last project starts as the faded card on the left of the first one
  track.insertBefore(track.lastElementChild, track.firstElementChild);
  track.style.transform = pos(1);
  gallery.classList.add('is-ready');
  applyState(false);
}

// Recent Work: the first time the gallery scrolls into view, the cards slide in from the sides
function initShowcaseReveal() {
  var section = document.querySelector('.showcase');
  var gallery = section && section.querySelector('[data-gallery]');
  var track = gallery && gallery.querySelector('.gallery-track');
  if (!track || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  section.classList.add('reveal-pending');

  function reveal() {
    var kids = Array.prototype.slice.call(track.children);
    var ready = gallery.classList.contains('is-ready');
    var n = parseInt(getComputedStyle(gallery).getPropertyValue('--per-view'), 10) || 1;
    var first = ready ? 1 : 0;           // when ready, the card before the visible ones is the faded one on the left
    var last = first + n - 1;
    kids.forEach(function (slide, i) {
      if (i < first - 1 || i > last + 1) return;
      if (i < first || i > last) { slide.classList.add('reveal-fade'); return; }
      if (n === 1) slide.classList.add('reveal-up');
      else if (i === first) slide.classList.add('reveal-left');
      else if (i === last) slide.classList.add('reveal-right');
      else slide.classList.add('reveal-up');
    });
    section.classList.remove('reveal-pending');
    section.classList.add('is-revealed');
    // Tidy up once it has played, so moving cards later never replays it
    setTimeout(function () {
      section.classList.remove('is-revealed');
      kids.forEach(function (slide) {
        slide.classList.remove('reveal-left', 'reveal-right', 'reveal-up', 'reveal-fade');
      });
    }, 2400);
  }

  var observer = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        observer.disconnect();
        reveal();
        return;
      }
    }
  }, { threshold: 0.2 });
  observer.observe(gallery);
}

// Buttons: wrap each label so the CSS can trace the outline of every letter with a white glare on hover
function initButtonGlare() {
  var buttons = document.querySelectorAll('.btn-primary, .btn-secondary, .call-btn, .nav-cta');
  Array.prototype.forEach.call(buttons, function (btn) {
    if (btn.children.length) return;
    var label = btn.textContent.replace(/\s+/g, ' ').trim();
    if (!label) return;
    var span = document.createElement('span');
    span.className = 'glare-text';
    span.setAttribute('data-text', label);
    span.textContent = label;
    btn.textContent = '';
    btn.appendChild(span);
  });
}

// Change a button's label without losing its glare wrapper
function setButtonText(btn, text) {
  var glare = btn.querySelector('.glare-text');
  if (glare) {
    glare.textContent = text;
    glare.setAttribute('data-text', text);
  } else {
    btn.textContent = text;
  }
}

// Services cards: stacked in the middle of the grid until it scrolls into view, then they spread into their places
function initServiceStack() {
  var grid = document.querySelector('.services-grid');
  if (!grid || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.service-card'));
  if (cards.length < 2) return;
  // Already on screen at load (or the browser restored a mid-page scroll): nothing to reveal
  if (grid.getBoundingClientRect().top < window.innerHeight * 0.85) return;

  // How far each card sits from the middle of the grid, measured with the cards in their natural places
  function measure() {
    var wasPending = grid.classList.contains('stack-pending');
    grid.classList.remove('stack-pending');
    var g = grid.getBoundingClientRect();
    var cx = g.left + g.width / 2;
    var cy = g.top + g.height / 2;
    cards.forEach(function (card, i) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--sx', Math.round(cx - (r.left + r.width / 2)) + 'px');
      card.style.setProperty('--sy', Math.round(cy - (r.top + r.height / 2)) + 'px');
      card.style.setProperty('--i', i);
    });
    if (wasPending) grid.classList.add('stack-pending');
  }

  measure();
  grid.classList.add('stack-pending');

  var resizeTimer;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  }
  window.addEventListener('resize', onResize);

  var observer = new IntersectionObserver(function (entries) {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    window.removeEventListener('resize', onResize);
    grid.classList.add('stack-go');        // switches the transition on...
    grid.classList.remove('stack-pending'); // ...then the cards glide from the pile to their places
    setTimeout(function () {
      grid.classList.remove('stack-go');
      cards.forEach(function (card) {
        card.style.removeProperty('--sx');
        card.style.removeProperty('--sy');
        card.style.removeProperty('--i');
      });
    }, 2600);
  }, { rootMargin: '0px 0px -35% 0px', threshold: 0.15 });
  observer.observe(grid);
}

// Pricing check marks pop in one at a time, in a random order, as each list scrolls into view
function initPriceChecks() {
  var lists = Array.prototype.slice.call(document.querySelectorAll('.price-features'));
  if (!lists.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      var items = Array.prototype.slice.call(entry.target.children);
      for (var i = items.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = items[i]; items[i] = items[j]; items[j] = swap;
      }
      items.forEach(function (item, slot) {
        item.style.setProperty('--check-delay', (0.15 + slot * 0.3 + Math.random() * 0.2).toFixed(2) + 's');
      });
      entry.target.classList.add('checks-go');
    });
  }, { rootMargin: '0px 0px -15% 0px', threshold: 0.2 });

  lists.forEach(function (list) {
    list.classList.add('checks-pending');
    observer.observe(list);
  });
}

function initAll() {
  initButtonGlare();
  initServiceStack();
  initStartBuilding();
  initCookies();
  initGallery();
  initShowcaseReveal();
  initPriceChecks();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  setTimeout(initAll, 0);
}
