/**
 * Nelth-IA Images — shared UI utilities (standalone bundle).
 */

import * as React from "react";
import { authImageUrl, peekImage } from "@/images-app/api";
import type { ImagineItem, ImaginePhase } from "@/lib/images/types";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Small spinner. */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className ?? "size-4")} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Image with instant cache + async blob resolution. */
export function AuthImg({
  path, alt, className, fallbackClassName,
}: {
  path: string | null | undefined;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const cached = path ? peekImage(path) : null;
  const [url, setUrl] = React.useState<string | null>(cached);

  React.useEffect(() => {
    let alive = true;
    setUrl(path ? peekImage(path) : null);
    if (!path) return () => { alive = false; };
    void authImageUrl(path).then((resolved) => {
      if (alive) setUrl(resolved);
    });
    return () => { alive = false; };
  }, [path]);

  if (!url) {
    return <div className={cx("images-skeleton", fallbackClassName ?? className)} aria-label={alt} role="img" />;
  }
  return <img src={url} alt={alt ?? ""} className={className} draggable={false} />;
}

/** Video with the same resolution path as AuthImg. */
export function AuthVideo({
  path, alt, className, fallbackClassName, controls = true, autoPlay = false,
}: {
  path: string | null | undefined;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
  controls?: boolean;
  autoPlay?: boolean;
}) {
  const cached = path ? peekImage(path) : null;
  const [url, setUrl] = React.useState<string | null>(cached);

  React.useEffect(() => {
    let alive = true;
    setUrl(path ? peekImage(path) : null);
    if (!path) return () => { alive = false; };
    void authImageUrl(path).then((resolved) => {
      if (alive) setUrl(resolved);
    });
    return () => { alive = false; };
  }, [path]);

  if (!url) {
    return <div className={cx("images-skeleton", fallbackClassName ?? className)} aria-label={alt} role="img" />;
  }
  return (
    <video src={url} aria-label={alt} className={className} controls={controls} autoPlay={autoPlay} loop muted playsInline preload="metadata" />
  );
}

/** Phase labels. */
export function phaseLabel(phase: ImaginePhase | null): string {
  switch (phase) {
    case "sending": return "Sending…";
    case "generating": return "Generating…";
    case "image": return "Finalizing…";
    default: return "Queued…";
  }
}

export function sourceLabel(item: ImagineItem): string {
  if (isVideoItem(item)) return "Video";
  if (isGifItem(item)) return "GIF";
  switch (item.source) {
    case "generate": return "Generated";
    case "edit": return "Edited";
    case "variation": return "Variation";
    case "upload": return "Imported";
    default: return "Image";
  }
}

export function isVideoItem(item: ImagineItem | null | undefined): boolean {
  return Boolean(item && item.meta && (item.meta as Record<string, unknown>).kind === "video");
}

export function isGifItem(item: ImagineItem | null | undefined): boolean {
  return Boolean(item && item.meta && (item.meta as Record<string, unknown>).kind === "gif");
}

export function downloadExt(item: ImagineItem): string {
  if (isVideoItem(item)) return ".mp4";
  if (isGifItem(item)) return ".gif";
  return ".png";
}

export function formatTime(ts: number): string {
  if (!ts) return "";
  try {
    return new Date(ts * 1000).toLocaleDateString("fr-FR", {
      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/** Required for bun build with possible classic JSX. */
export const React_ref = React;
