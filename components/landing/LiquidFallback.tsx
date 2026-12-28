// What shows instead of the liquid when WebGL2 is unavailable or its context is lost: the
// theme's base colour with a static glow rising from the bottom (where the pool would be)
// and a fine SVG grain. The copy then reads as a plain document (landing.css).
export default function LiquidFallback() {
  return (
    <div className="lw-fallback absolute inset-0">
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.07]"
        aria-hidden="true"
      >
        <filter id="lw-fallback-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#lw-fallback-grain)" />
      </svg>
    </div>
  );
}
