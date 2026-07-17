import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initAnimations(reduced) {
  markSegments();

  if (reduced) {
    // reduced motion: no animation, show everything, drop loader when fonts ready
    gsap.set('#bg-canvas', { opacity: 1 });
    document.fonts.ready.then(() => {
      document.getElementById('loader').style.display = 'none';
    });
    initNavSpy();
    return;
  }

  initScrollAnimations();
  initHovers();
  initNavSpy();
}

/* mark filled segments per data-fill so only those animate/show */
function markSegments() {
  document.querySelectorAll('.skill-row').forEach((row) => {
    const fill = Number(row.dataset.fill);
    row.querySelectorAll('.seg').forEach((seg, i) => {
      if (i >= fill) seg.classList.add('off');
    });
  });
}

/* ---------- hero entrance (played by intro.js as the video crossfades out) ---------- */
export function playHeroEntrance() {
  const tl = gsap.timeline();
  tl.to('#bg-canvas', { opacity: 1, duration: 1.2 }, 0)
    .from('.hero-line', { x: -80, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.2 }, 0.1)
    .from('.hunter-rank', { x: -40, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.2)
    .from('.hero-title, .hero-loc', { y: 24, opacity: 0, duration: 0.6, ease: 'power2.out', stagger: 0.1 }, 0.5)
    .from('#cta', { scale: 0.8, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.7)
    .fromTo('#flash', { opacity: 0 }, { opacity: 0.55, duration: 0.12, yoyo: true, repeat: 1 }, 0.4)
    .from('#horn-canvas', { opacity: 0, duration: 1.1, ease: 'power2.out' }, 0.4)
    .from('.scroll-ind', { opacity: 0, duration: 0.8 }, 1.1);

  // ambient scroll indicator loop
  gsap.to('.scroll-dot', { y: 30, duration: 1.2, ease: 'power1.inOut', repeat: -1, yoyo: false, repeatDelay: 0.2 });
  return tl;
}

/* sharpness-bar fallback if the intro video can't play */
export function runLoaderFallback(assetsReady) {
  const loader = document.getElementById('loader');
  loader.style.display = 'flex';
  const loaderTl = gsap.timeline();
  loaderTl.to('#loader .ls', { scaleX: 1, duration: 2 / 7, ease: 'power1.in', stagger: 2 / 7 });

  const done = new Promise((res) => loaderTl.eventCallback('onComplete', res));
  return Promise.all([assetsReady, done]).then(() => {
    gsap.to(loader, {
      opacity: 0,
      duration: 0.4,
      ease: 'power1.out',
      onComplete: () => (loader.style.display = 'none'),
    });
    playHeroEntrance();
  });
}

/* ---------- scroll reveals ---------- */
function initScrollAnimations() {
  // every section header
  gsap.utils.toArray('.section-head').forEach((head) => {
    gsap.from(head, {
      y: 40,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.out',
      scrollTrigger: { trigger: head, start: 'top 85%' },
    });
  });

  // guild card presented like a card
  gsap.from('.guild-card', {
    y: 60,
    opacity: 0,
    rotateX: 10,
    transformOrigin: 'center bottom',
    duration: 0.9,
    ease: 'power2.out',
    scrollTrigger: { trigger: '.guild-card', start: 'top 80%' },
  });

  // sharpness gauges: fill segment by segment, quick and sharp
  gsap.utils.toArray('.skill-row').forEach((row, i) => {
    const segs = row.querySelectorAll('.seg:not(.off)');
    gsap.to(segs, {
      scaleX: 1,
      duration: 0.12,
      ease: 'power2.out',
      stagger: 0.07,
      delay: i * 0.1,
      scrollTrigger: { trigger: '#panel-sharpness', start: 'top 78%' },
    });
  });

  // status buff cards
  gsap.from('.status-card', {
    scale: 0.8,
    opacity: 0,
    duration: 0.5,
    ease: 'back.out(1.6)',
    stagger: 0.15,
    scrollTrigger: { trigger: '#panel-status', start: 'top 78%' },
  });

  // quest entries slide from their side
  gsap.utils.toArray('.quest').forEach((q) => {
    gsap.from(q.querySelector('.quest-card'), {
      x: q.classList.contains('left') ? -80 : 80,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.out',
      scrollTrigger: { trigger: q, start: 'top 80%' },
    });
    gsap.from(q.querySelector('.tl-node'), {
      scale: 0,
      duration: 0.4,
      ease: 'back.out(3)',
      scrollTrigger: { trigger: q, start: 'top 80%' },
    });
  });

  // project cards
  gsap.from('.post-card', {
    y: 50,
    opacity: 0,
    rotateY: -18,
    duration: 0.7,
    ease: 'power2.out',
    stagger: 0.15,
    scrollTrigger: { trigger: '.board', start: 'top 80%' },
  });

  // handler bubble + word-by-word message
  const msg = document.getElementById('handler-msg');
  const words = msg.textContent.trim().split(' ');
  msg.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
  gsap.from('.handler', {
    y: 30,
    opacity: 0,
    duration: 0.6,
    ease: 'power2.out',
    scrollTrigger: { trigger: '.handler', start: 'top 85%' },
  });
  gsap.from('#handler-msg .w', {
    opacity: 0,
    duration: 0.25,
    stagger: 0.035,
    scrollTrigger: { trigger: '.handler', start: 'top 85%' },
  });

  // contact cards
  gsap.from('.contact-card', {
    y: 30,
    opacity: 0,
    duration: 0.5,
    ease: 'power2.out',
    stagger: 0.1,
    scrollTrigger: { trigger: '.contact-grid', start: 'top 85%' },
  });
}

/* ---------- hover micro-interactions (GSAP, not :hover) ---------- */
function initHovers() {
  const lift = (els, props) => {
    document.querySelectorAll(els).forEach((el) => {
      el.addEventListener('mouseenter', () => gsap.to(el, { ...props, duration: 0.3, ease: 'power2.out' }));
      el.addEventListener('mouseleave', () => gsap.to(el, { ...invert(props), duration: 0.3, ease: 'power2.out' }));
    });
  };
  const invert = (p) => {
    const out = {};
    for (const k of Object.keys(p)) out[k] = k === 'scale' ? 1 : k === 'y' ? 0 : p[k];
    if (p.boxShadow) out.boxShadow = '0 0 0 rgba(0,0,0,0)';
    if (p.borderColor) out.borderColor = 'var(--storm)';
    return out;
  };

  lift('.btn-quest, .btn-claim', { scale: 1.05, boxShadow: '0 0 24px rgba(245,166,35,0.55)' });
  lift('.quest-card, .post-card, .status-card, .contact-card', {
    y: -4,
    boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
    borderColor: 'var(--cyan)',
  });

  // guild card photo frame 3D tilt
  const frame = document.querySelector('.photo-frame');
  if (frame) {
    frame.addEventListener('mousemove', (e) => {
      const r = frame.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -14;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 14;
      gsap.to(frame, { rotateX: rx, rotateY: ry, transformPerspective: 500, duration: 0.3 });
    });
    frame.addEventListener('mouseleave', () => gsap.to(frame, { rotateX: 0, rotateY: 0, duration: 0.5 }));
  }

  // nav link underline slide-in
  document.querySelectorAll('.nav-link').forEach((a) => {
    a.style.backgroundImage = 'linear-gradient(var(--cyan), var(--cyan))';
    a.style.backgroundSize = '0% 2px';
    a.style.backgroundRepeat = 'no-repeat';
    a.style.backgroundPosition = 'left bottom';
    a.addEventListener('mouseenter', () => gsap.to(a, { backgroundSize: '100% 2px', duration: 0.3 }));
    a.addEventListener('mouseleave', () => gsap.to(a, { backgroundSize: '0% 2px', duration: 0.3 }));
  });
}

/* ---------- nav active state ---------- */
function initNavSpy() {
  const links = [...document.querySelectorAll('.nav-link')];
  const byHash = Object.fromEntries(links.map((a) => [a.getAttribute('href'), a]));
  ['#hero', '#about', '#skills', '#experience', '#projects', '#contact'].forEach((id) => {
    ScrollTrigger.create({
      trigger: id,
      start: 'top center',
      end: 'bottom center',
      onToggle: (self) => {
        if (self.isActive) {
          links.forEach((a) => a.classList.remove('active'));
          byHash[id]?.classList.add('active');
        }
      },
    });
  });
}
