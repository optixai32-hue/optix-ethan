/**
 * Nelth-IA Images — compact header of the generation workspace.
 * ← "Back to Images" on the left, status pill on the right (N generations
 * in progress, pulsing accent dot — only when there is REALLY work in
 * flight).
 */

import { ArrowLeft } from "lucide-react";

export interface ImageGenerationHeaderProps {
  pendingCount: number;
  onBack(): void;
}

export function ImageGenerationHeader({ pendingCount, onBack }: ImageGenerationHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--images-line)] px-3 sm:px-5">
      <button
        type="button"
        onClick={onBack}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--images-muted)] transition-colors hover:bg-[var(--images-chip)] hover:text-[var(--images-ink)]"
        aria-label="Back to Images"
      >
        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden="true" />
        Back to Images
      </button>

      <div className="min-w-0 flex-1" aria-hidden="true" />

      {pendingCount > 0 && (
        <span
          role="status"
          className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--images-line)] bg-[var(--images-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--images-muted)] shadow-[var(--images-shadow-sm)]"
        >
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--images-accent)] opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-[var(--images-accent)]" />
          </span>
          {pendingCount === 1 ? "1 generation in progress" : `${pendingCount} generations in progress`}
        </span>
      )}
    </header>
  );
}
