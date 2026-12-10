gsap.registerPlugin(ScrollTrigger);

// Preloader: only shown when a page's images genuinely aren't ready yet — a
// fast load never sees it at all. Built entirely in JS (nothing in the HTML)
// so "no preloader" is the true default; a short grace period avoids it
// flashing on screen for loads that would've finished just as fast without it.
(function preload() {
  if (document.body.hasAttribute('data-skip-image-preloader')) return;
  const imgs = Array.from(document.images).filter((img) => img.loading !== 'lazy');
  const total = imgs.length;
  let loaded = imgs.filter((img) => img.complete).length;
  let done = total === 0 || loaded >= total;

  if (done) return;

  const GRACE_MS = 280;
  const SAFETY_MS = 8000;
  // Script tag's resolved (absolute) src is the same shape regardless of how
  // deep the current page sits (root page vs. cases/*), so deriving the logo
  // path from it works everywhere, including a GitHub Pages subpath.
  const logoSrc = (document.currentScript || {}).src?.replace(/js\/script\.js(\?.*)?$/, 'assets/icons/logo.svg') || 'assets/icons/logo.svg';

  let el = null;
  let percentEl = null;
  let shown = false; // true only once the rAF below has actually painted it in

  const finish = () => {
    done = true;
    if (!el || !shown) return; // rAF (or the grace-period check) will bail on its own
    el.classList.remove('preloader--visible');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
  };

  const onProgress = () => {
    loaded += 1;
    if (percentEl) percentEl.textContent = `${Math.round((loaded / total) * 100)}%`;
    if (loaded >= total) finish();
  };

  imgs.forEach((img) => {
    if (img.complete) return;
    img.addEventListener('load', onProgress, { once: true });
    img.addEventListener('error', onProgress, { once: true });
  });

  setTimeout(() => {
    if (done) return; // finished within the grace period — never show it
    el = document.createElement('div');
    el.className = 'preloader';
    el.innerHTML = `
      <img class="preloader__logo" src="${logoSrc}" alt="" />
      <span class="preloader__percent">${Math.round((loaded / total) * 100)}%</span>
    `;
    document.body.appendChild(el);
    percentEl = el.querySelector('.preloader__percent');
    requestAnimationFrame(() => {
      // Loading could finish in the gap between creating this element and
      // this callback's next paint — don't fade something in that would
      // just need to immediately fade back out (or, worse, get skipped by
      // finish() because `shown` was still false, leaving it stuck visible).
      if (done) { el.remove(); return; }
      shown = true;
      el.classList.add('preloader--visible');
    });
  }, GRACE_MS);

  // Don't hold the site hostage if one image stalls (slow network, dead link)
  setTimeout(finish, SAFETY_MS);
})();

const EASE = 'power3.out';
const HOVER_EASE = 'elastic.out(0.5, 0.35)';
const HOVER_DURATION = 0.65;

const mainEl = document.querySelector('main');
const navItems = gsap.utils.toArray('.hero__nav-item');

function setNavOpacity(item, value) {
  gsap.to(item, { opacity: value, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
}

// Sets which nav item reads as active by matching the page path portion of
// its href (ignoring any #hash) against the given page path.
function setActiveNav(pagePath) {
  navItems.forEach((item) => {
    const itemPath = item.getAttribute('href').split('#')[0] || 'index.html';
    const isActive = itemPath === pagePath;
    item.classList.toggle('is-active', isActive);
    setNavOpacity(item, isActive ? 1 : 0.5);
  });
}

navItems.forEach((item) => {
  item.addEventListener('mouseenter', () => setNavOpacity(item, 1));
  item.addEventListener('mouseleave', () => {
    setNavOpacity(item, item.classList.contains('is-active') ? 1 : 0.5);
  });
});

// Reveal-on-load for everything outside <main> (the hero header, the case
// pages' back-nav) — this chrome is persistent and never swapped by the
// router below, so it only needs to animate in once.
const chromeReveals = Array.from(document.querySelectorAll('.reveal')).filter((el) => !mainEl.contains(el));
gsap.set(chromeReveals, { y: 24, opacity: 0 });
gsap.utils.toArray(chromeReveals).forEach((el, i) => {
  gsap.to(el, {
    opacity: 1,
    y: 0,
    duration: 0.7,
    ease: EASE,
    delay: (i % 6) * 0.06,
    overwrite: 'auto',
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true,
    },
  });
});

// Footer hover fade + copy-to-clipboard — the footer lives outside <main>,
// so it's never swapped out and only needs to be wired up once.
gsap.utils.toArray('.links a').forEach((el) => {
  el.addEventListener('mouseenter', () => gsap.to(el, { opacity: 0.6, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }));
  el.addEventListener('mouseleave', () => gsap.to(el, { opacity: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }));
});

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  // Fallback for browsers/contexts without Clipboard API access
  const temp = document.createElement('textarea');
  temp.value = text;
  temp.style.position = 'fixed';
  temp.style.opacity = '0';
  document.body.appendChild(temp);
  temp.select();
  document.execCommand('copy');
  document.body.removeChild(temp);
  return Promise.resolve();
}

