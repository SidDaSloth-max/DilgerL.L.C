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
  var pastStart = primaryHero ? primaryHero.getBoundingClientRect().bottom <= 1 : window.scrollY > 80;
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

// The sent page flips up over the spiral binding like a notepad page, leaving a clean form underneath
function flipToCleanPage(form) {
  var pad = form.parentNode;
  if (!pad.classList.contains('notepad') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    form.reset();
    return;
  }

  // A picture of the filled-in page: same markup and values, but no ids or names and not clickable
  var page = document.createElement('div');
  page.className = form.className + ' flip-page';
  page.setAttribute('aria-hidden', 'true');
  page.setAttribute('inert', '');
  Array.prototype.forEach.call(form.children, function (child) { page.appendChild(child.cloneNode(true)); });
  var filled = form.querySelectorAll('input, select, textarea');
  Array.prototype.forEach.call(page.querySelectorAll('input, select, textarea'), function (field, i) {
    if (field.type === 'checkbox') field.checked = filled[i].checked;
    else field.value = filled[i].value;
    field.removeAttribute('id');
    field.removeAttribute('name');
  });
  pad.appendChild(page);
  form.reset();

  function remove() { if (page.parentNode) page.parentNode.removeChild(page); }
  page.addEventListener('animationend', function (e) { if (e.target === page && e.animationName === 'pageFlip') remove(); });
  setTimeout(remove, 2000);
}

// Today's date in the corner of the notepad page
function initPadDate() {
  var today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  Array.prototype.forEach.call(document.querySelectorAll('[data-today]'), function (el) { el.textContent = today; });
}

// Netlify Forms AJAX submission
function initContactForm() {
  var form = document.getElementById('contactFormEl');
  var status = document.getElementById('contactFormStatus');
  if (!form || !status) return;

  // Pricing page buttons link here with ?interest=<option text> to pre-select the matching service
  var wanted = new URLSearchParams(window.location.search).get('interest');
  var select = document.getElementById('contact-interest');
  if (wanted && select) {
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].text === wanted) { select.selectedIndex = i; break; }
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    setButtonText(submitBtn, 'Sending...');
    status.textContent = '';
    status.className = 'form-status';

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString()
    })
      .then(function (response) {
        if (!response.ok) throw new Error('Submission failed');
        var sourceField = form.querySelector('input[name="source"]');
        trackFormSubmit(sourceField ? sourceField.value : 'contact_form');
        submitBtn.disabled = false;
        setButtonText(submitBtn, 'Send Message');
        flipToCleanPage(form);
        status.textContent = "Thanks! Your message has been sent — we'll get back to you within one business day.";
        status.className = 'form-status success';
      })
      .catch(function () {
        status.textContent = 'Something went wrong sending your message. Please call us at (360) 363-0584 instead.';
        status.className = 'form-status error';
        submitBtn.disabled = false;
        setButtonText(submitBtn, 'Send Message');
      });
  });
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
  initContactForm();
  initPadDate();
  initGallery();
  initShowcaseReveal();
  initPriceChecks();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  setTimeout(initAll, 0);
}
