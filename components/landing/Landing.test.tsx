// @vitest-environment jsdom
//
// components/landing/Landing.test.tsx
// The suite's React Testing Library smoke test (it replaces ContactForm's, which went
// with the old homepage in #199). It renders the landing's server-rendered markup in
// jsdom and pins the page's structural promises: one visible <h1>, a labelled section
// per beat, a mailto link on the contact beat, and a "Let's talk" anchor that resolves
// on the page (it is where the page scrolls when the WebGL story isn't running).
//
// LiquidCanvas is stubbed: it lazy-loads three.js and needs WebGL, neither of which
// jsdom has, and it renders nothing of its own on the server anyway. The email address
// itself is deliberately never asserted (story.ts is the only place it may appear); the
// test checks the link's scheme instead.

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Landing from "@/components/landing/Landing";
import { BEATS, HERO } from "@/components/landing/story";

vi.mock("@/components/landing/LiquidCanvas", () => ({ default: () => null }));

// next-themes' useTheme and the nav's matchMedia reads need a browser-ish window.
Object.defineProperty(window, "matchMedia", {
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
});

afterEach(cleanup);

describe("Landing", () => {
  it("has exactly one h1: the hero headline", () => {
    render(<Landing />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(HERO.headline);
  });

  it("renders a labelled section for every beat of the story", () => {
    render(<Landing />);

    for (const beat of BEATS) {
      expect(
        screen.getByRole("region", { name: beat.title }),
      ).toBeInTheDocument();
    }
  });

  it("puts a mailto link on the contact beat, and nowhere else", () => {
    const { container } = render(<Landing />);

    const mailto = container.querySelectorAll('a[href^="mailto:"]');
    expect(mailto).toHaveLength(1);
    const contact = screen.getByRole("region", { name: "Let’s talk" });
    expect(contact).toContainElement(mailto[0] as HTMLElement);
  });

  it("points the nav's Let's talk at the contact beat", () => {
    const { container } = render(<Landing />);

    const nav = screen.getByRole("navigation", { name: "Main" });
    const cta = within(nav).getByRole("link", { name: "Let’s talk" });
    const target = cta.getAttribute("href");
    expect(target).toBe("#contact");
    expect(container.querySelector(target!)).toHaveAttribute(
      "data-lw-copy",
      "contact",
    );
  });
});
