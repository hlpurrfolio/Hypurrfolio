const covTabs = [...document.querySelectorAll('[data-cov]')];
const covPanes = [...document.querySelectorAll('[data-pane]')];

function selectCov(tab) {
  const target = tab.dataset.cov;
  covTabs.forEach((el) => {
    const active = el === tab;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
    el.tabIndex = active ? 0 : -1;
  });

  covPanes.forEach((pane) => {
    pane.hidden = pane.dataset.pane !== target;
  });
}

covTabs.forEach((tab) => {
  tab.tabIndex = tab.classList.contains('active') ? 0 : -1;
  tab.addEventListener('click', () => selectCov(tab));
});

document.querySelectorAll('[data-jump]').forEach((link) => {
  link.addEventListener('click', () => {
    const targetTab = covTabs.find((t) => t.dataset.cov === link.dataset.jump);
    if (targetTab) selectCov(targetTab);
  });
});

const covTabList = document.querySelector('.coverage-tabs');
if (covTabList) {
  covTabList.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = covTabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? covTabs.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : -1) + covTabs.length) % covTabs.length;
    covTabs[next].focus();
    selectCov(covTabs[next]);
  });
}

/* Subtle section reveal & active nav scroll-spy */
const navLinks = [...document.querySelectorAll('[data-nav]')];
const trackedSections = navLinks
  .map((link) => document.getElementById(link.dataset.nav))
  .filter(Boolean);

if ('IntersectionObserver' in window) {
  const revealTargets = [...document.querySelectorAll('.reveal')];
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );

  // Mark elements already in or above the viewport visible BEFORE enabling
  // .js-ready so deferred script execution never hides painted content.
  const revealAboveFold = () => {
    const cutoff = window.innerHeight * 0.96;
    revealTargets.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      if (el.getBoundingClientRect().top < cutoff) {
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
      }
    });
  };

  revealAboveFold();
  revealTargets.forEach((el) => {
    if (!el.classList.contains('is-visible')) {
      revealObserver.observe(el);
    }
  });
  document.documentElement.classList.add('js-ready');
  window.addEventListener('hashchange', () => {
    window.requestAnimationFrame(revealAboveFold);
  });

  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.dataset.nav === entry.target.id);
        });
      });
    },
    { rootMargin: '-35% 0px -55% 0px' },
  );

  trackedSections.forEach((section) => navObserver.observe(section));
}
