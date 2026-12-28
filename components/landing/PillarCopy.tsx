"use client";
// The story's copy: each beat's label, title and services as real text beside its liquid
// shape, and the contact beat's email link.
//
// The copy doesn't fade with the scrub (that read as instant and nervous). The engine
// (form.ts) sets each block's data-state: "in" while its shape holds, or the side it
// rests on ("above" once the story has passed it, otherwise none, i.e. below), and
// landing.css plays a timed entrance: the label, then the title letter by letter, then the
// services, each rising out of a mask. Exits leave the way the scroll goes. Nothing here
// re-renders while you scroll.
//
// Every beat stays in the DOM, readable and crawlable; a title's letters are aria-hidden
// behind a screen-reader copy of the whole word. Without the engine (no WebGL, or before
// it has loaded) the same markup is a plain stacked document (landing.css, the rules
// under html:not([data-lw-ready])).
//
// Hovering (or tapping) a service turns the pillar's liquid into that service's shape.
import { Fragment, type CSSProperties } from "react";

import { beatY, scrollToBeat } from "./glide";
import { BEATS, CONTACT_EMAIL, PILLARS } from "./story";

/** Inline custom properties (the stagger indices the CSS reads). */
const vars = (v: Record<string, number>) => v as CSSProperties;

/**
 * A title's words, each with the index of its first letter: every word gets its own mask
 * (so a long title can still wrap between words), while the letter stagger runs on
 * across them.
 */
function words(title: string) {
  let from = 0;
  return title.split(" ").map((word) => {
    const entry = { word, from };
    from += Array.from(word).length;
    return entry;
  });
}

// Services that react on hover: the hovered service's key on <html>, which form.ts reads
// every frame (it only acts while that service's pillar holds, and it clears the key when
// the story moves on). Decorative: the list reads the same without it.
const hovered = () => document.documentElement.dataset.lwHover;
const hover = (key: string) => {
  document.documentElement.dataset.lwHover = key;
};
const unhover = (key: string) => {
  if (hovered() === key) delete document.documentElement.dataset.lwHover;
};

/**
 * Keyboard focus reaching the email link while the story is elsewhere glides the page to
 * the contact beat, so the focused link is the one on screen. (The copy of a beat that is
 * not "in" is invisible, but it stays in the tab order and the accessibility tree.)
 */
const focusContact = (event: React.FocusEvent<HTMLElement>) => {
  const beat = event.currentTarget.closest<HTMLElement>("[data-lw-copy]");
  if (beat?.dataset.state === "in" || beatY("contact") === undefined) return;
  scrollToBeat("contact", "#contact");
};

export default function PillarCopy() {
  return (
    <div className="lw-copy" data-lw-copy-root="">
      {BEATS.map((beat) => (
        <section
          key={beat.key}
          // The contact beat is "Let's talk"'s anchor when the story isn't running.
          id={beat.key === "contact" ? "contact" : undefined}
          data-lw-copy={beat.key}
          aria-label={beat.title}
          className="lw-copy-beat"
        >
          <div className="lw-copy-title">
            {beat.label && (
              <span className="lw-copy-label lw-mask">
                <span className="lw-rise">
                  {beat.label}
                  <span aria-hidden="true"> / 0{PILLARS.length}</span>
                </span>
              </span>
            )}
            <h2>
              <span className="sr-only">{beat.title}</span>
              <span aria-hidden="true">
                {words(beat.title).map(({ word, from }, w) => (
                  <Fragment key={w}>
                    {w > 0 && " "}
                    <span className="lw-mask lw-copy-word">
                      {Array.from(word).map((ch, i) => (
                        <span
                          key={i}
                          className="lw-char"
                          style={vars({ "--c": from + i })}
                        >
                          {ch}
                        </span>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </span>
            </h2>
            {beat.key === "contact" && (
              // The contact beat's action. It rises after the title, like a pillar's
              // services, and shows the address itself so it can also be copied.
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="lw-copy-contact lw-mask"
                onFocus={focusContact}
              >
                <span className="lw-rise">{CONTACT_EMAIL}</span>
              </a>
            )}
          </div>
          {beat.services.length > 0 && (
            <ul className="lw-copy-services">
              {beat.services.map((service, i) => (
                <li
                  key={service.key}
                  className="lw-mask"
                  // Only a pointer that really moves starts a hover. When the page glides
                  // onto a pillar under a resting cursor, the list slides in beneath it,
                  // and that would swap the pillar's shape for a service nobody chose.
                  onPointerMove={(event) => {
                    if (event.pointerType === "touch") return;
                    if (event.movementX === 0 && event.movementY === 0) return;
                    if (hovered() !== service.key) hover(service.key);
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType !== "touch") unhover(service.key);
                  }}
                  onPointerUp={(event) => {
                    // A tap shows it (and a second tap hides it again).
                    if (event.pointerType !== "touch") return;
                    if (hovered() === service.key) unhover(service.key);
                    else hover(service.key);
                  }}
                >
                  <span className="lw-rise" style={vars({ "--i": i })}>
                    {service.label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
