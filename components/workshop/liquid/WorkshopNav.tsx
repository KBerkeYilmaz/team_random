"use client";
// PROTOTYPE, never merge. Liquid workshop, round 9: the glass pill navbar the user picked
// ("navbar glass pill works really well"). It replaces the site's navbar while the
// workshop is on (workshop.css hides the old one).
//
// Now (end of round 16): a frosted pill floating over the liquid, only as wide as what it
// holds: the brand, then the actions, the light / dark switch and "Let's talk". Phones get
// the same pill at full width.
// - A thin line of liquid fills along its bottom edge as you go down the page.
// - At the contact beat "Let's talk" fills up with liquid. It empties again when the story
//   leaves that beat.
//
// The story (which beat is on, where each beat holds) comes from the form variant:
// html[data-lw-beat] and globalThis.__lwBeats. Continuous values never touch React state;
// one rAF loop writes styles directly. Round 10: links glide there through the engine's
// Lenis (globalThis.__lwLenis).
//
// Round 16, the user: "what we can do at most is to work on navbar a little bit. we can
// remove the about and product pages for now. we are going to add login page after this
// one, let's start simple." So:
// - Work (the "product" pages, /works) and About (/about) went from the nav, on wide screens
//   and in the phone menu. Only the links went: both routes still exist.
// - The pill fits its content now. It was a 1080px bar, which looked abandoned with so
//   little left in it.
// - The actions group is where the Log in link goes next round, with the login page, left
//   of "Let's talk". Nothing is rendered for it yet.
// - The glass and text tokens for the vivid orange changed (workshop.css). At 0.2 alpha the
//   glass had nothing to refract over a flat orange and read as a lighter orange band.
// - Mid-round the user asked for a light / dark switch on the nav: it sits in the actions
//   group, before "Let's talk" (see toggleTheme below).
// - Then the user: "let's remove services too". Two more things went with Services:
//   - The droplet. It marked Services while the pillars played, then ran over to "Let's
//     talk" at the contact beat and poured in. Now the button fills as soon as the contact
//     beat starts, and the progress line is the only part of the nav that tracks the story.
//   - The phone menu: brand + Menu, opening a frosted overlay with big links (round 13).
//     It would have held "Let's talk" alone, so that button now sits in the phone pill, as
//     on wide screens. Both are in git history if more links come back. The engine still
//     checks html[data-lw-menu], which is now never set.
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { clamp, damp, springConstants } from "./engine/scroll";
import type { LenisGlobal } from "./engine/smooth";

type StoryGlobal = LenisGlobal & { __lwBeats?: Record<string, number> };

// Nothing to subscribe to: "mounted" only changes once, at hydration.
const noopSubscribe = () => () => {};

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Quartic ease-in-out: a calm start and a long, soft landing. */
const easeInOutQuart = (t: number) =>
  t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;

/**
 * Glides to where a beat of the story holds (or to an anchor without one). Round 10: through
 * the engine's Lenis, taking longer the further it goes, so a jump across the whole story
 * plays it through instead of cutting.
 */
function scrollToBeat(key: string, fallback: string) {
  const g = globalThis as StoryGlobal;
  const reduce = reducedMotion();
  // Round 15: "top" is the pool (the brand link).
  const y = key === "top" ? 0 : g.__lwBeats?.[key];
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
    // Round 11: the page's settle leaves a nav glide alone (it lands on a pillar anyway).
    userData: { initiator: "nav" },
  });
}

