import type { StylePreset } from "@/utils/nanoBananaEditor";

export type ImagenCategoryId =
  | "selection"
  | "style"
  | "design"
  | "visualize"
  | "creators";

export interface ImagenCategoryTab {
  id: ImagenCategoryId;
  label: string;
}

export const IMAGEN_CATEGORIES: ImagenCategoryTab[] = [
  { id: "selection", label: "Sélection" },
  { id: "style", label: "Changer le style" },
  { id: "design", label: "Concevoir" },
  { id: "visualize", label: "Visualiser" },
  { id: "creators", label: "Créateurs" },
];

export type ImagenAspectFormat = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
export const IMAGEN_FORMATS: ImagenAspectFormat[] = [
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
];

export type ImagenQualityMode = "Auto" | "Rapide" | "Pro";
export const IMAGEN_QUALITY_MODES: ImagenQualityMode[] = [
  "Auto",
  "Rapide",
  "Pro",
];

export interface ImagenTemplateConfig {
  verb: "Crée" | "Retouche";
  subjectMode: "dropdown" | "photo";
  subjectOptions?: string[];
  defaultSubject?: string;
  connector: "dans" | "avec";
  defaultStyleTag: string;
  hasDetailsField: boolean;
}

export interface ImagenCardItem {
  id: string;
  title: string;
  categories: ImagenCategoryId[];
  imageSrc: string;
  imageFilterClass?: string;
  creator?: { name: string; initials: string; accentBg: string };
  ambient: { primary: string; secondary: string; glow: string };
  mockStylePresetId: StylePreset["id"];
  template: ImagenTemplateConfig;
  pixloopPrompt: string;
  modelLabel: string;
}

export const DEFAULT_IMAGEN_AMBIENT = {
  primary: "rgb(20, 34, 62)",
  secondary: "rgb(8, 13, 24)",
  glow: "rgba(96, 165, 250, 0.28)",
};

const IMG = {
  monochrome: "/home-cards/bwfaces.png",
  prism: "/home-cards/silhouette.png",
  friends: "/home-cards/friends.png",
  puppy: "/home-cards/dog.png",
  tulips: "/home-cards/tulips.png",
  interior: "/home-cards/interior.png",
  abstract: "/home-cards/abstract.png",
};

const IMAGEN_CARDS_BASE: Array<
  Omit<ImagenCardItem, "pixloopPrompt" | "modelLabel">
