"use client";
// Owns the engine's lifecycle. The three.js engine is imported lazily, after hydration
// (the dynamic import() below runs only in the browser), so three.js is not among the
// page's first-load scripts and the first paint (the hero headline) never waits for it.
// The host renders empty on the server.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { inter } from "@/app/fonts";

import type { Engine } from "./engine/engine";
import LiquidFallback from "./LiquidFallback";

/**
 * Whether this browser can create a WebGL2 context at all, probed once on a throwaway
 * canvas (and released straight away). Without it the engine would download three.js
 * only for its renderer to fail, logging errors on the way, so the page goes straight to
 * the fallback instead.
 */
let webgl2: boolean | null = null;
function hasWebGL2(): boolean {
  if (webgl2 === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      webgl2 = gl !== null;
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}
// The probe never changes, so there is nothing to subscribe to. On the server (and while
// hydrating) the answer is "yes", so the markup matches; the fallback appears right after.
const noopSubscribe = () => () => {};

export default function LiquidCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const noWebGL2 = useSyncExternalStore(
    noopSubscribe,
    () => !hasWebGL2(),
    () => false,
  );
  // Set once the engine fails after all: the chunk failed to load, the renderer could not
  // start, or the context was lost. Then the fallback shows for the life of the page.
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // The probe itself, not `noWebGL2`: this effect first runs right after hydration,
    // while the hook still reports the server's answer, and the import would start.
    if (!hasWebGL2()) return;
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
            // The WebGL context was lost (the GPU reset, the browser reclaimed it). The
            // fallback replaces the liquid, and the engine is disposed on the next task
            // (not inside the browser's context-loss event): that clears the story's
            // attributes and length on <html>, so the page drops back to the plain
            // document layout and every beat, the email link included, is readable and
            // reachable again rather than frozen on whichever beat was showing.
            onFallback: () => {
              if (dead) return;
              setFailed(true);
              setTimeout(() => engine?.dispose(), 0);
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
      {(noWebGL2 || failed) && <LiquidFallback />}
    </div>
  );
}
