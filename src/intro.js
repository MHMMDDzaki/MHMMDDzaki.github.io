import gsap from 'gsap';
import { playHeroEntrance, runLoaderFallback } from './animations.js';

// timings (s) — see docs/intro-qte-spec.md
const PAUSE_AT = 13.8; // freeze mid power-clash (sparks on the monster's head)
const OUTRO_LEAD = 1; // start crossfade this many seconds before the video ends

// QTE tuning
const QTE_PRESS = 0.12; // gauge per press
const QTE_DECAY = 0.05; // gauge lost per idle second (never fails, floor 0)
const QTE_HOLD_RATE = 0.4; // gauge per second while held (accessibility path)
const HOLD_AFTER_MS = 400; // press held longer than this starts continuous fill
const HINT_AFTER_MS = 6000;
const RING_C = 339.292; // 2π · r54, matches stroke-dasharray in css

export function runIntro({ assetsReady, reduced, onHandoff }) {
  const intro = document.getElementById('intro');
  const video = document.getElementById('intro-video');
  const startBtn = document.getElementById('intro-start');
  const qte = document.getElementById('intro-qte');
  const qteFill = qte.querySelector('.qte-fill');
  const qteKey = qte.querySelector('.qte-key');
  const qteCaption = qte.querySelector('.qte-caption');
  const qteHint = qte.querySelector('.qte-hint');
  const skipBtn = document.getElementById('intro-skip');
  const loader = document.getElementById('loader');

  // reduced motion: no video at all, animations.js reduced path owns the loader
  if (reduced) {
    intro.remove();
    onHandoff?.(); // widget appears; autoplay will be rejected (no gesture) → "Paused"
    return Promise.resolve();
  }

  loader.style.display = 'none'; // the video IS the loading screen

  let assetsDone = false;
  let gated = false; // frozen at PAUSE_AT waiting for the QTE to be won
  let resumed = false;
  let ending = false;

  // QTE state
  let progress = 0;
  let full = false;
  let holding = false;
  let holdStart = 0;
  let qteInterval;
  let hintTimer;
  let fullPulse;

  const finished = new Promise((resolve) => {
    /* ----- end crossfade: entrance plays underneath the fading video ----- */
    function endTransition() {
      if (ending) return;
      ending = true;
      cleanupQte();
      onHandoff?.(); // BGM fades in under the video audio's fade-out

      const teardown = () => {
        if (!intro.isConnected) return;
        video.pause();
        video.removeAttribute('src');
        video.load(); // free decode buffers
        intro.remove();
        resolve();
      };

      gsap.to(video, { volume: 0, duration: OUTRO_LEAD, ease: 'power1.out' });
      playHeroEntrance();
      gsap.to(video, { scale: 1.06, duration: 1, ease: 'power1.out' });
      gsap.to(intro, {
        opacity: 0,
        duration: 0.8,
        delay: 0.2,
        ease: 'power1.out',
        onComplete: teardown,
      });
      // rAF-throttled tabs freeze GSAP — make sure the overlay always comes down
      setTimeout(teardown, 3000);
    }

    /* ----- video error / cannot play: sharpness-bar fallback ----- */
    function bail() {
      if (ending) return;
      ending = true;
      cleanupQte();
      onHandoff?.();
      intro.remove();
      runLoaderFallback(assetsReady).then(resolve);
    }
    video.addEventListener('error', bail);

    /* ----- mid-video QTE gate (power clash — mash to deflect) ----- */
    assetsReady.then(() => {
      assetsDone = true;
      if (full && gated && !resumed) breakFree();
    });

    function renderRing() {
      qteFill.style.strokeDashoffset = RING_C * (1 - progress);
    }

    function press() {
      if (full || ending || resumed) return;
      progress = Math.min(1, progress + QTE_PRESS);
      renderRing();
      gsap.fromTo(qteKey, { scale: 0.82 }, { scale: 1, duration: 0.16, ease: 'back.out(3)' });
      gsap.fromTo(video, { x: -3 }, { x: 3, duration: 0.05, repeat: 1, yoyo: true, clearProps: 'x' });
      if (progress >= 1) onFull();
    }

    // decay/hold on setInterval, not rAF — keeps working in throttled tabs
    function qteTick() {
      if (full || ending || resumed) return;
      if (holding && performance.now() - holdStart > HOLD_AFTER_MS) {
        progress = Math.min(1, progress + QTE_HOLD_RATE * 0.1);
      } else if (!holding) {
        progress = Math.max(0, progress - QTE_DECAY * 0.1);
      }
      renderRing();
      if (progress >= 1) onFull();
    }

    function onFull() {
      if (full) return;
      full = true;
      qte.classList.add('full');
      if (assetsDone) {
        breakFree();
      } else {
        qte.classList.add('loading');
        qteCaption.textContent = 'Loading…';
        fullPulse = gsap.to(qte.querySelector('.qte-ring'), {
          scale: 1.06,
          duration: 0.5,
          repeat: -1,
          yoyo: true,
          ease: 'power1.inOut',
        });
      }
    }

    function onKeyDown(e) {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return; // held key must not auto-mash
      holding = true;
      holdStart = performance.now();
      press();
    }
    function onKeyUp(e) {
      if (e.code === 'Space' || e.code === 'Enter') holding = false;
    }
    function onPointerDown(e) {
      if (e.target === skipBtn) return;
      holding = true;
      holdStart = performance.now();
      press();
    }
    function onPointerUp() {
      holding = false;
    }

    function showQte() {
      if (window.matchMedia('(pointer: coarse)').matches) qteKey.textContent = 'TAP';
      qte.classList.remove('hidden');
      renderRing();
      gsap.from(qte, { opacity: 0, duration: 0.4 });
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      intro.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointerup', onPointerUp);
      qteInterval = setInterval(qteTick, 100);
      hintTimer = setTimeout(() => {
        if (!full && !ending) {
          qteHint.classList.remove('hidden');
          gsap.from(qteHint, { opacity: 0, duration: 0.5 });
        }
      }, HINT_AFTER_MS);
    }

    function cleanupQte() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      intro.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      clearInterval(qteInterval);
      clearTimeout(hintTimer);
      fullPulse?.kill();
    }

    function breakFree() {
      if (resumed || ending) return;
      resumed = true;
      cleanupQte();
      qte.classList.remove('loading');
      qte.classList.add('full');
      qteCaption.textContent = 'Countered!';
      qteHint.classList.add('hidden');
      gsap.to(qte, { opacity: 0, duration: 0.3, delay: 0.4, onComplete: () => qte.classList.add('hidden') });
      video.play();
      // watchdog: if 'ended' never fires (throttled tab etc.), force-finish
      setTimeout(() => endTransition(), (video.duration - PAUSE_AT + 6) * 1000);
    }

    skipBtn.addEventListener('click', () => {
      if (ending) return;
      skipBtn.textContent = 'Loading…';
      gsap.to(video, { volume: 0, duration: 0.3 });
      assetsReady.then(endTransition);
    });

    /* ----- timeline driver ----- */
    // phase logic runs from BOTH an rAF loop (smooth when visible) and the
    // 'timeupdate' media event (~4 Hz, keeps firing when rAF is throttled in
    // background/hidden tabs — otherwise the video would blow past the gate)
    function onTime() {
      if (ending) return;
      const t = video.currentTime;
      if (!gated && t >= PAUSE_AT && !resumed) {
        gated = true;
        video.pause();
        video.currentTime = PAUSE_AT; // snap to the exact clash frame (no slow-mo, so overshoot is possible)
        showQte();
      }
      if (video.duration && t >= video.duration - OUTRO_LEAD && (resumed || !gated)) {
        endTransition();
      }
    }
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('ended', endTransition);

    /* ----- start: always unmuted; click gate if autoplay is blocked ----- */
    function started() {
      const raf = () => {
        if (ending) return;
        onTime();
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
    video.muted = false;
    video.volume = 1;
    video.play().then(started).catch(() => {
      startBtn.classList.remove('hidden');
      startBtn.addEventListener(
        'click',
        () => {
          startBtn.classList.add('hidden');
          video.play().then(started).catch(bail);
        },
        { once: true }
      );
    });
  });

  return finished;
}