> = [
  {
    id: "inversion-grid",
    title: "Inversion grid",
    categories: ["selection", "creators"],
    imageSrc: IMG.monochrome,
    imageFilterClass: "contrast-125 grayscale",
    creator: { name: "Dan Toffey", initials: "DT", accentBg: "bg-slate-600" },
    ambient: { primary: "rgb(22, 34, 58)", secondary: "rgb(9, 14, 24)", glow: "rgba(125, 162, 224, 0.30)" },
    mockStylePresetId: "tonal-shoot",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une grille photo", "une affiche", "un diptyque noir et blanc", "une couverture"],
      defaultSubject: "une grille photo",
      connector: "dans",
      defaultStyleTag: "@inversiongrid",
      hasDetailsField: true,
    },
  },
  {
    id: "bloom",
    title: "Bloom",
    categories: ["selection", "creators"],
    imageSrc: IMG.prism,
    creator: { name: "Shawna X", initials: "SX", accentBg: "bg-orange-600" },
    ambient: { primary: "rgb(36, 28, 62)", secondary: "rgb(11, 10, 22)", glow: "rgba(251, 146, 60, 0.32)" },
    mockStylePresetId: "retro-chunky",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["un portrait rayonnant", "une affiche", "une couverture d'album", "une illustration"],
      defaultSubject: "un portrait rayonnant",
      connector: "dans",
      defaultStyleTag: "@bloom",
      hasDetailsField: true,
    },
  },
  {
    id: "flash-direct",
    title: "Flash direct",
    categories: ["selection", "style"],
    imageSrc: IMG.friends,
    imageFilterClass: "contrast-115 saturate-110",
    ambient: { primary: "rgb(66, 36, 24)", secondary: "rgb(20, 11, 8)", glow: "rgba(245, 158, 11, 0.32)" },
    mockStylePresetId: "tonal-shoot",
    template: {
      verb: "Retouche",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: "@directflash",
      hasDetailsField: false,
    },
  },
  {
    id: "assemblage",
    title: "Assemblage",
    categories: ["selection", "style", "creators"],
    imageSrc: IMG.abstract,
    ambient: { primary: "rgb(18, 52, 56)", secondary: "rgb(8, 20, 22)", glow: "rgba(45, 212, 191, 0.28)" },
    mockStylePresetId: "art-toy",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une sculpture", "un objet art toy", "une scène miniature", "une figurine"],
      defaultSubject: "une sculpture",
      connector: "dans",
      defaultStyleTag: "@assemblage",
      hasDetailsField: true,
    },
  },
  {
    id: "sculptural",
    title: "Sculptural",
    categories: ["selection", "design"],
    imageSrc: IMG.tulips,
    ambient: { primary: "rgb(24, 48, 42)", secondary: "rgb(10, 18, 16)", glow: "rgba(110, 231, 183, 0.26)" },
    mockStylePresetId: "inkless-papercraft",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une affiche", "une typographie 3D", "une enseigne", "une pochette vinyl"],
      defaultSubject: "une affiche",
      connector: "dans",
      defaultStyleTag: "@sculpturaltype",
      hasDetailsField: true,
    },
  },
  {
    id: "autocollants-fruits",
    title: "Autocollants de fruits",
    categories: ["selection", "design"],
    imageSrc: IMG.abstract,
    ambient: { primary: "rgb(42, 32, 22)", secondary: "rgb(14, 12, 10)", glow: "rgba(250, 204, 21, 0.28)" },
    mockStylePresetId: "retro-chunky",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une planche d'autocollants", "un logo vintage", "une étiquette", "une affiche"],
      defaultSubject: "une planche d'autocollants",
      connector: "dans",
      defaultStyleTag: "@fruitstickers",
      hasDetailsField: true,
    },
  },
  {
    id: "sujet-contre-jour",
    title: "Sujet à contre-jour",
    categories: ["style", "creators"],
    imageSrc: IMG.puppy,
    imageFilterClass: "brightness-95 contrast-125 saturate-125",
    ambient: { primary: "rgb(26, 44, 68)", secondary: "rgb(10, 16, 26)", glow: "rgba(56, 189, 248, 0.30)" },
    mockStylePresetId: "art-toy",
    template: {
      verb: "Retouche",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: "@backlit",
      hasDetailsField: false,
    },
  },
  {
    id: "aura",
    title: "Aura",
    categories: ["design", "selection"],
    imageSrc: IMG.prism,
    ambient: { primary: "rgb(32, 42, 54)", secondary: "rgb(12, 15, 20)", glow: "rgba(56, 189, 248, 0.30)" },
    mockStylePresetId: "tonal-shoot",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une affiche", "une couverture d'album", "un portrait cinéma", "un générique"],
      defaultSubject: "une affiche",
      connector: "dans",
      defaultStyleTag: "@aura",
      hasDetailsField: true,
    },
  },
  {
    id: "sac-plastique",
    title: "Sac en plastique",
    categories: ["design"],
    imageSrc: IMG.tulips,
    imageFilterClass: "saturate-135 contrast-110",
    ambient: { primary: "rgb(46, 36, 28)", secondary: "rgb(16, 12, 10)", glow: "rgba(251, 146, 60, 0.28)" },
    mockStylePresetId: "inkless-papercraft",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["un packaging", "une affiche", "une maquette produit", "un tote bag"],
      defaultSubject: "un packaging",
      connector: "dans",
      defaultStyleTag: "@summergroove",
      hasDetailsField: true,
    },
  },
  {
    id: "vive-idee",
    title: "Vive l'idée",
    categories: ["design", "creators"],
    imageSrc: IMG.prism,
    imageFilterClass: "contrast-125 saturate-150",
    ambient: { primary: "rgb(38, 44, 52)", secondary: "rgb(14, 16, 20)", glow: "rgba(234, 179, 8, 0.28)" },
    mockStylePresetId: "retro-chunky",
    template: {
      verb: "Crée",
      subjectMode: "dropdown",
      subjectOptions: ["une illustration éditoriale", "une affiche", "une couverture", "une carte postale"],
      defaultSubject: "une illustration éditoriale",
      connector: "dans",
      defaultStyleTag: "@linoprint",
      hasDetailsField: true,
    },
  },
  {
    id: "bord-de-mer",
    title: "Bord de mer",
    categories: ["visualize", "selection"],
    imageSrc: IMG.interior,
    ambient: { primary: "rgb(62, 46, 26)", secondary: "rgb(20, 15, 9)", glow: "rgba(245, 196, 118, 0.30)" },
    mockStylePresetId: "inkless-papercraft",
    template: {
      verb: "Crée",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: "@coastal",
      hasDetailsField: false,
    },
  },
  {
    id: "serre",
    title: "Serre",
    categories: ["visualize"],
    imageSrc: IMG.interior,
    ambient: { primary: "rgb(30, 50, 32)", secondary: "rgb(11, 18, 12)", glow: "rgba(74, 222, 128, 0.28)" },
    mockStylePresetId: "inkless-papercraft",
    template: {
      verb: "Crée",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: "@conservatory",
      hasDetailsField: false,
    },
  },
  {
    id: "minimalisme-chaleureux",
    title: "Minimalisme chaleureux",
    categories: ["visualize", "style"],
    imageSrc: IMG.interior,
    ambient: { primary: "rgb(64, 48, 34)", secondary: "rgb(22, 16, 11)", glow: "rgba(251, 191, 36, 0.28)" },
    mockStylePresetId: "tonal-shoot",
    template: {
      verb: "Crée",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: "@warmminimal",
      hasDetailsField: false,
    },
  },
];

