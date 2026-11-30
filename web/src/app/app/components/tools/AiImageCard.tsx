"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@opal/utils";

export interface AiImageCardProps {
  /** Autonomous demo mode: reveal after this many seconds (9999 = controlled). */
  generateDuration?: number;
  /** Controlled mode: true as soon as the generated media arrives. */
  imageDone?: boolean;
  imageSrc?: string;
  imageAlt?: string;
  /** Live phase label, e.g. "Sending" | "Generating" | "Finalizing". */
  label?: string;
  doneLabel?: string;
  showFooter?: boolean;
  className?: string;
  /** Render a <video> player instead of an <img>. */
  video?: boolean;
}

/**
 * Generation card used in the chat feed: a shimmering pixel grid while the
 * job runs, then a blurred cross-reveal of the image (or clip) with a light
 * sweep and a brief white flash. The timer freezes when the media arrives;
 * it is not a countdown in real usage.
 */
export function AiImageCard({
  generateDuration = 9999,
  imageDone = false,
  imageSrc,
  imageAlt = "AI generated media",
  label = "Generating image",
  doneLabel = "Generated",
  showFooter = true,
  className,
  video = false,
}: AiImageCardProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [seconds, setSeconds] = React.useState(0);
  const [done, setDone] = React.useState(false);

  // Controlled completion: the arrival of the file ends the wait.
  React.useEffect(() => {
    if (imageDone) setDone(true);
  }, [imageDone]);

  // Elapsed seconds, frozen at completion (no auto-reveal in chat mode).
  React.useEffect(() => {
    if (done) return;
    const start = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      if (elapsed >= generateDuration) {
        setSeconds(generateDuration);
        setDone(true);
        window.clearInterval(id);
        return;
      }
      setSeconds(elapsed);
    }, 250);
    return () => window.clearInterval(id);
  }, [done, generateDuration]);

  // Shimmering pixel grid: each cell has its own phase and speed, so the
  // surface sparkles locally instead of pulsing as one block.
  React.useEffect(() => {
    if (done) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    const size = 4;
    const gap = 2;
    const step = size + gap;
    let offsets: number[][] = [];
    let speeds: number[][] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(width / step);
      const rows = Math.ceil(height / step);
      offsets = Array.from({ length: cols }, () =>
        Array.from({ length: rows }, () => Math.random() * Math.PI * 2)
      );
      speeds = Array.from({ length: cols }, () =>
        Array.from({ length: rows }, () => 0.35 + Math.random() * 0.95)
      );
    };
    window.addEventListener("resize", resize);
    resize();

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const time = Date.now() * 0.001;
      const isDark = document.documentElement.classList.contains("dark");
      const r = isDark ? 129 : 110;
      const g = isDark ? 129 : 110;
      const b = isDark ? 137 : 120;
      for (let i = 0; i < offsets.length; i++) {
        for (let j = 0; j < (offsets[i]?.length ?? 0); j++) {
          const wave = Math.sin(
            time * (speeds[i]?.[j] ?? 0.5) + (offsets[i]?.[j] ?? 0)
          );
          let opacity = 0.02;
          if (wave > 0.9) opacity = 0.1 + (wave - 0.9) * 3;
          else if (wave > 0.7) opacity = 0.05 + (wave - 0.7) * 0.5;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
          ctx.fillRect(i * step, j * step, size, size);
        }
      }
      animationFrameId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [done]);

  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-12 border border-border-01 bg-background-neutral-00",
        className
      )}
    >
      {/* 1. Grid — dissolves as the media emerges. */}
      <AnimatePresence>
        {!done && (
          <motion.div
            key="grid"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.08, filter: "blur(14px)" }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          >
            <canvas ref={canvasRef} className="h-full w-full" aria-hidden />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Media — blurred fade-in with a diagonal light sweep. */}
      <AnimatePresence>
        {done && (
          <motion.div
            key="image"
            className="absolute inset-0"
            initial={{ opacity: 0, filter: "blur(20px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(20px)" }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            {video ? (
              <video
                src={imageSrc}
                aria-label={imageAlt}
                className="h-full w-full object-cover"
                controls
                loop
                muted
                playsInline
                preload="metadata"
              />
            ) : (
              <img src={imageSrc} alt={imageAlt} className="h-full w-full object-cover" />
            )}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              initial={{ x: "-120%" }}
              animate={{ x: "120%" }}
              transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.3 }}
            >
              <div className="h-full w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Brief white flash. */}
      <AnimatePresence>
        {done && (
          <motion.div
            key="flash"
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.18, 0] }}
            transition={{ duration: 0.7, times: [0, 0.25, 1], ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* 4. Footer: phase + frozen timer. The gradient is a background, not a
          CSS mask, so the label keeps its normal subpixel antialiasing. */}
      {showFooter && (
        <div
          className="absolute inset-x-0 bottom-0 h-24"
          style={{
            background:
              "linear-gradient(to top, var(--background-neutral-00), transparent)",
          }}
        >
          <div className="absolute inset-x-5 bottom-3 flex items-center justify-between">
            <span className="text-sm font-medium text-text-05">
              {done ? doneLabel : label}
            </span>
            <span className="text-sm font-medium tabular-nums text-text-04">
              {seconds}s
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default AiImageCard;
