import { use } from "react";
import "../globals.css";
import { NextIntlClientProvider, useMessages } from "next-intl";

import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/providers/theme-provider";

import { inter } from "../fonts";

import { Analytics } from "@vercel/analytics/next";

export const metadata = {
  title: "Team Random",
  description: "Coding your digital future",
};

export default function LocaleLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const params = use(props.params);

  const { locale } = params;

  const { children } = props;

  const messages = useMessages();
  return (
    <html suppressHydrationWarning lang={locale} className={inter.className}>
      <body>
        {/* AUDIT #87 (Phase 1): the next-auth <SessionProvider> wrapper was removed —
            Better Auth's useSession reads from its own store and needs no provider. */}
        {/* AUDIT #165: <EdgeStoreProvider> used to wrap everything here, i.e. every
            page of the PUBLIC site. The provider runs EdgeStore's client init
            (POST /api/edgestore/init) as soon as it mounts, so every visitor's
            browser hit our EdgeStore handler on every page load, even though no
            public page uploads anything. For anonymous visitors that request
            answered 500 (issue #165) and filled the logs. The only useEdgeStore()
            consumers are the dashboard forms in components/forms/, so the provider
            now lives in app/[locale]/(dashboard)/layout.tsx, after the admin gate.
            Public pages make no /api/edgestore/* request at all. Do not move it
            back here; mount it next to any new upload UI instead. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {/* #199: no site chrome here any more. The old Navbar and Footer (and the
              grid wrapper around them) only ever showed on the homepage, which is now
              the liquid landing with its own nav (components/landing/). The wrapper
              moved, unchanged, into app/[locale]/(dashboard)/layout.tsx, so the
              dashboard looks exactly as before. */}
          <NextIntlClientProvider messages={messages}>
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
