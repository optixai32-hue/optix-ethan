export type EditorToolId = "describe" | "style" | "select" | "resize" | "erase";

export interface StylePreset {
  id: "inkless-papercraft" | "art-toy" | "retro-chunky" | "tonal-shoot";
  label: string;
  previewImage: string;
  previewGradient: string;
  accentHex: string;
  ambientHex: string;
  promptSuffix: string;
}

export interface AspectRatioOption {
  id: "16:9" | "4:3" | "1:1" | "3:4" | "9:16";
  label: string;
  widthRatio: number;
  heightRatio: number;
}

export interface DetectedSegment {
  id: string;
  title: string;
  subtitle: string;
  hotspotXPercent: number;
  hotspotYPercent: number;
}

export interface EditHistoryEntry {
  src: string;
  aspectClass: string;
  ratioId: AspectRatioOption["id"];
  label: string;
}

export interface EditHistoryState {
  entries: EditHistoryEntry[];
  index: number;
}

export const EDITOR_TOOLS: Array<{ id: EditorToolId; label: string }> = [
  { id: "describe", label: "Décrire" },
  { id: "style", label: "Changer le style" },
  { id: "select", label: "Sélectionner" },
  { id: "resize", label: "Redimensionner" },
  { id: "erase", label: "Effacer" },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "inkless-papercraft",
    label: "Inkless papercraft",
    previewImage: "/home-cards/interior.png",
    previewGradient: "from-emerald-700 via-lime-500 to-teal-300",
    accentHex: "#10B981",
    ambientHex: "#173328",
    promptSuffix: "layered inkless cut-paper craft illustration",
  },
  {
    id: "art-toy",
    label: "Art toy",
    previewImage: "/home-cards/dog.png",
    previewGradient: "from-sky-400 via-indigo-200 to-amber-100",
    accentHex: "#38BDF8",
    ambientHex: "#18283C",
    promptSuffix: "smooth sculpted vinyl 3D art toy collectible",
  },
  {
    id: "retro-chunky",
    label: "Retro chunky",
    previewImage: "/home-cards/silhouette.png",
    previewGradient: "from-orange-600 via-amber-400 to-yellow-300",
    accentHex: "#F59E0B",
    ambientHex: "#3A2707",
    promptSuffix: "bold retro chunky pop-art amber & yellow ink graphic",
  },
  {
    id: "tonal-shoot",
    label: "Tonal shoot",
    previewImage: "/home-cards/tulips.png",
    previewGradient: "from-amber-700 via-stone-500 to-amber-200",
    accentHex: "#D97706",
    ambientHex: "#2E2316",
    promptSuffix: "warm tonal monochrome studio photography",
  },
];

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  { id: "16:9", label: "16:9", widthRatio: 16, heightRatio: 9 },
  { id: "4:3", label: "4:3", widthRatio: 4, heightRatio: 3 },
  { id: "1:1", label: "1:1", widthRatio: 1, heightRatio: 1 },
  { id: "3:4", label: "3:4", widthRatio: 3, heightRatio: 4 },
  { id: "9:16", label: "9:16", widthRatio: 9, heightRatio: 16 },
];

export const DEFAULT_DETECTED_SEGMENTS: DetectedSegment[] = [
  {
    id: "seg-subject",
    title: "Sujet principal",
    subtitle: "Élément central détecté au premier plan",
    hotspotXPercent: 50,
    hotspotYPercent: 46,
  },
  {
    id: "seg-backdrop",
    title: "Arrière-plan",
    subtitle: "Surface et éclairage d'ambiance",
    hotspotXPercent: 22,
    hotspotYPercent: 24,
  },
  {
    id: "seg-lighting",
    title: "Lumière & reflets",
    subtitle: "Halo lumineux et contrastes chauds",
    hotspotXPercent: 74,
    hotspotYPercent: 28,
  },
  {
    id: "seg-details",
    title: "Contours & texture",
    subtitle: "Détails fins autour du sujet",
    hotspotXPercent: 62,
    hotspotYPercent: 70,
  },
];

export function createInitialHistory(src: string): EditHistoryState {
  return {
    entries: [
      { src, aspectClass: "aspect-square", ratioId: "1:1", label: "Original" },
    ],
    index: 0,
  };
}

export function pushEditHistory(
  state: EditHistoryState,
  nextEntry: EditHistoryEntry,
): EditHistoryState {
  const truncated = state.entries.slice(0, state.index + 1);
  return { entries: [...truncated, nextEntry], index: truncated.length };
}

export function canUndoHistory(state: EditHistoryState): boolean {
  return state.index > 0;
}

export function canRedoHistory(state: EditHistoryState): boolean {
  return state.index < state.entries.length - 1;
}

export function undoEditHistory(state: EditHistoryState): EditHistoryState {
  if (!canUndoHistory(state)) return state;
  return { ...state, index: state.index - 1 };
}

export function redoEditHistory(state: EditHistoryState): EditHistoryState {
  if (!canRedoHistory(state)) return state;
  return { ...state, index: state.index + 1 };
}

export function getBrushRadiusFromSlider(sliderValue: number): number {
  const clamped = Math.min(100, Math.max(0, sliderValue));
  return Math.round(10 + (clamped / 100) * 38);
}

export function getAspectClassForRatio(ratioId: AspectRatioOption["id"]): string {
  switch (ratioId) {
    case "16:9":
      return "aspect-video";
    case "4:3":
      return "aspect-[4/3]";
    case "1:1":
      return "aspect-square";
    case "3:4":
      return "aspect-[3/4]";
    case "9:16":
      return "aspect-[9/16]";
  }
}

export function deriveAmbientBackdropFromRgb(
  r: number,
  g: number,
  b: number,
): { primary: string; secondary: string; glow: string } {
  const avg = (r + g + b) / 3;
  const boost = (c: number) => Math.max(0, Math.min(255, avg + (c - avg) * 1.9));
  const br = boost(r);
  const bg = boost(g);
  const bb = boost(b);
  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(v)));
  const pr = clamp(br * 0.44, 22, 118);
  const pg = clamp(bg * 0.36, 16, 98);
  const pb = clamp(bb * 0.36, 16, 108);
  const sr = clamp(br * 0.16, 10, 48);
  const sg = clamp(bg * 0.13, 8, 42);
  const sb = clamp(bb * 0.13, 8, 46);
  return {
    primary: `rgb(${pr}, ${pg}, ${pb})`,
    secondary: `rgb(${sr}, ${sg}, ${sb})`,
    glow: `rgba(${clamp(br * 0.72, 48, 210)}, ${clamp(bg * 0.62, 40, 185)}, ${clamp(bb * 0.62, 40, 195)}, 0.42)`,
  };
}

export function getDescribeTransformKind(
  prompt: string,
): "dark-bg" | "warm-gold" | "cool-blue" | "monochrome" | "vivid-contrast" {
  const lower = prompt.toLowerCase();
  if (/(noir[\s-]+et[\s-]+blanc|black[\s-]+and[\s-]+white|monochrome|bw|grayscale|gris|vintage)/.test(lower)) {
    return "monochrome";
  }
  if (/(noir|black|dark|sombre|nuit)/.test(lower)) return "dark-bg";
  if (/(bleu|blue|ciel|ocean|neon|cobalt)/.test(lower)) return "cool-blue";
  if (/(or|gold|chaud|warm|soleil|amber)/.test(lower)) return "warm-gold";
  return "vivid-contrast";
}
