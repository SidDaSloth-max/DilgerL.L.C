// Mobile nav toggle. The menu grows out of the button that was tapped and shrinks back into it (CSS in main.css).
var navToggle = document.getElementById('navToggle');
var mainNav = document.getElementById('mainNav');
if (navToggle && mainNav) {
  var setMenu = function (open) {
    if (open) {
      // where the button sits, measured from the menu's own corner (layout positions, so the shrunken size doesn't matter)
      mainNav.style.setProperty('--origin-x', (navToggle.offsetLeft + navToggle.offsetWidth / 2 - mainNav.offsetLeft) + 'px');
      mainNav.style.setProperty('--origin-y', (navToggle.offsetTop + navToggle.offsetHeight / 2 - mainNav.offsetTop) + 'px');
    }
    mainNav.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  navToggle.addEventListener('click', function () { setMenu(!mainNav.classList.contains('open')); });

  // Close the menu after choosing a link, or on a tap anywhere else
  mainNav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('click', function (e) {
    if (mainNav.classList.contains('open') && !mainNav.contains(e.target) && !navToggle.contains(e.target)) setMenu(false);
  });

  // Escape closes the menu and returns focus to the toggle
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mainNav.classList.contains('open')) {
      setMenu(false);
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
  var holiday = document.documentElement.classList.contains('holiday');
  if (holiday && form.elements['offer']) form.elements['offer'].value = 'Christmas special: 20% off for the first 5 clients';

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
      var price = (holiday && box.getAttribute('data-deal')) || box.getAttribute('data-price') || box.getAttribute('data-note') ||
        (holiday ? "we'll quote this, with 20% off" : "we'll quote this for your business");
      list.appendChild(line(box.value + ':', price));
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

// Christmas, until New Year's (the "holiday" class is set in the <head>): one loose string of lights woven round each
// word of the slogan. Where the wire is behind a letter it is drawn underneath the text, so the real letter hides it.
var LIGHT_COLOURS = ['#ff3344', '#ffc52e', '#22e05f', '#2f9dff'];

// The way each word's wire goes, point by point: [letter, how far across it (0 left, 1 right), how far down (0 top,
// 1 bottom)]. A 1 on the end means the wire turns there to pass behind the letters, or comes back round to the front.
// Keep those turns above or below the letters, so the wire is never seen to stop part way. It starts and finishes
// hidden behind a letter. A word with no path here gets no lights.
var LIGHT_PATHS = {
  'SEARCHED.': [
    [0, 0.50, 0.50], [0, 0.12, -0.06], [0, 0.26, -0.17, 1], [0, 0.42, -0.06],
    [0, 0.54, 0.22], [0, 0.59, 0.60], [0, 0.57, 0.92],
    [0, 0.64, 1.08], [0, 0.80, 1.16, 1], [0, 0.96, 1.07],
    [1, 0.00, -0.06], [1, 0.16, -0.16, 1], [1, 0.32, -0.06],
    [1, 0.50, 0.22], [1, 0.74, 0.55], [2, 0.14, 0.74], [2, 0.55, 0.66], [3, 0.10, 0.50], [3, 0.55, 0.55], [3, 0.82, 0.82],
    [3, 0.88, 1.05], [3, 1.02, 1.15, 1], [3, 1.16, 1.06],
    [4, 0.86, -0.05], [4, 0.70, -0.17, 1], [4, 0.52, -0.08],
    [4, 0.33, 0.16], [4, 0.23, 0.52], [4, 0.32, 0.88],
    [4, 0.46, 1.08], [4, 0.64, 1.16, 1], [4, 0.82, 1.07],
    [5, 0.00, -0.06], [5, 0.14, -0.16, 1], [5, 0.28, -0.06],
    [5, 0.40, 0.22], [5, 0.62, 0.52], [5, 0.86, 0.84], [6, 0.12, 1.08], [6, 0.42, 0.90], [6, 0.68, 0.46], [6, 0.92, 0.08],
    [7, 0.08, -0.12], [7, 0.30, -0.16], [7, 0.52, 0.06], [7, 0.66, 0.46], [7, 0.60, 0.86],
    [7, 0.48, 1.08], [7, 0.32, 1.16, 1], [7, 0.16, 1.05], [7, 0.14, 0.55]
  ],
  'FOUND.': [
    [0, 0.15, 0.50], [0, -0.04, -0.04], [0, 0.12, -0.17, 1], [0, 0.28, -0.07],
    [0, 0.36, 0.28], [0, 0.64, 0.46], [0, 0.92, 0.60], [0, 0.98, 0.88],
    [1, 0.00, 1.08], [1, 0.14, 1.16, 1], [1, 0.30, 1.06],
    [1, 0.86, -0.05], [1, 0.68, -0.17, 1], [1, 0.50, -0.08],
    [1, 0.36, 0.16], [1, 0.30, 0.52], [1, 0.40, 0.88],
    [1, 0.54, 1.08], [1, 0.72, 1.16, 1], [1, 0.90, 1.07],
    [2, -0.02, -0.05], [2, 0.14, -0.16, 1], [2, 0.30, -0.06],
    [2, 0.38, 0.24], [2, 0.66, 0.54], [3, 0.06, 0.70], [3, 0.48, 0.68], [3, 0.95, 0.46], [4, 0.32, 0.30], [4, 0.66, 0.48], [4, 0.80, 0.80],
    [4, 0.74, 1.07], [4, 0.58, 1.16, 1], [4, 0.40, 1.06], [4, 0.15, 0.60]
  ],
  'CALLED.': [
    [0, 0.15, 0.50], [0, 0.90, -0.05], [0, 0.74, -0.17, 1], [0, 0.56, -0.08],
    [0, 0.39, 0.18], [0, 0.27, 0.56], [0, 0.27, 0.90],
    [0, 0.36, 1.08], [0, 0.52, 1.16, 1], [0, 0.70, 1.07],
    [1, 0.04, -0.06], [1, 0.20, -0.16, 1], [1, 0.36, -0.06],
    [1, 0.40, 0.30], [1, 0.58, 0.58], [1, 0.92, 0.66], [2, 0.32, 0.56], [2, 0.80, 0.36],
    [2, 0.92, -0.04], [2, 1.08, -0.16, 1], [3, 0.14, -0.04],
    [3, 0.02, 1.06], [3, 0.18, 1.16, 1], [3, 0.32, 1.06],
    [3, 0.24, 0.78], [3, 0.18, 0.44], [3, 0.32, 0.08], [3, 0.64, -0.16], [4, 0.14, 0.10], [4, 0.48, 0.46], [4, 0.80, 0.80],
    [4, 0.88, 1.06], [4, 1.02, 1.15, 1], [4, 1.16, 1.06],
    [5, 0.10, -0.06], [5, 0.26, -0.16, 1], [5, 0.44, -0.07],
    [5, 0.68, 0.14], [5, 0.80, 0.50], [5, 0.68, 0.88],
    [5, 0.54, 1.08], [5, 0.37, 1.16, 1], [5, 0.20, 1.05], [5, 0.14, 0.55]
  ]
};

function initHolidayLights() {
  var slogan = document.querySelector('.slogan');
  if (!slogan || !document.documentElement.classList.contains('holiday')) return;
  var words = Array.prototype.filter.call(slogan.children, function (el) { return !el.classList.contains('holiday-greeting'); });
  var drawn = '';
  var timer;

  // one set of soft glows shared by all the bulbs
  var glows = document.createElement('div');
  glows.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute"><defs>' +
    LIGHT_COLOURS.map(function (colour, i) {
      return '<radialGradient id="xmas-glow-' + i + '"><stop offset="0" stop-color="' + colour + '" stop-opacity="0.6"/><stop offset="1" stop-color="' + colour + '" stop-opacity="0"/></radialGradient>';
    }).join('') + '</defs></svg>';
  slogan.parentNode.insertBefore(glows.firstChild, slogan);

  function draw() {
    // redraw only when the letters have changed: a new text size, or a font that has only just arrived
    var key = getComputedStyle(slogan).fontSize + ' ' + words.map(function (word) { return word.offsetWidth; }).join(' ');
    if (key === drawn) return;
    drawn = key;
    var count = 0;   // carries on from word to word, so colours keep alternating
    words.forEach(function (word) { count = stringLights(word, count); });
  }

  var fontReady = document.fonts && document.fonts.load ? document.fonts.load('900 100px Saira') : Promise.resolve();
  fontReady.then(draw, draw);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', draw);
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(draw, 150);
  });
}

