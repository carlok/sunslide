# Sunslide backlog and tuning plan

**Context:** First community fork — [sunslide-ko](https://github.com/sigco3111/sunslide-ko) (Korean UI translation). Carlo’s write-up: [Sunslide forked](https://carlok.github.io/blog/2026/11/17/sunslide-forked-sigco3111/).

**Baseline:** `main` at `3eff59f` (round 2, #51) plus the round-3 polish PR (branch `polish/round3`).

**Standing goals:** Keep the **15-puzzle sliding mechanic** (see `docs/GAME_DESIGN.md`, citations in repo), Apache-2.0, and playable performance on mid-tier mobile browsers.

**Legend:** Size S ≈ hours, M ≈ 1–2 dev days, L ≈ multi-day. Priority P0–P3. Each round gets its own short plan before work starts.

---

## Open backlog

| ID | Area | Item | Size | Priority | Round |
|----|------|------|------|----------|-------|
| A2 | Audio | Combo sound layers: short stingers from combo 3 up, rising with the combo, in the music's current key; a prism stinger | S | P2 | R4 |
| P1 | Platform | Offline + installable: service worker scoped to `/sunslide/`, precache list from Vite's manifest (`public/site.webmanifest` exists), "Update ready, reload" toast | S–M | P2 | R4 |
| F3 | Feature | Daily sector + share: seeded generation only (`src/logic/rng.js`, mulberry32, keyed by UTC day; the 89 cosmetic `Math.random` calls stay unseeded), Daily button on the title, daily best, share text via `navigator.share` / clipboard | M | P1 | R5 |
| F4 | Feature | Hint button: design spike first (IDA\* over the 4×4 slots toward the current goal under the lit-islands rule, time-limited; the sun moves so hints go stale; cost in points or a cooldown) | L | P2 | R6 |
| M1 | Look | Standard palette: the green meadow sits close to the green islands (min ΔE 5.7, 5th percentile 20; measured in round 3). Decor and shading carry it today; a lighter or yellower meadow ramp would read better | S | P3 | parked |
| L3 | Look | Bloom on Medium: A/B bloom only on High or during celebrations; measure draw calls and Lighthouse perf | M | P3 | parked |
| L4 | Look | Noon exposure: A/B `toneMappingExposure` 1.1 vs 1.0 on the noon capture; keep the `tile-lighting` smoke check green | S | P3 | parked |
| G1 | GPU | Instanced decor consolidation (5 ecology + 3 bloom layers); only if profiling shows > 5% frame time | L | P3 | parked |
| F1 | Feel | Per-level slide ease (planet "heavier" when greener); real snap is 170 ms via `SLIDE_SNAP_MS` | S | P3 | parked |
| F2 / U2 | UX | Tutorial copy: mention haptics where supported; deduplicate "how to slide" between the title rules and the tutorial | S | P3 | parked |
| R1 | Code | Move render frags 05–06 into `src/render/*` modules | L | P3 | parked |

### Checks only a real device can do

- **Phone portrait with the map open**: Pip sits above the map; island taps on the map hit the right island.
- **Phone landscape**: stats along the top, d-pad bottom-left, map bottom-right; nothing overlaps.
- **Drag-to-slide on touch**, and a run through a few sectors.
- **The black/white flash**: play with `?debug`; after a flash, tap **Copy log** and paste it into an issue. The log lists long frames, resizes, WebGL context loss, shader-program changes, quality steps and the bloom swap with timestamps.

---

## Done

| ID | Item | Where |
|----|------|-------|
| L1 | Organic ecology floor patches (instance colour + mottling, no extra draw calls) | #46 |
| U1 | UI copy in en/it/ko string tables (`src/i18n/messages/*`), runtime language switch | #47 |
| G2 | Shadow map tiering: `QUAL[2].shadow` = 1024, matching `shadows-policy.js` | #50 |
| — | Structural shadows (tile 0 frame in batched normals; wall depth material on the mesh), pause/menu idling, gamepad resume, first-run tutorial flow | #50 |
| G3 | Auto quality judged against the display cadence, with step-up and backoff (`frame-cadence.js`, `auto-quality.js`) | #51 |
| B1 | Visible awake bat = can catch: hidden spawn wait + roost ring, shield bounce, contact on the sphere, gone stays gone | #51 |
| B2 | Hot-pink bubble seed, inked rim, no yellow floor specks, rare prism bubbles | #51 |
| G5 | No mid-play shader compiles (warm-up at boot, bloom variants before the swap, tile materials kept) | #51 |
| G6 | Resize in the next rAF (no blank frame), `pow` NaN guards before bloom | #51 |
| U5 | Phone portrait: view offset keeps Pip above the minimap | #51 |
| H1 | The minimap canvas matched `#stage canvas{position:absolute;inset:0}` and covered the score bar whenever the map was open; short-landscape dock layout; HUD labels no longer truncated | round 3 |
| L2 | Colour-blind palette: teal meadow (`MEADOW_CB`) and coral seed (`seedCb`), guarded under simulated protanopia/deuteranopia (`simulateCvd`, Machado 2009) | round 3 |
| U3 | Map island cells ≥ 44 CSS px on touch (squarer map), checked in smoke | round 3 |
| U4 | Tab stays inside the pause card and the win card (menu and tutorial already did), checked in smoke | round 3 |
| A1 | Reduced motion everywhere: pulses hold, nothing blinks, the title orbit stops and the title idles on a still frame (`src/logic/motion.js`) | round 3 |
| G4 | Title / game-over drawn at 30 fps (`TITLE_FRAME_MS`); pause and the reduced-motion title draw one frame and sleep | round 3 |
| Q1 | `npm run lint` lints the game frags as one module (`scripts/lint-frags.mjs`); fixed a ReferenceError in `setEcologyCaptureView` and removed dead pre-batching code | round 3 |
| D1 | Hitch recorder (`src/logic/hitch-log.js`), `?debug` panel with Copy log, `__sunslide.getHitchLog()` | round 3 |

---

## Evidence (measurements)

### Rendering & GPU

| Signal | Source | Value (Q2, 1280×720, SwiftShader headless) |
|--------|--------|-----------------------------------------------|
| Draw calls (play, ~2 s after `#go`) | `window.__sunslide.getRenderMetrics()` | **~163** |
| Shader programs | `getRenderMetrics().programs` | flat at **77** from title through bloom swap, sinkhole and sector change (round 2) |
| Tile terrain | `05-renderer.js` `BatchedMesh` | **4** batches (floor/wall/lamp/slab); floor receives; wall+slab cast shadows |
| Ecology cap | `src/logic/ecology.js` | **480** cell patches max (`NT×TW×TH`), **240** decor instances |
| Shadow map | `11-quality-sizing-loop.js` `QUAL[2].shadow` | **1024** (matches `resolveShadowSettings()` in `shadows-policy.js`) |
| Polar decor | PR #44 | `castShadow=false` on north-cap trees; polar shadows stay off (long thin streaks at grazing sun) |

### Lighthouse (CI / local SwiftShader)

From `docs/QUALITY-AUDIT.md` (post a11y pass):

| Category | Mobile | Desktop |
|----------|--------|---------|
| Performance | 0.56 | 0.43 |
| Accessibility | 1.00 | 1.00 |
| Best practices | 1.00 | 1.00 |
| SEO | 1.00 | 1.00 |

Performance is capped by WebGL fidelity (three.js planet + post bloom), not DOM weight.

### Input & feel

| Parameter | Location | Value |
|-----------|----------|-------|
| Slide animation | `SLIDE_SNAP_MS` (`src/logic/slide-feel.js`; `CFG.slideT` is unused) | **170 ms** (80 ms reduced motion); continues from the hover/drag preview |
| Post-slide cooldown | `CFG.slideCool` | **0.3 s** |
| Hop speed | `CFG.pSpeed` | **4.2** cells/s |

### Colour (ΔE76, `src/logic/color-contrast.js`)

Smallest ΔE over every pair; the last column is the worst of normal, protan and deutan vision.

| Pair | Normal vision | Worst of the three |
|------|---------------|--------------------|
| Seed `#ff1f8f` vs standard islands + accents | ≥ 40 (guarded) | not targeted: the colour-blind palette covers CVD |
| Seed `seedCb` `#ff4d79` vs colour-blind islands + accents | 60.3 | **31.3** (guarded ≥ 25) |
| Old seed `#ff1f8f` vs colour-blind islands | 70.4 | 18.4 |
| Colour-blind meadow (`MEADOW_CB`) vs colour-blind islands | — | **37.7** (guarded ≥ 30) |
| Green meadow vs colour-blind islands (why L2 was needed) | 43.6 | 0.0 |

---

## Verification habits

```bash
npm run lint          # src/logic, tests, scripts + the game frags as one module
npm run test:unit
npm run build && npm run test:smoke   # layouts in en/it/ko, focus traps, reduced motion, bats, prism, lighting
npm run lhci          # performance + a11y gates in CI
npm run shadow:repro  # SHADOW_REPRO_PRESET=bubbles [SHADOW_REPRO_CB=1] for bubbles + meadow
```

Contacts: **@carlok** (GitHub).
