// Every tuned value of the liquid landing, plus the per-device particle budgets.
//
// These numbers were tuned by eye, on desktop and on phones, while the design was built,
// and the owner approved the result as it stands. They are plain constants on purpose:
// nothing changes them at runtime, so there is no live-tuning panel, no URL override and
// no persistence. To change the look, change a value here and compare the page before and
// after at every beat (components/landing/CLAUDE.md describes how).
//
// The interfaces keep their string-typed options (`handover`, `firstFrom`, `puddle`,
// `shape`) rather than narrowing them to the one value that ships. The story in form.ts
// still has code paths for the other values, and two of them are live: reduced motion
// uses the "melt" hand-over and pours the first shape in from above.

/** The particle budget the engine starts with: phones get the lighter one. */
export type TierKey = "desktop" | "mobile";

export interface PaletteParams {
  /** The flat field behind the liquid. */
  base: string;
  /** The liquid's colour ramp, from its thin edges (c0) to its densest light (c3). */
  c0: string;
  c1: string;
  c2: string;
  c3: string;
  /** The tint at the very tails of the light fields. */
  accent: string;
}

export interface CommonParams {
  palette: {
    /**
     * The dark theme. The particles add light, so this palette reads as a saturated
     * orange field with cream light rising through it.
     */
    dark: PaletteParams;
    /**
     * The light theme: orange ink suspended in a cool porcelain liquid (deliberately not
     * a warm cream). Its ramp runs from light ink to deep ink, so denser reads darker.
     */
    light: PaletteParams;
    /** How far each particle's hue wanders along the ramp over time. */
    hueDrift: number;
    /** Per-particle hue jitter, in degrees. */
    jitterDeg: number;
  };
  particles: { size: number; glow: number };
  liquid: {
    /**
     * Spring "response" in seconds (how quickly it reaches rest) and damping ratio
     * (1 is critically damped; below 1 it overshoots, which reads as a slosh).
     */
    response: number;
    damping: number;
    /**
     * How much of each scroll step drags the liquid along with the page before its
     * springs pull it back. This is what makes it trail the scroll like honey.
     */
    attach: number;
    slosh: number;
    flow: number;
    turbulence: number;
  };
  pools: {
    /** Where the hero pool's far edge sits, as a share of the hero's height. */
    heroHorizon: number;
    heroDepth: number;
    heroSwell: number;
    /**
     * How high the bottom pool rises by the end of the story, as a share of the
     * screen. Kept low so the end of the page is not swamped.
     */
    poolMax: number;
    poolSwell: number;
    swellSpeed: number;
    chop: number;
    ripples: boolean;
    rippleAmp: number;
  };
  atmosphere: {
    glow: number;
    grain: number;
    vignette: number;
    chroma: number;
    exposure: number;
    whitePoint: number;
    /** The light reads through a fine grid of dots, like an LED matrix. */
    dots: number;
    /** Dot pitch in CSS px. */
    dotSpacing: number;
  };
  /** How strongly the pointer touches the liquid: it parts the shapes and ripples the pools. */
  interaction: { pointer: number };
  /**
   * The page itself glides (engine/smooth.ts): Lenis turns wheel, trackpad and touch
   * input into an inertial glide that settles on the pillars.
   */
  scroll: {
    /** Smooth the wheel (off would leave the browser's own stepped scrolling). */
    smooth: boolean;
    /** Lenis lerp: how much of the remaining distance each frame covers (lower glides longer). */
    glide: number;
    /** Wheel distance multiplier. */
    wheel: number;
    /**
     * When the scroll stops between pillars, glide onto one. Inside a pillar's hold the
     * page stays free, so there is room to move without being pulled.
     */
    snap: boolean;
    /** One flick carries the page at most to the next pillar, never past it. */
    catch: boolean;
    /** Quiet time (ms) after the last wheel input before the page settles. */
    settleDelay: number;
    /**
     * Lenis also takes over touch scrolling and pages one pillar per swipe. Native touch
     * scrolling let mobile Safari slide its toolbar and rubber-band the page, and it
     * skipped pillars on a hard swipe.
     */
    touch: boolean;
  };
}

/** The falling sheet of liquid between the hero pool and the shapes (engine/cascade.ts). */
export interface CascadeParams {
  veil: number;
  veilWidth: number;
  mist: number;
  sway: number;
  thinning: number;
  /** Share of the fall over which the sheet fades in (form.ts sets it per frame). */
  fadeIn?: number;
}