export default function WorkshopNav() {
  const pillRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLAnchorElement>(null);

  // The progress line and the "Let's talk" fill.
  useEffect(() => {
    const pill = pillRef.current;
    const cta = ctaRef.current;
    if (!pill || !cta) return;
    const fillSpring = springConstants(0.7, 0.72);
    let fill = 0;
    let fillV = 0;
    let progress = 0;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const reduce = reducedMotion();
      const atContact = document.documentElement.dataset.lwBeat === "contact";

      // A spring, so the liquid sloshes a little past full before it settles.
      const fillTarget = atContact ? 1 : 0;
      if (reduce) {
        fill = fillTarget;
        fillV = 0;
      } else {
        fillV +=
          (fillSpring.k * (fillTarget - fill) - fillSpring.c * fillV) * dt;
        fill = Math.min(1.08, Math.max(0, fill + fillV * dt));
      }

      const max =
        document.documentElement.scrollHeight - window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      progress = reduce ? p : damp(progress, p, 14, dt);

      cta.style.setProperty("--fill", fill.toFixed(4));
      cta.dataset.full = fill > 0.55 ? "1" : "0";
      pill.style.setProperty("--progress", progress.toFixed(4));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /**
   * Story links glide through the story instead of jumping to the anchor. On phones this
   * relies on the engine's swipe pager giving way to a glide marked initiator "nav"
   * (engine/smooth.ts, frame), or a tap's release would spring the page to a stop and
   * cancel the glide.
   */
  const goTo = useCallback(
    (key: string, fallback: string) => (event: React.MouseEvent) => {
      // A modified click (new tab, new window) is the browser's.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      scrollToBeat(key, fallback);
    },
    [],
  );

  // Round 16, the user (mid-round): "we need a light dark mode switch on navbar somehow my
  // brother, both modes are looking pretty cool". One button between the vivid orange (the
  // site's dark theme) and the porcelain (its light theme); the engine already follows
  // next-themes' class on <html> and eases the liquid across.
  //
  // Why it doesn't just call setTheme: next-themes 0.3 applies the class only once React has
  // re-rendered, and the layout's disableTransitionOnChange switches every CSS transition
  // off while it does. The liquid would ease while the nav's glass and the copy snapped. So
  // the class flips right here, inside a view transition, and the whole page crossfades
  // (workshop.css: html[data-lw-theming]); the icon turns over as its own named part.
  // setTheme still runs, to persist the choice and keep next-themes in step (it re-applies
  // the same class). Without the View Transitions API it simply switches, and the liquid
  // still eases.
  //
  // The workshop panel's "Theme + palette" > theme, when set to dark or light, outranks this
  // switch in the engine, so only the glass flips and the liquid stays. The panel keeps its
  // values on globalThis through Fast Refresh, and a full reload puts it back on "follow
  // site".
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known on the client: until hydration the button claims no state (the
  // icon itself is picked by CSS from html.dark, so it is right from the first paint).
  // React 19 lint (react-hooks/set-state-in-effect) bars the old setState-in-an-effect
  // flag; useSyncExternalStore gives the same false-then-true without the extra render.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  // The latest switch's transition, and the theme it is heading to. While a view transition
  // runs, the browser swallows mouse clicks (its overlay covers the page for those 420ms),
  // but key presses still reach the focused button. So a quick second Enter starts a new
  // transition before the first has flipped the class: it reads the theme from here
  // (otherwise both presses would pick the same theme). And the first transition finishing
  // must not take the crossfade's styling away from the second. Checked: two quick presses
  // come back to the start, three flip it.
  const themingRef = useRef<ViewTransition | null>(null);
  const headingRef = useRef<"light" | "dark" | null>(null);
  const toggleTheme = useCallback(() => {
    const html = document.documentElement;
    const current =
      headingRef.current ??
      (html.classList.contains("dark") ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    const apply = () => {
      html.classList.remove("light", "dark");
      html.classList.add(next);
      html.style.colorScheme = next;
      setTheme(next);
    };
    if (!("startViewTransition" in document)) {
      apply();
      return;
    }
    html.dataset.lwTheming = "1";
    headingRef.current = next;
    const transition = document.startViewTransition(apply);
    themingRef.current = transition;
    transition.finished.finally(() => {
      if (themingRef.current !== transition) return;
      themingRef.current = null;
      headingRef.current = null;
      delete html.dataset.lwTheming;
    });
  }, [setTheme]);

  return (
    <nav data-lw-nav="" aria-label="Main" className="lw-nav">
      <div ref={pillRef} className="lw-nav-pill">
        {/* Round 15: on the landing page the brand glides back up to the pool (it used to
            reload "/" without the workshop's URL flags, which brought the tuning panel up). */}
        <Link href="/" className="lw-brand" onClick={goTo("top", "#hero")}>
          <span className="lw-brand-drop" aria-hidden="true" />
          team random
        </Link>

        {/* Round 16: the actions: the theme switch, then "Let's talk", on every screen size.
            The Log in link comes here next round, with the login page, as a quiet text link
            between the two. */}
        <div className="lw-nav-actions">
          <button
            type="button"
            className="lw-theme"
            aria-label="Dark mode"
            aria-pressed={mounted ? resolvedTheme === "dark" : undefined}
            onClick={toggleTheme}
          >
            {/* The current mode: the moon on the vivid orange (dark), the sun on the
                porcelain (light). */}
            <span className="lw-theme-icon" aria-hidden="true">
              <Sun className="lw-theme-sun" size={18} strokeWidth={1.75} />
              <Moon className="lw-theme-moon" size={18} strokeWidth={1.75} />
            </span>
          </button>
          <a
            ref={ctaRef}
            href="#cta"
            className="lw-cta"
            onClick={goTo("contact", "#cta")}
          >
            <span className="lw-cta-fill" aria-hidden="true" />
            <span className="lw-cta-label">Let’s talk</span>
          </a>
        </div>

        <span className="lw-nav-progress" aria-hidden="true">
          <span className="lw-nav-progress-fill" />
          <span className="lw-nav-progress-head" />
        </span>
      </div>
    </nav>
  );
}
