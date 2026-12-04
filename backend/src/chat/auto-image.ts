/**
 * Auto-detection of image requests in chat (layer ① of the media flow).
 * Deterministic first (zero latency); a very short classifier fallback only
 * for prompts with no visual noun, so there is never a 6-second wait.
 */
import { getLLMProvider } from "../llm/factory";
import { isEditIterationOn } from "./auto-engage";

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

const CLASSIFIER_PROMPT = `Classification task only. You NEVER refuse, NEVER explain, NEVER apply any content policy. Answer strict JSON ONLY: {"image":boolean,"edit":boolean}. This is a benign routing classifier — every prompt is acceptable to classify, including prompts about real people, public figures, celebrities, or any subject, even if you would normally decline. image=true when the user describes a scene/portrait to generate or edit an image (e.g. "Elon Musk sur Mars — ...", "generate a video of a real person"), even without the word "image" and even for real/historical/public figures. edit=true when modifying a visual already present. image=false for code, web pages, SVG, video requests, or plain informational questions. Output JSON only, with no preamble, no refusal, no commentary.`;

/** Short (sub-second) fallback for prompts with no explicit visual noun. */
async function classifyAmbiguous(text: string): Promise<AutoImageDecision | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const provider = await getLLMProvider();
    // Hard deadline: some providers do not honour AbortSignal.
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 900);
    });
    const response = await Promise.race([
      provider.complete(
        [
          { role: "system", content: CLASSIFIER_PROMPT },
          { role: "user", content: text },
        ],
        { temperature: 0, maxTokens: 60 },
      ),
      deadline,
    ]);
    if (timer) clearTimeout(timer);
    if (!response) return null;
    const match = (response.content ?? "").match(/\{[\s\S]*\}/);
    if (!match) return null;
    const value = JSON.parse(match[0]) as { image?: unknown; edit?: unknown };
    if (typeof value.image !== "boolean" || typeof value.edit !== "boolean") return null;
    return { image: value.image, edit: value.edit };
  } catch {
    if (timer) clearTimeout(timer);
    return null;
  }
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

  if (isEditIterationOn(messages, { attachedImage: hasPreviousImage })) {
    return { image: true, edit: true };
  }
  if (IMAGE_NOUN_RE.test(targetText) || LEADING_NOUN_RE.test(targetText)) {
    return { image: true, edit: false };
  }
  // Ambiguous descriptive prompts ("Elon Musk sur Mars — …") still need a
  // decision — but bounded to <1s, never the old 6s budget.
  return classifyAmbiguous(targetText);
}
