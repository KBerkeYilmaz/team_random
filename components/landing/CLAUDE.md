# components/landing/ — the liquid homepage

Read before editing anything here. This folder is the whole homepage (`/`, rendered by
`app/[locale]/page.tsx`): a WebGL particle liquid that pours itself into one shape per
beat of a scroll story, with a glass pill nav over it. It shipped in #199, ported from an
approved design prototype. **Visual parity with that design matters more than tidiness**:
see "Changing it safely" before touching a number.

## What's where
- `Landing.tsx` — the page (a server component). Back to front: `LiquidCanvas` (the fixed
  WebGL stage), the `#hero` section with the page's only `<h1>`, `PillarCopy` (the story's
  copy), `LandingNav` (the glass pill). Imports `landing.css` and Lenis' stylesheet.
- `story.ts` — **all the copy**: `HERO` (headline + subline), `CONTACT_EMAIL`, the four
  `PILLARS` with their services, `CONTACT`, `BEATS`. `page.tsx`'s metadata reads `HERO`.
- `PillarCopy.tsx` — each beat's label, title, services, and the contact beat's mailto
  link. `LandingNav.tsx` — brand, light/dark switch, "Let's talk". `glide.ts` — the glide
  to a beat both of them use.
- `LiquidCanvas.tsx` — owns the engine: probes WebGL2, lazy-imports `components/landing/engine/engine.ts`
  after hydration, shows `LiquidFallback.tsx` when the engine can't run.
- `landing.css` — every style, scoped to `.lw-root` or to the engine's attributes on
  `<html>`. `Landing.test.tsx` — the RTL smoke test.
- `engine/` — plain TypeScript, no React:
  - `engine.ts` — the one WebGL2 context, the frame loop, the pools, the light fields,
    the theme crossfade, pointer input.
  - `form.ts` — the story itself (the falls forming one shape per beat); it also drives
    the page (see "The contract").
  - `cascade.ts` — the falls `form.ts` runs behind its shapes.
  - `shapes.ts` — the silhouettes, one per beat and one per service.
  - `smooth.ts` — Lenis, settle and catch onto pillars, the touch pager, scroll restore.
  - `quality.ts` — the adaptive quality governor.
  - `params.ts` — every tuned value (frozen constants) and the per-device budgets.
  - `pool.ts`, `ripple.ts`, `post.ts`, `glsl.ts`, `scroll.ts`, `types.ts` — the pools,
    the ripple simulation, the full-screen passes, shared GLSL, scroll input and helpers,
    and the contract between the engine and its particle systems.

## The story
The page is one screen of hero followed by a long scroll track (`--lw-track`, set by
`form.ts`; each beat gets `beatLen` = 1.4 screens). Top to bottom:
1. **Hero** — the headline over a calm pool. Scrolling out, the pool tips over its near
   edge and drains into the falls; the headline rides up with it and is gone before the
   falls spread.
2. **Design, Build, Scale, Advise** — the falls form each pillar's shape (pen, code,
   trending line, compass); its copy plays a timed entrance as the shape settles. The
   first shape gets a longer turn (it forms out of the falls). Shapes hand over by
   morphing through a puddle.
3. **Let's talk** — the send icon, the mailto link, and the nav's "Let's talk" fills
   with liquid. The falls run dry and the bottom pool settles.

Wheel and trackpad glide (Lenis) and settle onto pillars; one gesture moves at most one
pillar. On touch the page is a pager: every swipe moves exactly one stop. The nav's links
glide through the story (`glide.ts`) rather than jumping.

Interactions: hovering (or tapping) a service flows the pillar's liquid into that
service's shape; pressing and dragging a formed shape with a mouse pulls a strand of it;
the pointer parts the liquid and lights it.

## The contract between the engine and the page
The engine never re-renders React. It writes, and the page reads:
- `html[data-lw-ready]` — the first frame is on screen. **The CSS switches layouts on it**:
  with it, the story layout (fixed copy, the page as long as the track); without it, the
  document layout (every beat stacked and visible). It is never set without WebGL2.
- `html[data-lw-beat]` — `hero`, then each beat's key. The hero copy fades on it, and the
  nav's "Let's talk" fills on `contact`.
- Each `[data-lw-copy]` section's `data-state` — `in`, `above`, or none (below).
- `html[data-lw-ink]` — dark or light ink for the base colour (both shipped bases are bright,
  so it is `dark` in both themes). `--lw-track` on `<html>` — the story's length.
