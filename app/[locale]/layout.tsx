import { use } from "react";
import "../globals.css";
import { NextIntlClientProvider, useMessages } from "next-intl";

import Footer from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { Toaster } from "@/components/ui/toaster";
import { EdgeStoreProvider } from "@/lib/edgestore";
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
        <EdgeStoreProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <NextIntlClientProvider messages={messages}>
              <div className="grid h-screen">
                <Navbar />
                <div className="flex h-full w-full">{children}</div>
                <Footer />
              </div>
            </NextIntlClientProvider>
          </ThemeProvider>
        </EdgeStoreProvider>
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
