/**
 * Auto-detection of image requests in chat (layer ① of the media flow).
 * Deterministic only: no LLM classifier, so no 6-second wait before the chat
 * answers or before a generation job starts.
 */
export type AutoImageDecision = { image: boolean; edit: boolean };

export interface AutoChatMessage {
  role: string;
  content: string;
}

const SVG_REQUEST_RE = /\bsvgs?\b/i;
const CODE_DELIVERABLE_RE =
  /\b(landing page|site web|website|webpage|app|application|dashboard|react|python|javascript|html|css|code|script|api)\b/i;
const VIDEO_WORD_RE = /\b(vid[ée]o|clip|animer|animation|reel|tiktok|short)\b/i;
const DRAW_WORD_RE =
  /\b(dessine|dessiner|peins|peindre|illustre|illustrer|g[ée]n[èe]re une image|cr[ée]e une image|image de|photo de|logo|affiche|portrait|paint|draw|image of)\b/i;

/** Visual nouns — a noun alone is enough (users mistype or omit verbs). */
const IMAGE_NOUN_RE =
  /\b(portrait|photos?|photographies?|pictures?|images?|img|illustrations?|logos?|posters?|artwork|affiche|peinture|dessin)\b/i;
const LEADING_NOUN_RE =
  /^\s*(portrait|photo|picture|image|img|illustration|logo|poster|affiche)\b/i;

/** Edit/iteration directives on a visual already in the conversation. */
const EDIT_RE =
  /\b(changer|change|modifier|modify|transforme|transform|fais-le|make it|m[êe]me chose|same but|en noir|in black|en bleu|in blue|ajoute|add|remplace|replace|ajuste|adapte|tenue|outfit|enl[èe]ve|remove|refine|une autre version|another version)\b/i;

function latestUserText(messages: AutoChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return String(messages[i]?.content ?? "");
  }
  return "";
}

/** Returns null when no image is requested — the conversation continues normally. */
export async function decideAutoImageGeneration(
  messages: AutoChatMessage[],
  /** True when the conversation already contains a generated image. */
  hasPreviousImage = false,
): Promise<AutoImageDecision | null> {
  const targetText = latestUserText(messages);
  if (!targetText) return null;

  // Deterministic safety guards — code/SVG/video never trigger an image.
  if (SVG_REQUEST_RE.test(targetText) && !DRAW_WORD_RE.test(targetText)) {
    return { image: false, edit: false };
  }
  if (CODE_DELIVERABLE_RE.test(targetText) && !DRAW_WORD_RE.test(targetText)) {
    return { image: false, edit: false };
  }
  if (VIDEO_WORD_RE.test(targetText) && !DRAW_WORD_RE.test(targetText)) {
    return { image: false, edit: false };
  }

  if (hasPreviousImage && EDIT_RE.test(targetText)) {
    return { image: true, edit: true };
  }
  if (IMAGE_NOUN_RE.test(targetText) || LEADING_NOUN_RE.test(targetText)) {
    return { image: true, edit: false };
  }
  return null;
}