- `html[data-lw-hover]` (written by `PillarCopy`, read by `form.ts`), `html[data-lw-grab]`
  (the pull cursor), `html[data-lw-theming]` (the theme switch's view transition).
- Globals: `__lwBeats` (where each beat holds, in px; the nav's glide targets),
  `__lwLenis`, and the inspection handles `__lw` (`state()`, `settle()`, `freeze(t)`,
  `unfreeze()`, `kick(px)`) and `__lwSmooth`. The inspection handles change nothing on
  their own; they exist so the page can be tested and screenshotted deterministically.

The `lw-` class prefix and the `data-lw-*` / `__lw*` names come from the prototype. They
are internal and were kept as they are on purpose.

## Quality tiers
`TIERS` in `components/landing/engine/params.ts`: a coarse pointer (a phone) starts on `mobile`, anything else
on `desktop` (particle counts, ripple grid, a pixel-ratio cap). `QualityGovernor`
(`components/landing/engine/quality.ts`) then watches frame times and steps down (pixel ratio, then the share
of particles drawn, then the ripples) when frames are dropped, and back up when they are
comfortable. It never goes above the starting tier. There is no way to pin a tier.

## The fallback, and the page before the engine
Three.js is not in `/`'s first-load scripts: `LiquidCanvas` imports the engine after
hydration. Until its first frame, and for good when the browser has no WebGL2 (probed
before the import, so three.js isn't even downloaded), when the chunk fails to load, or
when the WebGL context is lost, the page is a plain document over a static stage:
- `.lw-stage` paints the theme's base colour from the first paint (the vivid orange in
  dark, the porcelain in light), so the dark ink always has its contrast;
- `LiquidFallback` adds a static glow and grain once the engine is known not to run;
- the `html:not([data-lw-ready])` rules stack every beat, with its services and the
  mailto link, under the hero. "Let's talk" then scrolls to `#contact`.

## Reduced motion
With `prefers-reduced-motion: reduce` the engine draws a static frame per scroll position
(no time, no springs, no scroll lag, no hero pool), repainting only when something changes.
Each beat's copy simply holds its own stretch of scroll and crossfades (no rising, no blur,
no stagger); the hero holds the top of the page, over a clean frame (no shape and no
falls behind the headline until the beat switches to Design). Glides become jumps, the nav fades in
rather than settling, the "Let's talk" wave stops, and the theme crossfade is shorter.

## Changing the copy
- **Headline or subline**: edit `HERO` in `story.ts`. That is the only edit; the page
  title, description and link previews (`app/[locale]/page.tsx`) follow it.
- **The contact email**: edit `CONTACT_EMAIL` in `story.ts`. **That constant is the only
  place the address may appear**: never in docs, tests or commit messages. Tests assert
  on `a[href^="mailto:"]`, not on the address.
- A pillar's title or services: edit `PILLARS`. A beat or service key must match its shape
  in `components/landing/engine/shapes.ts` (`SHAPES`, `SERVICE_SHAPES`), and adding or removing a beat changes
  the whole page's length.
- The copy is English on every locale (`/tr` too) until the i18n phase moves it into
  `messages/`.

## Changing it safely (gotchas)
- **Every number in `components/landing/engine/params.ts` was tuned by eye and approved.** Change one only on
  purpose, and compare before and after at every beat.
- **The page's length is part of the look.** `components/landing/engine/scroll.ts` measures the end-of-story
  calm (`ctaTop`) from the page's bottom edge. The story was tuned with the old site
  footer still below its track, so `.lw-main` runs `--lw-tail` (182px, 202px at 447px wide
  and under) past the track. Remove that and the contact beat's falls thin out.
- **`#hero` must stay one screen (`100vh`) tall and in the flow**: the pool and the start
  of the story are keyed to its box.
- Keep new continuous effects out of React state. The engine and the nav's loop write
  styles and attributes directly once per frame.
- A new interactive element over the liquid needs `pointer-events: auto` (the copy layer
  is `none`) and must be listed in `form.ts`'s `INTERACTIVE` selector if it sits over a
  shape, or pressing it would grab the liquid instead.

## Checking parity with screenshots
Compare a beat by its scroll position, not by scrolling by hand: read `__lwBeats`, then
`__lwLenis.scrollTo(y, { immediate: true, force: true })`, `__lw.settle()`, wait for the
copy's entrance (about 3s), `__lw.freeze(12)`, then screenshot. On a loaded machine the
quality governor steps down at random moments, so make `requestAnimationFrame` hand the
page a steady 60 Hz clock (an init script) in both builds. Particles are seeded randomly,
so two runs of the same build already differ by a few percent of pixels; compare against
that noise floor, and compare the numbers (`__lwBeats`, `scrollHeight`, each beat's
`data-state`, `__lw.state().beats`) exactly.