function stringLights(word, count) {
  Array.prototype.slice.call(word.querySelectorAll('.lights')).forEach(function (old) { word.removeChild(old); });
  var textNode = word.firstChild;
  var text = textNode.textContent.toUpperCase();
  var path = LIGHT_PATHS[text];
  if (!path) return count;
  var style = getComputedStyle(word);
  var size = parseFloat(style.fontSize);
  var pad = Math.ceil(size * 0.5);
  var box = word.getBoundingClientRect();

  // Where the text's baseline sits inside the word
  var probe = document.createElement('i');
  probe.style.cssText = 'display:inline-block;width:0;height:0';
  word.appendChild(probe);
  var baseline = probe.getBoundingClientRect().top - box.top;
  word.removeChild(probe);

  // Where each letter's ink is, then the path's points in drawing coordinates (the drawing starts "pad" outside the word)
  var ctx = document.createElement('canvas').getContext('2d');
  ctx.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
  var capHeight = ctx.measureText('H').actualBoundingBoxAscent;
  var range = document.createRange();
  var letters = text.split('').map(function (letter, i) {
    range.setStart(textNode, i);
    range.setEnd(textNode, i + 1);
    var ink = ctx.measureText(letter);
    return { x: range.getBoundingClientRect().left - box.left - ink.actualBoundingBoxLeft, w: ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight };
  });
  var points = path.map(function (p) {
    var letter = letters[p[0]];
    return [pad + letter.x + p[1] * letter.w, pad + baseline - capHeight + p[2] * capHeight];
  });

  var random = seeded(text.charCodeAt(0) * 31 + text.length);
  var length = Math.max(6, size * 0.108);   // bulb size
  var wires = ['', ''];                     // behind the text, in front of it
  var bulbs = ['', '', ''];                 // three groups that twinkle in turn
  var front = 0;
  var walked = 0;
  var next = size * 0.16;

  function fmt(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }

  for (var i = 0; i < points.length - 1; i++) {
    if (path[i][3]) front = 1 - front;
    var curve = smoothPiece(points, i);
    if (i === 0 || path[i][3]) wires[front] += 'M' + fmt(curve[0]);
    wires[front] += 'C' + fmt(curve[1]) + ' ' + fmt(curve[2]) + ' ' + fmt(curve[3]);
    if (!front) continue;

    // a bulb every so often along the wire in front, hanging off to the side and drooping
    var last = curve[0];
    for (var step = 1; step <= 24; step++) {
      var spot = onCurve(curve, step / 24);
      var dx = spot[0] - last[0];
      var dy = spot[1] - last[1];
      walked += Math.sqrt(dx * dx + dy * dy);
      last = spot;
      if (walked < next) continue;
      walked = 0;
      next = size * (0.36 + random() * 0.18);
      var nx = -dy;
      var ny = dx;
      if (ny < 0) { nx = -nx; ny = -ny; }
      if (ny < Math.abs(nx) * 0.5) nx = (count % 2 ? 1 : -1) * Math.abs(nx);   // wire running down: alternate sides
      var angle = Math.atan2(ny, nx) * 180 / Math.PI;
      angle += (90 - angle) * 0.35 + (random() * 2 - 1) * 20;
      bulbs[count % 3] += bulbMarkup(spot[0], spot[1], angle, length, count % LIGHT_COLOURS.length, size < 70 ? 0.7 : 0.85);
      count++;
    }
  }

  // Separate drawings behind and in front of the text, and one per twinkle group so fading a group never repaints the rest
  var thick = Math.max(1, size * 0.019);
  var open = '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" width="' + (box.width + pad * 2) + '" height="' + (box.height + pad * 2) +
    '" style="left:' + -pad + 'px;top:' + -pad + 'px" class="lights ';
  function wire(d, colour, width, extra) {
    return '<path d="' + d + '" fill="none" stroke="' + colour + '" stroke-width="' + width.toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>';
  }
  function rope(d) { return wire(d, '#0d5129', thick * 1.3) + wire(d, '#3cc06c', thick * 0.45); }   // looks the same behind and in front
  var holder = document.createElement('div');
  holder.innerHTML =
    open + 'lights-back">' + rope(wires[0]) + '</svg>' +
    open + 'lights-front">' +
      wire(wires[1], 'rgba(10,10,25,0.22)', thick * 1.3, ' transform="translate(' + (size * 0.006).toFixed(1) + ' ' + (size * 0.016).toFixed(1) + ')"') +
      rope(wires[1]) +
    '</svg>' +
    ['a', 'b', 'c'].map(function (name, k) { return open + 'lights-front lights-' + name + '">' + bulbs[k] + '</svg>'; }).join('');
  while (holder.firstChild) word.appendChild(holder.firstChild);
  return count;
}

