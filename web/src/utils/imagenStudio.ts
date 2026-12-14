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

export const IMAGEN_CARDS: ImagenCardItem[] = [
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

export function getImagenCardsForCategory(
  category: ImagenCategoryId,
): ImagenCardItem[] {
  return IMAGEN_CARDS.filter((card) => card.categories.includes(category));
}

export function getAllStyleTagOptions(): Array<{
  tag: string;
  cardId: string;
  label: string;
}> {
  return IMAGEN_CARDS.map((card) => ({
    tag: card.template.defaultStyleTag,
    cardId: card.id,
    label: card.title,
  }));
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
