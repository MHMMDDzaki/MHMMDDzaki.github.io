# Spec — Lagiacrus Theme BGM + Spinning Disc Widget

After the intro video hands off to the site, the Lagiacrus battle theme
(`videoplayback.m4a` — the same BGM heard in the intro footage) keeps playing as
site background music. A vinyl-disc widget sits bottom-right: spinning while
playing, frozen while paused, click to toggle.

## Asset analysis

`public/asset/videoplayback.m4a` (ffprobe):

| Property | Value |
|---|---|
| Codec | AAC 44.1 kHz stereo |
| Bitrate | 48.8 kbps |
| Duration | 5:42 (342 s) |
| Size | **2.09 MB** |

Already web-friendly — no re-encode. Just **rename** to
`public/asset/lagiacrus-theme.m4a` (descriptive, consistent with other assets).

## Seamless handoff from the intro

The intro's `endTransition()` already fades the video's audio to 0 over the final
second (`OUTRO_LEAD`). The BGM crossfades in under it:

- At `endTransition()` start (fires on the last second of video, on **skip**, and
  effectively on every path that ends the intro): call `startBgm()` —
  `audio.volume = 0; audio.play()`, then tween volume → `BGM_VOL` over ~1.5 s.
  Video audio down, theme up — one continuous soundscape, no gap.
- `BGM_OFFSET = 22` — where in the track playback starts. **Owner's call, tuned
  by ear.** (Envelope cross-correlation puts the video's own BGM at ~83.5 s at
  handoff — see "Handoff alignment analysis" — but the owner prefers how 22 s
  sounds; it's a one-constant change either way.)
- `audio.loop = true` — theme loops for the whole visit.
- `preload="auto"` on the element: 2 MB loads in parallel during the ~14 s of
  video before the QTE; it will be fully buffered long before it's needed.

### Handoff alignment analysis (was: "does starting at 22 s connect?")

Method: decoded both audio tracks to mono 8 kHz PCM, computed 10 ms RMS
envelopes, and cross-correlated the video's final stretch (18 → 26.5 s, i.e.
after the QTE resume) against the full 342 s theme.

Result — the correlation has three near-identical peaks, one per repeat of the
theme's main section (the track loops its motif every ~110 s):

| Theme position aligning video@18 s | Correlation | Theme position at handoff (~26.2 s) |
|---|---|---|
| 75.4 s | **0.53** | **83.5 s** |
| 185.3 s | 0.53 | 193.5 s |
| 295.2 s | 0.53 | 303.4 s |
| 13.8 s (= start at 22 s, as proposed) | 0.09 | 22 s |

So **starting at 22 s does not connect** — 0.09 is noise-level, meaning the
music playing under the video's ending is *not* the section around 22 s. The
video's ending BGM sits at ~83.5 s of the theme (equivalently 193.5/303.4 —
same music; use the earliest so the first loop is longest). The loudness
profile confirms this is a good entry point musically: 83.5 s lands just after
a climax, heading into the track's biggest section (90–110 s) — energy matches
the knockback finale it follows.

