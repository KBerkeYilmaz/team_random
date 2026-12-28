import type { Metadata } from "next";

import Landing from "@/components/landing/Landing";
import { HERO } from "@/components/landing/story";

// The homepage's own metadata, from the landing's copy module, so a new headline carries
// through to the page title, the description and the link previews in one edit.
const description = `${HERO.headline} ${HERO.subline}`;

export const metadata: Metadata = {
  title: "Team Random",
  description,
  openGraph: {
    type: "website",
    siteName: "Team Random",
    title: "Team Random",
    description,
  },
  twitter: {
    card: "summary",
    title: "Team Random",
    description,
  },
};

// The liquid landing (components/landing/). It renders on every locale, in English for
// now: the copy is translated in the i18n phase.
export default function Home() {
  return <Landing />;
}