export const IMAGEN_CARDS: ImagenCardItem[] = IMAGEN_CARDS_BASE.map((card) => ({
  ...card,
  pixloopPrompt: `${card.template.verb} ${card.template.defaultSubject ?? "une affiche"} ${card.template.connector} ${card.template.defaultStyleTag}`,
  modelLabel: "Nano Banana 3",
}));

export const IMAGEKIT_BASE_URL = "https://ik.imagekit.io/gd5lonemu";
export const IMAGEKIT_PROMPTS_URL = `${IMAGEKIT_BASE_URL}/nanobanana/prompts.json`;

export interface ImageKitPromptEntry {
  id: string;
  pixloopId: string;
  title: string;
  categories: ImagenCategoryId[];
  imageSrc: string;
  prompt: string;
}

export function getCardDescription(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{") && !trimmed.startsWith("{argument")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const pick = (obj: unknown): string => {
        if (typeof obj === "string" && obj.trim().length > 12) return obj.trim();
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
          const rec = obj as Record<string, unknown>;
          for (const key of [
            "prompt", "description", "scene", "render_goal", "style", "overall_concept", "concept",
          ]) {
            if (typeof rec[key] === "string" && (rec[key] as string).trim().length > 10) {
              return (rec[key] as string).trim();
            }
          }
          for (const val of Object.values(rec)) {
            const nested = pick(val);
            if (nested) return nested;
          }
        }
        return "";
      };
      const found = pick(parsed);
      if (found) return found;
    } catch {
      // Repli sur le texte brut
    }
  }
  return trimmed.replace(/\s+/g, " ");
}

export async function fetchImageKitPromptsManifest(): Promise<ImageKitPromptEntry[]> {
  const res = await fetch(IMAGEKIT_PROMPTS_URL, { mode: "cors" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is ImageKitPromptEntry =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as ImageKitPromptEntry).id === "string" &&
      typeof (item as ImageKitPromptEntry).imageSrc === "string" &&
      typeof (item as ImageKitPromptEntry).prompt === "string",
  );
}

export function mergeImageKitCards(
  baseCards: ImagenCardItem[],
  entries: ImageKitPromptEntry[],
): ImagenCardItem[] {
  if (!entries.length) return baseCards;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return baseCards.map((card) => {
    const remote = byId.get(card.id);
    if (!remote) return card;
    return {
      ...card,
      title: remote.title || card.title,
      imageSrc: remote.imageSrc || card.imageSrc,
      pixloopPrompt: remote.prompt || card.pixloopPrompt,
      categories:
        Array.isArray(remote.categories) && remote.categories.length > 0
          ? remote.categories
          : card.categories,
    };
  });
}

