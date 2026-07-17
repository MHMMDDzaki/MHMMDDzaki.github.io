# Spec — Intro QTE Gate (quick-time event, no time limit)

Builds on `docs/intro-video-spec.md`. Replaces the static **"Begin the Hunt"** button
gate with a Monster Hunter–style quick-time event placed **on the ~13 s power
clash**: the video freezes mid-clash — sparks grinding between weapon and the
Lagiacrus's lunging head — and mashing (Space / click / tap) fills a ring. Full
ring wins the clash, and playback resumes straight into the shove-off, flaming
counter, and knockback. **No time limit, no fail state** — the gauge waits
forever, exactly like the current button does.

## QTE placement — video frame analysis

Frame-stepping the shipped video (`public/asset/lagiacrus-intro.mp4`, 4–10 fps
grids around the 13 s mark). This beat is a textbook MH Wilds **power clash**:

| Time | Frame content |
|------|---------------|
| 11.8 – 12.3 s | Hunter stands ground, gold charge glow; Lagiacrus rears up |
| 12.5 – 13.4 s | Monster charges through the water, hunter braces (red aura) |
| 13.5 – 13.7 s | Head lunges at the hunter; weapon comes up to meet it — contact |
| **~13.8 s** | **QTE freeze point**: spark burst erupting where weapon grinds
  against the monster's head — a held clash frame |
| 13.8 – 14.0 s | Spark explosion blooms, head starts deflecting |
| 14.1 – 14.4 s | Hunter counters with flaming greatsword, 391 damage number |
| 14.4 – 15.2 s | Head thrown back, monster reels and slams into the water — **knockback** |

Freezing **mid-spark (13.8 s)** rather than pre-contact is deliberate: in Wilds a
power clash *holds* — blades grinding, sparks flying — while the player mashes to
win the shove. Same grammar here: mash during the frozen clash, win, and the
resume plays the shove-off + counter + knockback as the earned result.

Timing constants vs. the original 13→15 s button gate:

- **No slow-mo**: the video runs at normal speed the whole way — the cut to the
  frozen clash frame is the QTE arrival, like a game cutting straight into a
  power clash. The old `SLOW_START`/ramp logic is deleted.
- `PAUSE_AT = 13.8` (was 15): freeze on the clash-spark frame.
- Precision: at rate 1 the check can overshoot (rAF ~16 ms when visible,
  `timeupdate` ~250 ms in throttled tabs), so after `pause()` the code snaps
  `video.currentTime = PAUSE_AT` — exact clash frame every time, regardless of
  where the check landed.
- Load-masking is preserved: ~14 s of playback before the gate covers fonts + GLB
  on all but the slowest connections, same as the original design.

## Analysis of the current gate (src/intro.js)

The existing state machine is already QTE-shaped:

| Current piece | Role | QTE change |
|---|---|---|
| `onTime()` gate at `PAUSE_AT` | pauses video, shows `#intro-continue` | `PAUSE_AT` moves 15 → 13.8 s, shows `#intro-qte` instead |
| `armContinue()` on `assetsReady` | enables the button (the real load gate) | arms the **release**: gauge can fill anytime, break-out only fires when `assetsDone` |
| `contBtn` click handler | sets `playbackRate = 1`, `play()`, watchdog timeout | unchanged — becomes `breakFree()`, triggered by gauge full instead of one click |
| `endTransition()` / `bail()` / skip / watchdogs | teardown + fallbacks | untouched |

Everything downstream of "the click" (direct `playbackRate` set, `setTimeout`
watchdog, crossfade ending) is reused as-is. The QTE is purely a swap of the
**input surface**: one click → accumulated presses. Risk is low; the only new
hazards are input-listener cleanup and rAF throttling (addressed below).

## Interaction design (chosen: mash gauge)

MH-style clash QTE: repeated presses fill a ring — the hunter straining to win the
held clash and shove the monster off.

- At the 13.8 s freeze (sparks grinding between weapon and monster head), center of
  screen shows:
  - a circular SVG ring (gauge) ~120 px, cyan `--cyan` stroke filling clockwise,
  - inside it a key glyph: **`SPACE`** keycap on desktop / **`TAP`** label on touch
    (pick via `matchMedia('(pointer: coarse)')`),
  - under it a Cinzel caption: **"DEFLECT!"**.
- Each press: gauge **+12%**, glyph does a quick squash-pop, ring flashes, overlay
  gets a 60 ms ±3 px shake (GSAP, `transform` only).
- Decay: **−5%/s**, floor 0% — pressure without failure. Driven by a **100 ms
  `setInterval`**, not rAF (background-tab safe, same hardening as the rest of
  intro.js). Decay pauses once the gauge is full.
- Gauge reaches 100%:
  - `assetsDone === true` (normal case): **deflect fires** — gold flash on the ring,
    caption swaps to "COUNTERED!", then the existing resume path runs
    (`playbackRate = 1`, `play()`, watchdog). QTE UI fades out 0.3 s while the video
    plays the shove-off → flaming counter → knockback it was frozen in front of.
    The payoff *is* the footage; no extra effects needed on top.
  - assets still loading (rare — ~14 s of playback already elapsed): ring holds at
    100% pulsing, caption swaps to mono "Loading…"; deflect auto-fires the moment
    `assetsReady` resolves. This keeps the load-gate role of the old disabled button.
