/**
 * Nelth-IA Images — masonry inspiration gallery.
 * All cards from the previous Imagen studio (templates + ImageKit), organized
 * by the same category tabs. Capped at 200 cards and served as small
 * thumbnails so the gallery loads fast and the first screen appears at once.
 */

"use client";

import * as React from "react";
import useSWR from "swr";
import { Image as ImageIcon } from "lucide-react";
import { cx } from "@/images-app/ui";
import {
  dedupeGalleryEntries,
  fetchImageKitGalleryEntries,
  galleryThumbnail,
  LOCAL_GALLERY_ENTRIES,
  type GalleryEntry,
} from "@/lib/images/gallery";
import { IMAGEN_CATEGORIES } from "@/utils/imagenStudio";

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
  selection: "Reimagine",
  style: "Reimagine",
  design: "Reimagine",
  visualize: "Reimagine",
  creators: "Reimagine",
};

const TABS = [{ id: "all", label: "Tout" }, ...IMAGEN_CATEGORIES];
/** Roughly two screens of cards on a 3-column layout. */
const FIRST_BATCH = 18;
const REVEAL_TIMEOUT_MS = 2_000;

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = src;
  });
}

export function InspirationGallery({ onUse }: { onUse(entry: GalleryEntry): void }) {
  const [tab, setTab] = React.useState<string>("all");
  const [revealed, setRevealed] = React.useState(false);
  const { data: remote, isLoading } = useSWR<GalleryEntry[]>(
    "images-gallery-imagekit",
    fetchImageKitGalleryEntries,
    { revalidateOnFocus: false, dedupingInterval: 5 * 60_000 },
  );

  const entries = React.useMemo(
    () => dedupeGalleryEntries([...LOCAL_GALLERY_ENTRIES, ...(remote ?? [])]),
    [remote],
  );
  const visible = React.useMemo(
    () => (tab === "all" ? entries : entries.filter((entry) => entry.categories.includes(tab))),
    [entries, tab],
  );

  // Wait for the first batch of thumbnails before revealing the grid, so the
  // cards appear together instead of popping in one by one. A short timeout
  // guarantees the gallery never stays blank on a slow connection. Only a tab
  // change re-gates — remote cards arriving just append to an already shown grid.
  const previousTab = React.useRef<string | null>(null);
  React.useEffect(() => {
    const tabChanged = previousTab.current !== tab;
    previousTab.current = tab;
    if (!visible.length || !tabChanged) return;
    let alive = true;
    setRevealed(false);
    const timer = window.setTimeout(() => {
      if (alive) setRevealed(true);
    }, REVEAL_TIMEOUT_MS);
    void Promise.all(
      visible.slice(0, FIRST_BATCH).map((entry) => preloadImage(galleryThumbnail(entry.asset))),
    ).then(() => {
      if (alive) {
        window.clearTimeout(timer);
        setRevealed(true);
      }
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [visible]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-center gap-2 text-[12px] font-medium text-[var(--images-muted)]">
        <ImageIcon className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
        Ideas to get started
        {isLoading ? (
          <span
            aria-label="Loading more cards"
            className="size-3 animate-spin rounded-full border-2 border-[var(--images-line)] border-t-[var(--images-accent)]"
          />
        ) : null}
      </div>

      <div
        className="images-chips-scroll mb-4 flex items-center justify-center gap-1 overflow-x-auto"
        role="tablist"
        aria-label="Inspiration categories"
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={
                active
                  ? "shrink-0 rounded-full bg-[var(--images-btn-ink)] px-3 py-1 text-[12px] font-medium text-[var(--images-btn-on-ink)]"
                  : "shrink-0 rounded-full bg-[var(--images-chip-soft)] px-3 py-1 text-[12px] font-medium text-[var(--images-muted)] transition-colors hover:bg-[var(--images-hover)]"
              }
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="columns-2 gap-2 md:columns-3">
        {visible.map((entry, index) => {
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
                src={galleryThumbnail(entry.asset)}
                alt={entry.prompt}
                loading={index < FIRST_BATCH ? "eager" : "lazy"}
                draggable={false}
                className={cx(
                  "block w-full select-none transition-all duration-500 ease-out",
                  revealed ? "opacity-100" : "opacity-0",
                  "group-hover:scale-[1.04]",
                )}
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
