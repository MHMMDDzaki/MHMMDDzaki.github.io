# Spec — Lagiacrus Intro Video (cinematic loading screen)

> **Superseded in part by `intro-qte-spec.md`**: the 13→15 s slow-mo + "Begin the
> Hunt" button gate is being replaced by a mash-QTE frozen on the ~13.8 s power
> clash. Everything else here (autoplay policy, pipeline, end crossfade, fallbacks)
> stands.

Source: `assets-src/lagiacrus-intro.mp4` — 27 s, 30.5 MB, has audio track.

Replaces the current sharpness-bar loader (`#loader`) as the primary load experience.
The video plays fullscreen while the site's assets (fonts, 4.7 MB horn GLB) load in the
background; a mid-video interactive gate ("Begin the Hunt") doubles as the load barrier.

## Timeline

| Time | Behavior |
|------|----------|
| 0 s | Fullscreen overlay `#intro`. Attempt **unmuted** autoplay (`video.muted = false; video.play()`). Browsers usually reject unmuted autoplay without a user gesture — if the `play()` promise rejects, show poster + centered gold **"Press to Start"** button; the click is the gesture, video then plays **with sound from 0:00**. If autoplay is allowed (e.g. high media-engagement score), it just plays with sound immediately. Audio is never muted in either path. `playsinline` for iOS. |
| 0 → 13 s | Normal playback at rate 1.0. Assets load in parallel: `document.fonts.ready`, horn GLB, video buffering itself. |
| 13 → 15 s | GSAP tweens `video.playbackRate` 1.0 → 0.25 (slow-mo ramp, ~ease power2.out). |
| 15 s | Video **pauses** on the slow-mo frame. Center button fades in: gold `Begin the Hunt`, pulsing glow (matches `#cta` styling). |
| — | Button is **disabled/dimmed with "Loading…" state until assets are ready** (fonts + GLB). Assets almost always finish well before 15 s, so normally it appears ready. This is the actual load gate. |
| click | `playbackRate` back to 1.0, resume playback (audio already on). Button fades out. |
| ~26 s (last ≈1 s) | **End transition begins before `ended`** (watched via `currentTime ≥ duration − 1`): audio `volume` tweens → 0 over the final second (no abrupt cut), overlay opacity → 0 over 0.8 s with a slight video scale-up 1 → 1.06, while the hero entrance timeline (flash, hero lines, CTA, `#bg-canvas` fade — current hero tl minus the old sharpness-bar part) starts **underneath the fading video**. Site is already rendered and horn already loaded, so the crossfade lands on a live hero — no black gap, no pop-in. |
| ended | Overlay removed from DOM, video `src` cleared. |

Timing is driven by `video.currentTime` polled via `timeupdate` + rAF (timeupdate alone
fires only ~4×/s — too coarse for a clean 13→15 s ramp).

## Asset pipeline (prerequisite)

- 30.5 MB / 27 s ≈ 9 Mbps — too heavy to ship. Compress with ffmpeg (not installed;
  `winget install ffmpeg` first):
  ```
  ffmpeg -i assets-src/lagiacrus-intro.mp4 -c:v libx264 -crf 26 -preset slow \
    -vf scale=-2:1080 -c:a aac -b:a 96k -movflags +faststart \
    public/asset/lagiacrus-intro.mp4
  ```
  Target ≤ 8 MB. `+faststart` moves the moov atom to the front so playback starts
  while still downloading (progressive streaming) — required, otherwise the video
  itself becomes the bottleneck it was meant to hide.
- Original stays in `assets-src/` (outside `public/`, doesn't ship).
- Poster: first frame exported as `public/asset/lagiacrus-intro-poster.webp` — shown
  instantly before video data arrives, and used by the autoplay-blocked fallback.

## Markup / structure

```html
<div id="intro">
  <video id="intro-video" playsinline preload="auto"
         poster="asset/lagiacrus-intro-poster.webp"
         src="asset/lagiacrus-intro.mp4"></video>
  <button id="intro-start" class="hidden">Press to Start</button>
  <button id="intro-continue" class="hidden" disabled>Begin the Hunt</button>
  <button id="intro-skip">Skip intro ▸</button>
</div>
```

No `muted` attribute — audio plays from the start. `#intro-start` is shown only when
unmuted autoplay is rejected (the common case); same centered gold styling as
`#intro-continue`, swapped out once playback starts.

- `#intro`: fixed fullscreen, z-index above everything, background `--deep`.
- Video `object-fit: cover`, fills viewport at all breakpoints.
- `#intro-continue`: absolute center, Cinzel, gold border/glow like `#cta`. Disabled
  state = dimmed + "Loading…" label; enabled = pulse animation (GSAP, not CSS).
- `#intro-skip`: bottom-right, small, `--text-dim`. Skips straight to site (assets
  gate still applies — if assets not ready, shows brief sharpness-bar fallback).
- Old `#loader` sharpness bar markup is **kept** as fallback (reduced-motion + skip path).

## Module: `src/intro.js`

Exports `runIntro({ assetsReady, reduced }) → Promise` that resolves when the overlay
is gone. `src/main.js` orchestrates:

- `initHeroScene` refactored to return a promise (or accept `onReady`) that resolves
  when the GLB finishes loading — currently the load is fire-and-forget inside
  `three-scene.js`.
- `assetsReady = Promise.all([document.fonts.ready, hornReady])`.
- `animations.js`: `runLoadSequence` split — loader part removed from the video path,
  hero entrance timeline exposed so it runs after `runIntro` resolves.

## Fallbacks / edge cases

- **`prefers-reduced-motion`**: no video at all — current instant path (sharpness
  loader hidden on fonts ready) unchanged.
- **Unmuted autoplay blocked** (the normal case in Chrome/Safari/Firefox): handled
  in the main timeline — poster + "Press to Start" gate, sound from 0:00 on click.
  There is no muted playback path at all.
- **Video error / 404 / decode fail**: `error` event → tear down overlay, fall back
  to existing sharpness-bar loader. Site must never be locked out by the intro.
- **Assets still loading at 15 s**: button stays in "Loading…" state until ready —
  this is the designed slack, no extra UI needed.
- **`ended` never fires** (tab throttled, etc.): safety timeout — if video paused
  unexpectedly for > 5 s after the button click, force-finish.
- Video element `src` cleared and overlay removed from DOM after finish (free ~8 MB
  decode buffers).

## Acceptance criteria

- [ ] Fresh load: unmuted autoplay attempted; if blocked, poster + "Press to Start"
      shown, and click starts video **with sound from 0:00**. Sound is never muted.
- [ ] 13→15 s: visible slow-motion ramp, then clean pause; "Begin the Hunt" appears centered.
- [ ] Button disabled until fonts + GLB loaded; enabled state pulses.
- [ ] Click: video resumes at normal speed, plays to end.
- [ ] End: audio fades out over the last second (no hard cut); overlay crossfades into
      the live hero while the entrance timeline is already running — no black gap,
      horn already loaded (no pop-in).
- [ ] Skip button works at any point.
- [ ] Reduced-motion: no video, instant path works as today.
- [ ] Shipped video ≤ 8 MB, `+faststart`, original not in `dist/`.
- [ ] No console errors; `npm run build` passes.
