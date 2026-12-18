/**
 * Nelth-IA Images — masonry inspiration gallery.
 * 3 columns (2 on mobile), cards with natural proportions, 12px corners,
 * 8px gaps, bottom gradient scrim + white action label.
 */

import { Image as ImageIcon } from "lucide-react";
import { GALLERY_ENTRIES, type GalleryEntry } from "@/lib/images/gallery";

const ACTION_BY_CATEGORY: Record<string, string> = {
  photorealistic: "Edit text",
  product: "Edit text",
  fashion: "Precise retouch",
  architecture: "Precise retouch",
  nature: "Loop",
  wallpaper: "Loop",
  anime: "Reimagine",
  "3d": "Reimagine",
  illustration: "Reimagine",
  art: "Reimagine",
};

export function InspirationGallery({ onUse }: { onUse(entry: GalleryEntry): void }) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-center gap-2 text-[12px] font-medium text-[var(--images-muted)]">
        <ImageIcon className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
        Ideas to get started
      </div>
      <div className="columns-2 gap-2 md:columns-3">
        {GALLERY_ENTRIES.map((entry) => {
          const action = ACTION_BY_CATEGORY[entry.category] ?? "Reimagine";
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onUse(entry)}
              className="group relative mb-2 block w-full break-inside-avoid overflow-hidden rounded-[12px] text-left ring-1 ring-[var(--images-ring)] transition-shadow hover:ring-[var(--images-ring-strong)]"
              title={`${action} — ${entry.prompt.slice(0, 80)}…`}
            >
              <img
                src={entry.asset}
                alt={entry.prompt}
                loading="lazy"
                draggable={false}
                className="block w-full select-none transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[88px] bg-gradient-to-t from-black/60 to-transparent"
              />
              <span className="pointer-events-none absolute bottom-3 left-3 text-[13px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)]">
                {action}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