document.querySelectorAll('.link-copy').forEach((btn) => {
  const label = btn.dataset.label || btn.textContent;
  let resetTimer = null;

  btn.addEventListener('click', () => {
    copyText(btn.dataset.copy).finally(() => {
      btn.textContent = 'Copied!';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { btn.textContent = label; }, 1500);
    });
  });
});

// CV footer link: click opens a small RU/EN menu instead of following a
// single href; picking a language downloads that PDF (native <a download>,
// no extra JS needed for the file save itself).
document.querySelectorAll('.cv-picker').forEach((picker) => {
  const trigger = picker.querySelector('.cv-picker__trigger');
  if (!trigger) return;
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = !picker.classList.contains('is-open');
    document.querySelectorAll('.cv-picker.is-open').forEach((p) => {
      p.classList.remove('is-open');
      p.querySelector('.cv-picker__trigger')?.setAttribute('aria-expanded', 'false');
    });
    if (willOpen) {
      picker.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
    }
  });
});
document.addEventListener('click', () => {
  document.querySelectorAll('.cv-picker.is-open').forEach((p) => {
    p.classList.remove('is-open');
    p.querySelector('.cv-picker__trigger')?.setAttribute('aria-expanded', 'false');
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.cv-picker.is-open').forEach((p) => {
    p.classList.remove('is-open');
    p.querySelector('.cv-picker__trigger')?.setAttribute('aria-expanded', 'false');
  });
});

// Selected Work row: the right arrow scrolls until the last card's right
// edge lines up with the right arrow's own right edge. The left arrow just
// moves back to the start — plain scroll, no cropping/alignment trick.
// Either arrow goes inactive once there's nowhere left for it to move to.
function initWorkGrid(root) {
  const grid = root.querySelector('.work-grid');
  const nav = root.querySelector('.work-nav');
  const spacer = root.querySelector('.work-grid__spacer');
  if (!grid || !nav || !spacer) return;
  const rightArrow = nav.querySelector('.work-nav__btn[data-dir="1"]');
  const leftArrow = nav.querySelector('.work-nav__btn[data-dir="-1"]');
  if (!rightArrow || !leftArrow) return;

  const refresh = () => {
    const max = grid.scrollWidth - grid.clientWidth;
    leftArrow.classList.toggle('is-inactive', grid.scrollLeft <= 1);
    rightArrow.classList.toggle('is-inactive', grid.scrollLeft >= max - 1);
  };
  refresh();
  grid.addEventListener('scroll', refresh);
  window.addEventListener('resize', refresh);

  nav.querySelectorAll('.work-nav__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = Number(btn.dataset.dir);
      let target;

      if (dir > 0) {
        const gridRect = grid.getBoundingClientRect();
        const boundaryWidth = rightArrow.getBoundingClientRect().right - gridRect.left;
        const cards = grid.querySelectorAll('.card');
        const lastCard = cards[cards.length - 1];
        const r = lastCard.getBoundingClientRect();
        const lastCardRight = r.left - gridRect.left + grid.scrollLeft + r.width;
        target = lastCardRight - boundaryWidth;

        // On wide screens the row's bleed already shows past the arrow's
        // own position, so the natural scroll range falls short of the
        // target — grow the spacer just enough to make it reachable
        // instead of clamping short partway through the last card.
        spacer.style.width = '0px';
        const naturalMax = grid.scrollWidth - grid.clientWidth;
        if (target > naturalMax) spacer.style.width = `${target - naturalMax}px`;
      } else {
        target = 0;
        spacer.style.width = '0px';
      }

      const max = grid.scrollWidth - grid.clientWidth;
      target = Math.min(max, Math.max(0, target));
      gsap.to(grid, {
        scrollLeft: target,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: 'auto',
        onUpdate: refresh,
        onComplete: refresh,
      });
    });
  });
}

