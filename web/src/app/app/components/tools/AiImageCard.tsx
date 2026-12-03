"use client";

/**
 * In-chat generation card. Styles and animation mechanisms are ported
 * verbatim from the reference implementation; React owns the DOM nodes so a
 * re-render can no longer wipe the card or bring the shimmer text back.
 */
import { useEffect, useRef, useState, type RefObject } from "react";

const IMAGE_CSS = [
  ".nelth-imgc{position:relative;width:min(100%,384px);aspect-ratio:1/1;border-radius:1rem;",
  "overflow:hidden;background:#fff;border:1px solid #e5e5e5;",
  "transition:border-color .3s ease,width .55s cubic-bezier(.22,1,.36,1),",
  "aspect-ratio .55s cubic-bezier(.22,1,.36,1);isolation:isolate;cursor:default}",
  "html.dark .nelth-imgc{background:#171717;border-color:#262626}",
  ".nelth-imgc-grid{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;",
  "transition:opacity 1s cubic-bezier(.22,1,.36,1),transform 1s cubic-bezier(.22,1,.36,1),",
  "filter 1s cubic-bezier(.22,1,.36,1)}",
  ".nelth-imgc-grid canvas{width:100%;height:100%;display:block}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-grid{opacity:0;transform:scale(1.08);",
  "filter:blur(14px);pointer-events:none}",
  ".nelth-imgc-photo{position:absolute;inset:0;opacity:0;filter:blur(20px);",
  "transition:opacity .9s cubic-bezier(.22,1,.36,1),filter .9s cubic-bezier(.22,1,.36,1)}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-photo{opacity:1;filter:blur(0)}",
  ".nelth-imgc-photo img{width:100%;height:100%;object-fit:cover;display:block}",
  ".nelth-imgc-sweep{position:absolute;inset:0;overflow:hidden;pointer-events:none}",
  ".nelth-imgc-sweep-bar{position:absolute;top:0;bottom:0;left:0;width:33.333%;",
  "background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);",
  "transform:translateX(-115%) skewX(-12deg)}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-sweep-bar{",
  "animation:nelth-imgc-sweep 1.1s cubic-bezier(.65,0,.35,1) .3s 1 both}",
  "@keyframes nelth-imgc-sweep{from{transform:translateX(-115%) skewX(-12deg)}",
  "to{transform:translateX(345%) skewX(-12deg)}}",
  ".nelth-imgc-flash{position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-flash{",
  "animation:nelth-imgc-flash .7s ease-out .05s 1 both}",
  "@keyframes nelth-imgc-flash{0%{opacity:0}25%{opacity:.18}100%{opacity:0}}",
  ".nelth-imgc-footer{position:absolute;left:0;right:0;bottom:0;height:96px;",
  "background:rgba(255,255,255,.4);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);",
  "-webkit-mask-image:linear-gradient(to top,black 0%,transparent 100%);",
  "mask-image:linear-gradient(to top,black 0%,transparent 100%);pointer-events:none}",
  "html.dark .nelth-imgc-footer{background:rgba(0,0,0,.5)}",
  ".nelth-imgc-row{position:absolute;bottom:12px;left:20px;right:20px;display:flex;",
  "align-items:center;justify-content:space-between;gap:8px}",
  ".nelth-imgc-label,.nelth-imgc-seconds{font-size:.875rem;font-weight:500;color:#171717;",
  "font-variant-numeric:tabular-nums;line-height:1.25}",
  "html.dark .nelth-imgc-label,html.dark .nelth-imgc-seconds{color:#fff;",
  "text-shadow:0 1px 2px rgba(0,0,0,.25)}",
  ".nelth-imgc-seconds{opacity:.9}",
].join("");

// The video card is the exact twin of the image card.
const VIDEO_CSS = IMAGE_CSS.replace(/\.nelth-imgc\b/g, ".nelth-vidc")
  .replace(/nelth-imgc-/g, "nelth-vidc-")
  .replace(
    ".nelth-vidc-photo img{width:100%;height:100%;object-fit:cover;display:block}",
    ".nelth-vidc-photo video{width:100%;height:100%;object-fit:cover;display:block}",
  )
  .concat(
    ".nelth-vidc.nelth-vidc-done .nelth-vidc-footer{",
    "animation:nelth-vidc-footer 1.6s ease-out .9s 1 both}",
    "@keyframes nelth-vidc-footer{to{opacity:0}}",
  );