Caveats: alignment assumes the normal path (video plays to its end — the QTE
pause doesn't shift audio position). On the **skip** path the video stops at an
arbitrary time, so sample-continuation is impossible by definition — still
start at `BGM_OFFSET`; it's the theme's signature section and always sounds
intentional.

### Autoplay-policy analysis (why this mostly Just Works)

`audio.play()` succeeds without a prompt when the page has had a user gesture.
Path by path:

| Path | Gesture before BGM starts? | Result |
|---|---|---|
| Normal: autoplay blocked → "Press to Start" → QTE mash | yes (several) | plays |
| Autoplay allowed + QTE mash | yes (mash) | plays |
| Skip click | yes | plays |
| Video `error` → sharpness fallback | maybe none | `play()` may reject |
| Reduced motion (no intro at all) | none | `play()` will reject |

So `startBgm()` must treat `play()` rejection as a normal state, not an error:
catch → widget renders in **Paused** state; the user's first disc click starts
the music. Never retry-loop, never throw.

## Disc widget

### Markup (index.html, sibling of `<main>`)

```html
<audio id="bgm" src="/asset/lagiacrus-theme.m4a" loop preload="auto"></audio>
<button id="bgm-disc" aria-pressed="false" aria-label="Play or pause the Lagiacrus theme">
  <span class="disc" aria-hidden="true"></span> <!-- vinyl: pure CSS, no image -->
  <span class="bgm-meta">
    <span class="bgm-title">Lagiacrus ラギアクルス Theme</span>
    <span class="bgm-status mono">Now Playing</span>
  </span>
</button>
```

### Look

- Fixed bottom-right (above `#intro-skip`'s position once intro is gone — intro
  overlays it anyway at z-110; widget sits at `z-index: 90`), flex row:
  disc ~56 px + text block.
- **Disc**: pure CSS vinyl — `border-radius: 50%`, repeating radial-gradient
  grooves in `--storm`/`--navy`, thin `--cyan` outer ring, `--gold` center label
  dot. No image asset needed.
- **Spin**: CSS `@keyframes spin` (360°, ~4 s linear infinite) on the disc only.
  Pause/resume via `animation-play-state: running | paused` (class toggle) — the
  disc freezes **at its current angle** and resumes from it, like a real record.
- Text: title in `--text` (0.8 rem, Inter), status in `--font-mono` 0.68 rem —
  cyan "Now Playing" / dim "Paused". Text block hidden on very narrow screens
  (< 480 px) leaving just the disc, so it never crowds mobile.
- Subtle entrance: widget fades in with the hero entrance (opacity 0 → 1), not
  present during the intro.

### Behavior

- Click (or Enter/Space, it's a `<button>`) toggles:
  - playing → `audio.pause()`, status "Paused", spin freezes, `aria-pressed=false`.
  - paused → `audio.play()`, status "Now Playing", spin resumes, `aria-pressed=true`.
- State is driven by the audio element's `play`/`pause` **events**, not by the
  click handler — so any other cause of pause (e.g. OS media controls) keeps the
  widget truthful.
- `prefers-reduced-motion`: no spin animation at all (static disc, status text
  still updates). BGM does not autostart on this path anyway (no gesture — see
  table); the user opts in by clicking.
- Tab hidden: music keeps playing (normal BGM behavior; pausing on blur is more
  annoying than useful). The disc spin is CSS — browsers throttle it invisibly,
  no JS involved, so nothing breaks (no rAF hazard by design).

## Module: `src/bgm.js`

```
export function initBgm(reduced) → { start }   // wires widget; returns start()
```

- `main.js`: `const bgm = initBgm(reduced);` — pass `bgm.start` into `runIntro`
  (or call it when `runIntro`'s promise resolves; **decision: call inside
  `endTransition()`** so the crossfade overlaps the video fade — resolving after
  teardown would leave a ~1 s silent gap).
- `intro.js`: accepts `onHandoff` callback in `runIntro({ ..., onHandoff })`,
  invoked once at the top of `endTransition()` and in `bail()`.
- Constants: `BGM_VOL = 0.6`, `BGM_FADE = 1.5`, `BGM_OFFSET = 22` (ear-tuned by
  owner; analysis said 83.5 — see alignment analysis).
- Volume fade via GSAP; if the tab is rAF-throttled mid-fade the volume lands
  when the tab is next visible — audible only as a slightly quieter first
  second; acceptable, no watchdog needed.

## Files touched

- `public/asset/videoplayback.m4a` → renamed `lagiacrus-theme.m4a`
- `index.html` — audio element + disc button
- `src/style.css` — disc, spin keyframes, meta text, breakpoint
- `src/bgm.js` — new (~50 lines)
- `src/intro.js` — `onHandoff` hook (2 lines)
- `src/main.js` — wire-up (2 lines)

## Acceptance criteria

- [ ] Intro end (normal QTE path): video audio fades down while the theme fades
      up from 83.5 s — reads as the same song continuing, no silent gap, no
      double-audio blast.
- [ ] Skip path: same crossfade from the moment of the click.
- [ ] Reduced-motion / error paths: no autoplay rejection error in console;
      widget shows "Paused"; first click starts music.
- [ ] Disc spins while playing; click pauses music, freezes disc at its current
      angle, status flips to "Paused"; click again resumes spin + music.
- [ ] Widget reflects pauses from outside the click handler (media keys).
- [ ] Title reads "Lagiacrus ラギアクルス Theme"; Japanese glyphs render (system
      font fallback — no new webfont).
- [ ] Theme loops seamlessly after 5:42.
- [ ] Keyboard: widget focusable, Enter/Space toggles, `aria-pressed` correct.
- [ ] No console errors; `npm run build` passes.