// Card hover: lift + shadow + image zoom, plus fade/caption reveal
// (Selected Work captions are always visible, so those two are skipped there)
// Modeled on jay.tel's card hover: a real spring (overshoot, small
// undershoot, settle) over ~0.65s on transform + a drop-shadow filter,
// rather than a plain ease-out — that oscillation is what reads as
// "snappy" instead of sluggish, even though the total duration is similar.
function initCards(root) {
  root.querySelectorAll('.card').forEach((card) => {
    const visual = card.querySelector('.card__visual');
    const fade = card.querySelector('.card__fade');
    const text = card.querySelector('.card__text');
    const captionsAlwaysOn = card.closest('.work-grid') !== null;

    // Animate straight to an explicit target on both enter and leave (instead
    // of playing/reversing one timeline) — reverse() replays at the position
    // the timeline was interrupted at, so a longer hover let it drift further
    // and made the return take longer. Two fixed-duration tweens always take
    // the same time regardless of how long the card was hovered.
    const setHover = (active) => {
      gsap.to(card, { y: active ? -8 : 0, scale: active ? 1.03 : 1, duration: HOVER_DURATION, ease: HOVER_EASE, overwrite: 'auto' });
      gsap.to(card, { '--shadow-o': active ? 0.45 : 0, duration: HOVER_DURATION * 0.7, ease: 'power1.out', overwrite: 'auto' });
      if (visual) gsap.to(visual, { scale: active ? 1.06 : 1, duration: HOVER_DURATION, ease: HOVER_EASE, overwrite: 'auto' });
      if (fade && !captionsAlwaysOn) gsap.to(fade, { opacity: active ? 1 : 0, duration: 0.35, ease: 'power1.out', overwrite: 'auto' });
      if (text && !captionsAlwaysOn) gsap.to(text, { opacity: active ? 1 : 0, y: active ? 0 : 10, duration: 0.35, ease: 'power1.out', overwrite: 'auto' });
    };

    card.addEventListener('mouseenter', () => setHover(true));
    card.addEventListener('mouseleave', () => setHover(false));
  });
}

// Case study pages: drag-to-reveal before/after comparison
function initCaseCompare(root) {
  root.querySelectorAll('.case-compare').forEach((el) => {
    const afterClip = el.querySelector('.case-compare__after-clip');
    const handle = el.querySelector('.case-compare__handle');
    const grip = el.querySelector('.case-compare__grip');
    if (!afterClip) return;

    const setSplit = (pct) => {
      const clamped = Math.min(96, Math.max(4, pct));
      // Clip the full-size wrapper, not the (smaller, offset) image itself —
      // the percentage here is relative to the wrapper's own box, which is
      // the whole comparison container, so it lines up with the handle/grip.
      afterClip.style.clipPath = `inset(0 0 0 ${clamped}%)`;
      if (handle) handle.style.left = `${clamped}%`;
      if (grip) grip.style.left = `${clamped}%`;
    };

    const updateFromClientX = (clientX) => {
      const rect = el.getBoundingClientRect();
      setSplit(((clientX - rect.left) / rect.width) * 100);
    };

    let dragging = false;
    el.addEventListener('mousedown', (e) => {
      dragging = true;
      updateFromClientX(e.clientX);
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    el.addEventListener('touchstart', (e) => updateFromClientX(e.touches[0].clientX), { passive: true });
    el.addEventListener('touchmove', (e) => updateFromClientX(e.touches[0].clientX), { passive: true });
  });
}

// Everything below lives inside <main> and needs to be re-run every time the
// in-app router (further down) swaps <main> for another page's content.
let mainTriggers = [];

function initMain() {
  // Tear down triggers left over from the outgoing page before wiring up
  // the new one, so nothing keeps pointing at detached elements.
  mainTriggers.forEach((t) => t.kill());
  mainTriggers = [];

  const reveals = mainEl.querySelectorAll('.reveal');
  gsap.set(reveals, { y: 24, opacity: 0 });
  gsap.utils.toArray(reveals).forEach((el, i) => {
    // .hero has min-height: 100vh, so anything below it starts off-screen on
    // a fresh load — normally fine, since scrolling to it is what triggers
    // the reveal. .reveal--immediate opts out of that wait (used for content
    // that should just be there right away, like the About page's photos)
    // and animates in on init instead of on scroll.
    const immediate = el.classList.contains('reveal--immediate');
    const tween = gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease: EASE,
      delay: (i % 6) * 0.06,
      overwrite: 'auto',
      scrollTrigger: immediate ? undefined : {
        trigger: el,
        start: 'top 88%',
        once: true,
      },
    });
    if (tween.scrollTrigger) mainTriggers.push(tween.scrollTrigger);
  });

  // In-page anchor highlighting (e.g. #work on the homepage)
  navItems.forEach((item) => {
    const href = item.getAttribute('href');
    const hash = href.split('#')[1];
    if (!hash) return;
    const section = mainEl.querySelector(`#${hash}`);
    if (!section) return;
    mainTriggers.push(
      ScrollTrigger.create({
        trigger: section,
        start: 'top center',
        end: 'bottom center',
        onToggle: (self) => {
          if (!self.isActive) return;
          setActiveNav(href.split('#')[0] || 'index.html');
        },
      })
    );
  });

  mainEl.querySelectorAll('.section__all').forEach((el) => {
    el.addEventListener('mouseenter', () => gsap.to(el, { opacity: 0.6, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }));
    el.addEventListener('mouseleave', () => gsap.to(el, { opacity: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }));
  });

  initCards(mainEl);
  initWorkGrid(mainEl);
  initCaseCompare(mainEl);

  // <main>'s content (and therefore document height) just changed — recompute
  // trigger positions instead of trusting whatever was measured before.
  ScrollTrigger.refresh();
}