/** Build the full card list (400 entries) from the ImageKit manifest.
 *  Manifest ids (nb-card-*) do not match the local fallback ids, so the
 *  remote entries must become the cards themselves, not just patch them. */
export function buildImageKitCards(
  entries: ImageKitPromptEntry[],
): ImagenCardItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    title: entry.title || "Sans titre",
    categories:
      Array.isArray(entry.categories) && entry.categories.length > 0
        ? entry.categories
        : ["selection"],
    imageSrc: entry.imageSrc,
    pixloopPrompt: entry.prompt || "",
    modelLabel: "Nano Banana 3",
    ambient: DEFAULT_IMAGEN_AMBIENT,
    mockStylePresetId: "tonal-shoot",
    template: {
      verb: "Crée",
      subjectMode: "photo",
      connector: "avec",
      defaultStyleTag: `@pixloop${entry.pixloopId || entry.id}`,
      hasDetailsField: false,
    },
  }));
}

export function getImagenCardsForCategory(
  category: ImagenCategoryId,
  cards: ImagenCardItem[] = IMAGEN_CARDS,
): ImagenCardItem[] {
  return cards.filter((card) => card.categories.includes(category));
}

export function getAllStyleTagOptions(
  cards: ImagenCardItem[] = IMAGEN_CARDS,
): Array<{ tag: string; cardId: string; label: string }> {
  return cards.map((card) => ({
    tag: card.template.defaultStyleTag,
    cardId: card.id,
    label: card.title,
  }));
}

export function extractPromptPlaceholders(prompt: string): string[] {
  return [...prompt.matchAll(/\[([^\[\]]+)\]/g)].map((m) => m[1] ?? "");
}

export function replacePromptPlaceholder(
  prompt: string,
  placeholder: string,
  value: string,
): string {
  return prompt.replace(new RegExp(`\\[${placeholder}\\]`, "g"), value);
}

export function resolveImagenCardPrompt(params: {
  card: ImagenCardItem;
  editedPrompt: string;
  subjectChoice: string;
  customDetails: string;
  hasAttachedPhoto: boolean;
  photoName?: string | null;
}): string {
  const { card, editedPrompt, subjectChoice, customDetails, hasAttachedPhoto, photoName } = params;
  let prompt = (editedPrompt || card.pixloopPrompt).trim();
  const subject = subjectChoice.trim() || card.template.defaultSubject || "une affiche";
  const photoRef = hasAttachedPhoto
    ? `la photo importée${photoName ? ` (${photoName})` : ""}`
    : "une scène photographique";
  const placeholders = extractPromptPlaceholders(prompt);
  for (const ph of placeholders) {
    const lower = ph.toLowerCase();
    const value = /photo|image|reference|source|upload/.test(lower)
      ? photoRef
      : /subject|sujet|objet/.test(lower)
        ? subject
        : customDetails.trim() || subject;
    prompt = replacePromptPlaceholder(prompt, ph, value);
  }
  if (placeholders.length === 0 && customDetails.trim()) {
    prompt = `${prompt} — ${customDetails.trim()}`;
  }
  return prompt.replace(/\s+/g, " ").trim();
}

export function buildImagenPromptFromTemplate(params: {
  card: ImagenCardItem;
  subjectChoice: string;
  styleTag: string;
  customDetails: string;
  hasAttachedPhoto: boolean;
  photoName?: string | null;
}): string {
  const { card, subjectChoice, styleTag, customDetails, hasAttachedPhoto, photoName } = params;
  const tpl = card.template;

  if (tpl.subjectMode === "photo") {
    const photoRef = hasAttachedPhoto
      ? `la photo importée${photoName ? ` (${photoName})` : ""}`
      : "une scène photographique";
    const base = `${tpl.verb} ${photoRef} ${tpl.connector} ${styleTag}`;
    return customDetails.trim() ? `${base} : ${customDetails.trim()}` : base;
  }

  const subject = subjectChoice.trim() || tpl.defaultSubject || "une affiche";
  const details = customDetails.trim();
  const base = `${tpl.verb} ${subject} ${tpl.connector} ${styleTag}`;
  return details ? `${base} avec ${details}` : base;
}
