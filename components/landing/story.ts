// Everything the landing says, in one place: the hero, the four pillars of the scroll
// story with their services, the contact beat and its email address. Change copy here,
// not in the components.
//
// The site covers many services (SaaS, product design, web, mobile, infrastructure,
// DevOps, SEO, advisory). Rather than one logo per service, the story groups them into
// four pillars, one liquid shape each, with the services as real text beside the shape,
// then contact.
//
// Shared by the engine (shapes.ts maps each beat and service key to its liquid shape) and
// the page (the copy, the nav, page.tsx's metadata), so beat and service keys must match
// SHAPES and SERVICE_SHAPES in engine/shapes.ts.
//
// The copy is English on every locale for now, /tr included: the i18n phase moves it
// into messages/.

/**
 * The hero: the page's only <h1>, over the pool at the top. It is server-rendered and
 * visible from the first paint (it is the page's largest text); it scrolls away with the
 * pool and fades out as the story reaches its first beat.
 *
 * The headline is the owner's choice, picked on the #199 preview over two alternates.
 * Changing it is still a one-line edit here (page.tsx's metadata follows it).
 */
export const HERO = {
  headline: "Nothing random about the software we ship.",
  /** One factual line naming what the team builds. */
  subline: "We design, build and run web, mobile and SaaS products.",
} as const;

/**
 * Where "Let's talk" goes: the contact beat's mailto link. The owner chose this address
 * for now, knowing it is public on the site. This constant is the only place it may
 * appear (not in docs, tests or commit messages), so changing it is one edit.
 */
export const CONTACT_EMAIL = "kberkeyilmaz@gmail.com";

/**
 * One service under a pillar. Hovering it (or tapping it on a phone) flows the pillar's
 * liquid into its own shape (engine/shapes.ts SERVICE_SHAPES, same key).
 */
export interface Service {
  key: string;
  label: string;
}

export interface Beat {
  key: string;
  /** Small label above the title ("01"); empty for contact. */
  label: string;
  title: string;
  services: readonly Service[];
}

export const PILLARS: readonly Beat[] = [
  {
    key: "design",
    label: "01",
    title: "Design",
    services: [
      { key: "product-design", label: "Product design" },
      { key: "saas-strategy", label: "SaaS strategy" },
    ],
  },
  {
    key: "build",
    label: "02",
    title: "Build",
    services: [
      { key: "web", label: "Web" },
      { key: "mobile", label: "Mobile" },
      { key: "saas-platforms", label: "SaaS platforms" },
    ],
  },
  {
    key: "scale",
    label: "03",
    title: "Scale",
    services: [
      { key: "infrastructure", label: "Infrastructure" },
      { key: "devops", label: "DevOps" },
      { key: "seo", label: "SEO" },
    ],
  },
  {
    key: "advise",
    label: "04",
    title: "Advise",
    services: [{ key: "technical-advisory", label: "Technical advisory" }],
  },
];

export const CONTACT: Beat = {
  key: "contact",
  label: "",
  title: "Let’s talk",
  services: [],
};

/** The story's beats, in scroll order. */
export const BEATS: readonly Beat[] = [...PILLARS, CONTACT];
