import { initHeroScene, initBackgroundScene } from './three-scene.js';
import { initAnimations } from './animations.js';
import { runIntro } from './intro.js';
import { initBgm } from './bgm.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

initBackgroundScene(document.getElementById('bg-canvas'), reduced);
const hornReady = initHeroScene(document.getElementById('horn-canvas'), reduced);
initAnimations(reduced);
const bgm = initBgm();
runIntro({ assetsReady: Promise.all([document.fonts.ready, hornReady]), reduced, onHandoff: bgm.start });

/* mobile menu */
const burger = document.getElementById('nav-burger');
burger.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('.nav-link').forEach((a) =>
  a.addEventListener('click', () => {
    document.body.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
  })
);