- **No time limit**: nothing happens if the user walks away — video stays frozen
  on the wind-up frame, gauge sits at whatever decay leaves it. Identical idle
  behavior to today's button.

### Inputs

- `keydown` **Space / Enter** on `window` (guard `event.repeat` — held key must not
  auto-mash; `preventDefault` on Space to stop page scroll).
- `pointerdown` anywhere on `#intro` (whole overlay is the hit target — no precision
  clicking mid-cinematic; excludes `#intro-skip`).
- **Hold-to-fill fallback** (accessibility / can't mash): press held > 400 ms fills
  at 40%/s via the same interval. After ~6 s without completion, hint fades in under
  the caption: mono dim "tip: hold to charge". Guarantees single-switch users pass
  the gate.
- All listeners registered at gate time, removed in `breakFree()`/`endTransition()`/
  `bail()` teardown (one `removeListeners()` helper, called from all exits).

### Alternatives considered (not chosen)

- **Timing ring** (press when sweep aligns): inherently time-pressure UX; "no time
  limit" reduces it to looping until aligned = annoyance, not tension.
- **Single press glyph** (just a prettier button): no game feel gained; rejected as
  not actually a QTE.

## Markup / style

```html
<!-- replaces <button id="intro-continue"> -->
<div id="intro-qte" class="hidden" role="button" tabindex="0"
     aria-label="Press repeatedly, or hold, to continue">
  <svg class="qte-ring" viewBox="0 0 120 120" aria-hidden="true">
    <circle class="qte-track" cx="60" cy="60" r="54"/>
    <circle class="qte-fill"  cx="60" cy="60" r="54"/> <!-- dashoffset = progress -->
  </svg>
  <span class="qte-key mono">SPACE</span>
  <div class="qte-caption">Deflect!</div>
  <div class="qte-hint mono hidden">tip: hold to charge</div>
</div>
```

- Ring fill via `stroke-dasharray/dashoffset` (2πr ≈ 339), updated directly on each
  press/decay tick — no tweened animation needed, presses ARE the animation.
- `.qte-track` storm-blue, `.qte-fill` cyan with `drop-shadow` glow that intensifies
  with progress; full = gold (`--gold`) — mirrors sharpness-gauge color language.
- Caption Cinzel, gold, letter-spaced — same family as `#intro-continue` styling,
  which gets deleted.

## intro.js changes (scoped)

- Delete: `contBtn` refs, `armContinue()`, pulse tween, click handler.
- Add: `qte` state `{ progress, holdTimer, interval }`, `showQte()` (called where
  `contBtn.classList.remove('hidden')` is today), `press()`, `tick()` (decay/hold),
  `breakFree()` (body = today's click handler + QTE teardown).
- `assetsReady.then` arm: sets `assetsDone` (exists) and, if gauge already full,
  calls `breakFree()`.
- `endTransition`/`bail`/skip additionally call `removeListeners()` + `clearInterval`.
- Constants: `PAUSE_AT = 13.8` (no slow-mo, `SLOW_START` removed),
  `QTE_PRESS = 0.12`, `QTE_DECAY = 0.05/s`, `QTE_HOLD_RATE = 0.40/s`.
- Resume watchdog recalculates from the new `PAUSE_AT` (formula already uses
  `video.duration - PAUSE_AT`, so no code change — just longer timeout).

No changes to: index.html beyond the swap above, timeline driver, autoplay gate,
skip, error fallback, reduced-motion path (still no intro at all), main.js,
animations.js, three-scene.js.

## rAF-throttling / edge hardening (inherited lessons)

- Decay/hold on `setInterval(100ms)` — keeps working when rAF is frozen.
- Ring DOM updates happen inside `press()`/`tick()` — event-driven, no rAF loop.
- Break-out flash is GSAP (cosmetic only); resume itself is direct property sets +
  the existing watchdog `setTimeout` — completion can never be blocked by a stalled
  tween.
- Multi-touch: `pointerdown` counts each pointer — mashing with two thumbs is legal
  and fun; `event.repeat` guard prevents keyboard autorepeat cheating.

## Acceptance criteria

- [ ] Video plays at normal speed throughout (no slow-mo) and freezes exactly on the
      13.8 s clash-spark frame (weapon grinding against the head, sparks visible) —
      after contact, before the shove-off.
- [ ] Freeze shows ring + SPACE/TAP glyph + "Deflect!" (no button).
- [ ] Mashing Space or tapping fills the ring with per-press pop/shake; idle decays
      slowly; never fails, waits indefinitely.
- [ ] Holding (key or pointer) fills steadily; hint appears after ~6 s.
- [ ] Full + assets ready → gold flash, "COUNTERED!", video resumes at rate 1 and
      immediately plays the shove-off → flaming counter → knockback — same
      downstream behavior as the old button (watchdog included).
- [ ] Full + assets pending → pulsing 100% + "Loading…", auto-resumes when ready.
- [ ] Space doesn't scroll the page; held key doesn't auto-fill via key repeat.
- [ ] All QTE listeners/intervals cleaned up on resume, skip, and error paths.
- [ ] Skip, error fallback, reduced-motion, autoplay-blocked paths unchanged.
- [ ] No console errors; `npm run build` passes.
