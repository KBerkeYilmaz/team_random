// The homepage: the liquid landing. A server component; only its interactive leaves are
// client components (the nav, the copy's hover handlers, the engine's host).
//
// The layers, back to front:
// - LiquidCanvas: the fixed WebGL stage behind everything (engine/engine.ts), loaded
//   after hydration; the static fallback when WebGL2 can't run.
// - The hero (#hero, one screen tall): the page's <h1>, over the pool. The engine keys
//   the pool and the start of the story to this section's box, so it stays in the flow,
//   and the headline scrolls away with the pool.
// - PillarCopy: the story's copy, fixed over the liquid while the story runs.
// - LandingNav: the glass pill, fixed at the top.
// The page is as long as the story (form.ts sets --lw-track on the root; landing.css
// gives <main> that height), and the engine scrubs the story with the scroll.
//
// Until the engine has drawn its first frame (html[data-lw-ready]), and for good when
// WebGL2 is unavailable, the same markup is a plain document: the hero, then each beat
// stacked below it, then the contact link. See components/landing/CLAUDE.md.
//
// lang="en": the copy is English on every locale until the i18n phase translates it.
// Lenis' own stylesheet, then the landing's.
import "lenis/dist/lenis.css";
import "./landing.css";
import LandingNav from "./LandingNav";
import LiquidCanvas from "./LiquidCanvas";
import PillarCopy from "./PillarCopy";
import { HERO } from "./story";

export default function Landing() {
  return (
    <div className="lw-root" lang="en">
      <LandingNav />
      <main className="lw-main">
        <section id="hero" className="lw-hero">
          <div className="lw-hero-copy">
            <h1 className="lw-hero-title">{HERO.headline}</h1>
            <p className="lw-hero-sub">{HERO.subline}</p>
          </div>
        </section>
        <PillarCopy />
        <LiquidCanvas />
      </main>
    </div>
  );
}