const REDUCED_CSS = [
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-grid,.nelth-vidc.nelth-vidc-instant .nelth-vidc-grid{transition:none}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-photo,.nelth-vidc.nelth-vidc-instant .nelth-vidc-photo{transition:none}",
  ".nelth-imgc.nelth-imgc-instant,.nelth-vidc.nelth-vidc-instant{transition:border-color .3s ease !important}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-sweep-bar,.nelth-vidc.nelth-vidc-instant .nelth-vidc-sweep-bar{animation:none;opacity:0}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-flash,.nelth-vidc.nelth-vidc-instant .nelth-vidc-flash{animation:none;opacity:0}",
  "@media (prefers-reduced-motion:reduce){.nelth-imgc-sweep-bar,.nelth-vidc-sweep-bar{animation:none !important;opacity:0}",
  ".nelth-imgc-flash,.nelth-vidc-flash{animation:none !important}",
  ".nelth-imgc,.nelth-vidc{transition:border-color .3s ease !important}}",
].join("");

export interface AiImageCardProps {
  /** True as soon as the real media arrives — ends the wait and freezes the timer. */
  imageDone: boolean;
  imageSrc?: string;
  /** Optional fallback URL (e.g. /api/chat/file/<id>) if the primary CDN URL fails. */
  fallbackSrc?: string;
  imageAlt?: string;
  label: string;
  doneLabel: string;
  /** Ratio chosen by the model, e.g. "9:16" — shapes the placeholder. */
  ratio?: string | null;
  video?: boolean;
  className?: string;
}

function ensureStyles(): void {
  if (typeof document === "undefined") return;
  for (const [id, css] of [
    ["nelth-imgc-style", IMAGE_CSS],
    ["nelth-vidc-style", VIDEO_CSS],
    ["nelth-reduced-style", REDUCED_CSS],
  ] as const) {
    if (document.getElementById(id)) continue;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
  }
}

/** Shimmering pixel grid: 4px squares, 2px gap, one sine phase/speed per cell. */
function startGrid(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => undefined;
  let raf = 0;
  let width = 0;
  let height = 0;
  const size = 4;
  const gap = 2;
  const step = size + gap;
  let cols = 0;
  let rows = 0;
  let offsets: number[][] = [];
  let speeds: number[][] = [];

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    width = parent.clientWidth;
    height = parent.clientHeight;
    canvas.width = width;
    canvas.height = height;
    cols = Math.ceil(width / step);
    rows = Math.ceil(height / step);
    offsets = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => Math.random() * Math.PI * 2),
    );
    speeds = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => 0.35 + Math.random() * 0.95),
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
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const wave = Math.sin(time * (speeds[i]?.[j] ?? 0.5) + (offsets[i]?.[j] ?? 0));
        let opacity = 0.02;
        if (wave > 0.9) opacity = 0.1 + (wave - 0.9) * 3;
        else if (wave > 0.7) opacity = 0.05 + (wave - 0.7) * 0.5;
        ctx.fillStyle = `rgba(${r},${g},${b},${opacity})`;
        ctx.fillRect(i * step, j * step, size, size);
      }
    }
    raf = requestAnimationFrame(draw);
  };
  draw();

  return () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(raf);
  };
}

