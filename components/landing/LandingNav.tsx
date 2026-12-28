"use client";
// The landing's navigation: a frosted glass pill floating over the liquid, only as wide as
// what it holds (the brand, then the actions: the light / dark switch and "Let's talk").
// Phones get the same pill at full width.
// - A thin line of liquid fills along its bottom edge as you go down the page.
// - At the contact beat "Let's talk" fills up with liquid, and empties again when the
//   story leaves that beat.
// - The brand glides back up to the pool; "Let's talk" glides to the contact beat.
//
// The story (which beat is on, where each beat holds) comes from the engine (form.ts):
// html[data-lw-beat] and globalThis.__lwBeats. Continuous values never touch React state;
// one requestAnimationFrame loop writes styles directly. Links glide through the engine's
// Lenis (glide.ts).
//
// The actions group is where a Log in link will go, left of "Let's talk", once the site
// has a login page again.
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { damp, springConstants } from "./engine/scroll";
import { scrollToBeat } from "./glide";

// Nothing to subscribe to: "mounted" only changes once, at hydration.
const noopSubscribe = () => () => {};

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function LandingNav() {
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

  // One button between the vivid orange (the site's dark theme) and the porcelain (its
  // light theme); the engine follows next-themes' class on <html> and eases the liquid
  // across.
  //
  // Why it doesn't just call setTheme: next-themes 0.3 applies the class only once React
  // has re-rendered, and the root layout's disableTransitionOnChange switches every CSS
  // transition off while it does. The liquid would ease while the nav's glass and the
  // copy snapped. So the class flips right here, inside a view transition, and the whole
  // page crossfades (landing.css: html[data-lw-theming]); the icon turns over as its own
  // named part. setTheme still runs, to persist the choice and keep next-themes in step
  // (it re-applies the same class). Without the View Transitions API it simply switches,
  // and the liquid still eases.
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known on the client: until hydration the button claims no state (the
  // icon itself is picked by CSS from html.dark, so it is right from the first paint).
  // useSyncExternalStore gives false on the server and true after hydration without a
  // setState in an effect (React 19's react-hooks/set-state-in-effect lint bars that).
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  // The latest switch's transition, and the theme it is heading to. While a view
  // transition runs, the browser swallows mouse clicks (its overlay covers the page for
  // those 420ms), but key presses still reach the focused button. So a quick second Enter
  // starts a new transition before the first has flipped the class: it reads the theme
  // from here (otherwise both presses would pick the same theme). And the first
  // transition finishing must not take the crossfade's styling away from the second.
  // Two quick presses come back to the start, three flip it.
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
        {/* The brand glides back up to the pool, rather than reloading "/". */}
        <Link href="/" className="lw-brand" onClick={goTo("top", "#hero")}>
          <span className="lw-brand-drop" aria-hidden="true" />
          team random
        </Link>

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
          {/* Its anchor is the contact beat's section (PillarCopy), which is where the
              page scrolls when the story isn't running (no WebGL, or still loading). */}
          <a
            ref={ctaRef}
            href="#contact"
            className="lw-cta"
            onClick={goTo("contact", "#contact")}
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
