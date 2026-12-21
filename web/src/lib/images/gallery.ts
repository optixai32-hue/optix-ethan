/**
 * Nelth-IA Images — curated inspiration gallery.
 *
 * Contains the original curated entries plus every card from the previous
 * Imagen studio (the 13 template cards and the ~400 ImageKit cards loaded at
 * runtime), so the gallery is complete after the Next.js adaptation.
 */

import {
  IMAGEN_CARDS,
  buildImageKitCards,
  fetchImageKitPromptsManifest,
  getCardDescription,
  type ImagenCardItem,
} from "@/utils/imagenStudio";

export interface GalleryEntry {
  id: string;
  /** Kept for the per-category action label ("Edit text", "Reimagine", ...). */
  category: string;
  /** Previous Imagen studio tabs a card belongs to. */
  categories: string[];
  prompt: string;
  asset: string;
  ratio: string;
  source?: "curated" | "studio" | "imagekit";
}

const IK = {
  mountain:
    "https://ik.imagekit.io/big9hcdtmk/5%20NEW/Cinematic%20Golden-Hour%20Mountain%20Action.jpg?updatedAt=1790546340902",
  urban:
    "https://ik.imagekit.io/big9hcdtmk/5%20NEW/Cinematic%20Urban%20Realism%20%C3%97%203D%20Cartoon%20Character.jpg?updatedAt=1790546340843",
  pixar:
    "https://ik.imagekit.io/big9hcdtmk/image%20edit/Hyper-Realistic%20Human%20%C3%97%20Pixar%203D%20Character%20Studio%20Composite.jpg?updatedAt=1790535152627",
};

/** The 10 hand-picked entries from the Images app. */
export const GALLERY_ENTRIES: GalleryEntry[] = [
  {
    id: "exploratrice",
    category: "photorealistic",
    categories: ["selection"],
    prompt:
      "Une exploratrice traversant une forêt tropicale mature, lumière dorée, photographie réaliste, 35 mm",
    asset: "/home-cards/tulips.png",
    ratio: "2:3",
    source: "curated",
  },
  {
    id: "aviatrice",
    category: "fashion",
    categories: ["selection", "style"],
    prompt:
      "Portrait d'une aviatrice rétro, casque cuir, studio photo, éclairage doux, style éditorial",
    asset: "/home-cards/friends.png",
    ratio: "1:1",
    source: "curated",
  },
  {
    id: "renardeau",
    category: "3d",
    categories: ["creators"],
    prompt:
      "Un renardeau 3D style Pixar, grand yeux expressifs, rendu studio, fond pastel",
    asset: IK.pixar,
    ratio: "1:1",
    source: "curated",
  },
  {
    id: "marche",
    category: "illustration",
    categories: ["design"],
    prompt:
      "Marché coloré animé, étals de fruits tropicaux, illustration détaillée",
    asset: "/home-cards/interior.png",
    ratio: "4:3",
    source: "curated",
  },
  {
    id: "villa",
    category: "architecture",
    categories: ["visualize"],
    prompt:
      "Villa moderne en béton et verre au coucher du soleil, photographie d'architecture, grand angle",
    asset: "/home-cards/abstract.png",
    ratio: "16:9",
    source: "curated",
  },
  {
    id: "baobabs",
    category: "nature",
    categories: ["visualize", "selection"],
    prompt:
      "Paysage de baobabs à Madagascar sous un ciel orangé, nature sauvage, photographie",
    asset: "/home-cards/silhouette.png",
    ratio: "4:3",
    source: "curated",
  },
  {
    id: "robe",
    category: "fashion",
    categories: ["style", "design"],
    prompt:
      "Robe de soie rouge en motion, défilé, mode haute couture, lumière de studio",
    asset: "/home-cards/bwfaces.png",
    ratio: "2:3",
    source: "curated",
  },
  {
    id: "casque",
    category: "product",
    categories: ["design"],
    prompt:
      "Casque audio premium sur fond neutre, rendu produit photoréaliste, éclairage doux",
    asset: IK.urban,
    ratio: "1:1",
    source: "curated",
  },
  {
    id: "collines",
    category: "wallpaper",
    categories: ["visualize"],
    prompt:
      "Collines verdoyantes à l'aube, brume légère, paysage cinématique, ultra grand angle",
    asset: IK.mountain,
    ratio: "16:9",
    source: "curated",
  },
  {
    id: "expressionnisme",
    category: "art",
    categories: ["creators", "style"],
    prompt:
      "Portrait expressionniste aux couleurs vives, touches épaisses, style peinture abstraite",
    asset: "/home-cards/dog.png",
    ratio: "1:1",
    source: "curated",
  },
];

/** Convert an Imagen studio card into a gallery entry. */
function fromStudioCard(card: ImagenCardItem, source: "studio" | "imagekit"): GalleryEntry {
  return {
    id: card.id,
    category: card.categories[0] ?? "selection",
    categories: card.categories,
    prompt: getCardDescription(card.pixloopPrompt) || card.title,
    asset: card.imageSrc,
    ratio: "1:1",
    source,
  };
}

/** The 13 template cards from the previous Imagen studio — available offline. */
export const STUDIO_GALLERY_ENTRIES: GalleryEntry[] = IMAGEN_CARDS.map((card) =>
  fromStudioCard(card, "studio"),
);

/** All locally available cards (curated + studio templates). */
export const LOCAL_GALLERY_ENTRIES: GalleryEntry[] = dedupeGalleryEntries([
  ...GALLERY_ENTRIES,
  ...STUDIO_GALLERY_ENTRIES,
]);

/** Keep the gallery fast: 23 local + 177 ImageKit = 200 cards total. */
const MAX_IMAGEKIT_CARDS = 177;

/** Fetch the ImageKit cards used by the previous Imagen studio (capped). */
export async function fetchImageKitGalleryEntries(): Promise<GalleryEntry[]> {
  try {
    const manifest = await fetchImageKitPromptsManifest();
    return buildImageKitCards(manifest)
      .slice(0, MAX_IMAGEKIT_CARDS)
      .map((card) => fromStudioCard(card, "imagekit"));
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

/** Drop entries with a duplicate id. Several studio cards intentionally
 *  reuse the same image with a different template, so images are NOT deduped. */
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