export default function AiImageCard({
  imageDone,
  imageSrc,
  fallbackSrc,
  imageAlt = "AI generated image",
  label,
  doneLabel,
  ratio = null,
  video = false,
  className,
}: AiImageCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement>(null);
  const [seconds, setSeconds] = useState(0);
  const [activeSrc, setActiveSrc] = useState<string | undefined>(imageSrc);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [instant, setInstant] = useState(false);

  ensureStyles();

  // Sync stable media source when imageSrc changes (never mutate with Date.now(),
  // otherwise every streaming token restarts the download and leaves the card blank).
  useEffect(() => {
    setActiveSrc(imageSrc);
    setMediaLoaded(false);
    setNatural(null);
  }, [imageSrc]);

  // Keep the shimmering grid visible until BOTH the server finished AND the
  // browser finished downloading/decoding the media, preventing a white flash.
  const done = imageDone && mediaLoaded;

  // Timer freezes as soon as generation completes on the server.
  useEffect(() => {
    if (imageDone) return;
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [imageDone]);

  // Pixel grid stays active until the media itself is decoded and ready to reveal.
  useEffect(() => {
    if (done || !canvasRef.current) return;
    return startGrid(canvasRef.current);
  }, [done]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setInstant(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Measure natural dimensions & catch already-cached loads.
  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !activeSrc) return;
    const measure = () => {
      const width = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
      const height = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
      if (width > 0 && height > 0) {
        setNatural({ width, height });
        setMediaLoaded(true);
      }
    };
    media.addEventListener("load", measure);
    media.addEventListener("loadeddata", measure);
    media.addEventListener("loadedmetadata", measure);
    if (
      (media instanceof HTMLImageElement && media.complete && media.naturalWidth > 0) ||
      (media instanceof HTMLVideoElement && media.readyState >= 2)
    ) {
      measure();
    }
    return () => {
      media.removeEventListener("load", measure);
      media.removeEventListener("loadeddata", measure);
      media.removeEventListener("loadedmetadata", measure);
    };
  }, [activeSrc]);

  // Autoplay the clip once revealed (controls stay available).
  useEffect(() => {
    if (!done || !video) return;
    const media = mediaRef.current as HTMLVideoElement | null;
    void media?.play().catch(() => undefined);
  }, [done, video]);

  let width: string | undefined;
  let aspectRatio: string | undefined;
  if (natural) {
    const maxWidth = video ? 420 : 384;
    const maxHeight = 512;
    const scale = Math.min(maxWidth / natural.width, maxHeight / natural.height, 1);
    width = `min(100%, ${Math.round(natural.width * scale)}px)`;
    aspectRatio = `${natural.width} / ${natural.height}`;
  } else if (ratio === "9:16") {
    width = "min(100%, 288px)";
    aspectRatio = "288 / 512";
  } else if (ratio === "1:1") {
    width = "min(100%, 420px)";
    aspectRatio = "420 / 420";
  }

  const prefix = video ? "nelth-vidc" : "nelth-imgc";
  const classes = [
    prefix,
    done ? `${prefix}-done` : "",
    instant ? `${prefix}-instant` : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} style={{ width, aspectRatio }} role="img" aria-label={label}>
      <div className={`${prefix}-grid`}>
        <canvas ref={canvasRef} aria-hidden />
      </div>
      <div className={`${prefix}-photo`}>
        {activeSrc ? (
          video ? (
            <video
              key={activeSrc}
              ref={mediaRef as RefObject<HTMLVideoElement>}
              src={activeSrc}
              aria-label={imageAlt}
              controls
              loop
              muted
              playsInline
              preload="metadata"
              onLoadedData={() => setMediaLoaded(true)}
              onError={() => {
                if (fallbackSrc && fallbackSrc !== activeSrc) {
                  setActiveSrc(fallbackSrc);
                } else {
                  setMediaLoaded(true);
                }
              }}
            />
          ) : (
            <img
              key={activeSrc}
              ref={mediaRef as RefObject<HTMLImageElement>}
              src={activeSrc}
              alt={imageAlt}
              data-image-url={activeSrc}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNatural({ width: img.naturalWidth, height: img.naturalHeight });
                }
                setMediaLoaded(true);
              }}
              onError={() => {
                if (fallbackSrc && fallbackSrc !== activeSrc) {
                  setActiveSrc(fallbackSrc);
                } else {
                  setMediaLoaded(true);
                }
              }}
            />
          )
        ) : null}
        <div className={`${prefix}-sweep`} aria-hidden>
          <div className={`${prefix}-sweep-bar`} />
        </div>
      </div>
      <div className={`${prefix}-flash`} aria-hidden />
      <div className={`${prefix}-footer`} aria-hidden>
        <div className={`${prefix}-row`}>
          <span className={`${prefix}-label`}>{done ? doneLabel : label}</span>
          <span className={`${prefix}-seconds`}>{seconds}s</span>
        </div>
      </div>
    </div>
  );
}
