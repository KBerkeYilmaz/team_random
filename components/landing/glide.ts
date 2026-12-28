// Gliding to a beat of the story, shared by the nav's links and the contact link.
import { clamp } from "./engine/scroll";
import type { LenisGlobal } from "./engine/smooth";

/** The engine's globals the page reads: Lenis, and where each beat holds (form.ts). */
type StoryGlobal = LenisGlobal & { __lwBeats?: Record<string, number> };

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Quartic ease-in-out: a calm start and a long, soft landing. */
const easeInOutQuart = (t: number) =>
  t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;

/** Where beat `key` holds, in px of scroll; "top" is the pool. Undefined without the engine. */
export function beatY(key: string): number | undefined {
  return key === "top" ? 0 : (globalThis as StoryGlobal).__lwBeats?.[key];
}

/**
 * Glides to where a beat of the story holds, through the engine's Lenis, taking longer
 * the further it goes, so a jump across the whole story plays it through instead of
 * cutting. Without the engine (no WebGL, or before it has loaded) the page is a plain
 * document, and the link's own anchor (`fallback`) is scrolled into view instead.
 */
export function scrollToBeat(key: string, fallback: string) {
  const g = globalThis as StoryGlobal;
  const reduce = reducedMotion();
  const y = beatY(key);
  if (typeof y !== "number") {
    document
      .querySelector(fallback)
      ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    return;
  }
  const lenis = g.__lwLenis;
  if (!lenis || reduce) {
    window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    return;
  }
  const screens = Math.abs(y - window.scrollY) / window.innerHeight;
  lenis.scrollTo(y, {
    duration: clamp(0.9 + screens * 0.22, 1.1, 2.8),
    easing: easeInOutQuart,
    force: true,
    // The page's settle (smooth.ts) leaves a nav glide alone: it lands on a pillar anyway.
    userData: { initiator: "nav" },
  });
}