initMain();

// ---- In-app router for the hero nav tabs (Projects / About / Experience) ----
// Swaps <main> instead of doing a full page load, so the header/footer never
// unmount and the page doesn't jump back to the hero on every tab switch.
function normalizedPath(path) {
  const file = path.split('/').pop();
  return file === '' ? 'index.html' : file;
}

async function loadPage(pagePath, { push = true } = {}) {
  let html;
  try {
    const res = await fetch(pagePath);
    if (!res.ok) throw new Error('bad response');
    html = await res.text();
  } catch {
    window.location.href = pagePath; // fall back to a real navigation
    return;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const newMain = doc.querySelector('main');
  if (!newMain) {
    window.location.href = pagePath;
    return;
  }

  const apply = () => {
    mainEl.innerHTML = newMain.innerHTML;
    mainEl.className = newMain.className;
    document.title = doc.title;
    setActiveNav(pagePath);
    initMain();
    // Deliberately no scroll adjustment — stay exactly where the click
    // happened instead of yanking the viewport to the new content's top.
  };

  if (document.startViewTransition) {
    document.startViewTransition(apply);
  } else {
    apply();
  }

  if (push) history.pushState({ pagePath }, '', pagePath);
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('.hero__nav-item');
  if (!link) return;

  const href = link.getAttribute('href');
  const targetPath = normalizedPath(href.split('#')[0] || 'index.html');
  if (targetPath === normalizedPath(location.pathname)) return; // already on this page — let the browser handle any in-page anchor

  e.preventDefault();
  loadPage(targetPath);
});

window.addEventListener('popstate', () => {
  loadPage(normalizedPath(location.pathname), { push: false });
});

// ---- Fade-out before every other hard navigation ----
// The hero-nav tabs above already get a same-document view-transition swap.
// Everything else — case study links, "View all", the case-nav back button,
// footer links — is a real page load, which the browser otherwise just cuts
// to instantly. Fade the outgoing page out first so that cut reads as one
// continuous motion instead of an abrupt stop.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function isInternalPageLink(link) {
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return false;
  if (link.classList.contains('hero__nav-item')) return false; // handled by the router above
  const href = link.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return false;
  let url;
  try {
    url = new URL(href, location.href);
  } catch {
    return false;
  }
  if (url.origin !== location.origin) return false;
  if (url.pathname === location.pathname && url.hash) return false; // same-page anchor
  return true;
}

document.addEventListener('click', (e) => {
  if (reduceMotion || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest('a[href]');
  if (!isInternalPageLink(link)) return;

  e.preventDefault();
  gsap.to(document.body, {
    opacity: 0,
    duration: 0.35,
    ease: EASE,
    overwrite: 'auto',
    onComplete: () => { window.location.href = link.href; },
  });
});

// A page restored from the back/forward cache keeps whatever inline style
// was on it at the moment it was left (including a mid-fade opacity: 0) —
// put it back to visible instead of leaving the page permanently blank.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) gsap.set(document.body, { opacity: 1 });
});
