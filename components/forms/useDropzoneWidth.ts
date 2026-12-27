"use client";

// Responsive width for the image dropzones in the edit forms.
//
// Phase 5 (#194): replaces a per-form `useState` + `useEffect` that set the width
// synchronously on mount and again on every `resize`. React 19's
// `react-hooks/set-state-in-effect` lint rule (eslint-plugin-react-hooks 7)
// flags that pattern. The width is derived from an external source (the
// window), which is what `useSyncExternalStore` is for. Behaviour is unchanged:
// `serverWidth` (the old `useState` initial value) is used for SSR and
// hydration, then the client width takes over and follows `resize`.
import { useCallback, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

export function useDropzoneWidth({
  minWidth,
  maxWidth,
  ratio,
  serverWidth,
}: {
  minWidth: number;
  maxWidth: number;
  /** Fraction of the viewport width used below the 500px breakpoint. */
  ratio: number;
  /** Width rendered on the server and during hydration. */
  serverWidth: number;
}) {
  const getSnapshot = useCallback(() => {
    const viewportWidth = window.innerWidth;
    if (viewportWidth < 500) {
      const responsiveWidth = Math.max(minWidth, viewportWidth * ratio);
      return Math.min(responsiveWidth, maxWidth);
    }
    return maxWidth;
  }, [minWidth, maxWidth, ratio]);

  return useSyncExternalStore(subscribe, getSnapshot, () => serverWidth);
}
