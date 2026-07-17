import gsap from 'gsap';

// see docs/bgm-disc-spec.md
const BGM_VOL = 0.6;
const BGM_FADE = 1.5; // crossfade-in seconds under the video's audio fade-out
const BGM_OFFSET = 22; // start position in the track (owner-tuned by ear)

export function initBgm() {
  const audio = document.getElementById('bgm');
  const btn = document.getElementById('bgm-disc');
  const status = btn.querySelector('.bgm-status');

  // widget truth comes from the element's events, not the click handler,
  // so pauses from media keys etc. stay reflected
  const render = () => {
    const playing = !audio.paused;
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-pressed', String(playing));
    status.textContent = playing ? 'Now Playing' : 'Paused';
  };
  audio.addEventListener('play', render);
  audio.addEventListener('pause', render);

  btn.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });

  let started = false;
  function start() {
    if (started) return;
    started = true;
    gsap.to(btn, { opacity: 1, duration: 1 });
    setTimeout(() => (btn.style.opacity = 1), 1500); // rAF-throttled tabs freeze GSAP
    audio.currentTime = BGM_OFFSET;
    audio.volume = 0;
    audio
      .play()
      .then(() => {
        gsap.to(audio, { volume: BGM_VOL, duration: BGM_FADE, ease: 'power1.out' });
        setTimeout(() => (audio.volume = BGM_VOL), (BGM_FADE + 0.5) * 1000);
      })
      .catch(() => {
        // no user gesture yet (reduced-motion / error paths) — wait for the click
        audio.volume = BGM_VOL;
        render();
      });
  }

  return { start };
}