// The smooth curve from point i to the next one, as four Bezier points (a centripetal Catmull-Rom spline)
function smoothPiece(points, i) {
  var p0 = points[Math.max(0, i - 1)];
  var p1 = points[i];
  var p2 = points[i + 1];
  var p3 = points[Math.min(points.length - 1, i + 2)];
  function gap(a, b) { return Math.sqrt(Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]))); }
  var middle = gap(p1, p2);
  function control(near, before, far, d) {
    if (!d) return near;
    return [0, 1].map(function (k) {
      return (d * d * far[k] - middle * middle * before[k] + (2 * d * d + 3 * d * middle + middle * middle) * near[k]) / (3 * d * (d + middle));
    });
  }
  return [p1, control(p1, p0, p2, gap(p0, p1)), control(p2, p3, p1, gap(p2, p3)), p2];
}

function onCurve(c, t) {
  var u = 1 - t;
  return [0, 1].map(function (k) { return u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]; });
}

// Random-looking numbers that come out the same every time, so the lights hang the same way on every visit
function seeded(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One bulb: socket, pointed glass, shine and glow, turned to point the way it hangs
function bulbMarkup(x, y, angle, length, colour, glow) {
  function n(v) { return v.toFixed(1); }
  var r = length * 0.37;
  var s = length * 0.3;    // socket
  return '<g transform="translate(' + n(x) + ' ' + n(y) + ') rotate(' + n(angle) + ')">' +
    '<circle cx="' + n(s + length * 0.5) + '" r="' + n(length * glow) + '" fill="url(#xmas-glow-' + colour + ')"/>' +
    '<rect y="' + n(-r * 0.62) + '" width="' + n(s + 0.6) + '" height="' + n(r * 1.24) + '" rx="0.6" fill="#0f3d22"/>' +
    '<path d="M' + n(s) + ' ' + n(-r * 0.6) + 'C' + n(s + length * 0.22) + ' ' + n(-r * 1.3) + ' ' + n(s + length * 0.7) + ' ' + n(-r * 0.95) + ' ' + n(s + length) + ' 0' +
    'C' + n(s + length * 0.7) + ' ' + n(r * 0.95) + ' ' + n(s + length * 0.22) + ' ' + n(r * 1.3) + ' ' + n(s) + ' ' + n(r * 0.6) + 'Z" fill="' + LIGHT_COLOURS[colour] + '"/>' +
    '<ellipse cx="' + n(s + length * 0.34) + '" cy="' + n(-r * 0.4) + '" rx="' + n(length * 0.17) + '" ry="' + n(r * 0.22) + '" fill="#fff" opacity="0.85"/></g>';
}

// Nav menus: a pill glides to the link under the cursor, its leading edge moving first and the trailing edge catching
// up, and rests on the page you're on. (The phone menu has its own animation instead.)
function initNavPills() {
  Array.prototype.forEach.call(document.querySelectorAll('nav.main-nav, .hero-nav'), function (nav) {
    var links = Array.prototype.filter.call(nav.querySelectorAll('a'), function (a) {
      return !a.classList.contains('nav-cta') && !a.classList.contains('call-btn');
    });
    if (!links.length) return;
    var track = document.createElement('span');
    var pill = document.createElement('span');
    track.className = 'nav-track';
    pill.className = 'nav-pill';
    track.setAttribute('aria-hidden', 'true');
    pill.setAttribute('aria-hidden', 'true');
    nav.insertBefore(pill, nav.firstChild);
    nav.insertBefore(track, pill);
    nav.classList.add('has-pill');

    var page = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
    var current = links.filter(function (a) { return a.pathname.replace(/\.html$/, '') === page; })[0] || null;
    var target = null;

    function place(link, glide) {
      var from = target;
      target = link;
      links.forEach(function (a) { a.classList.toggle('is-under-pill', a === link); });
      if (!link) { pill.classList.remove('is-shown'); return; }
      var left = link.offsetLeft;
      var right = nav.clientWidth - left - link.offsetWidth;
      if (glide && from && pill.classList.contains('is-shown')) {
        var fast = '0.26s cubic-bezier(0.3, 0.9, 0.3, 1)';
        var slow = '0.44s cubic-bezier(0.55, 0, 0.2, 1) 0.06s';
        var forward = left > from.offsetLeft;
        pill.style.transition = 'left ' + (forward ? slow : fast) + ', right ' + (forward ? fast : slow) + ', opacity 0.2s ease';
      } else {
        pill.style.transition = 'opacity 0.2s ease';
      }
      pill.style.left = left + 'px';
      pill.style.right = right + 'px';
      pill.style.top = link.offsetTop + 'px';
      pill.style.height = link.offsetHeight + 'px';
      pill.classList.add('is-shown');
    }

    function measure() {
      var first = links[0];
      var last = links[links.length - 1];
      track.style.left = (first.offsetLeft - 4) + 'px';
      track.style.width = (last.offsetLeft + last.offsetWidth - first.offsetLeft + 8) + 'px';
      track.style.top = (first.offsetTop - 4) + 'px';
      track.style.height = (first.offsetHeight + 8) + 'px';
      place(target || current, false);
    }

    links.forEach(function (a) {
      a.addEventListener('mouseenter', function () { place(a, true); });
      a.addEventListener('focus', function () { place(a, true); });
    });
    nav.addEventListener('mouseleave', function () { place(current, true); });
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) place(current, true); });
    window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
  });
}

