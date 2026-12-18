/**
 * Nelth-IA Images — result of a generation turn (workspace).
 * Actions per completed result (ChatGPT parity): Edit, Variations,
 * Download, Save (favorite), Use as reference, Generate another.
 * Failures: clear error card + Retry button.
 */

import * as React from "react";
import { Download, Heart, ImageOff, Pencil, RefreshCw, Repeat, Upload } from "lucide-react";
import { cx, isVideoItem, Spinner } from "@/images-app/ui";
import { aspectRatioToCss } from "@/images-app/image-generation-card";
import { downloadImage } from "@/images-app/api";
import type { ImagineCapabilities, ImagineItem } from "@/lib/images/types";
import type { GenerationTurn } from "@/images-app/image-generation-workspace";

function pillButton(
  label: string,
  icon: React.ReactNode,
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "ink" | "outline" | "ghost" | "danger";
    hideLabelOnMobile?: boolean;
  }
) {
  const { variant = "outline", hideLabelOnMobile, className, ...rest } = props;
  const styles: Record<string, string> = {
    ink: "bg-[var(--images-btn-ink)] text-[var(--images-btn-on-ink)] hover:opacity-90",
    outline: "border border-[var(--images-line)] bg-[var(--images-surface)] text-[var(--images-ink)] hover:bg-[var(--images-hover)]",
    ghost: "text-[var(--images-muted)] hover:bg-[var(--images-chip)] hover:text-[var(--images-ink)]",
    danger: "text-[var(--images-muted)] hover:bg-[var(--images-danger-bg)] hover:text-[var(--images-danger)]",
  };
  return (
    <button
      type="button"
      className={cx(
        "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all active:scale-[0.97]",
        styles[variant],
        className
      )}
      {...rest}
    >
      {icon}
      {hideLabelOnMobile ? <span className="max-sm:hidden">{label}</span> : label}
    </button>
  );
}

export interface ImageResultActionsProps {
  items: ImagineItem[];
  sourcePrompt: string;
  capabilities: ImagineCapabilities | null;
  onEditImage(item: ImagineItem, focus: boolean): void;
  onVariation(item: ImagineItem): void;
  onDownload(item: ImagineItem): void;
  onSave(item: ImagineItem): void;
  onGenerateAnother(prompt: string): void;
  busyId: string | null;
}

export function ImageResultActions(props: ImageResultActionsProps) {
  const { items, capabilities } = props;
  const primary = items.find((i) => i.status === "completed" && i.url);
  if (!primary) return null;

  const canEdit = Boolean(capabilities?.features.editing) && !isVideoItem(primary);
  const canVariation = Boolean(capabilities?.features.variations) && !isVideoItem(primary);
  const busy = props.busyId === primary.id;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {pillButton("Edit", <Pencil className="size-3.5" strokeWidth={2} />, {
        variant: "ink",
        onClick: () => props.onEditImage(primary, true),
        disabled: !canEdit,
        title: canEdit
          ? "Attach this image to the composer — your instructions will edit it"
          : "Editing not supported by the active engine",
      })}
      {pillButton("Variations", <Repeat className="size-3.5" strokeWidth={2} />, {
        onClick: () => props.onVariation(primary),
        disabled: !canVariation || busy,
        title: "Generate a variation of this image",
      })}
      {pillButton("Download", <Download className="size-3.5" strokeWidth={2} />, {
        variant: "ghost",
        onClick: () => props.onDownload(primary),
        title: "Download",
        hideLabelOnMobile: true,
      })}
      {pillButton(primary.favorite ? "Saved" : "Save", (
        <Heart className={cx("size-3.5", primary.favorite && "fill-current")} strokeWidth={2} />
      ), {
        variant: "ghost",
        onClick: () => props.onSave(primary),
        title: primary.favorite ? "Removed from favorites" : "Add to favorites",
        hideLabelOnMobile: true,
      })}
      {pillButton("Use as reference", <Upload className="size-3.5" strokeWidth={2} />, {
        variant: "ghost",
        onClick: () => props.onEditImage(primary, false),
        disabled: !canEdit,
        title: canEdit
          ? "Attach this image as an editing reference"
          : isVideoItem(primary)
            ? "Videos do not serve as an editing reference"
            : "Editing not supported by the active engine",
        hideLabelOnMobile: true,
        className: "max-sm:px-2.5",
      })}
      {pillButton("Generate another", <RefreshCw className="size-3.5" strokeWidth={2} />, {
        variant: "ghost",
        onClick: () => props.onGenerateAnother(props.sourcePrompt),
        title: "Rerun this prompt — previous results stay in the thread",
      })}
      {busy && (
        <span className="flex items-center gap-1.5 text-[12px] text-[var(--images-muted)]">
          <Spinner className="size-3.5" />
          Queuing…
        </span>
      )}
    </div>
  );
}

/** Failure of ONE item (server-side failed status) — replaces the card. */
export function ItemFailureCard({ item }: { item: ImagineItem }) {
  return (
    <div
      className={cx(
        "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--images-line)] bg-[var(--images-subtle)] px-4 py-10 text-center"
      )}
      style={{ aspectRatio: aspectRatioToCss(item.aspect_ratio) }}
      role="alert"
    >
      <ImageOff className="size-5 text-[var(--images-empty-icon)]" strokeWidth={1.8} aria-hidden="true" />
      <span className="text-[14px] font-medium text-[var(--images-ink)]">Generation failed</span>
      <span className="max-w-[340px] text-center text-[12px] leading-5 text-[var(--images-muted)]">
        {item.error ?? "The engine could not produce this image."}
      </span>
    </div>
  );
}

/** Failure of the ENTIRE request (nothing queued) — card + Retry. */
export function TurnErrorCard({
  turn, onRetry, busy,
}: {
  turn: GenerationTurn;
  onRetry(): void;
  busy: boolean;
}) {
  return (
    <div
      className="images-pop flex w-full flex-col items-center gap-3 rounded-[20px] border border-[var(--images-line)] bg-[var(--images-subtle)] px-6 py-10 text-center"
      role="alert"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-[var(--images-chip)] text-[var(--images-danger)]">
        <ImageOff className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="flex flex-col items-center gap-1">
        <p className="text-[14px] font-medium text-[var(--images-ink)]">Generation impossible</p>
        <p className="max-w-[420px] text-[13px] leading-5 text-[var(--images-muted)]">{turn.error}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={busy}
        className="flex items-center gap-1.5 rounded-full bg-[var(--images-btn-ink)] px-4 py-2 text-[13px] font-medium text-[var(--images-btn-on-ink)] transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {busy ? <Spinner className="size-4" /> : <RefreshCw className="size-4" strokeWidth={2} />}
        Retry
      </button>
      <p className="text-[12px] text-[var(--images-faint)]">
        The prompt and settings are kept — "Retry" reruns exactly the same request.
      </p>
    </div>
  );
}
