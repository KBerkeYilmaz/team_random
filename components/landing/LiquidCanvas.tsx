"use client";
// Owns the engine's lifecycle. The three.js engine is imported lazily, after hydration
// (the dynamic import() below runs only in the browser), so three.js is not among the
// page's first-load scripts and the first paint (the hero headline) never waits for it.
// The host renders empty on the server.
import { useEffect, useRef, useState } from "react";

import { inter } from "@/app/fonts";

import type { Engine } from "./engine/engine";
import LiquidFallback from "./LiquidFallback";

export default function LiquidCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  // Set once the engine can't run: no WebGL2, the chunk failed to load, or the context was
  // lost. Then the static fallback shows and stays for the life of the page.
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // `dead` guards the async import: under dev Strict Mode this effect mounts, unmounts
    // and mounts again, and a slow import must not create an engine after unmount.
    let dead = false;
    let engine: Engine | null = null;
    import("./engine/engine")
      .then(({ createEngine }) => {
        const host = hostRef.current;
        if (dead || !host) return;
        try {
          engine = createEngine({
            host,
            fonts: { sans: inter.style.fontFamily },
            onFallback: () => {
              if (!dead) setFailed(true);
            },
          });
        } catch (err) {
          console.warn(
            "[landing] WebGL2 unavailable, showing the static fallback.",
            err,
          );
          setFailed(true);
        }
      })
      .catch((err: unknown) => {
        console.warn("[landing] liquid engine failed to load.", err);
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      engine?.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="lw-stage pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full overflow-hidden"
    >
      {failed && <LiquidFallback />}
    </div>
  );
}
