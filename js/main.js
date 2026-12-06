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

// The header stays hidden at the top of the page and fades in once the visitor scrolls
var siteHeader = document.querySelector('.site-header');
function updateHeaderVisibility() {
  if (!siteHeader) return;
  if (window.scrollY > 80) {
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
    submitBtn.textContent = 'Sending...';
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
        form.style.display = 'none';
        status.textContent = "Thanks! Your message has been sent — we'll get back to you within one business day.";
        status.className = 'form-status success';
      })
      .catch(function () {
        status.textContent = 'Something went wrong sending your message. Please call us at (360) 316-4776 instead.';
        status.className = 'form-status error';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
      });
  });
}

// Recent Work gallery: cards in view are set by --per-view in the CSS (3 on desktop); next/previous loop endlessly
function initGallery() {
  var gallery = document.querySelector('[data-gallery]');
  if (!gallery) return;
  var viewport = gallery.querySelector('.gallery-viewport');
  var track = gallery.querySelector('.gallery-track');
  var prevBtn = gallery.querySelector('.gallery-prev');
  var nextBtn = gallery.querySelector('.gallery-next');
  var dots = gallery.querySelectorAll('.gallery-dot');
  var status = gallery.querySelector('.gallery-status');
  if (!viewport || !track || !prevBtn || !nextBtn || track.children.length < 2) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var animating = false;
  var DURATION = 500;

  function perView() {
    var n = parseInt(getComputedStyle(gallery).getPropertyValue('--per-view'), 10);
    return n > 0 ? n : 1;
  }

  // Distance from one card to the next, including the gap
  function stepSize() {
    return track.children[1].offsetLeft - track.children[0].offsetLeft;
  }

  // Only the cards in view can be tabbed to or read out; the dots show which projects are in front
  function refresh(announce) {
    var n = perView();
    var shown = {};
    var names = [];
    for (var i = 0; i < track.children.length; i++) {
      var slide = track.children[i];
      if (i < n) {
        slide.removeAttribute('inert');
        slide.removeAttribute('aria-hidden');
        shown[slide.getAttribute('data-index')] = true;
        names.push(slide.getAttribute('data-name'));
      } else {
        slide.setAttribute('inert', '');
        slide.setAttribute('aria-hidden', 'true');
      }
    }
    for (var d = 0; d < dots.length; d++) {
      dots[d].classList.toggle('is-active', !!shown[String(d + 1)]);
    }
    gallery.classList.toggle('is-static', track.children.length <= n);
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
    if (animating || track.children.length <= perView()) return;
    var first = track.firstElementChild;
    var last = track.lastElementChild;

    if (reduceMotion.matches) {
      if (dir > 0) track.appendChild(first); else track.insertBefore(last, first);
      refresh(true);
      return;
    }

    animating = true;
    var dist = stepSize();
    void track.offsetWidth; // settle any pending reset before animating again

    if (dir > 0) {
      track.style.transition = 'transform ' + DURATION + 'ms ease';
      track.style.transform = 'translateX(' + (-dist) + 'px)';
      whenDone(function () {
        track.style.transition = 'none';
        track.appendChild(first);
        track.style.transform = 'translateX(0)';
        refresh(true);
        animating = false;
      });
    } else {
      // Bring the last card round to the front, offset out of sight, then slide it in
      track.style.transition = 'none';
      track.insertBefore(last, first);
      track.style.transform = 'translateX(' + (-dist) + 'px)';
      void track.offsetWidth;
      track.style.transition = 'transform ' + DURATION + 'ms ease';
      track.style.transform = 'translateX(0)';
      whenDone(function () {
        refresh(true);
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

  window.addEventListener('resize', function () { if (!animating) refresh(false); });

  gallery.classList.add('is-ready');
  refresh(false);
}

function initAll() {
  initContactForm();
  initGallery();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  setTimeout(initAll, 0);
}