/** The story itself: the falls pour into one shape per beat (engine/form.ts). */
export interface FormParams extends CascadeParams {
  /** "auto" scrubs through the shapes with the scroll; a shape key would pin one. */
  shape: string;
  shapeSize: number;
  /** Vertical centre of the shape, as a fraction of the viewport. */
  shapeY: number;
  /** Share of each beat's scroll spent pouring in and melting out (the rest it holds). */
  pourLen: number;
  meltLen: number;
  /** Scrub smoothing: seconds the story takes to catch up with the scroll (0 locks it). */
  scrub: number;
  /** The same on touch screens, where the story has to ride the finger. */
  touchScrub: number;
  /**
   * Screens of scroll per beat. The page grows to fit the whole story (--lw-track on
   * <main>), so every beat gets the same unhurried length, most of it a hold.
   */
  beatLen: number;
  /** A hard fling bursts the shape into droplets that gather again as the scroll slows. */
  splash: number;
  /**
   * How one shape hands over to the next: "morph" (the same liquid slumps into a puddle
   * and rises into the next shape) or "melt" (it drains away while the next pours in).
   */
  handover: string;
  /** Where a morph's liquid gathers: "base" (a puddle under the shape) or "pool". */
  puddle: string;
  /** Reflections of the shapes in the bottom pool (0 is off). */
  reflect: number;
  /**
   * Where the first shape comes from: "falls" (falling droplets bend out of the falls
   * into it), "pool" (the hero pool pours straight into it) or "above".
   */
  firstFrom: string;
  /** Share of each droplet's trip spent just falling before it turns into the shape. */
  fallFirst: number;
  /** How much longer the first shape's turn is than the others' (pool, falls, then shape). */
  firstSlot: number;
  /** Share of the hero pool that spills slowly into the falls before the rest goes at once. */
  poolToFalls: number;
  /** Surface-tension wobble while a shape holds (px). */
  wobble: number;
  glint: number;
  /** Drips off the bottom edges, and the trickle feeding the shape. */
  drips: number;
  /** How far a shape is dragged by the scroll before its spring catches it. */
  follow: number;
  /** How much a formed shape dims the cascade behind it. */
  sheetVeil: number;
  shapeGlow: number;
  /** The highlights follow the mouse (0 would leave only the orbiting light). */
  cursorLight: number;
  /** Press and drag on a formed shape to pull a strand of it (0 is off; scales the reach). */
  pull: number;
}

export interface LiquidParams {
  common: CommonParams;
  form: FormParams;
  cascade: CascadeParams;
}

/** The approved values. Read-only: nothing writes to them at runtime. */
export const PARAMS: LiquidParams = {
  common: {
    palette: {
      dark: {
        base: "#EC6A34",
        c0: "#FF934F",
        c1: "#FFB872",
        c2: "#FFDC97",
        c3: "#FFF5DC",
        accent: "#FF5C8A",
      },
      light: {
        base: "#EEF0F3",
        c0: "#FFB27A",
        c1: "#F7701E",
        c2: "#E2470B",
        c3: "#A3122A",
        accent: "#E8462A",
      },
      hueDrift: 0.3,
      jitterDeg: 6,
    },
    // On the bright orange field the particles have to read as light, hence the glow.
    particles: { size: 1, glow: 1.9 },
    liquid: {
      response: 0.6,
      damping: 0.78,
      attach: 0.55,
      slosh: 0.6,
      flow: 0.22,
      turbulence: 0.35,
    },
    pools: {
      heroHorizon: 0.76,
      heroDepth: 7,
      heroSwell: 22,
      poolMax: 0.2,
      poolSwell: 16,
      swellSpeed: 1,
      chop: 0.6,
      ripples: true,
      rippleAmp: 1,
    },
    atmosphere: {
      glow: 1.1,
      grain: 0.035,
      vignette: 0.12,
      dots: 0.6,
      chroma: 0.6,
      exposure: 1,
      whitePoint: 4,
      dotSpacing: 5,
    },
    interaction: { pointer: 1 },
    scroll: {
      smooth: true,
      glide: 0.08,
      wheel: 1,
      snap: true,
      catch: true,
      settleDelay: 160,
      touch: true,
    },
  },
  form: {
    veil: 0.55,
    veilWidth: 0.42,
    mist: 0.7,
    sway: 0.6,
    thinning: 0.35,
    shape: "auto",
    shapeSize: 1,
    // Mid-screen, a little below where the hero pool sits, so the pool visibly pours
    // down into the first shape.
    shapeY: 0.5,
    // Short hand-overs inside long beats, so each shape holds for a while.
    pourLen: 0.28,
    meltLen: 0.28,
    // A heavy story: the liquid trails the scroll, then settles.
    scrub: 0.55,
    touchScrub: 0.2,
    beatLen: 1.4,
    splash: 1,
    handover: "morph",
    puddle: "base",
    reflect: 1,
    firstFrom: "falls",
    fallFirst: 0.45,
    firstSlot: 1.45,
    poolToFalls: 0.45,
    wobble: 2.5,
    glint: 1,
    drips: 1,
    follow: 1,
    sheetVeil: 0.75,
    shapeGlow: 1,
    cursorLight: 1,
    pull: 1,
  },
  // The falls on their own. form.ts hands the cascade its own copy of these per frame
  // (with fadeIn set), so this entry is only the shape of that object.
  cascade: {
    veil: 0.55,
    veilWidth: 0.42,
    mist: 0.7,
    sway: 0.6,
    thinning: 0.35,
  },
};

export interface TierBudget {
  /** The highest device pixel ratio the canvas renders at. */
  dprCap: number;
  /** Particle grid of the hero pool and the bottom pool (columns, rows). */
  topPool: readonly [number, number];
  bottomPool: readonly [number, number];
  /** Particles in the falls. */
  cascade: number;
  /** Particles per silhouette layer (the story runs two). */
  shape: number;
  /** Ripple simulation grid size (0 turns ripples off). */
  ripple: number;
}

/**
 * The starting budget per device class. The engine picks "mobile" for a coarse pointer
 * and "desktop" otherwise; the quality governor (quality.ts) then steps down from there
 * if frames are being dropped, and never above it.
 */
export const TIERS: Record<TierKey, TierBudget> = {
  desktop: {
    dprCap: 1.5,
    topPool: [220, 100],
    bottomPool: [180, 90],
    cascade: 30000,
    shape: 14000,
    ripple: 256,
  },
  mobile: {
    dprCap: 1,
    topPool: [110, 56],
    bottomPool: [90, 48],
    cascade: 8000,
    shape: 4500,
    ripple: 128,
  },
};
