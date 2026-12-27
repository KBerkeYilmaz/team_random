"use client";
import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { createNoise3D } from "simplex-noise";

import { cn } from "@/lib/utils";

// The user agent never changes, so there is nothing to subscribe to.
const noopSubscribe = () => () => {};

export const WavyBackground = ({
  children,
  className,
  containerClassName,
  colors,
  waveWidth,
  backgroundFill,
  blur = 10,
  speed = "fast",
  waveOpacity = 0.5,
  ...props
}: {
  children?: React.ReactNode;
  className?: string;
  containerClassName?: string;
  colors?: string[];
  waveWidth?: number;
  backgroundFill?: string;
  blur?: number;
  speed?: "slow" | "fast";
  waveOpacity?: number;
  [key: string]: any;
}) => {
  const noise = createNoise3D();
  let w: number, h: number, nt: number, i: number, x: number;
  let ctx: CanvasRenderingContext2D;
  let canvas: HTMLCanvasElement | null;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const getSpeed = () => {
    switch (speed) {
      case "slow":
        return 0.001;
      case "fast":
        return 0.002;
      default:
        return 0.001;
    }
  };

  const init = () => {
    canvas = canvasRef.current;
    ctx = canvas!.getContext("2d")!;
    w = ctx.canvas.width = window.innerWidth;
    h = ctx.canvas.height = window.innerHeight;
    ctx.filter = `blur(${blur}px)`;
    nt = 0;
    window.onresize = function () {
      w = ctx.canvas.width = window.innerWidth;
      h = ctx.canvas.height = window.innerHeight;
      ctx.filter = `blur(${blur}px)`;
    };
    render();
  };

  const waveColors = colors ?? [
    "#ff8008",
    "#ffc837",
    "#c084fc",
    "#007F73",
    "#4CCD99",
  ];
  const drawWave = (n: number) => {
    nt += getSpeed();
    for (i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.lineWidth = waveWidth || 50;
      ctx.strokeStyle = waveColors[i % waveColors.length];
      for (x = 0; x < w; x += 5) {
        const y = noise(x / 800, 0.3 * i, nt) * 100;
        ctx.lineTo(x, y + h * 0.5); // adjust for height, currently at 50% of the container
      }
      ctx.stroke();
      ctx.closePath();
    }
  };

  let animationId: number;
  const render = () => {
    // PROTOTYPE (liquid workshop, never merge): idle the 2D wave loop while the WebGL
    // workshop owns the background, so its full-screen blur doesn't skew FPS readings.
    if (document.documentElement.hasAttribute("data-liquid-workshop")) {
      animationId = requestAnimationFrame(render);
      return;
    }
    ctx.fillStyle = backgroundFill || "black";
    ctx.globalAlpha = waveOpacity || 0.5;
    ctx.fillRect(0, 0, w, h);
    drawWave(5);
    animationId = requestAnimationFrame(render);
  };

  useEffect(() => {
    init();
    window.onresize = function () {
      w = ctx.canvas.width = window.innerWidth;
      h = ctx.canvas.height = window.innerHeight;
      ctx.filter = `blur(${blur}px)`;
    };

    return () => {
      cancelAnimationFrame(animationId);
      window.onresize = null; // Correctly nullify the onresize event listener
    };
  }, [backgroundFill]);

  // I'm sorry but i have got to support it on safari.
  // Phase 5 (#194): read via useSyncExternalStore instead of a setState in an
  // effect (react-hooks/set-state-in-effect). The user agent never changes, so
  // the subscription is a no-op; `false` on the server and during hydration,
  // then the real value, exactly as the old effect did.
  const isSafari = useSyncExternalStore(
    noopSubscribe,
    () =>
      navigator.userAgent.includes("Safari") &&
      !navigator.userAgent.includes("Chrome"),
    () => false,
  );

  return (
    <div
      className={cn(
        "flex h-screen flex-col items-center justify-center",
        containerClassName,
      )}
    >
      <canvas
        className="absolute inset-0 z-0 w-full"
        ref={canvasRef}
        id="canvas"
        style={{
          ...(isSafari ? { filter: `blur(${blur}px)` } : {}),
        }}
      ></canvas>
      <div className={cn("relative z-10", className)} {...props}>
        {children}
      </div>
    </div>
  );
};