// Call-to-action buttons lean toward the cursor, their label a little further (mouse only)
function initMagneticButtons() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var selector = '.btn-primary, .btn-secondary, .call-btn, .nav-cta, .hero-offer';
  var reach = 30;   // how far outside the button the pull starts, in px
  var x = -999;
  var y = -999;
  var queued = false;

  function clamp(value, limit) { return Math.max(-limit, Math.min(limit, value)); }

  function lean(btn, tx, ty) {
    btn._lean = [tx, ty];
    btn.classList.toggle('is-pulled', !!(tx || ty));
    btn.style.translate = tx || ty ? tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px' : '';
    var label = btn.querySelector('.glare-text');
    if (label) label.style.translate = tx || ty ? (tx * 0.45).toFixed(1) + 'px ' + (ty * 0.45).toFixed(1) + 'px' : '';
  }

  function update() {
    queued = false;
    // only the button closest to the cursor leans, so neighbours never pull into each other
    var buttons = Array.prototype.slice.call(document.querySelectorAll(selector));
    var best = null;
    var bestGap = reach;
    var offsets = buttons.map(function (btn) {
      var was = btn._lean || [0, 0];
      var r = btn.getBoundingClientRect();
      // measured from where the button rests, not from where it has leaned to
      var dx = x - (r.left - was[0] + r.width / 2);
      var dy = y - (r.top - was[1] + r.height / 2);
      var gap = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
      if (!btn.disabled && r.width && gap < bestGap) { best = btn; bestGap = gap; }
      return [dx, dy];
    });
    buttons.forEach(function (btn, i) {
      if (btn === best) lean(btn, clamp(offsets[i][0] * 0.2, 9), clamp(offsets[i][1] * 0.3, 7));
      else if (btn._lean && (btn._lean[0] || btn._lean[1])) lean(btn, 0, 0);
    });
  }

  function queue() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }
  document.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; queue(); }, { passive: true });
  document.documentElement.addEventListener('mouseleave', function () { x = y = -999; queue(); });
  window.addEventListener('scroll', queue, { passive: true });
}

function initAll() {
  initButtonGlare();
  initServiceStack();
  initStartBuilding();
  initCookies();
  initGallery();
  initShowcaseReveal();
  initPriceChecks();
  initHolidayLights();
  initNavPills();
  initMagneticButtons();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  setTimeout(initAll, 0);
}
