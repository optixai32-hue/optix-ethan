/**
 * Auto-detection of image requests in chat (layer ① of the media flow).
 * Deterministic guards first (zero latency), then a cheap micro-classifier.
 */
import { getLLMProvider } from "../llm/factory";
import type { LLMMessage } from "../llm/types";

export type AutoImageDecision = { image: boolean; edit: boolean };

const SVG_REQUEST_RE = /\bsvgs?\b/i;
const CODE_DELIVERABLE_RE =
  /\b(landing page|site web|website|webpage|app|application|dashboard|react|python|javascript|html|css|code|script|api)\b/i;
const VIDEO_WORD_RE = /\b(vid[ée]o|clip|animer|animation|reel|tiktok|short)\b/i;
const DRAW_WORD_RE =
  /\b(dessine|dessiner|peins|peindre|illustre|illustrer|g[ée]n[èe]re une image|cr[ée]e une image|image de|photo de|logo|affiche|portrait|paint|draw|image of)\b/i;

export interface AutoChatMessage {
  role: string;
  content: string;
}

function clearlySvgRequest(text: string): boolean {
  return SVG_REQUEST_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function clearlyCodeRequest(text: string): boolean {
  return CODE_DELIVERABLE_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function clearlyVideoRequest(text: string): boolean {
  return VIDEO_WORD_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function compactTranscript(messages: AutoChatMessage[], target: string): string {
  const tail = messages.slice(-6);
  const lines = tail.map((message) => {
    const content = String(message.content ?? "");
    const limit = message === tail[tail.length - 1] ? 1500 : 400;
    const clipped = content.length > limit ? `${content.slice(0, limit)}…` : content;
    return `${message.role}: ${clipped}`;
  });
  lines.push(`user: ${target}`);
  return lines.join("\n");
}

const SYSTEM_PROMPT = `You classify the last user message in a chat. Answer with strict JSON only: {"image": boolean, "edit": boolean}.
image = true only when the user asks to draw, paint, generate, or create an image/illustration/logo/photo.
edit = true only when the user asks to modify the previously generated or attached image ("make it blue", "same but at night").
Never set image=true for code, web pages, SVG, or video requests. A drawing verb wins over a deliverable noun ("draw a landing page mockup" is an image).`;

function parseDecision(text: string): AutoImageDecision | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]) as { image?: unknown; edit?: unknown };
    if (typeof value.image !== "boolean" || typeof value.edit !== "boolean") return null;
    return { image: value.image, edit: value.edit };
  } catch {
    return null;
  }
}

/** Returns null when no image is requested — the conversation continues normally. */
export async function decideAutoImageGeneration(
  messages: AutoChatMessage[],
  /** True when the conversation already contains a generated image. */
  hasPreviousImage = false,
): Promise<AutoImageDecision | null> {
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return null;
  const targetText = String(messages[lastUserIdx]?.content ?? "");

  if (clearlySvgRequest(targetText)) return { image: false, edit: false };
  if (clearlyCodeRequest(targetText)) return { image: false, edit: false };
  if (clearlyVideoRequest(targetText)) return { image: false, edit: false };

  const deadline = Date.now() + 6_000;
  const transcript = compactTranscript(messages, targetText);
  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 1_200) break;
    try {
      const provider = await getLLMProvider();
      const response: LLMMessage = await provider.complete(
        [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: transcript },
        ],
        {
          temperature: 0,
          maxTokens: 100,
          signal: AbortSignal.timeout(Math.min(remaining, 5_000)),
        },
      );
      const decision = parseDecision(response.content ?? "");
      if (decision) return decision;
    } catch {
      // fail-open: a classifier failure never blocks the chat
    }
  }

  // Iteration fallback (layer ② SOURCE 2): when the chat already holds a
  // generated image, an instruction to change it is an image→image edit even
  // if the classifier is unavailable. "Changer la tenue en noir blanc" must
  // reuse the last generated image, not fall back to the legacy text tool.
  const EDIT_RE =
    /\b(changer|change|modifier|modify|transforme|transform|fais-le|make it|m[êe]me chose|same but|en noir|in black|en bleu|in blue|ajoute|add|remplace|replace|ajuste|adapte|tenue|outfit|refine|tourne|retourne)\b/i;
  if (hasPreviousImage && EDIT_RE.test(targetText)) {
    return { image: true, edit: true };
  }

  // Deterministic fallback: a clear visual noun/verb is enough when the
  // micro-classifier is unavailable or returns nothing. Without this the
  // request falls into the legacy zai tool, which fails and makes the model
  // answer "I'm unable to generate images…" with a text description instead.
  const IMAGE_NOUN_RE =
    /\b(portrait|photos?|photographies?|pictures?|images?|illustrations?|logos?|posters?|artwork|affiche|peinture|dessin)\b/i;
  const IMAGE_VERB_RE =
    /\b(draw|paint|generate|create|make|dessine|dessiner|peins|cr[ée]e|g[ée]n[èe]re|illustre)\b/i;
  if (IMAGE_NOUN_RE.test(targetText) && IMAGE_VERB_RE.test(targetText)) {
    return { image: true, edit: false };
  }
  // A leading "Portrait of …" / "Photo of …" is an image request on its own.
  if (/^\s*(portrait|photo|picture|image|illustration|logo|poster|affiche)\b/i.test(targetText)) {
    return { image: true, edit: false };
  }
  return null;
}
