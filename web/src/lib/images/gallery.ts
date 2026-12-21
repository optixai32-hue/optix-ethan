/**
 * Nelth-IA Images — inspiration gallery.
 * Only the ImageKit cards from the previous Imagen studio are used: no local
 * image assets and no template cards.
 */

import {
  buildImageKitCards,
  fetchImageKitPromptsManifest,
  getCardDescription,
  type ImagenCardItem,
} from "@/utils/imagenStudio";

export interface GalleryEntry {
  id: string;
  /** Used for the per-category action label ("Edit text", "Reimagine", ...). */
  category: string;
  /** Previous Imagen studio tabs a card belongs to. */
  categories: string[];
  prompt: string;
  asset: string;
  ratio: string;
}

function fromImageKitCard(card: ImagenCardItem): GalleryEntry {
  return {
    id: card.id,
    category: card.categories[0] ?? "selection",
    categories: card.categories,
    prompt: getCardDescription(card.pixloopPrompt) || card.title,
    asset: card.imageSrc,
    ratio: "1:1",
  };
}

/** No local cards: the gallery is filled by fetchImageKitGalleryEntries. */
export const LOCAL_GALLERY_ENTRIES: GalleryEntry[] = [];

/** Keep the gallery fast: 177 ImageKit cards total. */
const MAX_IMAGEKIT_CARDS = 177;

/** Fetch the ImageKit cards used by the previous Imagen studio (capped). */
export async function fetchImageKitGalleryEntries(): Promise<GalleryEntry[]> {
  try {
    const manifest = await fetchImageKitPromptsManifest();
    return buildImageKitCards(manifest)
      .slice(0, MAX_IMAGEKIT_CARDS)
      .map(fromImageKitCard);
  } catch {
    return [];
  }
}

/** Serve tiny ImageKit thumbnails (≈3× smaller) so the gallery loads fast. */
export function galleryThumbnail(asset: string): string {
  if (!asset.includes("ik.imagekit.io")) return asset;
  try {
    const url = new URL(asset);
    if (!url.searchParams.has("tr")) url.searchParams.set("tr", "w-400,q-75");
    return url.toString();
  } catch {
    return asset;
  }
}

/** Drop entries with a duplicate id. */
export function dedupeGalleryEntries(entries: GalleryEntry[]): GalleryEntry[] {
  const seenIds = new Set<string>();
  const result: GalleryEntry[] = [];
  for (const entry of entries) {
    if (seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    result.push(entry);
  }
  return result;
}
